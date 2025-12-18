import { DependencyContainer } from '../containers/DependencyContainer';
import { PreferencesContainer } from '../containers/PreferencesContainer';
import { getLogger } from '../utils/logger';

import type { ClientSessionManager, CreateCallOptions } from './ClientSessionManager';
import type { MediaDirections } from '../core/interfaces';
import type { WebRTCCallSession } from '../core/model/Call';

const logger = getLogger();

interface Attachment {
  destination: string;
  mediaDirections: MediaDirections;
  audioInputDevice: MediaDeviceInfo | null;
  videoInputDevice: MediaDeviceInfo | null;
  attachedAt: number;
}

export class AttachManager {
  private attachKey = PreferencesContainer.instance.attachedCallsKey;

  private async readAttached(): Promise<Record<string, Attachment>> {
    try {
      return (await DependencyContainer.instance.storage.getItem(this.attachKey)) ?? {};
    } catch (error) {
      logger.warn('[AttachManager] Failed to retrieve attached calls from storage', error);
      return {};
    }
  }

  private async writeAttached(attached: Record<string, Attachment>): Promise<void> {
    try {
      await DependencyContainer.instance.storage.setItem(this.attachKey, attached);
    } catch (error) {
      logger.warn('[AttachManager] Failed to write attached calls to storage', error);
    }
  }

  public async attach(call: WebRTCCallSession): Promise<void> {
    if (!call.destinationURI) {
      logger.warn('[AttachManager] Skip attach for calls with no destination');
      return;
    }
    const attachment = {
      destination: call.destinationURI,
      mediaDirections: call.mediaDirections,
      audioInputDevice: DependencyContainer.instance.deviceController.selectedAudioInputDevice,
      videoInputDevice: DependencyContainer.instance.deviceController.selectedVideoInputDevice,
      attachedAt: Date.now()
    };
    const attached = await this.readAttached();
    attached[call.id] = attachment;
    await this.writeAttached(attached);
  }

  public async dettach(call: WebRTCCallSession): Promise<void> {
    const attached = await this.readAttached();
    delete attached[call.id];
    await this.writeAttached(attached);
  }

  public async flush(): Promise<void> {
    await this.writeAttached({});
  }

  public async reattachCalls(session: ClientSessionManager): Promise<void> {
    const attached = await this.readAttached();

    await this.dettachExpired();

    for (const [callId, attachment] of Object.entries(attached)) {
      const { destination } = attachment;

      const options = buildCallOptions(attachment);

      await session.createOutboundCall(destination, { callId, ...options });
    }
  }

  private async dettachExpired() {
    const attached = await this.readAttached();

    const expired = Object.entries(attached).filter(([, attachment]) => {
      const now = Date.now();
      const timeout = PreferencesContainer.instance.reconnectCallsTimeout;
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
function buildCallOptions(attachment: Attachment): CreateCallOptions {
  const { audio: audioDirection, video: videoDirection } = attachment.mediaDirections;
  const { audioInputDevice, videoInputDevice } = attachment;
  const receiveAudio = audioDirection.includes('recv');
  const receiveVideo = videoDirection.includes('recv');
  const inputAudioDeviceConstraints = {
    ...{ audio: audioDirection.includes('send') },
    ...DependencyContainer.instance.deviceController.deviceInfoToConstraints(audioInputDevice)
  };
  const inputVideoDeviceConstraints = {
    ...{ video: videoDirection.includes('send') },
    ...DependencyContainer.instance.deviceController.deviceInfoToConstraints(videoInputDevice)
  };
  return {
    receiveAudio,
    receiveVideo,
    inputAudioDeviceConstraints,
    inputVideoDeviceConstraints,
    reattach: true
  };
}
