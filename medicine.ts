import { router, protectedProcedure, publicProcedure } from '../_core/trpc';
import { z } from 'zod';
import { getAllMedicines, getMedicineById, searchMedicines, getInventoryByMedicineId } from '../db';
import { findBestMatch, getTopMatches, initializeFuzzyMatcher } from '../fuzzy-matcher';
import { runOCRPipeline } from '../ocr-pipeline';

// Initialize fuzzy matcher on startup
initializeFuzzyMatcher().catch(console.error);

export const medicineRouter = router({
  /**
   * Get all medicines in the database
   */
  getAll: publicProcedure.query(async () => {
    return getAllMedicines();
  }),

  /**
   * Get a specific medicine by ID
   */
  getById: publicProcedure.input(z.object({ id: z.number() })).query(async ({ input }) => {
    return getMedicineById(input.id);
  }),

  /**
   * Search medicines by name or generic name
   */
  search: publicProcedure
    .input(z.object({ query: z.string().min(1) }))
    .query(async ({ input }) => {
      return searchMedicines(input.query);
    }),

  /**
   * Get inventory for a specific medicine
   */
  getInventory: publicProcedure
    .input(z.object({ medicineId: z.number() }))
    .query(async ({ input }) => {
      return getInventoryByMedicineId(input.medicineId);
    }),

  /**
   * Fuzzy match a medicine name (with optional dosage)
   * Returns best match with confidence score
   */
  fuzzyMatch: publicProcedure
    .input(
      z.object({
        medicineName: z.string().min(1),
        dosage: z.string().optional(),
        confidenceThreshold: z.number().min(0).max(1).default(0.6),
      })
    )
    .query(async ({ input }) => {
      const match = findBestMatch(input.medicineName, input.dosage, input.confidenceThreshold);
      return {
        ...match,
        alternatives: match.medicine ? [] : getTopMatches(input.medicineName, 5),
      };
    }),

  /**
   * Get top matches for a medicine name
   * Useful for showing user alternatives
   */
  getTopMatches: publicProcedure
    .input(z.object({ medicineName: z.string().min(1), limit: z.number().min(1).max(10).default(5) }))
    .query(async ({ input }) => {
      return getTopMatches(input.medicineName, input.limit);
    }),

  /**
   * Run OCR pipeline on an image
   * Extracts medicine name, dosage, and confidence scores
   */
  runOCR: protectedProcedure
    .input(
      z.object({
        imageBase64: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Convert base64 to buffer
        const buffer = Buffer.from(input.imageBase64, 'base64');

        // Run OCR pipeline
        const ocrResult = await runOCRPipeline(buffer);

        // Try to fuzzy match the extracted medicine name
        const match = findBestMatch(ocrResult.medicineName, ocrResult.dosage);

        return {
          success: true,
          ocr: ocrResult,
          match,
          alternatives: match.medicine ? [] : getTopMatches(ocrResult.medicineName, 5),
        };
      } catch (error) {
        console.error('[Medicine Router] OCR error:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'OCR processing failed',
        };
      }
    }),

  /**
   * Batch OCR processing for multiple images
   */
  batchOCR: protectedProcedure
    .input(
      z.object({
        images: z.array(z.object({ id: z.string(), imageBase64: z.string() })),
      })
    )
    .mutation(async ({ input }) => {
      const results = [];

      for (const image of input.images) {
        try {
          const buffer = Buffer.from(image.imageBase64, 'base64');
          const ocrResult = await runOCRPipeline(buffer);
          const match = findBestMatch(ocrResult.medicineName, ocrResult.dosage);

          results.push({
            imageId: image.id,
            success: true,
            ocr: ocrResult,
            match,
          });
        } catch (error) {
          results.push({
            imageId: image.id,
            success: false,
            error: error instanceof Error ? error.message : 'Processing failed',
          });
        }
      }

      return results;
    }),
});
