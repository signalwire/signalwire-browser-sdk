/**
 * SDPHelper - Utility functions for SDP (Session Description Protocol) parsing and validation.
 *
 * This module provides helper functions to analyze and validate SDP content,
 * particularly for ICE candidate validation in WebRTC connections.
 */

/**
 * Validates that an SDP string has at least one non-host ICE candidate
 * for each media section (m= line).
 *
 * Non-host candidates (srflx, prflx, relay) indicate that the SDP has
 * gathered candidates that can be used for connectivity through NAT
 * traversal mechanisms.
 *
 * @param sdp - The SDP string to validate
 * @returns true if the SDP is valid (has non-host candidates for all media sections,
 *          or has no media sections), false otherwise
 *
 * @example
 * ```typescript
 * const sdp = `v=0
 * m=audio 9 UDP/TLS/RTP/SAVPF 111
 * a=candidate:1 1 UDP 1694498815 203.0.113.1 50001 typ srflx
 * m=video 9 UDP/TLS/RTP/SAVPF 96
 * a=candidate:2 1 UDP 1694498815 203.0.113.1 50002 typ relay`;
 *
 * isValidLocalDescription(sdp); // returns true
 * ```
 */
export function isValidLocalDescription(sdp: string): boolean {
  if (!sdp) {
    return false;
  }

  // Parse SDP to find media sections (m= lines)
  const lines = sdp.split('\r\n');
  const mediaSectionsValidCandidates: number[] = [];
  let currentSection = -1;

  for (const line of lines) {
    if (line.startsWith('m=')) {
      // New media section
      currentSection += 1;
      mediaSectionsValidCandidates[currentSection] = 0;
    } else if (line.startsWith('a=candidate:')) {
      const typeMatch = /\styp\s+(host|srflx|prflx|relay)/.exec(line);
      if (typeMatch && typeMatch[1] !== 'host') {
        // count only non-host candidates
        mediaSectionsValidCandidates[currentSection] += 1;
      }
    }
  }

  return (
    !mediaSectionsValidCandidates.length ||
    // Check if localDescription has at least one non-host candidate for each media section.
    mediaSectionsValidCandidates.every((count) => count > 0)
  );
}
