import { distinctUntilChanged, map, takeUntil } from 'rxjs';

import { Destroyable } from '../behaviors/Destroyable';
import { PreferencesContainer } from '../containers/PreferencesContainer';
import {
  initialAudioQualityMetrics,
  initialNetworkQualityMetrics,
  initialQualityMetrics,
  initialVideoQualityMetrics
} from '../core/types/quality.types';
import { getLogger } from '../utils/logger';

import type {
  AudioQualityMetrics,
  NetworkQualityMetrics,
  QualityMetrics,
  VideoQualityMetrics
} from '../core/types/quality.types';
import type { Observable } from 'rxjs';

const logger = getLogger();

interface PreviousStats {
  timestamp: number;
  videoInbound: {
    bytesReceived: number;
    packetsReceived: number;
    packetsLost: number;
    totalSamplesReceived?: number;
    concealedSamples?: number;
  };
  audioInbound: {
    bytesReceived: number;
    packetsReceived: number;
    packetsLost: number;
    totalSamplesReceived: number;
    concealedSamples: number;
  };
}

const initialPreviousStats: PreviousStats = {
  timestamp: 0,
  videoInbound: {
    bytesReceived: 0,
    packetsReceived: 0,
    packetsLost: 0
  },
  audioInbound: {
    bytesReceived: 0,
    packetsReceived: 0,
    packetsLost: 0,
    totalSamplesReceived: 0,
    concealedSamples: 0
  }
};

export interface QualityMetricsControllerOptions {
  pollingInterval?: number;
}

/**
 * Controller for monitoring WebRTC call quality metrics
 * Polls RTCPeerConnection.getStats() and provides reactive observables for quality metrics
 */
export class QualityMetricsController extends Destroyable {
  private pollingInterval: number;
  private pollingIntervalId: ReturnType<typeof setInterval> | null = null;
  private previousStats: PreviousStats = { ...initialPreviousStats };
  private peerConnection: RTCPeerConnection | null = null;

  private _metrics$ = this.createBehaviorSubject<QualityMetrics>({ ...initialQualityMetrics });
  private _videoMetrics$ = this.createBehaviorSubject<VideoQualityMetrics>({
    ...initialVideoQualityMetrics
  });
  private _audioMetrics$ = this.createBehaviorSubject<AudioQualityMetrics>({
    ...initialAudioQualityMetrics
  });
  private _networkMetrics$ = this.createBehaviorSubject<NetworkQualityMetrics>({
    ...initialNetworkQualityMetrics
  });
  private _score$ = this.createBehaviorSubject<number>(0);

  constructor(options: QualityMetricsControllerOptions = {}) {
    super();
    this.pollingInterval =
      options.pollingInterval ?? PreferencesContainer.instance.qualityMetricsPollingInterval;
  }

  /**
   * Start monitoring quality metrics for a peer connection
   */
  public start(peerConnection: RTCPeerConnection): void {
    if (this.pollingInterval <= 0) {
      logger.debug('[QualityMetrics] Monitoring disabled (polling interval is 0)');
      return;
    }

    this.stop();
    this.peerConnection = peerConnection;
    this.previousStats = { ...initialPreviousStats };

    logger.debug(
      `[QualityMetrics] Starting monitoring with ${this.pollingInterval}ms polling interval`
    );

    this.pollingIntervalId = setInterval(() => {
      this.collectStats().catch((error) => {
        logger.error('[QualityMetrics] Error collecting stats:', error);
      });
    }, this.pollingInterval);
  }

  /**
   * Stop monitoring quality metrics
   */
  public stop(): void {
    if (this.pollingIntervalId !== null) {
      clearInterval(this.pollingIntervalId);
      this.pollingIntervalId = null;
    }
    this.peerConnection = null;
  }

  /**
   * Observable for complete quality metrics
   */
  public get metrics$(): Observable<QualityMetrics> {
    return this._metrics$.asObservable().pipe(takeUntil(this.destroyed$));
  }

  /**
   * Current quality metrics value
   */
  public get metrics(): QualityMetrics {
    return this._metrics$.value;
  }

  /**
   * Observable for overall quality score (1-5 MOS-like scale)
   */
  public get score$(): Observable<number> {
    return this._score$.asObservable().pipe(distinctUntilChanged(), takeUntil(this.destroyed$));
  }

  /**
   * Current quality score
   */
  public get score(): number {
    return this._score$.value;
  }

  /**
   * Video quality metrics namespace
   */
  public get video(): VideoQualityAccessor {
    return {
      inboundBitrate$: this._videoMetrics$.asObservable().pipe(
        map((m) => m.inboundBitrate),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      inboundBitrate: this._videoMetrics$.value.inboundBitrate,

      packetLoss$: this._videoMetrics$.asObservable().pipe(
        map((m) => m.packetLoss),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      packetLoss: this._videoMetrics$.value.packetLoss,

      fps$: this._videoMetrics$.asObservable().pipe(
        map((m) => m.fps),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      fps: this._videoMetrics$.value.fps,

      resolution$: this._videoMetrics$.asObservable().pipe(
        map((m) => m.resolution),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      resolution: this._videoMetrics$.value.resolution,

      freezeCount$: this._videoMetrics$.asObservable().pipe(
        map((m) => m.freezeCount),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      freezeCount: this._videoMetrics$.value.freezeCount,

      jitter$: this._videoMetrics$.asObservable().pipe(
        map((m) => m.jitter),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      jitter: this._videoMetrics$.value.jitter
    };
  }

  /**
   * Audio quality metrics namespace
   */
  public get audio(): AudioQualityAccessor {
    return {
      inboundBitrate$: this._audioMetrics$.asObservable().pipe(
        map((m) => m.inboundBitrate),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      inboundBitrate: this._audioMetrics$.value.inboundBitrate,

      packetLoss$: this._audioMetrics$.asObservable().pipe(
        map((m) => m.packetLoss),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      packetLoss: this._audioMetrics$.value.packetLoss,

      concealmentRatio$: this._audioMetrics$.asObservable().pipe(
        map((m) => m.concealmentRatio),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      concealmentRatio: this._audioMetrics$.value.concealmentRatio,

      audioLevel$: this._audioMetrics$.asObservable().pipe(
        map((m) => m.audioLevel),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      audioLevel: this._audioMetrics$.value.audioLevel
    };
  }

  /**
   * Network quality metrics namespace
   */
  public get network(): NetworkQualityAccessor {
    return {
      rtt$: this._networkMetrics$.asObservable().pipe(
        map((m) => m.rtt),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      rtt: this._networkMetrics$.value.rtt,

      availableBitrate$: this._networkMetrics$.asObservable().pipe(
        map((m) => m.availableBitrate),
        distinctUntilChanged(),
        takeUntil(this.destroyed$)
      ),
      availableBitrate: this._networkMetrics$.value.availableBitrate
    };
  }

  public destroy(): void {
    this.stop();
    super.destroy();
  }

  private async collectStats(): Promise<void> {
    if (!this.peerConnection) {
      return;
    }

    try {
      const stats = await this.peerConnection.getStats();
      const now = Date.now();
      const timeDelta = (now - this.previousStats.timestamp) / 1000;

      if (timeDelta <= 0 || this.previousStats.timestamp === 0) {
        this.updatePreviousStats(stats, now);
        return;
      }

      const videoMetrics = this.extractVideoMetrics(stats, timeDelta);
      const audioMetrics = this.extractAudioMetrics(stats, timeDelta);
      const networkMetrics = this.extractNetworkMetrics(stats);
      const score = this.calculateScore(videoMetrics, audioMetrics, networkMetrics);

      const metrics: QualityMetrics = {
        timestamp: now,
        video: videoMetrics,
        audio: audioMetrics,
        network: networkMetrics,
        score
      };

      this._videoMetrics$.next(videoMetrics);
      this._audioMetrics$.next(audioMetrics);
      this._networkMetrics$.next(networkMetrics);
      this._score$.next(score);
      this._metrics$.next(metrics);

      this.updatePreviousStats(stats, now);
    } catch (error) {
      logger.error('[QualityMetrics] Error collecting stats:', error);
    }
  }

  private extractVideoMetrics(stats: RTCStatsReport, timeDelta: number): VideoQualityMetrics {
    const metrics: VideoQualityMetrics = { ...initialVideoQualityMetrics };

    stats.forEach((report) => {
      if (report.type === 'inbound-rtp' && report.kind === 'video') {
        const prev = this.previousStats.videoInbound;
        const deltaBytes = (report.bytesReceived ?? 0) - prev.bytesReceived;
        const deltaPacketsReceived = (report.packetsReceived ?? 0) - prev.packetsReceived;
        const deltaPacketsLost = (report.packetsLost ?? 0) - prev.packetsLost;
        const totalPackets = deltaPacketsReceived + deltaPacketsLost;

        metrics.inboundBitrate = timeDelta > 0 ? (deltaBytes * 8) / timeDelta : 0;
        metrics.packetLoss = totalPackets > 0 ? deltaPacketsLost / totalPackets : 0;
        metrics.fps = report.framesPerSecond ?? 0;
        metrics.resolution =
          report.frameWidth && report.frameHeight
            ? `${report.frameWidth}x${report.frameHeight}`
            : '';
        metrics.freezeCount = report.freezeCount ?? 0;
        metrics.jitter = (report.jitter ?? 0) * 1000;
      }
    });

    return metrics;
  }

  private extractAudioMetrics(stats: RTCStatsReport, timeDelta: number): AudioQualityMetrics {
    const metrics: AudioQualityMetrics = { ...initialAudioQualityMetrics };

    stats.forEach((report) => {
      if (report.type === 'inbound-rtp' && report.kind === 'audio') {
        const prev = this.previousStats.audioInbound;
        const deltaBytes = (report.bytesReceived ?? 0) - prev.bytesReceived;
        const deltaPacketsReceived = (report.packetsReceived ?? 0) - prev.packetsReceived;
        const deltaPacketsLost = (report.packetsLost ?? 0) - prev.packetsLost;
        const totalPackets = deltaPacketsReceived + deltaPacketsLost;

        metrics.inboundBitrate = timeDelta > 0 ? (deltaBytes * 8) / timeDelta : 0;
        metrics.packetLoss = totalPackets > 0 ? deltaPacketsLost / totalPackets : 0;
        metrics.audioLevel = report.audioLevel ?? 0;

        const totalSamples = report.totalSamplesReceived ?? 0;
        const concealedSamples = report.concealedSamples ?? 0;
        metrics.concealmentRatio = totalSamples > 0 ? concealedSamples / totalSamples : 0;
      }
    });

    return metrics;
  }

  private extractNetworkMetrics(stats: RTCStatsReport): NetworkQualityMetrics {
    const metrics: NetworkQualityMetrics = { ...initialNetworkQualityMetrics };

    stats.forEach((report) => {
      if (report.type === 'candidate-pair' && report.state === 'succeeded') {
        metrics.rtt = (report.currentRoundTripTime ?? 0) * 1000;
        metrics.availableBitrate = report.availableOutgoingBitrate ?? 0;
      }
    });

    return metrics;
  }

  private updatePreviousStats(stats: RTCStatsReport, timestamp: number): void {
    stats.forEach((report) => {
      if (report.type === 'inbound-rtp' && report.kind === 'video') {
        this.previousStats.videoInbound = {
          bytesReceived: report.bytesReceived ?? 0,
          packetsReceived: report.packetsReceived ?? 0,
          packetsLost: report.packetsLost ?? 0
        };
      }
      if (report.type === 'inbound-rtp' && report.kind === 'audio') {
        this.previousStats.audioInbound = {
          bytesReceived: report.bytesReceived ?? 0,
          packetsReceived: report.packetsReceived ?? 0,
          packetsLost: report.packetsLost ?? 0,
          totalSamplesReceived: report.totalSamplesReceived ?? 0,
          concealedSamples: report.concealedSamples ?? 0
        };
      }
    });
    this.previousStats.timestamp = timestamp;
  }

  private calculateScore(
    video: VideoQualityMetrics,
    audio: AudioQualityMetrics,
    network: NetworkQualityMetrics
  ): number {
    // Combined packet loss from video and audio
    const avgPacketLoss = (video.packetLoss + audio.packetLoss) / 2;

    // Score components (0-1 scale, 1 is best)
    const packetLossScore = Math.max(0, 1 - avgPacketLoss / 0.05);
    const rttScore = Math.max(0, 1 - network.rtt / 500);
    const jitterScore = Math.max(0, 1 - video.jitter / 100);

    // Weighted composite score
    const composite = packetLossScore * 0.4 + rttScore * 0.3 + jitterScore * 0.3;

    // Map to 1-5 MOS-like scale (1 is bad, 5 is excellent)
    // Score of 0 composite = 1, Score of 1 composite = 4.5
    return Math.round((1 + composite * 3.5) * 10) / 10;
  }
}

/**
 * Accessor interface for video quality metrics
 */
export interface VideoQualityAccessor {
  readonly inboundBitrate$: Observable<number>;
  readonly inboundBitrate: number;
  readonly packetLoss$: Observable<number>;
  readonly packetLoss: number;
  readonly fps$: Observable<number>;
  readonly fps: number;
  readonly resolution$: Observable<string>;
  readonly resolution: string;
  readonly freezeCount$: Observable<number>;
  readonly freezeCount: number;
  readonly jitter$: Observable<number>;
  readonly jitter: number;
}

/**
 * Accessor interface for audio quality metrics
 */
export interface AudioQualityAccessor {
  readonly inboundBitrate$: Observable<number>;
  readonly inboundBitrate: number;
  readonly packetLoss$: Observable<number>;
  readonly packetLoss: number;
  readonly concealmentRatio$: Observable<number>;
  readonly concealmentRatio: number;
  readonly audioLevel$: Observable<number>;
  readonly audioLevel: number;
}

/**
 * Accessor interface for network quality metrics
 */
export interface NetworkQualityAccessor {
  readonly rtt$: Observable<number>;
  readonly rtt: number;
  readonly availableBitrate$: Observable<number>;
  readonly availableBitrate: number;
}
