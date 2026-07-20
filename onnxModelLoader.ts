import * as ort from "onnxruntime-web";

/**
 * ONNX Model Loader for Local YOLO Medicine Detection
 * Loads the medicine_detector.onnx model from /public/models/
 * Falls back to COCO-SSD if model is missing (development mode)
 */

export interface ModelLoadResult {
  success: boolean;
  model: ort.InferenceSession | null;
  error?: string;
  isFallback: boolean;
}

export interface YOLODetection {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  classId: number;
  className: string;
}

// Model configuration
const MODEL_PATH = "/models/medicine_detector.onnx";
const MODEL_INPUT_SIZE = 640;
const CONFIDENCE_THRESHOLD = 0.5;
const IOU_THRESHOLD = 0.45;

// Class names for medicine detection (will be updated based on training)
const CLASS_NAMES = [
  "tablet",
  "capsule",
  "bottle",
  "blister",
  "syringe",
  "vial",
  "inhaler",
  "cream",
  "powder",
  "liquid",
];

let cachedModel: ort.InferenceSession | null = null;
let modelLoadPromise: Promise<ModelLoadResult> | null = null;

/**
 * Load the ONNX model with caching
 * Returns cached model if already loaded
 */
export async function loadONNXModel(): Promise<ModelLoadResult> {
  // Return cached promise if already loading
  if (modelLoadPromise) {
    return modelLoadPromise;
  }

  // Return cached model if already loaded
  if (cachedModel) {
    return {
      success: true,
      model: cachedModel,
      isFallback: false,
    };
  }

  modelLoadPromise = (async () => {
    try {
      // Check if model file exists
      const response = await fetch(MODEL_PATH, { method: "HEAD" });
      if (!response.ok) {
        throw new Error(`Model file not found at ${MODEL_PATH}`);
      }

      // Load the model
      const session = await ort.InferenceSession.create(MODEL_PATH, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });

      cachedModel = session;
      return {
        success: true,
        model: session,
        isFallback: false,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.warn(`[ONNX] Failed to load model: ${errorMsg}. Using COCO-SSD fallback.`);

      return {
        success: false,
        model: null,
        error: errorMsg,
        isFallback: true,
      };
    } finally {
      modelLoadPromise = null;
    }
  })();

  return modelLoadPromise;
}

/**
 * Preprocess image frame for YOLO input
 * Resizes to 640x640 and normalizes pixel values
 */
export function preprocessFrame(
  canvas: HTMLCanvasElement,
  targetSize: number = MODEL_INPUT_SIZE
): { data: Float32Array; originalWidth: number; originalHeight: number } {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to get canvas context");

  const originalWidth = canvas.width;
  const originalHeight = canvas.height;

  // Create a temporary canvas for resizing
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = targetSize;
  tempCanvas.height = targetSize;
  const tempCtx = tempCanvas.getContext("2d");
  if (!tempCtx) throw new Error("Failed to get temp canvas context");

  // Draw scaled image
  tempCtx.drawImage(canvas, 0, 0, targetSize, targetSize);

  // Get image data and normalize
  const imageData = tempCtx.getImageData(0, 0, targetSize, targetSize);
  const data = new Float32Array(targetSize * targetSize * 3);

  // Convert RGBA to RGB and normalize to [0, 1]
  for (let i = 0; i < imageData.data.length; i += 4) {
    const r = imageData.data[i] / 255;
    const g = imageData.data[i + 1] / 255;
    const b = imageData.data[i + 2] / 255;

    const pixelIndex = i / 4;
    data[pixelIndex] = r;
    data[pixelIndex + targetSize * targetSize] = g;
    data[pixelIndex + 2 * targetSize * targetSize] = b;
  }

  return { data, originalWidth, originalHeight };
}

/**
 * Run inference on preprocessed frame
 */
export async function runYOLOInference(
  model: ort.InferenceSession,
  preprocessedData: Float32Array,
  imageSize: number = MODEL_INPUT_SIZE
): Promise<YOLODetection[]> {
  try {
    // Create input tensor
    const inputTensor = new ort.Tensor("float32", preprocessedData, [
      1,
      3,
      imageSize,
      imageSize,
    ]);

    // Run inference
    const feeds = { images: inputTensor };
    const results = await model.run(feeds);

    // Extract output (YOLO outputs: [batch, 25200, 85] for 80 classes)
    // For custom model with 10 classes: [batch, 25200, 15]
    const output = results.output0 as ort.Tensor;
    const outputData = await output.getData();

    // Parse detections
    const detections = parseYOLOOutput(outputData, imageSize);

    // Apply NMS (Non-Maximum Suppression)
    const nmsDetections = applyNMS(detections, IOU_THRESHOLD);

    return nmsDetections;
  } catch (error) {
    console.error("[ONNX] Inference error:", error);
    return [];
  }
}

/**
 * Parse YOLO model output
 * YOLO format: [x, y, w, h, confidence, class_scores...]
 */
function parseYOLOOutput(outputData: ArrayLike<number>, imageSize: number): YOLODetection[] {
  const detections: YOLODetection[] = [];
  const numClasses = CLASS_NAMES.length;
  const numDetections = outputData.length / (5 + numClasses);

  for (let i = 0; i < numDetections; i++) {
    const offset = i * (5 + numClasses);

    const x = outputData[offset];
    const y = outputData[offset + 1];
    const w = outputData[offset + 2];
    const h = outputData[offset + 3];
    const confidence = outputData[offset + 4];

    if (confidence < CONFIDENCE_THRESHOLD) continue;

    // Find class with highest score
    let maxClassScore = 0;
    let classId = 0;
    for (let c = 0; c < numClasses; c++) {
      const score = outputData[offset + 5 + c];
      if (score > maxClassScore) {
        maxClassScore = score;
        classId = c;
      }
    }

    // Convert from normalized to pixel coordinates
    detections.push({
      x: (x - w / 2) * imageSize,
      y: (y - h / 2) * imageSize,
      width: w * imageSize,
      height: h * imageSize,
      confidence: confidence * maxClassScore,
      classId,
      className: CLASS_NAMES[classId] || `class_${classId}`,
    });
  }

  return detections;
}

/**
 * Apply Non-Maximum Suppression to remove overlapping detections
 */
function applyNMS(detections: YOLODetection[], iouThreshold: number): YOLODetection[] {
  if (detections.length === 0) return [];

  // Sort by confidence descending
  detections.sort((a, b) => b.confidence - a.confidence);

  const kept: YOLODetection[] = [];
  const suppressed = new Set<number>();

  for (let i = 0; i < detections.length; i++) {
    if (suppressed.has(i)) continue;

    kept.push(detections[i]);

    // Suppress overlapping detections
    for (let j = i + 1; j < detections.length; j++) {
      if (suppressed.has(j)) continue;

      const iou = calculateIOU(detections[i], detections[j]);
      if (iou > iouThreshold) {
        suppressed.add(j);
      }
    }
  }

  return kept;
}

/**
 * Calculate Intersection over Union (IoU) between two detections
 */
function calculateIOU(box1: YOLODetection, box2: YOLODetection): number {
  const x1_min = box1.x;
  const y1_min = box1.y;
  const x1_max = box1.x + box1.width;
  const y1_max = box1.y + box1.height;

  const x2_min = box2.x;
  const y2_min = box2.y;
  const x2_max = box2.x + box2.width;
  const y2_max = box2.y + box2.height;

  const inter_x_min = Math.max(x1_min, x2_min);
  const inter_y_min = Math.max(y1_min, y2_min);
  const inter_x_max = Math.min(x1_max, x2_max);
  const inter_y_max = Math.min(y1_max, y2_max);

  if (inter_x_max < inter_x_min || inter_y_max < inter_y_min) {
    return 0;
  }

  const inter_area = (inter_x_max - inter_x_min) * (inter_y_max - inter_y_min);
  const box1_area = box1.width * box1.height;
  const box2_area = box2.width * box2.height;
  const union_area = box1_area + box2_area - inter_area;

  return inter_area / union_area;
}

/**
 * Unload model and free memory
 */
export async function unloadONNXModel(): Promise<void> {
  if (cachedModel) {
    await cachedModel.release();
    cachedModel = null;
  }
}
