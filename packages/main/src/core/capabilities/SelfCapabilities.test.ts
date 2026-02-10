import { describe, it, expect, beforeEach } from 'vitest';
import { firstValueFrom } from 'rxjs';

import { SelfCapabilities } from './SelfCapabilities';
import { DEFAULT_CALL_CAPABILITIES, DEFAULT_MEMBER_CAPABILITIES, DEFAULT_ON_OFF } from './types';

describe('SelfCapabilities', () => {
  let capabilities: SelfCapabilities;

  beforeEach(() => {
    capabilities = new SelfCapabilities();
  });

  describe('initial state', () => {
    it('should start with default capabilities', () => {
      expect(capabilities.state).toEqual(DEFAULT_CALL_CAPABILITIES);
    });

    it('should emit default state on state$', async () => {
      const state = await firstValueFrom(capabilities.state$);
      expect(state).toEqual(DEFAULT_CALL_CAPABILITIES);
    });
  });

  describe('updateFromRaw', () => {
    it('should update state from raw capabilities', () => {
      capabilities.updateFromRaw(['self', 'end', 'device']);

      expect(capabilities.end).toBe(true);
      expect(capabilities.device).toBe(true);
      expect(capabilities.self.muteAudio.on).toBe(true);
      expect(capabilities.self.muteAudio.off).toBe(true);
    });

    it('should completely replace state on subsequent updates', () => {
      // First update with many capabilities
      capabilities.updateFromRaw(['self', 'member', 'end', 'device', 'screenshare', 'lock']);
      expect(capabilities.end).toBe(true);
      expect(capabilities.device).toBe(true);
      expect(capabilities.screenshare).toBe(true);
      expect(capabilities.lock.on).toBe(true);

      // Second update with fewer capabilities
      capabilities.updateFromRaw(['device']);
      expect(capabilities.end).toBe(false);
      expect(capabilities.device).toBe(true);
      expect(capabilities.screenshare).toBe(false);
      expect(capabilities.lock).toEqual(DEFAULT_ON_OFF);
      expect(capabilities.self).toEqual(DEFAULT_MEMBER_CAPABILITIES);
      expect(capabilities.member).toEqual(DEFAULT_MEMBER_CAPABILITIES);
    });

    it('should reset to defaults on empty capabilities', () => {
      capabilities.updateFromRaw(['self', 'end']);
      expect(capabilities.end).toBe(true);

      capabilities.updateFromRaw([]);
      expect(capabilities.state).toEqual(DEFAULT_CALL_CAPABILITIES);
    });
  });

  describe('call-level capability getters', () => {
    beforeEach(() => {
      capabilities.updateFromRaw([
        'end',
        'device',
        'screenshare',
        'layout',
        'digit',
        'vmuted',
        'lock'
      ]);
    });

    it('should return end capability', () => {
      expect(capabilities.end).toBe(true);
    });

    it('should return device capability', () => {
      expect(capabilities.device).toBe(true);
    });

    it('should return screenshare capability', () => {
      expect(capabilities.screenshare).toBe(true);
    });

    it('should return setLayout capability', () => {
      expect(capabilities.setLayout).toBe(true);
    });

    it('should return sendDigit capability', () => {
      expect(capabilities.sendDigit).toBe(true);
    });

    it('should return vmutedHide capability', () => {
      expect(capabilities.vmutedHide.on).toBe(true);
      expect(capabilities.vmutedHide.off).toBe(true);
    });

    it('should return lock capability', () => {
      expect(capabilities.lock.on).toBe(true);
      expect(capabilities.lock.off).toBe(true);
    });
  });

  describe('self member capability getters', () => {
    beforeEach(() => {
      capabilities.updateFromRaw(['self']);
    });

    it('should return self member capabilities', () => {
      expect(capabilities.self.muteAudio.on).toBe(true);
      expect(capabilities.self.muteAudio.off).toBe(true);
    });

    it('should return selfMuteAudio', () => {
      expect(capabilities.selfMuteAudio.on).toBe(true);
      expect(capabilities.selfMuteAudio.off).toBe(true);
    });

    it('should return selfMuteVideo', () => {
      expect(capabilities.selfMuteVideo.on).toBe(true);
      expect(capabilities.selfMuteVideo.off).toBe(true);
    });

    it('should return selfDeaf', () => {
      expect(capabilities.selfDeaf.on).toBe(true);
      expect(capabilities.selfDeaf.off).toBe(true);
    });

    it('should return selfRaisehand', () => {
      expect(capabilities.selfRaisehand.on).toBe(true);
      expect(capabilities.selfRaisehand.off).toBe(true);
    });

    it('should return selfMicrophoneVolume', () => {
      expect(capabilities.selfMicrophoneVolume).toBe(true);
    });

    it('should return selfMicrophoneSensitivity', () => {
      expect(capabilities.selfMicrophoneSensitivity).toBe(true);
    });

    it('should return selfSpeakerVolume', () => {
      expect(capabilities.selfSpeakerVolume).toBe(true);
    });

    it('should return selfPosition', () => {
      expect(capabilities.selfPosition).toBe(true);
    });

    it('should return selfMeta', () => {
      expect(capabilities.selfMeta).toBe(true);
    });

    it('should return selfRemove', () => {
      expect(capabilities.selfRemove).toBe(true);
    });

    it('should return selfAudioFlags', () => {
      expect(capabilities.selfAudioFlags).toBe(true);
    });
  });

  describe('member capability getters', () => {
    beforeEach(() => {
      capabilities.updateFromRaw(['member']);
    });

    it('should return member capabilities', () => {
      expect(capabilities.member.muteAudio.on).toBe(true);
      expect(capabilities.member.muteAudio.off).toBe(true);
    });

    it('should return memberMuteAudio', () => {
      expect(capabilities.memberMuteAudio.on).toBe(true);
      expect(capabilities.memberMuteAudio.off).toBe(true);
    });

    it('should return memberMuteVideo', () => {
      expect(capabilities.memberMuteVideo.on).toBe(true);
      expect(capabilities.memberMuteVideo.off).toBe(true);
    });

    it('should return memberDeaf', () => {
      expect(capabilities.memberDeaf.on).toBe(true);
      expect(capabilities.memberDeaf.off).toBe(true);
    });

    it('should return memberRaisehand', () => {
      expect(capabilities.memberRaisehand.on).toBe(true);
      expect(capabilities.memberRaisehand.off).toBe(true);
    });

    it('should return memberMicrophoneVolume', () => {
      expect(capabilities.memberMicrophoneVolume).toBe(true);
    });

    it('should return memberMicrophoneSensitivity', () => {
      expect(capabilities.memberMicrophoneSensitivity).toBe(true);
    });

    it('should return memberSpeakerVolume', () => {
      expect(capabilities.memberSpeakerVolume).toBe(true);
    });

    it('should return memberPosition', () => {
      expect(capabilities.memberPosition).toBe(true);
    });

    it('should return memberMeta', () => {
      expect(capabilities.memberMeta).toBe(true);
    });

    it('should return memberRemove', () => {
      expect(capabilities.memberRemove).toBe(true);
    });

    it('should return memberAudioFlags', () => {
      expect(capabilities.memberAudioFlags).toBe(true);
    });
  });

  describe('observable emissions', () => {
    it('should emit on end$ when capability changes', async () => {
      const values: boolean[] = [];
      const subscription = capabilities.end$.subscribe((value) => values.push(value));

      capabilities.updateFromRaw(['end']);
      capabilities.updateFromRaw([]);
      capabilities.updateFromRaw(['end']);

      expect(values).toEqual([false, true, false, true]);
      subscription.unsubscribe();
    });

    it('should emit on self$ when self capability changes', async () => {
      const values: boolean[] = [];
      const subscription = capabilities.selfMuteAudio$.subscribe((value) => values.push(value.on));

      capabilities.updateFromRaw(['self.mute.audio.on']);
      capabilities.updateFromRaw(['self.mute.audio']);

      expect(values).toEqual([false, true, true]);
      subscription.unsubscribe();
    });

    it('should use distinctUntilChanged to avoid duplicate emissions', async () => {
      const values: boolean[] = [];
      const subscription = capabilities.end$.subscribe((value) => values.push(value));

      // Same capabilities, should not emit duplicate
      capabilities.updateFromRaw(['end', 'device']);
      capabilities.updateFromRaw(['end', 'screenshare']); // Different but end is still true

      // end should still be true, only 1 emission after initial
      expect(values).toEqual([false, true]);
      subscription.unsubscribe();
    });
  });

  describe('destroy', () => {
    it('should complete all observables on destroy', () => {
      let completed = false;
      capabilities.state$.subscribe({
        complete: () => {
          completed = true;
        }
      });

      capabilities.destroy();
      expect(completed).toBe(true);
    });

    it('should complete end$ on destroy', () => {
      let completed = false;
      capabilities.end$.subscribe({
        complete: () => {
          completed = true;
        }
      });

      capabilities.destroy();
      expect(completed).toBe(true);
    });
  });
});
