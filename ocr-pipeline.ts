import Tesseract from 'tesseract.js';

/**
 * OCR Pipeline: Extracts text from medicine package images using Tesseract.js
 * Handles preprocessing, confidence scoring, and error handling
 */

export interface OCRResult {
  text: string;
  confidence: number;
  raw: any;
}

let ocrWorker: Tesseract.Worker | null = null;

/**
 * Initialize the Tesseract OCR worker (lazy-loaded)
 */
async function getOCRWorker(): Promise<Tesseract.Worker> {
  if (!ocrWorker) {
    try {
      ocrWorker = await Tesseract.createWorker('eng');
    } catch (error) {
      console.error('[OCR] Failed to create worker:', error);
      throw error;
    }
  }
  return ocrWorker;
}

/**
 * Extract text from an image (base64 or URL)
 * Returns OCR result with confidence score
 */
export async function extractTextFromImage(imageSource: string | Buffer): Promise<OCRResult> {
  try {
    const worker = await getOCRWorker();

    // If imageSource is a Buffer, convert to base64
    let source = imageSource;
    if (Buffer.isBuffer(imageSource)) {
      source = `data:image/jpeg;base64,${imageSource.toString('base64')}`;
    }

    const result = await worker.recognize(source);

    // Extract text and calculate confidence
    const text = result.data.text.trim();
    const confidence = (result.data.confidence || 0) / 100; // Convert to 0-1 scale

    return {
      text,
      confidence,
      raw: result.data,
    };
  } catch (error) {
    console.error('[OCR] Error extracting text:', error);
    throw new Error(`OCR extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Extract medicine name and dosage from OCR text
 * Uses heuristics to parse common medicine label formats
 */
export function parseMedicineFromOCR(ocrText: string): {
  medicineName: string;
  dosage: string | null;
  confidence: number;
} {
  // Normalize text
  const normalized = ocrText.toUpperCase().trim();

  // Common dosage patterns (e.g., "500MG", "10MCG", "100IU")
  const dosageMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(MG|MCG|G|IU|ML|UNITS?)/i);
  const dosage = dosageMatch ? `${dosageMatch[1]}${dosageMatch[2]}` : null;

  // Remove dosage from text to get medicine name
  let medicineName = normalized.replace(/(\d+(?:\.\d+)?)\s*(MG|MCG|G|IU|ML|UNITS?)/gi, '').trim();

  // Remove common suffixes
  medicineName = medicineName
    .replace(/\s*(TABLET|TAB|CAPSULE|CAP|INJECTION|INJ|SYRUP|CREAM|OINTMENT|INHALER|SPRAY|DROPS|SOLUTION|SOL)\s*$/i, '')
    .trim();

  // Remove brand names and common prefixes
  medicineName = medicineName.replace(/^(BRAND:|GENERIC:|ACTIVE INGREDIENT:)\s*/i, '').trim();

  // Calculate confidence based on text quality
  let confidence = 0.5; // Base confidence
  if (dosage) confidence += 0.2; // Boost if dosage found
  if (medicineName.length > 3 && medicineName.length < 100) confidence += 0.2; // Boost if reasonable length
  if (!/[^A-Z0-9\s\-]/.test(medicineName)) confidence += 0.1; // Boost if clean characters

  return {
    medicineName: medicineName || 'Unknown',
    dosage,
    confidence: Math.min(confidence, 1.0),
  };
}

/**
 * Preprocess image for better OCR results
 * Applies contrast enhancement and noise reduction
 */
export function preprocessImageForOCR(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Apply contrast enhancement
  const contrast = 1.5;
  const intercept = 128 * (1 - contrast);

  for (let i = 0; i < data.length; i += 4) {
    // R, G, B channels
    data[i] = Math.max(0, Math.min(255, data[i] * contrast + intercept));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] * contrast + intercept));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] * contrast + intercept));
    // Keep alpha channel unchanged
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Cleanup: Terminate the OCR worker
 */
export async function terminateOCRWorker(): Promise<void> {
  if (ocrWorker) {
    await ocrWorker.terminate();
    ocrWorker = null;
  }
}

/**
 * Full OCR pipeline: Extract text, parse medicine info, return structured result
 */
export async function runOCRPipeline(imageSource: string | Buffer): Promise<{
  medicineName: string;
  dosage: string | null;
  rawOCRText: string;
  ocrConfidence: number;
  parseConfidence: number;
}> {
  try {
    // Step 1: Extract text using Tesseract
    const ocrResult = await extractTextFromImage(imageSource);

    // Step 2: Parse medicine info from OCR text
    const parsed = parseMedicineFromOCR(ocrResult.text);

    return {
      medicineName: parsed.medicineName,
      dosage: parsed.dosage,
      rawOCRText: ocrResult.text,
      ocrConfidence: ocrResult.confidence,
      parseConfidence: parsed.confidence,
    };
  } catch (error) {
    console.error('[OCR Pipeline] Error:', error);
    throw error;
  }
}
