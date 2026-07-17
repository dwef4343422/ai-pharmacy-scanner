// Simple Multi-Object Tracker (IoU based)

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
  confidence: number;
}

export interface TrackedObject {
  id: number;
  box: BoundingBox;
  label: string;
  company: string;
  confidence: number;
  framesTracked: number; // How long it has been tracked (stability)
  missedFrames: number;  // How long it has been missing
  status: 'detecting' | 'confirmed';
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

export class ObjectTracker {
  private nextId = 1;
  public tracks: TrackedObject[] = [];
  
  // Settings
  private iouThreshold = 0.3; // Minimum IoU to associate a detection to a track
  private maxMissedFrames = 3; // Remove track if missing for this many frames
  private confirmedFramesThreshold = 2; // Frames needed to become "confirmed" (green)

  public update(detections: Detection[]): TrackedObject[] {
    const unassignedTracks = new Set(this.tracks.map(t => t.id));
    const unassignedDetections = new Set(detections.map((_, i) => i));

    // Convert detections to standard box format
    const detBoxes: BoundingBox[] = detections.map(d => ({
      ymin: d.box_2d[0],
      xmin: d.box_2d[1],
      ymax: d.box_2d[2],
      xmax: d.box_2d[3],
    }));

    // 1. Greedy Matching (Highest IoU first)
    const matches: { trackId: number, detIdx: number, iou: number }[] = [];
    
    for (const track of this.tracks) {
      for (let i = 0; i < detBoxes.length; i++) {
        const iou = getIoU(track.box, detBoxes[i]);
        if (iou > this.iouThreshold) {
          matches.push({ trackId: track.id, detIdx: i, iou });
        }
      }
    }

    // Sort matches by highest IoU
    matches.sort((a, b) => b.iou - a.iou);

    for (const match of matches) {
      if (unassignedTracks.has(match.trackId) && unassignedDetections.has(match.detIdx)) {
        // Assign detection to track
        const track = this.tracks.find(t => t.id === match.trackId)!;
        const det = detections[match.detIdx];
        
        // Update track
        track.box = detBoxes[match.detIdx];
        track.missedFrames = 0;
        track.framesTracked += 1;
        
        // Optionally update label if confidence is higher
        if (det.confidence > track.confidence) {
          track.label = det.label;
          track.company = det.company;
          track.confidence = det.confidence;
        }

        if (track.framesTracked >= this.confirmedFramesThreshold) {
          track.status = 'confirmed';
        }

        unassignedTracks.delete(match.trackId);
        unassignedDetections.delete(match.detIdx);
      }
    }

    // 2. Create new tracks for unassigned detections
    for (const detIdx of unassignedDetections) {
      const det = detections[detIdx];
      this.tracks.push({
        id: this.nextId++,
        box: detBoxes[detIdx],
        label: det.label,
        company: det.company,
        confidence: det.confidence,
        framesTracked: 1,
        missedFrames: 0,
        status: 'detecting'
      });
    }

    // 3. Mark missed tracks and remove old ones
    this.tracks = this.tracks.filter(track => {
      if (unassignedTracks.has(track.id)) {
        track.missedFrames += 1;
      }
      return track.missedFrames <= this.maxMissedFrames;
    });

    return this.tracks;
  }

  public getTrackedItems() {
    return this.tracks.filter(t => t.status === 'confirmed');
  }
}
