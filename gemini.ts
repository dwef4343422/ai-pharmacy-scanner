import { router, protectedProcedure } from '../_core/trpc';
import { z } from 'zod';
import { identifyMedicineWithGemini, batchAnalyzeWithGemini } from '../gemini-fallback';
import { findBestMatch } from '../fuzzy-matcher';

export const geminiRouter = router({
  /**
   * Fallback identification using Gemini
   * Called when OCR confidence is low or fuzzy match fails
   */
  identifyMedicine: protectedProcedure
    .input(
      z.object({
        imageBase64: z.string().min(1),
        ocrText: z.string().optional(),
        ocrConfidence: z.number().min(0).max(1).optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const result = await identifyMedicineWithGemini(
          input.imageBase64,
          input.ocrText,
          input.ocrConfidence
        );

        // Try to fuzzy match the Gemini result
        const match = findBestMatch(result.medicineName, result.dosage);

        return {
          success: true,
          gemini: result,
          match,
          alternatives: match.medicine ? [] : findBestMatch(result.medicineName).medicine ? [] : [],
        };
      } catch (error) {
        console.error('[Gemini Router] Error:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Gemini analysis failed',
        };
      }
    }),

  /**
   * Batch Gemini analysis for multiple images
   */
  batchIdentify: protectedProcedure
    .input(
      z.object({
        images: z.array(z.object({ id: z.string(), imageBase64: z.string() })),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const results = await batchAnalyzeWithGemini(input.images);

        return {
          success: true,
          results: results.map((r) => {
            if (r.success && r.result) {
              const match = findBestMatch(r.result.medicineName, r.result.dosage);
              return {
                ...r,
                match,
              };
            }
            return r;
          }),
        };
      } catch (error) {
        console.error('[Gemini Router] Batch error:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Batch analysis failed',
        };
      }
    }),
});
