import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { QualityMetricsController } from './QualityMetricsController';

function createMockStatsReport(overrides: Partial<{
  videoInbound: Partial<{
    bytesReceived: number;
    packetsReceived: number;
    packetsLost: number;
    framesPerSecond: number;
    frameWidth: number;
    frameHeight: number;
    freezeCount: number;
    jitter: number;
  }>;
  audioInbound: Partial<{
    bytesReceived: number;
    packetsReceived: number;
    packetsLost: number;
    audioLevel: number;
    totalSamplesReceived: number;
    concealedSamples: number;
  }>;
  candidatePair: Partial<{
    state: string;
    currentRoundTripTime: number;
    availableOutgoingBitrate: number;
  }>;
}> = {}): RTCStatsReport {
  const statsMap = new Map<string, unknown>();

  const videoInbound = {
    type: 'inbound-rtp',
    kind: 'video',
    id: 'video-inbound-1',
    bytesReceived: overrides.videoInbound?.bytesReceived ?? 0,
    packetsReceived: overrides.videoInbound?.packetsReceived ?? 0,
    packetsLost: overrides.videoInbound?.packetsLost ?? 0,
    framesPerSecond: overrides.videoInbound?.framesPerSecond ?? 0,
    frameWidth: overrides.videoInbound?.frameWidth ?? 0,
    frameHeight: overrides.videoInbound?.frameHeight ?? 0,
    freezeCount: overrides.videoInbound?.freezeCount ?? 0,
    jitter: overrides.videoInbound?.jitter ?? 0
  };

  const audioInbound = {
    type: 'inbound-rtp',
    kind: 'audio',
    id: 'audio-inbound-1',
    bytesReceived: overrides.audioInbound?.bytesReceived ?? 0,
    packetsReceived: overrides.audioInbound?.packetsReceived ?? 0,
    packetsLost: overrides.audioInbound?.packetsLost ?? 0,
    audioLevel: overrides.audioInbound?.audioLevel ?? 0,
    totalSamplesReceived: overrides.audioInbound?.totalSamplesReceived ?? 0,
    concealedSamples: overrides.audioInbound?.concealedSamples ?? 0
  };

  const candidatePair = {
    type: 'candidate-pair',
    id: 'candidate-pair-1',
    state: overrides.candidatePair?.state ?? 'succeeded',
    currentRoundTripTime: overrides.candidatePair?.currentRoundTripTime ?? 0,
    availableOutgoingBitrate: overrides.candidatePair?.availableOutgoingBitrate ?? 0
  };

  statsMap.set('video-inbound-1', videoInbound);
  statsMap.set('audio-inbound-1', audioInbound);
  statsMap.set('candidate-pair-1', candidatePair);

  return statsMap as unknown as RTCStatsReport;
}

function createMockPeerConnection(getStats: () => Promise<RTCStatsReport>): RTCPeerConnection {
  return {
    getStats: vi.fn(getStats)
  } as unknown as RTCPeerConnection;
}

describe('[QualityMetricsController]', () => {
  let controller: QualityMetricsController;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    controller?.destroy();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('initialization', () => {
    it('should initialize with default metrics', () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      expect(controller.metrics.timestamp).toBe(0);
      expect(controller.score).toBe(0);
      expect(controller.video.inboundBitrate).toBe(0);
      expect(controller.audio.packetLoss).toBe(0);
      expect(controller.network.rtt).toBe(0);
    });

    it('should respect custom polling interval', () => {
      controller = new QualityMetricsController({ pollingInterval: 5000 });
      const mockPc = createMockPeerConnection(() =>
        Promise.resolve(createMockStatsReport())
      );

      controller.start(mockPc);
      vi.advanceTimersByTime(5000);

      expect(mockPc.getStats).toHaveBeenCalledTimes(1);
    });
  });

  describe('start/stop monitoring', () => {
    it('should not start monitoring when polling interval is 0', () => {
      controller = new QualityMetricsController({ pollingInterval: 0 });
      const mockPc = createMockPeerConnection(() =>
        Promise.resolve(createMockStatsReport())
      );

      controller.start(mockPc);
      vi.advanceTimersByTime(10000);

      expect(mockPc.getStats).not.toHaveBeenCalled();
    });

    it('should stop monitoring when stop is called', () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });
      const mockPc = createMockPeerConnection(() =>
        Promise.resolve(createMockStatsReport())
      );

      controller.start(mockPc);
      vi.advanceTimersByTime(1000);
      expect(mockPc.getStats).toHaveBeenCalledTimes(1);

      controller.stop();
      vi.advanceTimersByTime(3000);
      expect(mockPc.getStats).toHaveBeenCalledTimes(1);
    });

    it('should stop monitoring when destroyed', () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });
      const mockPc = createMockPeerConnection(() =>
        Promise.resolve(createMockStatsReport())
      );

      controller.start(mockPc);
      vi.advanceTimersByTime(1000);
      expect(mockPc.getStats).toHaveBeenCalledTimes(1);

      controller.destroy();
      vi.advanceTimersByTime(3000);
      expect(mockPc.getStats).toHaveBeenCalledTimes(1);
    });
  });

  describe('video metrics extraction', () => {
    it('should extract video bitrate from stats delta', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { bytesReceived: 0, packetsReceived: 0 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: { bytesReceived: 125000, packetsReceived: 100 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.video.inboundBitrate).toBe(1000000);
    });

    it('should extract video packet loss ratio', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { packetsReceived: 0, packetsLost: 0 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: { packetsReceived: 95, packetsLost: 5 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.video.packetLoss).toBe(0.05);
    });

    it('should extract fps and resolution', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { framesPerSecond: 30, frameWidth: 1920, frameHeight: 1080 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: {
            framesPerSecond: 30,
            frameWidth: 1920,
            frameHeight: 1080,
            bytesReceived: 1000
          }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.video.fps).toBe(30);
      expect(controller.video.resolution).toBe('1920x1080');
    });

    it('should extract freeze count and jitter', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { freezeCount: 2, jitter: 0.015 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: { freezeCount: 2, jitter: 0.015, bytesReceived: 1000 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.video.freezeCount).toBe(2);
      expect(controller.video.jitter).toBe(15);
    });
  });

  describe('audio metrics extraction', () => {
    it('should extract audio bitrate from stats delta', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            audioInbound: { bytesReceived: 0, packetsReceived: 0 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          audioInbound: { bytesReceived: 6250, packetsReceived: 50 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.audio.inboundBitrate).toBe(50000);
    });

    it('should extract audio level', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            audioInbound: { audioLevel: 0.75 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          audioInbound: { audioLevel: 0.75, bytesReceived: 1000 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.audio.audioLevel).toBe(0.75);
    });

    it('should extract concealment ratio', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            audioInbound: { totalSamplesReceived: 0, concealedSamples: 0 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          audioInbound: {
            totalSamplesReceived: 48000,
            concealedSamples: 480,
            bytesReceived: 1000
          }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.audio.concealmentRatio).toBe(0.01);
    });
  });

  describe('network metrics extraction', () => {
    it('should extract RTT from candidate pair', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            candidatePair: { currentRoundTripTime: 0.05, state: 'succeeded' }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          candidatePair: { currentRoundTripTime: 0.05, state: 'succeeded' },
          videoInbound: { bytesReceived: 1000 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.network.rtt).toBe(50);
    });

    it('should extract available bitrate', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            candidatePair: { availableOutgoingBitrate: 2500000, state: 'succeeded' }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          candidatePair: { availableOutgoingBitrate: 2500000, state: 'succeeded' },
          videoInbound: { bytesReceived: 1000 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.network.availableBitrate).toBe(2500000);
    });

    it('should ignore candidate pairs with non-succeeded state', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            candidatePair: { currentRoundTripTime: 0.1, state: 'in-progress' }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          candidatePair: { currentRoundTripTime: 0.1, state: 'in-progress' },
          videoInbound: { bytesReceived: 1000 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.network.rtt).toBe(0);
    });
  });

  describe('quality score calculation', () => {
    it('should calculate high score for excellent conditions', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { packetsReceived: 0, packetsLost: 0, jitter: 0 },
            audioInbound: { packetsReceived: 0, packetsLost: 0 },
            candidatePair: { currentRoundTripTime: 0, state: 'succeeded' }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: {
            packetsReceived: 1000,
            packetsLost: 0,
            jitter: 0.005,
            bytesReceived: 100000
          },
          audioInbound: {
            packetsReceived: 500,
            packetsLost: 0,
            bytesReceived: 5000
          },
          candidatePair: { currentRoundTripTime: 0.03, state: 'succeeded' }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.score).toBeGreaterThanOrEqual(4);
    });

    it('should calculate low score for poor conditions', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { packetsReceived: 0, packetsLost: 0, jitter: 0 },
            audioInbound: { packetsReceived: 0, packetsLost: 0 },
            candidatePair: { currentRoundTripTime: 0, state: 'succeeded' }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: {
            packetsReceived: 900,
            packetsLost: 100,
            jitter: 0.1,
            bytesReceived: 10000
          },
          audioInbound: {
            packetsReceived: 450,
            packetsLost: 50,
            bytesReceived: 1000
          },
          candidatePair: { currentRoundTripTime: 0.4, state: 'succeeded' }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(controller.score).toBeLessThanOrEqual(2.5);
    });
  });

  describe('observable emissions', () => {
    it('should emit metrics through observables', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      const metricsEmissions: number[] = [];
      const scoreEmissions: number[] = [];

      controller.metrics$.subscribe((m) => metricsEmissions.push(m.timestamp));
      controller.score$.subscribe((s) => scoreEmissions.push(s));

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({}));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: { bytesReceived: 100000, packetsReceived: 100 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(metricsEmissions.length).toBeGreaterThan(0);
      expect(scoreEmissions.length).toBeGreaterThan(0);
    });

    it('should emit video metrics through namespace observable', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      const fpsEmissions: number[] = [];
      controller.video.fps$.subscribe((fps) => fpsEmissions.push(fps));

      let callCount = 0;
      const mockPc = createMockPeerConnection(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve(createMockStatsReport({
            videoInbound: { framesPerSecond: 0 }
          }));
        }
        return Promise.resolve(createMockStatsReport({
          videoInbound: { framesPerSecond: 30, bytesReceived: 1000 }
        }));
      });

      controller.start(mockPc);

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      vi.advanceTimersByTime(1000);
      await Promise.resolve();

      expect(fpsEmissions).toContain(30);
    });

    it('should complete observables on destroy', async () => {
      controller = new QualityMetricsController({ pollingInterval: 1000 });

      let completed = false;
      controller.metrics$.subscribe({
        complete: () => {
          completed = true;
        }
      });

      controller.destroy();

      expect(completed).toBe(true);
    });
  });
});
