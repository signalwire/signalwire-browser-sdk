import { getLogger } from '../utils/logger';

import type { StorageManager } from './StorageManager';
import type { MediaDirections } from '../core/types/media.types';
import type { DeviceController } from '../interfaces/DeviceController';

const logger = getLogger();
interface AttachableCall {
  id: string;
  to?: string;
  mediaDirections: MediaDirections;
}

interface CreateCallOptions {
  callId?: string;
  receiveAudio?: boolean;
  receiveVideo?: boolean;
  inputAudioDeviceConstraints?: MediaStreamConstraints;
  inputVideoDeviceConstraints?: MediaStreamConstraints;
  reattach?: boolean;
}

export interface OutboundCallCallProvider {
  createOutboundCall(destination: string, options: CreateCallOptions): Promise<unknown>;
}

interface Attachment {
  destination: string;
  mediaDirections: MediaDirections;
  audioInputDevice: MediaDeviceInfo | null;
  videoInputDevice: MediaDeviceInfo | null;
  attachedAt: number;
}

export class AttachManager {
  private attachKey: string;

  constructor(
    private readonly storage: StorageManager,
    private readonly deviceController: DeviceController,
    private readonly reconnectCallsTimeout: number,
    attachedCallsKey: string
  ) {
    this.attachKey = attachedCallsKey;
  }

  private async readAttached(): Promise<Record<string, Attachment>> {
    try {
      return (await this.storage.getItem(this.attachKey)) ?? {};
    } catch (error) {
      logger.warn('[AttachManager] Failed to retrieve attached calls from storage', error);
      return {};
    }
  }

  private async writeAttached(attached: Record<string, Attachment>): Promise<void> {
    try {
      await this.storage.setItem(this.attachKey, attached);
    } catch (error) {
      logger.warn('[AttachManager] Failed to write attached calls to storage', error);
    }
  }

  public async attach(call: AttachableCall): Promise<void> {
    if (!call.to) {
      logger.warn('[AttachManager] Skip attach for calls with no destination');
      return;
    }
    const attachment = {
      destination: call.to,
      mediaDirections: call.mediaDirections,
      audioInputDevice: this.deviceController.selectedAudioInputDevice,
      videoInputDevice: this.deviceController.selectedVideoInputDevice,
      attachedAt: Date.now()
    };
    const attached = await this.readAttached();
    attached[call.id] = attachment;
    await this.writeAttached(attached);
  }

  public async dettach(call: AttachableCall): Promise<void> {
    const attached = await this.readAttached();
    delete attached[call.id];
    await this.writeAttached(attached);
  }

  public async flush(): Promise<void> {
    await this.writeAttached({});
  }

  public async reattachCalls(session: OutboundCallCallProvider): Promise<void> {
    const attached = await this.readAttached();

    await this.dettachExpired();

    for (const [callId, attachment] of Object.entries(attached)) {
      const { destination } = attachment;

      const options = this.buildCallOptions(attachment);

      await session.createOutboundCall(destination, { callId, ...options });
    }
  }

  private buildCallOptions(attachment: Attachment): CreateCallOptions {
    const { audio: audioDirection, video: videoDirection } = attachment.mediaDirections;
    const { audioInputDevice, videoInputDevice } = attachment;
    const receiveAudio = audioDirection.includes('recv');
    const receiveVideo = videoDirection.includes('recv');
    const inputAudioDeviceConstraints = {
      ...{ audio: audioDirection.includes('send') },
      ...this.deviceController.deviceInfoToConstraints(audioInputDevice)
    };
    const inputVideoDeviceConstraints = {
      ...{ video: videoDirection.includes('send') },
      ...this.deviceController.deviceInfoToConstraints(videoInputDevice)
    };
    return {
      receiveAudio,
      receiveVideo,
      inputAudioDeviceConstraints,
      inputVideoDeviceConstraints,
      reattach: true
    };
  }

  private async dettachExpired() {
    const attached = await this.readAttached();

    const expired = Object.entries(attached).filter(([, attachment]) => {
      const now = Date.now();
      const timeout = this.reconnectCallsTimeout;
      return now - attachment.attachedAt > timeout;
    });
    expired.forEach(([callId]) => {
      delete attached[callId];
    });

    if (expired.length > 0) {
      await this.writeAttached(attached);
    }
  }
}
