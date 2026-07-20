/**
 * ByteTrack-inspired Multi-Object Tracker
 * Tracks objects across frames using Intersection over Union (IoU) matching.
 * Prevents duplicate counts by assigning stable Track IDs.
 */

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  classId?: number;
  className?: string;
}

export interface TrackedObject extends BoundingBox {
  trackId: number;
  framesSinceLastSeen: number;
  state: "detecting" | "confirmed"; // Yellow vs Green
  firstSeenFrame: number;
  lastSeenFrame: number;
}

export interface TrackingResult {
  trackId: number;
  bbox: BoundingBox;
  state: "detecting" | "confirmed";
  isNewTrack: boolean;
}

/**
 * Calculate Intersection over Union (IoU) between two bounding boxes.
 * Returns a value between 0 and 1, where 1 is perfect overlap.
 */
function calculateIoU(box1: BoundingBox, box2: BoundingBox): number {
  const x1_min = box1.x;
  const y1_min = box1.y;
  const x1_max = box1.x + box1.width;
  const y1_max = box1.y + box1.height;

  const x2_min = box2.x;
  const y2_min = box2.y;
  const x2_max = box2.x + box2.width;
  const y2_max = box2.y + box2.height;

  // Calculate intersection area
  const intersect_x_min = Math.max(x1_min, x2_min);
  const intersect_y_min = Math.max(y1_min, y2_min);
  const intersect_x_max = Math.min(x1_max, x2_max);
  const intersect_y_max = Math.min(y1_max, y2_max);

  if (intersect_x_max < intersect_x_min || intersect_y_max < intersect_y_min) {
    return 0;
  }

  const intersect_area =
    (intersect_x_max - intersect_x_min) * (intersect_y_max - intersect_y_min);

  // Calculate union area
  const box1_area = box1.width * box1.height;
  const box2_area = box2.width * box2.height;
  const union_area = box1_area + box2_area - intersect_area;

  return intersect_area / union_area;
}

/**
 * ByteTrack: Multi-Object Tracker
 * Maintains track history and assigns stable IDs across frames.
 */
export class ByteTrack {
  private tracks: Map<number, TrackedObject> = new Map();
  private nextTrackId = 1;
  private frameCount = 0;
  private maxFramesWithoutDetection = 30; // ~1 second at 30fps
  private minFramesForConfirmation = 2; // Confirm after 2 consecutive frames
  private iouThreshold = 0.3; // IoU threshold for matching
  private confidenceThreshold = 0.5;

  /**
   * Update tracker with new detections from current frame.
   * Returns list of tracked objects with their states.
   */
  update(detections: BoundingBox[]): TrackingResult[] {
    this.frameCount++;

    // Filter detections by confidence
    const validDetections = detections.filter(
      (d) => d.confidence >= this.confidenceThreshold
    );

    // Match detections to existing tracks
    const matchedTracks = new Set<number>();
    const unmatchedDetections: BoundingBox[] = [];
    const results: TrackingResult[] = [];

    // Try to match each detection to an existing track
    for (const detection of validDetections) {
      let bestTrackId: number | null = null;
      let bestIoU = this.iouThreshold;

      // Find best matching track
      for (const [trackId, track] of Array.from(this.tracks.entries())) {
        if (matchedTracks.has(trackId)) continue;

        const iou = calculateIoU(detection, track);
        if (iou > bestIoU) {
          bestIoU = iou;
          bestTrackId = trackId;
        }
      }

      if (bestTrackId !== null) {
        // Update existing track
        const track = this.tracks.get(bestTrackId)!;
        track.x = detection.x;
        track.y = detection.y;
        track.width = detection.width;
        track.height = detection.height;
        track.confidence = detection.confidence;
        track.framesSinceLastSeen = 0;
        track.lastSeenFrame = this.frameCount;

        // Promote to confirmed after min frames
        if (
          track.state === "detecting" &&
          this.frameCount - track.firstSeenFrame >= this.minFramesForConfirmation
        ) {
          track.state = "confirmed";
        }

        matchedTracks.add(bestTrackId);
        results.push({
          trackId: bestTrackId,
          bbox: detection,
          state: track.state,
          isNewTrack: false,
        });
      } else {
        // Unmatched detection - will create new track
        unmatchedDetections.push(detection);
      }
    }

    // Create new tracks for unmatched detections
    for (const detection of unmatchedDetections) {
      const trackId = this.nextTrackId++;
      const track: TrackedObject = {
        ...detection,
        trackId,
        framesSinceLastSeen: 0,
        state: "detecting",
        firstSeenFrame: this.frameCount,
        lastSeenFrame: this.frameCount,
      };
      this.tracks.set(trackId, track);
      results.push({
        trackId,
        bbox: detection,
        state: "detecting",
        isNewTrack: true,
      });
    }

    // Update tracks that weren't matched (increment frames since last seen)
    for (const [trackId, track] of Array.from(this.tracks.entries())) {
      if (!matchedTracks.has(trackId)) {
        track.framesSinceLastSeen++;

        // Remove old tracks
        if (track.framesSinceLastSeen > this.maxFramesWithoutDetection) {
          this.tracks.delete(trackId);
        }
      }
    }

    return results;
  }

  /**
   * Get all active tracks.
   */
  getActiveTracks(): TrackedObject[] {
    return Array.from(this.tracks.values());
  }

  /**
   * Get confirmed tracks only (green boxes).
   */
  getConfirmedTracks(): TrackedObject[] {
    return Array.from(this.tracks.values()).filter(
      (t) => t.state === "confirmed"
    );
  }

  /**
   * Get detecting tracks only (yellow boxes).
   */
  getDetectingTracks(): TrackedObject[] {
    return Array.from(this.tracks.values()).filter(
      (t) => t.state === "detecting"
    );
  }

  /**
   * Reset tracker (for new session).
   */
  reset(): void {
    this.tracks.clear();
    this.nextTrackId = 1;
    this.frameCount = 0;
  }

  /**
   * Get current frame count.
   */
  getFrameCount(): number {
    return this.frameCount;
  }

  /**
   * Configure tracker parameters.
   */
  configure(options: {
    maxFramesWithoutDetection?: number;
    minFramesForConfirmation?: number;
    iouThreshold?: number;
    confidenceThreshold?: number;
  }): void {
    if (options.maxFramesWithoutDetection !== undefined) {
      this.maxFramesWithoutDetection = options.maxFramesWithoutDetection;
    }
    if (options.minFramesForConfirmation !== undefined) {
      this.minFramesForConfirmation = options.minFramesForConfirmation;
    }
    if (options.iouThreshold !== undefined) {
      this.iouThreshold = options.iouThreshold;
    }
    if (options.confidenceThreshold !== undefined) {
      this.confidenceThreshold = options.confidenceThreshold;
    }
  }
}

/**
 * Create a new ByteTrack instance.
 */
export function createByteTrack(): ByteTrack {
  return new ByteTrack();
}
