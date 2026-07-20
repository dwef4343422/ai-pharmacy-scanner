import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";

/**
 * Settings tRPC router for managing user preferences.
 * Handles: Gemini API key, confidence threshold, camera selection, theme, debug mode.
 */

export const settingsRouter = router({
  /**
   * Get user settings (or create defaults if not exists).
   */
  get: protectedProcedure.query(async ({ ctx }) => {
    try {
      // In a real implementation, query the database for user_settings
      // For now, return defaults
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
        // In a real implementation, upsert into user_settings table
        // For now, just validate and return success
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

  /**
   * Update Gemini API key (should be encrypted in production).
   */
  updateGeminiApiKey: protectedProcedure
    .input(z.object({ apiKey: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        console.log("Gemini API key updated for user:", ctx.user.id);
        // In production, encrypt the API key before storing
        return { success: true, message: "API key updated" };
      } catch (error) {
        console.error("Error updating Gemini API key:", error);
        throw new Error("Failed to update Gemini API key");
      }
    }),
});
