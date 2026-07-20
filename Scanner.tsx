import { useRef, useState, useCallback, useEffect } from 'react';
import { Camera, Loader2, AlertCircle, CheckCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

interface ScanResult {
  medicineName: string;
  dosage: string | null;
  confidence: number;
  matchConfidence: number;
  identificationMethod: 'ocr' | 'fuzzy' | 'gemini';
  frameUrl?: string;
}

export default function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanResults, setScanResults] = useState<ScanResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const runOCRMutation = trpc.medicine.runOCR.useMutation();

  // Initialize camera stream
  useEffect(() => {
    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setIsStreaming(true);
          setError(null);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to access camera';
        setError(message);
        toast.error('Camera access denied. Please enable camera permissions.');
      }
    };

    initCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Capture frame and run OCR
  const captureAndScan = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;

    try {
      setIsScanning(true);
      setError(null);

      // Capture frame from video
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) throw new Error('Failed to get canvas context');

      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx.drawImage(videoRef.current, 0, 0);

      // Convert to base64
      const imageBase64 = canvasRef.current.toDataURL('image/jpeg').split(',')[1];

      // Run OCR via tRPC
      const result = await runOCRMutation.mutateAsync({ imageBase64 });

      if (result.success && 'ocr' in result && 'match' in result && result.ocr && result.match) {
        const newResult: ScanResult = {
          medicineName: result.ocr.medicineName,
          dosage: result.ocr.dosage,
          confidence: result.ocr.ocrConfidence,
          matchConfidence: result.match.confidence,
          identificationMethod: result.match.medicine ? 'fuzzy' : 'ocr',
        };

        setScanResults((prev) => [newResult, ...prev]);
        toast.success(`Detected: ${result.ocr.medicineName}`);
      } else {
        setError(result.error || 'OCR processing failed');
        toast.error('Failed to process image');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Scan failed';
      setError(message);
      toast.error(message);
    } finally {
      setIsScanning(false);
    }
  }, [runOCRMutation]);

  const handleClearResults = () => {
    setScanResults([]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <Camera className="w-6 h-6 text-blue-600" />
            <h1 className="text-3xl font-bold text-slate-900">Medicine Scanner</h1>
          </div>
          <p className="text-slate-600">Point camera at medicine package and tap to scan</p>
        </div>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Camera Feed */}
        <Card className="overflow-hidden mb-6 shadow-lg">
          <div className="relative bg-black aspect-video">
            {isStreaming ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                {/* Crosshair overlay */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-32 h-32 border-2 border-blue-400 rounded-lg opacity-50" />
                </div>
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-white animate-spin" />
              </div>
            )}
          </div>
        </Card>

        {/* Hidden canvas for frame capture */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Capture Button */}
        <div className="flex gap-3 mb-6">
          <Button
            onClick={captureAndScan}
            disabled={!isStreaming || isScanning}
            size="lg"
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isScanning ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 mr-2" />
                Capture & Scan
              </>
            )}
          </Button>

          {scanResults.length > 0 && (
            <Button
              onClick={handleClearResults}
              variant="outline"
              size="lg"
              className="px-6"
            >
              Clear
            </Button>
          )}
        </div>

        {/* Scan Results */}
        {scanResults.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Recent Scans</h2>
            {scanResults.map((result, idx) => (
              <Card key={idx} className="p-4 border-l-4 border-l-blue-500">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      {result.matchConfidence > 0.7 ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-amber-600" />
                      )}
                      <h3 className="font-semibold text-slate-900">{result.medicineName}</h3>
                    </div>

                    {result.dosage && (
                      <p className="text-sm text-slate-600 mb-2">Dosage: {result.dosage}</p>
                    )}

                    {/* Confidence Indicators */}
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">OCR Confidence:</span>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500"
                              style={{ width: `${result.confidence * 100}%` }}
                            />
                          </div>
                          <span className="text-slate-600 w-10 text-right">
                            {Math.round(result.confidence * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Match Confidence:</span>
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-green-500"
                              style={{ width: `${result.matchConfidence * 100}%` }}
                            />
                          </div>
                          <span className="text-slate-600 w-10 text-right">
                            {Math.round(result.matchConfidence * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="text-slate-600">
                        Method: <span className="font-medium capitalize">{result.identificationMethod}</span>
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setScanResults((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Empty State */}
        {scanResults.length === 0 && !error && (
          <Card className="p-8 text-center border-dashed">
            <Camera className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600">No scans yet. Point camera at a medicine package and tap Capture & Scan</p>
          </Card>
        )}
      </div>
    </div>
  );
}
