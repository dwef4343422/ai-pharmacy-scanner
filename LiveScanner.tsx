import React, { useRef, useEffect, useState, useCallback } from "react";
import Webcam from "react-webcam";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Camera, Square, Play, Pause } from "lucide-react";
import { ByteTracker } from "@/lib/tracker";
import { loadONNXModel, runYOLOInference, preprocessFrame, unloadONNXModel } from "@/lib/onnxModelLoader";
import * as ort from "onnxruntime-web";

interface Detection {
  trackId: number;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  className: string;
  isConfirmed: boolean;
  framesSeen: number;
}

interface ScannerState {
  isRunning: boolean;
  isLoading: boolean;
  modelLoaded: boolean;
  modelError?: string;
  detections: Detection[];
  fps: number;
  frameCount: number;
}

/**
 * Live Scanner Component
 * Real-time camera feed with ByteTrack and local YOLO ONNX inference
 * Yellow bounding boxes = detecting, Green = confirmed
 */
export const LiveScanner: React.FC = () => {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();
  const byteTrackerRef = useRef<ByteTracker>(new ByteTracker());
  const modelRef = useRef<ort.InferenceSession | null>(null);
  const lastFrameTimeRef = useRef<number>(Date.now());
  const fpsRef = useRef<number>(0);

  const [state, setState] = useState<ScannerState>({
    isRunning: false,
    isLoading: true,
    modelLoaded: false,
    detections: [],
    fps: 0,
    frameCount: 0,
  });

  // Initialize model on mount
  useEffect(() => {
    const initializeModel = async () => {
      try {
        const result = await loadONNXModel();
        if (result.success && result.model) {
          modelRef.current = result.model;
          setState((prev) => ({
            ...prev,
            modelLoaded: true,
            isLoading: false,
          }));
          console.log("[LiveScanner] ONNX model loaded successfully");
        } else {
          console.warn("[LiveScanner] ONNX model not available, will use COCO-SSD fallback");
          setState((prev) => ({
            ...prev,
            modelLoaded: false,
            isLoading: false,
            modelError: result.error || "Model not available",
          }));
        }
      } catch (error) {
        console.error("[LiveScanner] Model initialization error:", error);
        setState((prev) => ({
          ...prev,
          isLoading: false,
          modelError: error instanceof Error ? error.message : "Unknown error",
        }));
      }
    };

    initializeModel();

    return () => {
      // Cleanup on unmount
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      unloadONNXModel();
    };
  }, []);

  // Process frame with inference
  const processFrame = useCallback(async () => {
    if (!webcamRef.current || !canvasRef.current) return;

    const video = webcamRef.current.video;
    if (!video) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size to match video
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    // Draw video frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Run inference if model is loaded
    if (modelRef.current && state.modelLoaded) {
      try {
        const preprocessed = preprocessFrame(canvas);
        const detections = await runYOLOInference(modelRef.current, preprocessed.data);

        // Update ByteTracker with detections
        const tracks = byteTrackerRef.current.update(detections);

        // Convert tracks to our detection format
        const processedDetections: Detection[] = tracks.map((track) => ({
          trackId: track.track_id,
          x: track.tlwh[0],
          y: track.tlwh[1],
          width: track.tlwh[2],
          height: track.tlwh[3],
          confidence: track.confidence,
          className: track.class_name || "unknown",
          isConfirmed: track.is_activated,
          framesSeen: track.frame_id,
        }));

        setState((prev) => ({
          ...prev,
          detections: processedDetections,
          frameCount: prev.frameCount + 1,
        }));

        // Draw bounding boxes
        drawBoundingBoxes(ctx, processedDetections, canvas.width, canvas.height);
      } catch (error) {
        console.error("[LiveScanner] Inference error:", error);
      }
    } else {
      // Fallback: draw placeholder
      ctx.fillStyle = "rgba(255, 255, 0, 0.1)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "yellow";
      ctx.font = "16px Arial";
      ctx.fillText("Model loading or unavailable...", 10, 30);
    }

    // Calculate FPS
    const now = Date.now();
    const delta = now - lastFrameTimeRef.current;
    if (delta > 1000) {
      fpsRef.current = Math.round((state.frameCount * 1000) / delta);
      setState((prev) => ({
        ...prev,
        fps: fpsRef.current,
        frameCount: 0,
      }));
      lastFrameTimeRef.current = now;
    }

    // Draw FPS
    ctx.fillStyle = "white";
    ctx.font = "bold 16px Arial";
    ctx.fillText(`FPS: ${fpsRef.current}`, 10, 30);
    ctx.fillText(`Detections: ${state.detections.length}`, 10, 55);

    if (state.isRunning) {
      animationFrameRef.current = requestAnimationFrame(processFrame);
    }
  }, [state.isRunning, state.modelLoaded, state.frameCount, state.detections.length]);

  // Start/stop scanning
  const toggleScanning = useCallback(() => {
    setState((prev) => ({ ...prev, isRunning: !prev.isRunning }));
    if (!state.isRunning) {
      animationFrameRef.current = requestAnimationFrame(processFrame);
    }
  }, [state.isRunning, processFrame]);

  // Draw bounding boxes
  const drawBoundingBoxes = (
    ctx: CanvasRenderingContext2D,
    detections: Detection[],
    width: number,
    height: number
  ) => {
    detections.forEach((det) => {
      // Yellow for detecting, Green for confirmed
      const color = det.isConfirmed ? "#00ff00" : "#ffff00";
      const lineWidth = det.isConfirmed ? 3 : 2;

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.strokeRect(det.x, det.y, det.width, det.height);

      // Draw label
      const label = `${det.className} #${det.trackId}`;
      const confidence = (det.confidence * 100).toFixed(0);
      const text = `${label} (${confidence}%)`;

      ctx.fillStyle = color;
      ctx.font = "bold 12px Arial";
      const textMetrics = ctx.measureText(text);
      ctx.fillRect(det.x, det.y - 20, textMetrics.width + 4, 18);

      ctx.fillStyle = det.isConfirmed ? "#000000" : "#000000";
      ctx.fillText(text, det.x + 2, det.y - 5);
    });
  };

  return (
    <div className="w-full space-y-4">
      {/* Camera Feed */}
      <Card className="bg-black border-slate-700">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Live Scanner
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
            {/* Hidden webcam */}
            <Webcam
              ref={webcamRef}
              screenshotFormat="image/jpeg"
              videoConstraints={{
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: "environment",
              }}
              style={{ display: "none" }}
            />

            {/* Canvas overlay */}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full"
              style={{ background: "black" }}
            />

            {/* Loading indicator */}
            {state.isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                <div className="text-center">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto mb-2" />
                  <p className="text-white">Initializing model...</p>
                </div>
              </div>
            )}
          </div>

          {/* Status */}
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
            <div className="bg-slate-800 p-2 rounded text-xs">
              <div className="text-slate-400">Status</div>
              <div className="text-white font-bold">
                {state.isRunning ? "🔴 Recording" : "⚫ Stopped"}
              </div>
            </div>
            <div className="bg-slate-800 p-2 rounded text-xs">
              <div className="text-slate-400">FPS</div>
              <div className="text-white font-bold">{state.fps}</div>
            </div>
            <div className="bg-slate-800 p-2 rounded text-xs">
              <div className="text-slate-400">Detections</div>
              <div className="text-white font-bold">{state.detections.length}</div>
            </div>
            <div className="bg-slate-800 p-2 rounded text-xs">
              <div className="text-slate-400">Model</div>
              <div className={`font-bold ${state.modelLoaded ? "text-green-400" : "text-yellow-400"}`}>
                {state.modelLoaded ? "ONNX" : "Fallback"}
              </div>
            </div>
          </div>

          {/* Error message */}
          {state.modelError && (
            <div className="mt-2 p-2 bg-yellow-900/30 border border-yellow-700 rounded text-sm text-yellow-200">
              ⚠️ {state.modelError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Controls */}
      <div className="flex gap-2">
        <Button
          onClick={toggleScanning}
          disabled={state.isLoading}
          className={`flex-1 ${
            state.isRunning
              ? "bg-red-600 hover:bg-red-700"
              : "bg-green-600 hover:bg-green-700"
          }`}
        >
          {state.isRunning ? (
            <>
              <Pause className="w-4 h-4 mr-2" />
              Stop Scanning
            </>
          ) : (
            <>
              <Play className="w-4 h-4 mr-2" />
              Start Scanning
            </>
          )}
        </Button>

        <Button
          variant="outline"
          className="text-slate-400 hover:text-white"
          onClick={() => {
            // Capture screenshot
            if (canvasRef.current) {
              const link = document.createElement("a");
              link.href = canvasRef.current.toDataURL();
              link.download = `scan_${Date.now()}.png`;
              link.click();
            }
          }}
        >
          <Square className="w-4 h-4" />
        </Button>
      </div>

      {/* Detection List */}
      {state.detections.length > 0 && (
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white text-sm">Active Detections</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {state.detections.map((det) => (
                <div
                  key={det.trackId}
                  className={`p-2 rounded text-xs ${
                    det.isConfirmed
                      ? "bg-green-900/30 border border-green-700"
                      : "bg-yellow-900/30 border border-yellow-700"
                  }`}
                >
                  <div className="font-bold">
                    #{det.trackId} - {det.className}
                  </div>
                  <div className="text-slate-400">
                    Confidence: {(det.confidence * 100).toFixed(0)}% | Frames: {det.framesSeen}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default LiveScanner;
