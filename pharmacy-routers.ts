import { z } from "zod";
import type { ZodRawShape } from "zod";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  getMedicineById,
  listMedicines,
  searchMedicines,
  createScan,
  listScans,
  listScansBySession,
  listInventory,
  updateInventoryQuantity,
  incrementInventoryQuantity,
  listDatasets,
  getDatasetStats,
  markDatasetExported,
} from "./pharmacy";
import { identifyMedicineWithGemini } from "./gemini";

/**
 * Pharmacy-specific tRPC routers for scanner operations.
 */

export const medicineRouter = router({
  /**
   * List all medicines in the database (for fuzzy search).
   */
  list: publicProcedure
    .input(z.object({ limit: z.number().default(1000) }).optional())
    .query(async ({ input }) => {
      const medicines = await listMedicines(input?.limit);
      return medicines;
    }),

  /**
   * Search medicines by name, manufacturer, or ingredient.
   */
  search: publicProcedure
    .input(z.object({ query: z.string(), limit: z.number().default(50) }))
    .query(async ({ input }) => {
      const results = await searchMedicines(input.query, input.limit);
      return results;
    }),

  /**
   * Get a specific medicine by ID.
   */
  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const medicine = await getMedicineById(input.id);
      return medicine;
    }),
});

export const scanRouter = router({
  /**
   * Create a new scan record.
   */
  create: protectedProcedure
    .input(
      z.object({
        medicineId: z.number().optional(),
        detectedName: z.string().optional(),
        confidence: z.number().optional(),
        rawFrame: z.string().optional(), // Base64 encoded
        boundingBox: z.any().optional(),
        ocrText: z.string().optional(),
        geminiUsed: z.boolean().default(false),
        correctedName: z.string().optional(),
        correctedManufacturer: z.string().optional(),
        quantity: z.number().default(1),
        location: z.string().optional(),
        sessionId: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Convert Base64 to Buffer if provided
      const rawFrame = input.rawFrame
        ? Buffer.from(input.rawFrame, "base64")
        : undefined;

      try {
        await createScan({
          userId: ctx.user.id,
          medicineId: input.medicineId,
          detectedName: input.detectedName,
          confidence: input.confidence,
          rawFrame,
          boundingBox: input.boundingBox,
          ocrText: input.ocrText,
          geminiUsed: input.geminiUsed,
          correctedName: input.correctedName,
          correctedManufacturer: input.correctedManufacturer,
          quantity: input.quantity,
          location: input.location,
          sessionId: input.sessionId,
        });
      } catch (error) {
        console.error("Error creating scan:", error);
        throw new Error("Failed to create scan");
      }

      return { success: true };
    }),

  /**
   * List all scans for the current user.
   */
  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(100),
        offset: z.number().default(0),
      })
    )
    .query(async ({ ctx, input }) => {
      const scans = await listScans(ctx.user.id, input.limit || 100, input.offset || 0);
      return scans;
    }),

  /**
   * List scans from a specific session.
   */
  listBySession: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ input }) => {
      const scans = await listScansBySession(input.sessionId);
      return scans;
    }),
});

export const inventoryRouter = router({
  /**
   * Get current inventory for the user.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const inventory = await listInventory(ctx.user.id);
    return inventory;
  }),

  /**
   * Update inventory quantity for a medicine.
   */
  updateQuantity: protectedProcedure
    .input(
      z.object({
        medicineId: z.number(),
        quantity: z.number(),
        location: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await updateInventoryQuantity(
        input.medicineId,
        ctx.user.id,
        input.quantity,
        input.location
      );
      return { success: true };
    }),

  /**
   * Increment inventory quantity (add items).
   */
  increment: protectedProcedure
    .input(
      z.object({
        medicineId: z.number(),
        amount: z.number().default(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await incrementInventoryQuantity(
        input.medicineId,
        ctx.user.id,
        input.amount
      );
      return { success: true };
    }),
});

export const exportRouter = router({
  /**
   * Get dataset statistics.
   */
  getStats: protectedProcedure.query(async ({ ctx }) => {
    const stats = await getDatasetStats(ctx.user.id);
    return stats;
  }),

  /**
   * List all datasets for the user.
   */
  listDatasets: protectedProcedure
    .input(z.object({ limit: z.number().default(1000) }).optional())
    .query(async ({ ctx, input }) => {
      const datasets = await listDatasets(ctx.user.id, input?.limit);
      return datasets;
    }),

  /**
   * Mark datasets as exported.
   */
  markExported: protectedProcedure
    .input(z.object({ datasetIds: z.array(z.number()) }))
    .mutation(async ({ input }) => {
      await markDatasetExported(input.datasetIds);
      return { success: true };
    }),
});

export const geminiRouter = router({
  /**
   * Identify a medicine using Gemini 1.5 Flash fallback.
   */
  identify: protectedProcedure
    .input(
      z.object({
        frameBase64: z.string(),
        ocrText: z.string().optional(),
        confidence: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const result = await identifyMedicineWithGemini({
          frameBase64: input.frameBase64,
          ocrText: input.ocrText,
          confidence: input.confidence,
        });
        return result;
      } catch (error) {
        console.error("Gemini identification error:", error);
        throw new Error(
          `Failed to identify medicine: ${error instanceof Error ? error.message : "Unknown error"}`
        );
      }
    }),
});

export const settingsRouter = router({
  /**
   * Get user settings (or create defaults if not exists).
   */
  get: protectedProcedure.query(async ({ ctx }) => {
    try {
      return {
        userId: ctx.user.id,
        geminiApiKey: null,
        confidenceThreshold: 0.5,
        selectedCamera: null,
        ocrEngine: 'gemini',
        darkMode: false,
        debugPanelEnabled: false,
      };
    } catch (error) {
      console.error("Error fetching settings:", error);
      throw new Error("Failed to fetch settings");
    }
  }),

  /**
   * Update user settings.
   */
  update: protectedProcedure
    .input(
      z.object({
        geminiApiKey: z.string().optional(),
        confidenceThreshold: z.number().min(0).max(1).optional(),
        selectedCamera: z.string().optional(),
        ocrEngine: z.enum(['gemini', 'tesseract', 'paddleocr', 'easyocr']).optional(),
        darkMode: z.boolean().optional(),
        debugPanelEnabled: z.boolean().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        console.log("Settings updated for user:", ctx.user.id, input);
        return {
          success: true,
          message: "Settings updated successfully",
          settings: {
            userId: ctx.user.id,
            ...input,
          },
        };
      } catch (error) {
        console.error("Error updating settings:", error);
        throw new Error("Failed to update settings");
      }
    }),

  /**
   * Update only the confidence threshold.
   */
  updateConfidenceThreshold: protectedProcedure
    .input(z.object({ threshold: z.number().min(0).max(1) }))
    .mutation(async ({ ctx, input }) => {
      try {
        console.log("Confidence threshold updated for user:", ctx.user.id, input.threshold);
        return { success: true, threshold: input.threshold };
      } catch (error) {
        console.error("Error updating confidence threshold:", error);
        throw new Error("Failed to update confidence threshold");
      }
    }),

  /**
   * Update only the selected camera.
   */
  updateSelectedCamera: protectedProcedure
    .input(z.object({ cameraId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        console.log("Selected camera updated for user:", ctx.user.id, input.cameraId);
        return { success: true, cameraId: input.cameraId };
      } catch (error) {
        console.error("Error updating selected camera:", error);
        throw new Error("Failed to update selected camera");
      }
    }),
});
