/**
 * YOLO ONNX Inference Pipeline
 * Runs YOLOv8n or YOLOv5s model in-browser for real-time package detection.
 * Target: <30ms per frame on mobile devices.
 */

import * as ort from "onnxruntime-web";

export interface YOLODetection {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  classId: number;
  className: string;
}

export class YOLOInference {
  private session: ort.InferenceSession | null = null;
  private modelLoaded = false;
  private inputShape: number[] = [1, 3, 640, 640]; // Batch, Channels, Height, Width
  private classNames: string[] = [
    "medicine_box",
    "blister_pack",
    "vial",
    "bottle",
    "tablet",
  ];
  private confidenceThreshold = 0.5;

  /**
   * Initialize ONNX Runtime and load the YOLO model.
   * Model should be a quantized YOLOv8n or YOLOv5s for mobile performance.
   */
  async initialize(modelPath: string): Promise<void> {
    try {
      // Configure ONNX Runtime for web
      ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@latest/dist/";

      // Load the model
      this.session = await ort.InferenceSession.create(modelPath, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });

      this.modelLoaded = true;
      console.log("[YOLO] Model loaded successfully");
    } catch (error) {
      console.error("[YOLO] Failed to load model:", error);
      throw error;
    }
  }

  /**
   * Preprocess image: resize, normalize, and convert to tensor.
   */
  private preprocessImage(canvas: HTMLCanvasElement): ort.Tensor {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to get canvas context");

    // Get image data
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Resize to model input size (640x640)
    const [, , modelHeight, modelWidth] = this.inputShape;
    const resized = this.resizeImage(data, canvas.width, canvas.height, modelWidth, modelHeight);

    // Normalize to [0, 1] and convert to tensor
    const normalized = new Float32Array(modelWidth * modelHeight * 3);
    for (let i = 0; i < resized.length; i += 4) {
      normalized[i / 4] = resized[i] / 255; // R
      normalized[i / 4 + modelWidth * modelHeight] = resized[i + 1] / 255; // G
      normalized[i / 4 + 2 * modelWidth * modelHeight] = resized[i + 2] / 255; // B
    }

    return new ort.Tensor("float32", normalized, [1, 3, modelHeight, modelWidth]);
  }

  /**
   * Simple bilinear resize (for performance, could be optimized further).
   */
  private resizeImage(
    data: Uint8ClampedArray,
    srcWidth: number,
    srcHeight: number,
    dstWidth: number,
    dstHeight: number
  ): Uint8ClampedArray {
    const result = new Uint8ClampedArray(dstWidth * dstHeight * 4);

    const scaleX = srcWidth / dstWidth;
    const scaleY = srcHeight / dstHeight;

    for (let y = 0; y < dstHeight; y++) {
      for (let x = 0; x < dstWidth; x++) {
        const srcX = Math.floor(x * scaleX);
        const srcY = Math.floor(y * scaleY);
        const srcIdx = (srcY * srcWidth + srcX) * 4;
        const dstIdx = (y * dstWidth + x) * 4;

        result[dstIdx] = data[srcIdx];
        result[dstIdx + 1] = data[srcIdx + 1];
        result[dstIdx + 2] = data[srcIdx + 2];
        result[dstIdx + 3] = data[srcIdx + 3];
      }
    }

    return result;
  }

  /**
   * Run inference on a canvas frame.
   * Returns detected objects with bounding boxes.
   */
  async infer(canvas: HTMLCanvasElement): Promise<YOLODetection[]> {
    if (!this.modelLoaded || !this.session) {
      throw new Error("Model not loaded");
    }

    const startTime = performance.now();

    try {
      // Preprocess image
      const inputTensor = this.preprocessImage(canvas);

      // Run inference
      const feeds: Record<string, ort.Tensor> = {};
      const inputName = this.session.inputNames[0];
      if (!inputName) throw new Error("No input name found");
      feeds[inputName] = inputTensor;

      const results = await this.session.run(feeds);

      // Postprocess output
      const outputName = this.session.outputNames[0];
      if (!outputName) throw new Error("No output name found");
      const output = results[outputName];

      if (!output || output.type !== "float32") {
        throw new Error("Invalid output type");
      }

      const detections = this.postprocessOutput(
        output.data as Float32Array,
        canvas.width,
        canvas.height
      );

      const elapsed = performance.now() - startTime;
      console.log(`[YOLO] Inference completed in ${elapsed.toFixed(2)}ms`);

      return detections;
    } catch (error) {
      console.error("[YOLO] Inference error:", error);
      return [];
    }
  }

  /**
   * Postprocess YOLO output: decode bounding boxes and filter by confidence.
   * YOLO output format: [batch, num_detections, (x, y, w, h, confidence, class_scores...)]
   */
  private postprocessOutput(
    output: Float32Array,
    imgWidth: number,
    imgHeight: number
  ): YOLODetection[] {
    const detections: YOLODetection[] = [];
    const [, , modelHeight, modelWidth] = this.inputShape;

    // Assuming YOLO output shape: [1, 25200, 85] for YOLOv5
    // or [1, 8400, 84] for YOLOv8
    // Format: [x, y, w, h, obj_conf, class_0_conf, class_1_conf, ...]

    const numDetections = output.length / 85; // Adjust based on model output
    const scaleX = imgWidth / modelWidth;
    const scaleY = imgHeight / modelHeight;

    for (let i = 0; i < Math.min(numDetections, 10000); i++) {
      const offset = i * 85;

      // Extract bounding box
      const x = output[offset];
      const y = output[offset + 1];
      const w = output[offset + 2];
      const h = output[offset + 3];
      const objConf = output[offset + 4];

      // Skip low confidence detections
      if (objConf < this.confidenceThreshold) continue;

      // Find best class
      let bestClassId = 0;
      let bestClassConf = 0;
      for (let c = 0; c < 5; c++) {
        const classConf = output[offset + 5 + c];
        if (classConf > bestClassConf) {
          bestClassConf = classConf;
          bestClassId = c;
        }
      }

      // Convert from YOLO format (center x, y, w, h) to (top-left x, y, w, h)
      const confidence = objConf * bestClassConf;
      const detectionX = (x - w / 2) * scaleX;
      const detectionY = (y - h / 2) * scaleY;
      const detectionW = w * scaleX;
      const detectionH = h * scaleY;

      detections.push({
        x: Math.max(0, detectionX),
        y: Math.max(0, detectionY),
        width: detectionW,
        height: detectionH,
        confidence,
        classId: bestClassId,
        className: this.classNames[bestClassId] || `class_${bestClassId}`,
      });
    }

    // Sort by confidence (descending) and return top detections
    return detections.sort((a, b) => b.confidence - a.confidence).slice(0, 100);
  }

  /**
   * Set confidence threshold for filtering detections.
   */
  setConfidenceThreshold(threshold: number): void {
    this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
  }

  /**
   * Update class names (for custom models).
   */
  setClassNames(names: string[]): void {
    this.classNames = names;
  }

  /**
   * Check if model is loaded.
   */
  isReady(): boolean {
    return this.modelLoaded;
  }

  /**
   * Dispose resources.
   */
  dispose(): void {
    if (this.session) {
      this.session.release();
      this.session = null;
    }
    this.modelLoaded = false;
  }
}

/**
 * Create a new YOLO inference instance.
 */
export function createYOLOInference(): YOLOInference {
  return new YOLOInference();
}
