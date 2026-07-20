import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { ENV } from "./_core/env";

/**
 * Server-side Roboflow API integration
 * Keeps the API key secure on the server, not exposed to the client
 */

export const roboflowRouter = router({
  /**
   * Get Roboflow project status
   * Safe to call from client - doesn't expose API key
   */
  getStatus: publicProcedure.query(async () => {
    try {
      if (!ENV.roboflowApiKey || !ENV.roboflowProjectId || !ENV.roboflowWorkspace) {
        return {
          configured: false,
          message: "Roboflow not configured",
        };
      }

      // Fetch project info from Roboflow API (server-side)
      const response = await fetch(
        `https://api.roboflow.com/${ENV.roboflowWorkspace}/${ENV.roboflowProjectId}?api_key=${ENV.roboflowApiKey}`
      );

      if (!response.ok) {
        return {
          configured: true,
          status: "error",
          message: `Failed to fetch status: ${response.statusText}`,
        };
      }

      const data = await response.json();

      return {
        configured: true,
        status: data.status || "unknown",
        lastVersion: data.latest_version,
        workspace: ENV.roboflowWorkspace,
        projectId: ENV.roboflowProjectId,
      };
    } catch (error) {
      console.error("[Roboflow] Status check error:", error);
      return {
        configured: false,
        message: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }),

  /**
   * Upload difficult samples to Roboflow
   * Server-side upload keeps API key secure
   */
  uploadSamples: publicProcedure
    .input(
      z.object({
        samples: z.array(
          z.object({
            id: z.string(),
            imageBase64: z.string(),
            annotations: z.array(
              z.object({
                classId: z.number(),
                className: z.string(),
                x: z.number(),
                y: z.number(),
                width: z.number(),
                height: z.number(),
              })
            ),
            reason: z.enum(["low_confidence", "ambiguous", "user_correction", "manual"]),
          })
        ),
      })
    )
    .mutation(async ({ input }) => {
      try {
        if (!ENV.roboflowApiKey || !ENV.roboflowProjectId || !ENV.roboflowWorkspace) {
          return {
            success: false,
            message: "Roboflow not configured",
          };
        }

        const formData = new FormData();

        // Process each sample
        for (let i = 0; i < input.samples.length; i++) {
          const sample = input.samples[i];

          // Convert base64 to blob
          const byteCharacters = atob(sample.imageBase64);
          const byteNumbers = new Array(byteCharacters.length);
          for (let j = 0; j < byteCharacters.length; j++) {
            byteNumbers[j] = byteCharacters.charCodeAt(j);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const imageBlob = new Blob([byteArray], { type: "image/jpeg" });

          // Add image
          formData.append("file", imageBlob, `sample_${sample.id}.jpg`);

          // Generate YOLO annotation
          const yoloLines = sample.annotations
            .map((ann) => `${ann.classId} ${ann.x} ${ann.y} ${ann.width} ${ann.height}`)
            .join("\n");

          const annotationBlob = new Blob([yoloLines], { type: "text/plain" });
          formData.append(`annotation_${i}`, annotationBlob, `sample_${sample.id}.txt`);
        }

        // Add metadata
        formData.append("batch_id", `batch_${Date.now()}`);
        formData.append("sample_count", String(input.samples.length));

        // Upload to Roboflow (server-side, API key is secure)
        const response = await fetch(
          `https://api.roboflow.com/${ENV.roboflowWorkspace}/${ENV.roboflowProjectId}/upload?api_key=${ENV.roboflowApiKey}`,
          {
            method: "POST",
            body: formData,
          }
        );

        if (!response.ok) {
          const error = await response.text();
          console.error("[Roboflow] Upload error:", error);
          return {
            success: false,
            message: `Upload failed: ${error}`,
          };
        }

        const result = await response.json();

        return {
          success: true,
          datasetVersion: result.dataset_version,
          message: `Uploaded ${input.samples.length} samples successfully`,
        };
      } catch (error) {
        console.error("[Roboflow] Upload error:", error);
        return {
          success: false,
          message: error instanceof Error ? error.message : "Upload failed",
        };
      }
    }),

  /**
   * Get model download URL (if available)
   * Server-side to keep API key secure
   */
  getModelUrl: publicProcedure.query(async () => {
    try {
      if (!ENV.roboflowApiKey || !ENV.roboflowProjectId || !ENV.roboflowWorkspace) {
        return {
          available: false,
          message: "Roboflow not configured",
        };
      }

      // Fetch latest model version
      const response = await fetch(
        `https://api.roboflow.com/${ENV.roboflowWorkspace}/${ENV.roboflowProjectId}/model?api_key=${ENV.roboflowApiKey}`
      );

      if (!response.ok) {
        return {
          available: false,
          message: "No model available yet",
        };
      }

      const data = await response.json();

      return {
        available: true,
        modelUrl: data.model_url,
        version: data.version,
        format: data.format,
      };
    } catch (error) {
      console.error("[Roboflow] Model URL error:", error);
      return {
        available: false,
        message: error instanceof Error ? error.message : "Failed to get model URL",
      };
    }
  }),
});

export type RoboflowRouter = typeof roboflowRouter;
