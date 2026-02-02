/**
 * Video quality metrics from inbound RTP streams
 */
export interface VideoQualityMetrics {
  /** Inbound bitrate in bits per second */
  inboundBitrate: number;
  /** Packet loss ratio (0-1) */
  packetLoss: number;
  /** Frames per second */
  fps: number;
  /** Video resolution as "widthxheight" string */
  resolution: string;
  /** Number of video freeze events */
  freezeCount: number;
  /** Jitter in milliseconds */
  jitter: number;
}

/**
 * Audio quality metrics from inbound RTP streams
 */
export interface AudioQualityMetrics {
  /** Inbound bitrate in bits per second */
  inboundBitrate: number;
  /** Packet loss ratio (0-1) */
  packetLoss: number;
  /** Concealment ratio - samples synthesized to replace lost packets (0-1) */
  concealmentRatio: number;
  /** Audio level (0-1 linear scale) */
  audioLevel: number;
}

/**
 * Network quality metrics from candidate pair stats
 */
export interface NetworkQualityMetrics {
  /** Round trip time in milliseconds */
  rtt: number;
  /** Available outgoing bitrate in bits per second */
  availableBitrate: number;
}

/**
 * Complete quality metrics snapshot
 */
export interface QualityMetrics {
  /** Timestamp when metrics were collected */
  timestamp: number;
  /** Video quality metrics */
  video: VideoQualityMetrics;
  /** Audio quality metrics */
  audio: AudioQualityMetrics;
  /** Network quality metrics */
  network: NetworkQualityMetrics;
  /** Overall quality score (1-5 MOS-like scale) */
  score: number;
}

/**
 * Initial/default video quality metrics
 */
export const initialVideoQualityMetrics: VideoQualityMetrics = {
  inboundBitrate: 0,
  packetLoss: 0,
  fps: 0,
  resolution: '',
  freezeCount: 0,
  jitter: 0
};

/**
 * Initial/default audio quality metrics
 */
export const initialAudioQualityMetrics: AudioQualityMetrics = {
  inboundBitrate: 0,
  packetLoss: 0,
  concealmentRatio: 0,
  audioLevel: 0
};

/**
 * Initial/default network quality metrics
 */
export const initialNetworkQualityMetrics: NetworkQualityMetrics = {
  rtt: 0,
  availableBitrate: 0
};

/**
 * Initial/default complete quality metrics
 */
export const initialQualityMetrics: QualityMetrics = {
  timestamp: 0,
  video: { ...initialVideoQualityMetrics },
  audio: { ...initialAudioQualityMetrics },
  network: { ...initialNetworkQualityMetrics },
  score: 0
};
