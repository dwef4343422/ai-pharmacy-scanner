// ByteTrack: Multi-Object Tracker with Configurable Thresholds (Two-stage IoU association)

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface Detection {
  box_2d: [number, number, number, number]; // ymin, xmin, ymax, xmax (0-1000)
  label: string;
  company: string;
  barcode?: string;
  confidence: number;
}

export interface TrackedObject {
  id: number;
  box: BoundingBox;
  label: string;
  company: string;
  barcode?: string;
  confidence: number;
  qty: number;
  framesTracked: number; // How long it has been tracked (stability)
  missedFrames: number;  // How long it has been missing
  status: 'detecting' | 'confirmed';
}

export interface TrackerConfig {
  highThresh?: number;      // High confidence threshold (default: 0.6)
  lowThresh?: number;       // Low confidence threshold (default: 0.1)
  matchThresh?: number;     // IoU threshold for matching (default: 0.3)
  maxMissedFrames?: number; // Max frames to keep tracking (default: 30)
  confirmedFramesThreshold?: number; // Frames to confirm track (default: 3)
}

function getIoU(box1: BoundingBox, box2: BoundingBox): number {
  const ymin = Math.max(box1.ymin, box2.ymin);
  const xmin = Math.max(box1.xmin, box2.xmin);
  const ymax = Math.min(box1.ymax, box2.ymax);
  const xmax = Math.min(box1.xmax, box2.xmax);

  if (ymin >= ymax || xmin >= xmax) return 0.0;

  const intersection = (ymax - ymin) * (xmax - xmin);
  const area1 = (box1.ymax - box1.ymin) * (box1.xmax - box1.xmin);
  const area2 = (box2.ymax - box2.ymin) * (box2.xmax - box2.xmin);
  const union = area1 + area2 - intersection;

  return intersection / union;
}

export class ByteTrackerEnhanced {
  private nextId = 1;
  public tracks: TrackedObject[] = [];
  
  // ByteTrack settings (configurable)
  private highThresh: number;
  private lowThresh: number;
  private matchThresh: number;
  private maxMissedFrames: number;
  private confirmedFramesThreshold: number;

  constructor(config?: TrackerConfig) {
    this.highThresh = config?.highThresh ?? 0.6;
    this.lowThresh = config?.lowThresh ?? 0.1;
    this.matchThresh = config?.matchThresh ?? 0.3;
    this.maxMissedFrames = config?.maxMissedFrames ?? 30;
    this.confirmedFramesThreshold = config?.confirmedFramesThreshold ?? 3;
  }

  /**
   * Update tracker configuration at runtime
   */
  public setConfig(config: Partial<TrackerConfig>): void {
    if (config.highThresh !== undefined) this.highThresh = config.highThresh;
    if (config.lowThresh !== undefined) this.lowThresh = config.lowThresh;
    if (config.matchThresh !== undefined) this.matchThresh = config.matchThresh;
    if (config.maxMissedFrames !== undefined) this.maxMissedFrames = config.maxMissedFrames;
    if (config.confirmedFramesThreshold !== undefined) this.confirmedFramesThreshold = config.confirmedFramesThreshold;
  }

  /**
   * Get current configuration
   */
  public getConfig(): TrackerConfig {
    return {
      highThresh: this.highThresh,
      lowThresh: this.lowThresh,
      matchThresh: this.matchThresh,
      maxMissedFrames: this.maxMissedFrames,
      confirmedFramesThreshold: this.confirmedFramesThreshold,
    };
  }

  public update(detections: Detection[]): TrackedObject[] {
    // 1. Split detections into high and low confidence (Core ByteTrack concept)
    const highDetections: {idx: number, det: Detection, box: BoundingBox}[] = [];
    const lowDetections: {idx: number, det: Detection, box: BoundingBox}[] = [];
    
    detections.forEach((det, idx) => {
      const box = {
        ymin: det.box_2d[0],
        xmin: det.box_2d[1],
        ymax: det.box_2d[2],
        xmax: det.box_2d[3],
      };
      if (det.confidence >= this.highThresh) {
        highDetections.push({idx, det, box});
      } else if (det.confidence >= this.lowThresh) {
        lowDetections.push({idx, det, box});
      }
    });

    const unassignedTracks = new Set(this.tracks.map(t => t.id));
    const assignedHighDetIdxs = new Set<number>();
    const assignedLowDetIdxs = new Set<number>();

    // Helper for matching
    const matchTracksAndDets = (
      tracksToMatch: number[], 
      detsToMatch: {idx: number, det: Detection, box: BoundingBox}[], 
      assignedDetIdxs: Set<number>,
      iouThreshold: number
    ) => {
      const matches: { trackId: number, detIdx: number, originalIdx: number, iou: number }[] = [];
      
      for (const trackId of tracksToMatch) {
        const track = this.tracks.find(t => t.id === trackId)!;
        for (let i = 0; i < detsToMatch.length; i++) {
          const detObj = detsToMatch[i];
          const iou = getIoU(track.box, detObj.box);
          if (iou > iouThreshold) {
            matches.push({ trackId, detIdx: i, originalIdx: detObj.idx, iou });
          }
        }
      }

      // Sort matches by highest IoU (greedy approximation of Hungarian algorithm)
      matches.sort((a, b) => b.iou - a.iou);

      for (const match of matches) {
        if (unassignedTracks.has(match.trackId) && !assignedDetIdxs.has(match.originalIdx)) {
          const track = this.tracks.find(t => t.id === match.trackId)!;
          const detObj = detsToMatch[match.detIdx];
          
          // Update track
          track.box = detObj.box;
          track.missedFrames = 0;
          track.framesTracked += 1;
          
          // Only update metadata if confidence is higher or new barcode found
          if (detObj.det.confidence > track.confidence || (detObj.det.barcode && !track.barcode)) {
            if (detObj.det.label !== "Unknown") { // Don't override with unknown
               track.label = detObj.det.label;
               track.company = detObj.det.company;
            }
            if (detObj.det.barcode) track.barcode = detObj.det.barcode;
            track.confidence = detObj.det.confidence;
          }

          if (track.framesTracked >= this.confirmedFramesThreshold) {
            track.status = 'confirmed';
          }

          unassignedTracks.delete(match.trackId);
          assignedDetIdxs.add(match.originalIdx);
        }
      }
    };

    // Stage 1: Match high confidence detections with all tracks
    matchTracksAndDets(Array.from(unassignedTracks), highDetections, assignedHighDetIdxs, this.matchThresh);

    // Stage 2: Match remaining unassigned tracks with low confidence detections (ByteTrack signature)
    matchTracksAndDets(Array.from(unassignedTracks), lowDetections, assignedLowDetIdxs, 0.5); // Stricter IoU for low conf

    // Stage 3: Create new tracks for unassigned high confidence detections
    for (const highDet of highDetections) {
      if (!assignedHighDetIdxs.has(highDet.idx)) {
        this.tracks.push({
          id: this.nextId++,
          box: highDet.box,
          label: highDet.det.label,
          company: highDet.det.company,
          barcode: highDet.det.barcode,
          confidence: highDet.det.confidence,
          qty: 1, // Start with 1 qty for new tracks
          framesTracked: 1,
          missedFrames: 0,
          status: 'detecting'
        });
      }
    }

    // Mark missed tracks and remove old ones
    this.tracks = this.tracks.filter(track => {
      if (unassignedTracks.has(track.id)) {
        track.missedFrames += 1;
      }
      return track.missedFrames <= this.maxMissedFrames;
    });

    return this.tracks;
  }

  public getConfirmedTracks() {
    return this.tracks.filter(t => t.status === 'confirmed');
  }

  /**
   * Reset all tracked objects
   */
  public reset(): void {
    this.tracks = [];
    this.nextId = 1;
  }
}
