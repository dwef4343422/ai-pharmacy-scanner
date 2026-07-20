/**
 * Roboflow Dataset Manager
 * Handles dataset upload and model training coordination
 * NO LIVE INFERENCE - Only dataset management and model training
 */

export interface RoboflowConfig {
  apiKey: string;
  projectId: string;
  workspace: string;
}

export interface DifficultSample {
  id: string;
  imageData: Blob;
  annotations: YOLOAnnotation[];
  timestamp: number;
  confidence: number;
  reason: "low_confidence" | "ambiguous" | "user_correction" | "manual";
}

export interface YOLOAnnotation {
  classId: number;
  className: string;
  x: number; // center x (normalized 0-1)
  y: number; // center y (normalized 0-1)
  width: number; // width (normalized 0-1)
  height: number; // height (normalized 0-1)
  confidence: number;
}

export interface RoboflowUploadResult {
  success: boolean;
  datasetVersion?: string;
  message: string;
  error?: string;
}

class RoboflowManager {
  private config: RoboflowConfig | null = null;
  private uploadQueue: DifficultSample[] = [];
  private isUploading = false;

  /**
   * Initialize Roboflow manager with credentials
   */
  initialize(config: RoboflowConfig): void {
    this.config = config;
    console.log(`[Roboflow] Initialized for workspace: ${config.workspace}/${config.projectId}`);
  }

  /**
   * Add a difficult sample to the upload queue
   */
  addDifficultSample(sample: DifficultSample): void {
    if (!this.config) {
      console.warn("[Roboflow] Manager not initialized");
      return;
    }

    this.uploadQueue.push(sample);
    console.log(`[Roboflow] Added sample to queue. Queue size: ${this.uploadQueue.length}`);

    // Auto-upload if queue reaches threshold
    if (this.uploadQueue.length >= 10) {
      this.uploadBatch();
    }
  }

  /**
   * Get current upload queue size
   */
  getQueueSize(): number {
    return this.uploadQueue.length;
  }

  /**
   * Upload batch of difficult samples to Roboflow
   */
  async uploadBatch(): Promise<RoboflowUploadResult> {
    if (!this.config || this.uploadQueue.length === 0) {
      return {
        success: false,
        message: "No samples to upload or manager not initialized",
      };
    }

    if (this.isUploading) {
      return {
        success: false,
        message: "Upload already in progress",
      };
    }

    this.isUploading = true;

    try {
      const formData = new FormData();

      // Add each sample as a file
      for (let i = 0; i < this.uploadQueue.length; i++) {
        const sample = this.uploadQueue[i];
        const filename = `sample_${sample.id}_${i}.jpg`;
        formData.append("file", sample.imageData, filename);

        // Add annotations as JSON
        const annotationJson = this.generateYOLOAnnotation(sample);
        const annotationBlob = new Blob([annotationJson], { type: "application/json" });
        formData.append(`annotation_${i}`, annotationBlob, `${sample.id}_${i}.json`);
      }

      // Add metadata
      formData.append("batch_id", `batch_${Date.now()}`);
      formData.append("sample_count", String(this.uploadQueue.length));

      // Upload to Roboflow
      const response = await fetch(
        `https://api.roboflow.com/${this.config.workspace}/${this.config.projectId}/upload?api_key=${this.config.apiKey}`,
        {
          method: "POST",
          body: formData,
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Upload failed: ${error}`);
      }

      const result = await response.json();

      // Clear queue on success
      this.uploadQueue = [];

      console.log("[Roboflow] Batch uploaded successfully", result);
      return {
        success: true,
        datasetVersion: result.dataset_version,
        message: `Uploaded ${this.uploadQueue.length} samples successfully`,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error("[Roboflow] Upload error:", errorMsg);
      return {
        success: false,
        message: "Upload failed",
        error: errorMsg,
      };
    } finally {
      this.isUploading = false;
    }
  }

  /**
   * Generate YOLO format annotation from sample
   */
  private generateYOLOAnnotation(sample: DifficultSample): string {
    const lines = sample.annotations.map((ann) => {
      // YOLO format: class_id x_center y_center width height
      return `${ann.classId} ${ann.x} ${ann.y} ${ann.width} ${ann.height}`;
    });

    return lines.join("\n");
  }

  /**
   * Get dataset status from Roboflow
   */
  async getDatasetStatus(): Promise<{
    success: boolean;
    status?: string;
    lastVersion?: string;
    error?: string;
  }> {
    if (!this.config) {
      return {
        success: false,
        error: "Manager not initialized",
      };
    }

    try {
      const response = await fetch(
        `https://api.roboflow.com/${this.config.workspace}/${this.config.projectId}?api_key=${this.config.apiKey}`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch dataset status: ${response.statusText}`);
      }

      const data = await response.json();

      return {
        success: true,
        status: data.status,
        lastVersion: data.latest_version,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.error("[Roboflow] Status check error:", errorMsg);
      return {
        success: false,
        error: errorMsg,
      };
    }
  }

  /**
   * Export difficult samples as YOLO dataset ZIP
   */
  async exportAsYOLODataset(): Promise<Blob | null> {
    if (this.uploadQueue.length === 0) {
      console.warn("[Roboflow] No samples to export");
      return null;
    }

    try {
      // This would use JSZip to create a ZIP file
      // For now, return null - implementation in dataset export phase
      console.log("[Roboflow] Export as YOLO dataset - to be implemented");
      return null;
    } catch (error) {
      console.error("[Roboflow] Export error:", error);
      return null;
    }
  }

  /**
   * Clear upload queue
   */
  clearQueue(): void {
    this.uploadQueue = [];
    console.log("[Roboflow] Queue cleared");
  }

  /**
   * Get manager status
   */
  getStatus(): {
    initialized: boolean;
    queueSize: number;
    isUploading: boolean;
    workspace?: string;
    projectId?: string;
  } {
    return {
      initialized: this.config !== null,
      queueSize: this.uploadQueue.length,
      isUploading: this.isUploading,
      workspace: this.config?.workspace,
      projectId: this.config?.projectId,
    };
  }
}

// Export singleton instance
export const roboflowManager = new RoboflowManager();
