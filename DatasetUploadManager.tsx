import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, Loader2, CheckCircle, AlertCircle, Trash2 } from "lucide-react";
import { roboflowManager } from "@/lib/roboflowManager";
import type { DifficultSample } from "@/lib/roboflowManager";

interface DatasetUploadManagerProps {
  onUploadSuccess?: () => void;
}

/**
 * Dataset Upload Manager Component
 * Manages difficult samples and uploads to Roboflow for training
 * NO LIVE INFERENCE - Only dataset management
 */
export const DatasetUploadManager: React.FC<DatasetUploadManagerProps> = ({ onUploadSuccess }) => {
  const [queueSize, setQueueSize] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });
  const [datasetStatus, setDatasetStatus] = useState<string>("unknown");

  // Initialize Roboflow manager on mount
  useEffect(() => {
    const apiKey = import.meta.env.VITE_ROBOFLOW_API_KEY;
    const projectId = import.meta.env.VITE_ROBOFLOW_PROJECT_ID;
    const workspace = import.meta.env.VITE_ROBOFLOW_WORKSPACE;

    if (apiKey && projectId && workspace) {
      roboflowManager.initialize({ apiKey, projectId, workspace });
      console.log("[DatasetUploadManager] Roboflow initialized");
    } else {
      console.warn("[DatasetUploadManager] Missing Roboflow credentials");
    }
  }, []);

  // Update queue size periodically
  useEffect(() => {
    const interval = setInterval(() => {
      setQueueSize(roboflowManager.getQueueSize());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Check dataset status periodically
  useEffect(() => {
    const checkStatus = async () => {
      const status = await roboflowManager.getDatasetStatus();
      if (status.success) {
        setDatasetStatus(status.status || "unknown");
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, []);

  const handleUploadBatch = async () => {
    if (queueSize === 0) {
      setUploadStatus({
        type: "error",
        message: "No samples to upload",
      });
      return;
    }

    setIsUploading(true);
    try {
      const result = await roboflowManager.uploadBatch();

      setUploadStatus({
        type: result.success ? "success" : "error",
        message: result.message,
      });

      if (result.success) {
        setQueueSize(0);
        onUploadSuccess?.();
      }
    } catch (error) {
      setUploadStatus({
        type: "error",
        message: error instanceof Error ? error.message : "Upload failed",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleClearQueue = () => {
    if (confirm("Clear all pending samples?")) {
      roboflowManager.clearQueue();
      setQueueSize(0);
      setUploadStatus({ type: null, message: "" });
    }
  };

  const managerStatus = roboflowManager.getStatus();

  return (
    <Card className="w-full bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Dataset Upload Manager
        </CardTitle>
        <CardDescription>
          Manage difficult samples and upload to Roboflow for model training
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Status Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-sm text-slate-600 dark:text-slate-400">Queue Size</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{queueSize}</div>
            <div className="text-xs text-slate-500 mt-1">samples pending</div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-sm text-slate-600 dark:text-slate-400">Status</div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white capitalize">
              {datasetStatus}
            </div>
            <div className="text-xs text-slate-500 mt-1">dataset version</div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-sm text-slate-600 dark:text-slate-400">Uploading</div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white">
              {isUploading ? "Yes" : "No"}
            </div>
            <div className="text-xs text-slate-500 mt-1">in progress</div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-sm text-slate-600 dark:text-slate-400">Initialized</div>
            <div className="text-lg font-semibold text-slate-900 dark:text-white">
              {managerStatus.initialized ? "Yes" : "No"}
            </div>
            <div className="text-xs text-slate-500 mt-1">roboflow ready</div>
          </div>
        </div>

        {/* Project Info */}
        {managerStatus.initialized && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-3 rounded-lg">
            <p className="text-sm text-blue-900 dark:text-blue-100">
              <strong>Project:</strong> {managerStatus.workspace}/{managerStatus.projectId}
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-200 mt-1">
              Difficult samples will be uploaded here for model training
            </p>
          </div>
        )}

        {/* Status Messages */}
        {uploadStatus.type && (
          <div
            className={`p-3 rounded-lg flex items-start gap-3 ${
              uploadStatus.type === "success"
                ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800"
                : "bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800"
            }`}
          >
            {uploadStatus.type === "success" ? (
              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
            )}
            <p
              className={`text-sm ${
                uploadStatus.type === "success"
                  ? "text-green-900 dark:text-green-100"
                  : "text-red-900 dark:text-red-100"
              }`}
            >
              {uploadStatus.message}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            onClick={handleUploadBatch}
            disabled={queueSize === 0 || isUploading}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload Batch ({queueSize})
              </>
            )}
          </Button>

          <Button
            onClick={handleClearQueue}
            disabled={queueSize === 0 || isUploading}
            variant="outline"
            className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        {/* Info */}
        <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-lg text-xs text-slate-600 dark:text-slate-400">
          <p>
            <strong>How it works:</strong> Difficult samples are automatically captured during
            scanning. When the queue reaches 10+ samples or you manually upload, they're sent to
            Roboflow for annotation and model training. No live inference happens here.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};

export default DatasetUploadManager;
