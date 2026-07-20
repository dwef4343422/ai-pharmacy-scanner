import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * Gemini Fallback: Uses Google Gemini 1.5 Flash for multimodal medicine identification
 * Triggered when OCR confidence is low or fuzzy match fails
 */

let geminiClient: GoogleGenerativeAI | null = null;

/**
 * Initialize Gemini client
 */
function getGeminiClient(): GoogleGenerativeAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not set');
    }
    geminiClient = new GoogleGenerativeAI(apiKey);
  }
  return geminiClient;
}

/**
 * Analyze medicine package image using Gemini
 * Returns identified medicine name, dosage, and confidence
 */
export async function analyzeImageWithGemini(imageBase64: string): Promise<{
  medicineName: string;
  dosage: string | null;
  manufacturer: string | null;
  confidence: number;
  rawResponse: string;
}> {
  try {
    const client = getGeminiClient();
    const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // Prepare the image for Gemini
    const imagePart = {
      inlineData: {
        mimeType: 'image/jpeg',
        data: imageBase64,
      },
    };

    // Create prompt for medicine identification
    const prompt = `Analyze this medicine package image and extract the following information:
1. Medicine name (brand or generic)
2. Dosage strength (e.g., 500mg, 10mcg)
3. Manufacturer name

Return the response in this exact JSON format:
{
  "medicineName": "extracted medicine name",
  "dosage": "dosage or null if not visible",
  "manufacturer": "manufacturer or null if not visible",
  "confidence": 0.0-1.0 confidence score,
  "notes": "any additional observations"
}

If you cannot identify a medicine, return confidence: 0 and explain in notes.`;

    const response = await model.generateContent([imagePart, prompt]);
    const responseText = response.response.text();

    // Parse JSON response
    let parsedResponse;
    try {
      // Extract JSON from response (in case there's extra text)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }
      parsedResponse = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.error('[Gemini] Failed to parse response:', responseText);
      throw new Error('Failed to parse Gemini response');
    }

    return {
      medicineName: parsedResponse.medicineName || 'Unknown',
      dosage: parsedResponse.dosage || null,
      manufacturer: parsedResponse.manufacturer || null,
      confidence: Math.min(Math.max(parsedResponse.confidence || 0, 0), 1),
      rawResponse: responseText,
    };
  } catch (error) {
    console.error('[Gemini] Error analyzing image:', error);
    throw new Error(`Gemini analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Fallback identification pipeline
 * Called when OCR confidence is below threshold or no fuzzy match found
 */
export async function identifyMedicineWithGemini(
  imageBase64: string,
  ocrText?: string,
  ocrConfidence?: number
): Promise<{
  medicineName: string;
  dosage: string | null;
  manufacturer: string | null;
  confidence: number;
  method: 'gemini';
  fallbackReason: string;
}> {
  const reason = ocrConfidence && ocrConfidence < 0.5 ? 'low_ocr_confidence' : 'no_fuzzy_match';

  try {
    const result = await analyzeImageWithGemini(imageBase64);

    return {
      ...result,
      method: 'gemini',
      fallbackReason: reason,
    };
  } catch (error) {
    console.error('[Gemini Fallback] Error:', error);
    throw error;
  }
}

/**
 * Batch analysis for multiple images
 */
export async function batchAnalyzeWithGemini(
  images: Array<{ id: string; imageBase64: string }>
): Promise<
  Array<{
    imageId: string;
    success: boolean;
    result?: {
      medicineName: string;
      dosage: string | null;
      manufacturer: string | null;
      confidence: number;
    };
    error?: string;
  }>
> {
  const results = [];

  for (const image of images) {
    try {
      const result = await analyzeImageWithGemini(image.imageBase64);
      results.push({
        imageId: image.id,
        success: true,
        result,
      });
    } catch (error) {
      results.push({
        imageId: image.id,
        success: false,
        error: error instanceof Error ? error.message : 'Analysis failed',
      });
    }
  }

  return results;
}
