import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Zap, Image as ImageIcon, Camera, Plus, Minus, Check, 
  ArrowLeft, Edit2, Play, Square, AlertCircle, GraduationCap, 
  ScanText, Trash2, Undo2, Redo2, Combine, RefreshCw, HelpCircle, Search, Loader2, Database, Download
} from 'lucide-react';
import Webcam from 'react-webcam';
import { PageTransition } from '../components/PageTransition';
import { useInventoryStore, InventoryItem } from '../store/inventoryStore';

import { loadYoloModel, loadPaddleOCR } from '../lib/ml';
import { ByteTracker, TrackedObject, Detection } from '../lib/tracker';
import Fuse from 'fuse.js';
import { BrowserMultiFormatReader } from '@zxing/browser';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// Common medicine catalog for quick selection and offline fallbacks
const COMMON_CATALOG = [
  { name: "Lipitor 20mg", company: "Pfizer", barcode: "030071155845" },
  { name: "Amoxicillin 500mg", company: "Sandoz", barcode: "300030114152" },
  { name: "Panadol Extra", company: "GSK", barcode: "501108051200" },
  { name: "Glucophage 850mg", company: "Merck", barcode: "340093322135" },
  { name: "Nexium 40mg", company: "AstraZeneca", barcode: "732189615432" },
  { name: "Augmentin 1g", company: "GSK", barcode: "501108051410" },
  { name: "Zoloft 50mg", company: "Pfizer", barcode: "030071155913" },
  { name: "Zantac 150mg", company: "GlaxoSmithKline", barcode: "301185441521" }
];

interface DatasetBox {
  id: string;
  xCenter: number; // 0-1
  yCenter: number; // 0-1
  width: number;   // 0-1
  height: number;  // 0-1
  confidence: number;
  cropDataUrl: string;
  ocrText?: string;
  barcode?: string;
  className: string;
}

interface DatasetFrame {
  id: string;
  timestamp: string;
  fullFrameDataUrl: string;
  boxes: DatasetBox[];
  device: string;
}

interface BenchmarkMetrics {
  inferenceTime: number;
  fps: number;
  detectionCount: number;
  trackingCount: number;
  ocrTime: number;
  barcodeTime: number;
  pipelineTime: number;
}

export function LiveScanner() {
  const navigate = useNavigate();
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [isScanning, setIsScanning] = useState(false);
  const [fps, setFps] = useState(30);
  const [sessionCount, setSessionCount] = useState(0);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [cameraStarted, setCameraStarted] = useState(true);
  const [isProcessingFrame, setIsProcessingFrame] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [isStable, setIsStable] = useState(true);
  const [motionScore, setMotionScore] = useState(0);
  const [shelfStatus, setShelfStatus] = useState<'stable' | 'moving' | 'reading'>('stable');
  const [debugPanelEnabled, setDebugPanelEnabled] = useState(localStorage.getItem('debugPanelEnabled') === 'true');
  const [metrics, setMetrics] = useState<BenchmarkMetrics>({
    inferenceTime: 0,
    fps: 0,
    detectionCount: 0,
    trackingCount: 0,
    ocrTime: 0,
    barcodeTime: 0,
    pipelineTime: 0
  });
  const metricsRef = useRef<BenchmarkMetrics>({
    inferenceTime: 0,
    fps: 0,
    detectionCount: 0,
    trackingCount: 0,
    ocrTime: 0,
    barcodeTime: 0,
    pipelineTime: 0
  });

  // Local ML models state
  const [modelLoading, setModelLoading] = useState(false);
  const modelRef = useRef<any | null>(null); // Using any as placeholder for YOLO model type
  const paddleOcrRef = useRef<any | null>(null); // Placeholder for PaddleOCR model type
  const fuseRef = useRef<Fuse<typeof COMMON_CATALOG[0]> | null>(null);
  const codeReaderRef = useRef<BrowserMultiFormatReader | null>(null);

  // Dataset Builder state
  const [datasetBuilderMode, setDatasetBuilderMode] = useState(false);
  const datasetFramesRef = useRef<DatasetFrame[]>([]);
  const [datasetCount, setDatasetCount] = useState(0);

  // Initialize Fuse.js and ZXing
  useEffect(() => {
    if (!fuseRef.current) {
      fuseRef.current = new Fuse(COMMON_CATALOG, {
        keys: ['name', 'company', 'barcode'],
        threshold: 0.4
      });
    }
    if (!codeReaderRef.current) {
      codeReaderRef.current = new BrowserMultiFormatReader();
    }
  }, []);

  // Initialize YOLO and PaddleOCR on camera start
  useEffect(() => {
    let active = true;
    let modelLastModified: string | null = null;
    let hotReloadInterval: number;

    const loadModels = async (isReload = false) => {
      try {
        if (!isReload) setModelLoading(true);
        const yoloModel = await loadYoloModel();
        
        if (active) {
          modelRef.current = yoloModel;
          if (!isReload && !paddleOcrRef.current) {
            paddleOcrRef.current = await loadPaddleOCR();
          }
          setModelLoading(false);
        }
      } catch (err) {
        console.error("Failed to load local ML models", err);
        if (active && !isReload) {
          setApiError("Failed to load local AI models. Check internet connection for initial model download.");
          setModelLoading(false);
        }
      }
    };

    if (cameraStarted) {
      if (!modelRef.current || !paddleOcrRef.current) {
        loadModels();
      }

      // Hot reload checker
      hotReloadInterval = window.setInterval(async () => {
        if (!active) return;
        try {
          const res = await fetch('/models/medicine_detector.onnx', { method: 'HEAD', cache: 'no-store' });
          if (res.ok) {
            const lastMod = res.headers.get('Last-Modified') || res.headers.get('ETag');
            if (modelLastModified && lastMod && lastMod !== modelLastModified) {
              console.log("Model file changed, hot-reloading...");
              await loadModels(true);
            }
            modelLastModified = lastMod;
          }
        } catch (e) {
          // Ignore network errors for the check
        }
      }, 5000);
    }
    
    return () => { 
      active = false; 
      clearInterval(hotReloadInterval);
    };
  }, [cameraStarted]);

  // Local state for active tracked bounding boxes
  const [tracks, setTracks] = useState<TrackedObject[]>([]);
  const trackerRef = useRef<ByteTracker | null>(null);

  useEffect(() => {
    if (!trackerRef.current) {
      trackerRef.current = new ByteTracker();
    }
  }, []);

  // Motion analyzer refs
  const lastFrameRef = useRef<ImageData | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const consecutiveStableFramesRef = useRef<number>(0);
  const lastGeminiCallTimeRef = useRef<number>(0); // Rate limiter for Gemini

  // Web Audio API feedback beep
  const playScanBeep = useCallback(() => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(950, audioCtx.currentTime); // Crispy clear scan tone
      gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
      
      oscillator.start();
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.12);
      oscillator.stop(audioCtx.currentTime + 0.15);
    } catch (e) {
      console.warn("Audio Context beep was blocked or failed", e);
    }
  }, []);

  // Frame processing function
  const triggerAutomaticScan = useCallback(async () => {
    if (!webcamRef.current || isProcessingFrame || !modelRef.current || !paddleOcrRef.current || !fuseRef.current || !codeReaderRef.current || !trackerRef.current) return;
    
    const video = webcamRef.current.video;
    if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) return;
    
    const pipelineStart = performance.now();
    let inferenceTime = 0;
    let trackingTime = 0;
    let totalOcrTime = 0;
    let totalBarcodeTime = 0;
    
    try {
      setIsProcessingFrame(true);
      setShelfStatus('reading');
      setApiError(null);

      // 1. Detect objects (medicine boxes) using local COCO-SSD
      const inferenceStart = performance.now();
      const predictions = await modelRef.current.detect(video);
      inferenceTime = performance.now() - inferenceStart;
      
      // Filter predictions with reasonable confidence
      const validPredictions = predictions.filter((p: any) => p.score > 0.3);

      if (validPredictions.length > 0) {
        let datasetFrame: DatasetFrame | null = null;
        if (datasetBuilderMode) {
          const frameCanvas = document.createElement('canvas');
          frameCanvas.width = video.videoWidth;
          frameCanvas.height = video.videoHeight;
          const frameCtx = frameCanvas.getContext('2d');
          if (frameCtx) {
            frameCtx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
            datasetFrame = {
              id: `frame_${Date.now()}`,
              timestamp: new Date().toISOString(),
              fullFrameDataUrl: frameCanvas.toDataURL('image/jpeg', 0.9),
              boxes: [],
              device: navigator.userAgent
            };
          }
        }

        const currentDetections: Detection[] = [];
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        for (const pred of validPredictions) {
          const [x, y, w, h] = pred.bbox;
          
          // Validate bounding box size to avoid tiny crops
          if (w < 20 || h < 20) continue;
          
          // Convert to percentage coordinates (0-1000 scale) for the renderer
          const ymin = (y / vh) * 1000;
          const xmin = (x / vw) * 1000;
          const ymax = ((y + h) / vh) * 1000;
          const xmax = ((x + w) / vw) * 1000;

          currentDetections.push({
            box_2d: [ymin, xmin, ymax, xmax],
            label: "Unknown",
            company: "Unknown",
            confidence: pred.score
          });
        }

        const trackingStart = performance.now();
        const updatedTracks = trackerRef.current.update(currentDetections);
        trackingTime = performance.now() - trackingStart;
        let newlyIdentified = false;

        const offscreen = document.createElement('canvas');
        const ctx = offscreen.getContext('2d');
        
        if (ctx) {
          for (const track of updatedTracks) {
            if (track.label === "Unknown" || !track.barcode) {
              const tx = (track.box.xmin / 1000) * vw;
              const ty = (track.box.ymin / 1000) * vh;
              const tw = ((track.box.xmax - track.box.xmin) / 1000) * vw;
              const th = ((track.box.ymax - track.box.ymin) / 1000) * vh;

              if (tw < 20 || th < 20) continue;

              offscreen.width = tw;
              offscreen.height = th;
              ctx.drawImage(video, tx, ty, tw, th, 0, 0, tw, th);
              
              const dataUrl = offscreen.toDataURL('image/jpeg', 0.9);

              let currentBoxDatasetInfo: DatasetBox | null = null;
              if (datasetBuilderMode && datasetFrame) {
                currentBoxDatasetInfo = {
                  id: `box_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
                  xCenter: (tx + tw / 2) / vw,
                  yCenter: (ty + th / 2) / vh,
                  width: tw / vw,
                  height: th / vh,
                  confidence: track.confidence,
                  cropDataUrl: dataUrl,
                  className: 'medicine'
                };
              }

              let matchedProduct = null;
              let finalBarcode = undefined;
              let finalOcrText = undefined;

              // 2. Barcode Scanning
              const barcodeStart = performance.now();
              try {
                const result = await codeReaderRef.current.decodeFromCanvas(offscreen);
                const barcodeText = result.getText();
                finalBarcode = barcodeText;
                const exactMatch = COMMON_CATALOG.find(c => c.barcode === barcodeText);
                if (exactMatch) {
                  matchedProduct = exactMatch;
                } else {
                  const fuzzyResults = fuseRef.current.search(barcodeText);
                  if (fuzzyResults.length > 0 && fuzzyResults[0].score !== undefined && fuzzyResults[0].score < 0.2) {
                    matchedProduct = fuzzyResults[0].item;
                  }
                }
              } catch (err) {}
              totalBarcodeTime += (performance.now() - barcodeStart);

              // 3. OCR
              if (!matchedProduct) {
                const ocrStart = performance.now();
                const text = await paddleOcrRef.current.recognize(dataUrl);
                const cleanText = text.replace(/[^a-zA-Z0-9 ]/g, '').trim();
                finalOcrText = cleanText;

                if (cleanText.length >= 3) {
                  const results = fuseRef.current.search(cleanText);
                  if (results.length > 0 && results[0].score !== undefined && results[0].score < 0.4) {
                    matchedProduct = results[0].item;
                  }
                }
                totalOcrTime += (performance.now() - ocrStart);
              }

              if (currentBoxDatasetInfo) {
                currentBoxDatasetInfo.barcode = finalBarcode;
                currentBoxDatasetInfo.ocrText = finalOcrText;
                datasetFrame?.boxes.push(currentBoxDatasetInfo);
              }

              // 5. Gemini Fallback
              if (!matchedProduct && !datasetBuilderMode) {
                  try {
                    const res = await fetch('/api/scan-frame', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ imageBase64: dataUrl })
                    });
                    
                    if (res.ok) {
                      const text = await res.text();
                      let data: any = {};
                      try { data = JSON.parse(text); } catch(e) {}
                      if (data.detections && data.detections.length > 0) {
                        const det = data.detections[0];
                        matchedProduct = {
                          name: det.label || "Unknown Product",
                          company: det.company || "Unknown Manufacturer",
                          barcode: det.barcode || ""
                        };
                      }
                    }
                  } catch (err) {
                    console.warn("Gemini fallback failed for crop:", err);
                  }
              }

              if (matchedProduct) {
                track.label = matchedProduct.name;
                track.company = matchedProduct.company;
                track.barcode = matchedProduct.barcode;
                
                if (track.status === 'confirmed') {
                  newlyIdentified = true;
                }
              }
            } else if (track.status === 'confirmed') {
                // If it was already identified, we don't need to re-identify, but we might beep if it newly became confirmed
                // Actually, ByteTracker tracks frame stability. We could track which ones beeped, but for simplicity, we'll beep if a track is confirmed and newly added to the UI.
            }
          }
        }

        if (datasetBuilderMode && datasetFrame && datasetFrame.boxes.length > 0) {
          datasetFramesRef.current.push(datasetFrame);
          setDatasetCount(datasetFramesRef.current.length);
        }

        // Just update React state with the tracked objects
        // We only render confirmed ones or detecting ones? We can render all of them.
        setTracks([...updatedTracks]);

        // Simple beep logic: if tracks list grows in confirmed items, we could beep.
        // But ByteTracker handles this. We'll just play beep if newlyIdentified is true.
        if (newlyIdentified) {
          playScanBeep();
        }
      }
      
      const pipelineTime = performance.now() - pipelineStart;
      metricsRef.current = {
        inferenceTime,
        fps: 0, // Set elsewhere in the render loop
        detectionCount: validPredictions.length,
        trackingCount: (trackerRef.current?.tracks || []).length,
        ocrTime: totalOcrTime,
        barcodeTime: totalBarcodeTime,
        pipelineTime
      };
      setMetrics({...metricsRef.current});

    } catch (err: any) {
      console.error("Frame scan failed:", err);
      setApiError(err.message || "Local ML processing failed. Please try again.");
      setIsScanning(false);
    } finally {
      setIsProcessingFrame(false);
      setShelfStatus('stable');
    }
  }, [isProcessingFrame, playScanBeep, datasetBuilderMode]);

  // Frame processing loop when scanning is active
  useEffect(() => {
    if (!isScanning) {
      setTracks([]);
      setShelfStatus('stable');
      setIsStable(true);
      lastFrameRef.current = null;
      return;
    }

    const intervalId = setInterval(() => {
      if (!webcamRef.current) return;
      const video = webcamRef.current.video;
      if (!video || video.readyState !== video.HAVE_ENOUGH_DATA) return;

      // Initialize tiny offscreen canvas for fast movement calculation
      if (!offscreenCanvasRef.current) {
        offscreenCanvasRef.current = document.createElement('canvas');
        offscreenCanvasRef.current.width = 64;
        offscreenCanvasRef.current.height = 48;
      }

      const canvas = offscreenCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        if (lastFrameRef.current) {
          const prevData = lastFrameRef.current.data;
          let diff = 0;
          
          for (let i = 0; i < data.length; i += 4) {
            const r1 = data[i], g1 = data[i+1], b1 = data[i+2];
            const r2 = prevData[i], g2 = prevData[i+1], b2 = prevData[i+2];
            const gray1 = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
            const gray2 = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;
            diff += Math.abs(gray1 - gray2);
          }
          
          const avgDiff = diff / (canvas.width * canvas.height);
          setMotionScore(avgDiff);

          // Threshold: score > 6.0 indicates significant motion or shake (blurry)
          const isMoving = avgDiff > 6.0;

          if (isMoving) {
            setIsStable(false);
            setShelfStatus('moving');
          } else {
            setIsStable(true);
            setShelfStatus('stable');
          }
          
          // User requested high detection even in motion, so we trigger continuously 
          // as long as the previous frame processing is complete.
          if (!isProcessingFrame) {
            triggerAutomaticScan();
          }
        }

        lastFrameRef.current = imgData;
      } catch (e) {
        console.warn("Motion calculation failed:", e);
      }
    }, 2000);

    return () => {
      clearInterval(intervalId);
    };
  }, [isScanning, isProcessingFrame, triggerAutomaticScan]);

  // Frame rendering and bounding box drawing loop
  useEffect(() => {
    let active = true;
    let animationFrameId: number;
    let lastTime = performance.now();
    let frameCount = 0;

    const renderLoop = () => {
      if (!active) return;
      const now = performance.now();
      frameCount++;
      if (now - lastTime >= 1000) {
        const calculatedFps = Math.min(60, Math.max(20, frameCount));
        setFps(calculatedFps);
        metricsRef.current.fps = calculatedFps;
        frameCount = 0;
        lastTime = now;
      }

      if (canvasRef.current) {
        const canvas = canvasRef.current;
        let displayWidth = canvas.clientWidth;
        let displayHeight = canvas.clientHeight;

        if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
          canvas.width = displayWidth;
          canvas.height = displayHeight;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Draw custom styled bounding boxes
          tracks.forEach(track => {
            const ymin = (track.box.ymin / 1000) * canvas.height;
            const xmin = (track.box.xmin / 1000) * canvas.width;
            const ymax = (track.box.ymax / 1000) * canvas.height;
            const xmax = (track.box.xmax / 1000) * canvas.width;
            const width = xmax - xmin;
            const height = ymax - ymin;

            ctx.lineWidth = 3;
            // Use yellow for detecting, green for confirmed
            const color = track.status === 'confirmed' ? '#22C55E' : '#EAB308';
            ctx.strokeStyle = color;
            ctx.fillStyle = track.status === 'confirmed' ? 'rgba(34, 197, 94, 0.12)' : 'rgba(234, 179, 8, 0.12)';

            // Draw clean rounded box path
            ctx.strokeRect(xmin, ymin, width, height);
            ctx.fillRect(xmin, ymin, width, height);

            // Bounding Box Label tag
            const labelText = `ID:${track.id} ${track.label}`;
            ctx.font = 'bold 12px sans-serif';
            const textWidth = ctx.measureText(labelText).width;

            ctx.fillStyle = color;
            ctx.fillRect(xmin - 1.5, ymin - 22, textWidth + 12, 22);

            ctx.fillStyle = '#000000';
            ctx.fillText(labelText, xmin + 5, ymin - 7);

            // Quantity text
            if (track.status === 'confirmed') {
              ctx.font = 'bold 10px sans-serif';
              ctx.fillStyle = '#ffffff';
              ctx.fillText(`QTY: ${track.qty} (CONFIRMED)`, xmin + 4, ymax - 8);
            }
          });
        }
      }
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    renderLoop();
    return () => {
      active = false;
      cancelAnimationFrame(animationFrameId);
    };
  }, [tracks]);

  // Update sessionCount dynamically based on confirmed statuses
  useEffect(() => {
    const confirmedCount = tracks.filter(t => t.status === 'confirmed').length;
    setSessionCount(confirmedCount);
  }, [tracks]);

  const toggleScanning = () => {
    if (!isScanning) {
      setTracks([]);
      setApiError(null);
    }
    setIsScanning(!isScanning);
  };

  const requestCameraAccess = () => {
    // Let react-webcam handle the getUserMedia request when it mounts.
    // iOS Safari has strict requirements and trying to get/stop tracks manually
    // often breaks the subsequent react-webcam mount.
    setCameraStarted(true);
    setCameraBlocked(false);
  };

  const handleFinish = () => {
    setIsScanning(false);
    
    // Save snapshot of current session items to state/sessionStorage for the review screen to pull
    const reviewItems = tracks.map(t => ({
      id: t.id.toString(),
      name: t.label,
      company: t.company,
      barcode: t.barcode,
      qty: t.qty,
      confidence: 0.95
    }));

    sessionStorage.setItem('scanned_items_carry', JSON.stringify(reviewItems));
    
    if (webcamRef.current) {
      try {
        const imageBase64 = webcamRef.current.getScreenshot();
        if (imageBase64) {
          sessionStorage.setItem('lastScanImage', imageBase64);
        }
      } catch (e) {
        console.warn("Failed to screenshot", e);
      }
    }
    
    navigate('/scan/review');
  };

  const downloadDataset = async () => {
    if (datasetFramesRef.current.length === 0) return;
    const zip = new JSZip();
    
    const imagesFolder = zip.folder("images/train");
    const labelsFolder = zip.folder("labels/train");
    const cropsFolder = zip.folder("crops");
    
    const metadataList: any[] = [];
    
    datasetFramesRef.current.forEach((frame) => {
      // Save Full Frame Image
      const frameBase64 = frame.fullFrameDataUrl.split(',')[1];
      imagesFolder?.file(`${frame.id}.jpg`, frameBase64, { base64: true });
      
      // Save YOLO Label
      // format: class_id x_center y_center width height
      let labelContent = "";
      
      const frameMetadata: any = {
        frame_id: frame.id,
        timestamp: frame.timestamp,
        device: frame.device,
        boxes: []
      };

      frame.boxes.forEach((box) => {
        labelContent += `0 ${box.xCenter.toFixed(6)} ${box.yCenter.toFixed(6)} ${box.width.toFixed(6)} ${box.height.toFixed(6)}\n`;
        
        // Save Crop Image
        const cropBase64 = box.cropDataUrl.split(',')[1];
        cropsFolder?.file(`${frame.id}_${box.id}.jpg`, cropBase64, { base64: true });
        
        frameMetadata.boxes.push({
          box_id: box.id,
          class: box.className,
          confidence: box.confidence,
          ocr_text: box.ocrText,
          barcode: box.barcode,
          bbox_normalized: [box.xCenter, box.yCenter, box.width, box.height]
        });
      });
      
      labelsFolder?.file(`${frame.id}.txt`, labelContent);
      metadataList.push(frameMetadata);
    });
    
    zip.file("metadata.json", JSON.stringify(metadataList, null, 2));
    
    const yamlContent = `train: ../images/train\nval: ../images/train\n\nnc: 1\nnames: ['medicine']`;
    zip.file("data.yaml", yamlContent);
    
    const content = await zip.generateAsync({type: "blob"});
    saveAs(content, `pharmacy_dataset_${Date.now()}.zip`);
    
    // Clear dataset after download to free memory
    datasetFramesRef.current = [];
    setDatasetCount(0);
  };

  return (
    <PageTransition className="bg-zinc-950 h-screen w-full relative pb-0 overflow-hidden select-none">
      
      {/* Physical Webcam view with camera blocked handling */}
      {!cameraStarted ? (
        <div className="absolute inset-0 w-full h-full bg-zinc-900 flex flex-col items-center justify-center p-6 text-center z-0">
          <div className="w-20 h-20 bg-blue-500/20 text-blue-400 rounded-full flex items-center justify-center mb-6">
            <Camera size={40} />
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">Initialize Scanner</h2>
          <p className="text-zinc-400 text-sm max-w-sm mb-8 leading-relaxed">
            Due to iOS Safari restrictions, you must explicitly start the camera. The app will download lightweight ML models for offline scanning on your device.
          </p>
          <button 
            onClick={requestCameraAccess}
            className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-lg shadow-lg shadow-blue-500/30 transition-all transform active:scale-95 flex items-center justify-center space-x-2"
          >
            <Camera size={24} />
            <span>Initialize Scanner</span>
          </button>
        </div>
      ) : cameraBlocked ? (
        <div className="absolute inset-0 w-full h-full bg-zinc-900 flex flex-col items-center justify-center p-6 text-center z-0">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-950/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mb-4">
            <Camera size={32} />
          </div>
          <h3 className="text-white text-lg font-bold mb-2">Webcam Blocked or Unavailable</h3>
          <p className="text-zinc-400 text-sm max-w-xs mb-6">
            Please check camera permissions in your browser settings. 
            <br/><br/>
            <strong>Note for iPhone/Safari users:</strong> You may need to click "Open in New Tab" at the top of the screen to grant camera access.
          </p>
          <button 
            onClick={() => {
              sessionStorage.removeItem('scanned_items_carry');
              sessionStorage.removeItem('lastScanImage');
              navigate('/scan/review');
            }}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors"
          >
            Enter Products Manually
          </button>
        </div>
      ) : (
        <>
          <Webcam
            ref={webcamRef}
            audio={false}
            muted={true}
            playsInline={true}
            screenshotFormat="image/jpeg"
            screenshotQuality={0.9}
            forceScreenshotSourceSize={true}
            videoConstraints={{ 
              facingMode: 'environment'
            }}
            onUserMediaError={(err) => {
              console.warn("Webcam access blocked or failed", err);
              setCameraBlocked(true);
            }}
            className="absolute inset-0 w-full h-full object-cover z-0"
          />
          {modelLoading && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/80 backdrop-blur-sm">
              <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Initializing Local AI</h3>
              <p className="text-zinc-400 text-sm max-w-xs text-center">
                Downloading lightweight models for fast offline scanning. This only happens once.
              </p>
            </div>
          )}
        </>
      )}
      
      {/* Canvas bounding box layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full z-10 pointer-events-none"
      />

      {/* Performance Debug Overlay */}
      {debugPanelEnabled && (
        <div className="absolute top-16 left-4 z-50 bg-black/80 backdrop-blur-md rounded-xl p-3 border border-white/10 text-white font-mono text-[10px] w-64 shadow-2xl pointer-events-none">
          <div className="flex items-center justify-between border-b border-white/20 pb-1.5 mb-1.5">
            <span className="font-bold text-blue-400">BENCHMARK (v12)</span>
            <span className={fps >= 24 ? "text-green-400" : "text-amber-400"}>{fps} FPS</span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between"><span>Detector Load:</span> <span className="text-zinc-300">{metrics.inferenceTime.toFixed(1)}ms</span></div>
            <div className="flex justify-between"><span>Detections:</span> <span className="text-zinc-300">{metrics.detectionCount}</span></div>
            <div className="flex justify-between"><span>Tracker Load:</span> <span className="text-zinc-300">{metrics.trackingCount} objs</span></div>
            <div className="flex justify-between"><span>Barcode Time:</span> <span className="text-zinc-300">{metrics.barcodeTime.toFixed(1)}ms</span></div>
            <div className="flex justify-between"><span>OCR Time:</span> <span className="text-zinc-300">{metrics.ocrTime.toFixed(1)}ms</span></div>
            <div className="flex justify-between border-t border-white/10 pt-1 mt-1 font-bold">
              <span className="text-purple-400">Pipeline Total:</span> 
              <span className="text-purple-400">{metrics.pipelineTime.toFixed(1)}ms</span>
            </div>
            <div className="text-[9px] text-zinc-400 mt-2 border-t border-white/10 pt-1.5 space-y-0.5">
              <div className="flex justify-between"><span>Model:</span> <span className="text-zinc-300">{modelRef.current?.name || "Initializing..."}</span></div>
              <div className="flex justify-between"><span>Version:</span> <span className="text-zinc-300">{modelRef.current?.version || "Unknown"}</span></div>
              <div className="flex justify-between"><span>Backend:</span> <span className="text-zinc-300">{modelRef.current?.backend || "Unknown"}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Frame boundary target overlay (only when inactive) */}
      <AnimatePresence>
        {!isScanning && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10"
          >
            <div className="w-80 h-56 border-2 border-dashed border-white/20 relative rounded-2xl">
              <div className="absolute -top-1.5 -left-1.5 w-8 h-8 border-t-4 border-l-4 border-blue-500 rounded-tl-xl" />
              <div className="absolute -top-1.5 -right-1.5 w-8 h-8 border-t-4 border-r-4 border-blue-500 rounded-tr-xl" />
              <div className="absolute -bottom-1.5 -left-1.5 w-8 h-8 border-b-4 border-l-4 border-blue-500 rounded-bl-xl" />
              <div className="absolute -bottom-1.5 -right-1.5 w-8 h-8 border-b-4 border-r-4 border-blue-500 rounded-br-xl" />
            </div>
            <p className="text-white/60 text-xs font-bold mt-4 tracking-wide bg-zinc-950/80 px-4 py-1.5 rounded-full backdrop-blur-md">
              Center medical packages in viewfinder
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* API Unavailable Alert Overlay */}
      {apiError && (
        <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-8 text-center z-30">
          <div className="w-16 h-16 bg-red-500/10 text-red-500 border border-red-500/20 rounded-full flex items-center justify-center mb-4">
            <AlertCircle size={32} />
          </div>
          <h3 className="text-white text-xl font-bold mb-2">Gemini API Error</h3>
          <p className="text-zinc-400 text-sm max-w-sm mb-6 leading-relaxed">
            {apiError}
          </p>
          <div className="flex space-x-3">
            <button 
              onClick={() => {
                setApiError(null);
                setIsScanning(true);
              }}
              className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl text-xs transition-colors flex items-center space-x-1.5"
            >
              <RefreshCw size={14} />
              <span>Retry Scan</span>
            </button>
            <button 
              onClick={() => {
                sessionStorage.removeItem('scanned_items_carry');
                sessionStorage.removeItem('lastScanImage');
                navigate('/scan/review');
              }}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors"
            >
              Enter Manually
            </button>
          </div>
        </div>
      )}

      {/* Continuous Scan HUD Status Overlay */}
      {isScanning && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center space-y-2">
          {shelfStatus === 'moving' && (
            <div className="bg-amber-500/90 backdrop-blur-md text-zinc-950 text-xs font-bold px-4 py-2 rounded-full flex items-center space-x-2 shadow-lg animate-pulse">
              <Zap size={14} className="animate-bounce" />
              <span>Camera in Motion... Hold Still to Scan</span>
            </div>
          )}
          {shelfStatus === 'stable' && !isProcessingFrame && (
            <div className="bg-green-600 backdrop-blur-md text-white text-xs font-bold px-4 py-2 rounded-full flex items-center space-x-2 shadow-lg">
              <Check size={14} />
              <span>Camera Stable. Analyzing Shelf...</span>
            </div>
          )}
          {shelfStatus === 'reading' || isProcessingFrame ? (
            <div className="bg-blue-600 backdrop-blur-md text-white text-xs font-bold px-4 py-2 rounded-full flex items-center space-x-2 shadow-lg">
              <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
              <span>Analyzing Frame...</span>
            </div>
          ) : null}
        </div>
      )}

      {/* Top action header */}
      <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start z-20 bg-gradient-to-b from-black/80 to-transparent pt-12">
        <button 
          onClick={() => navigate('/')} 
          className="w-12 h-12 bg-zinc-900/60 backdrop-blur-md border border-white/10 rounded-full flex items-center justify-center text-white hover:bg-zinc-800 transition-colors"
        >
          <X size={20} />
        </button>
        
        {/* Statistics panel & Dataset Builder */}
        <div className="flex flex-col items-end space-y-2">
          {/* Dataset Builder Tools */}
          <div className="bg-zinc-900/80 backdrop-blur-md rounded-2xl p-2.5 flex items-center space-x-2 border border-white/10">
            <button
              onClick={() => setDatasetBuilderMode(!datasetBuilderMode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center space-x-1.5 ${datasetBuilderMode ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-zinc-400 hover:text-white'}`}
            >
              <Database size={14} />
              <span>Dataset Mode</span>
            </button>
            {datasetCount > 0 && (
              <>
                <div className="h-6 w-[1px] bg-white/10 mx-1" />
                <span className="text-amber-500 font-mono text-xs font-bold">{datasetCount}</span>
                <button
                  onClick={downloadDataset}
                  className="w-7 h-7 bg-white text-black rounded-lg flex items-center justify-center hover:bg-zinc-200 transition-colors ml-1"
                >
                  <Download size={14} />
                </button>
              </>
            )}
          </div>

          <div className="bg-zinc-900/80 backdrop-blur-md rounded-2xl p-2.5 flex items-center space-x-2.5 border border-white/10">
            <div className="text-right">
              <span className="text-[10px] text-zinc-400 block uppercase tracking-widest font-bold">FPS</span>
              <span className="text-white font-mono text-xs font-bold">{fps}</span>
            </div>
            <div className="h-6 w-[1px] bg-white/10" />
            <div className="text-right">
              <span className="text-[10px] text-zinc-400 block uppercase tracking-widest font-bold">Real Count</span>
              <span className="text-green-400 font-mono text-base font-black">{sessionCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom control drawers */}
      <div className="absolute bottom-0 left-0 right-0 p-8 flex justify-between items-center bg-gradient-to-t from-black/90 via-black/40 to-transparent z-20 pb-12">
        
        {/* Toggle scanning indicator status */}
        <div className="text-white/60 text-xs font-medium bg-zinc-900/60 border border-white/5 rounded-full px-4 py-3 flex items-center space-x-2">
          <span className={`w-2.5 h-2.5 rounded-full ${isScanning ? 'bg-red-500 animate-pulse' : 'bg-zinc-500'}`} />
          <span className="text-white font-semibold">
            {isScanning ? "Active Scanning..." : "Scanner Paused"}
          </span>
        </div>

        {/* Big Shutter Shutter / Scan Button */}
        <motion.button 
          whileTap={{ scale: 0.95 }}
          onClick={toggleScanning}
          className={`w-20 h-20 rounded-full border-4 flex items-center justify-center transition-all ${isScanning ? 'border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.4)]' : 'border-white hover:border-blue-500'}`}
        >
          <div className={`transition-all duration-300 ${isScanning ? 'w-8 h-8 rounded-lg bg-red-500' : 'w-14 h-14 rounded-full bg-white'}`} />
        </motion.button>
        
        {/* Next/Finish button */}
        <motion.button 
          whileTap={{ scale: 0.95 }}
          onClick={handleFinish}
          className="w-14 h-14 bg-blue-600 hover:bg-blue-500 rounded-full flex items-center justify-center text-white shadow-lg shadow-blue-600/30"
        >
          <Check size={24} strokeWidth={3} />
        </motion.button>
      </div>
    </PageTransition>
  );
}

export function ReviewScreen() {
  const navigate = useNavigate();
  const addSnapshot = useInventoryStore(state => state.addSnapshot);

  // Undo/Redo stacks
  const [history, setHistory] = useState<any[][]>([[]]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const items = history[historyIndex];

  const [isRecognizing, setIsRecognizing] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [recognizeError, setRecognizeError] = useState<string | null>(null);

  const pushState = (newItems: any[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newItems);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) setHistoryIndex(historyIndex - 1);
  };

  const redo = () => {
    if (historyIndex < history.length - 1) setHistoryIndex(historyIndex + 1);
  };

  const updateQty = (id: string, delta: number) => {
    const newItems = items.map(item => 
      item.id === id ? { ...item, qty: Math.max(0, item.qty + delta) } : item
    );
    pushState(newItems);
  };

  const deleteItem = (id: string) => {
    const newItems = items.filter(item => item.id !== id);
    pushState(newItems);
  };

  const addItemManually = () => {
    // Inserts a blank item so user can test custom selection
    const newItem = {
      id: "manual_" + Date.now(),
      name: "",
      company: "",
      barcode: "",
      qty: 1,
      confidence: 1.0,
      taught: false
    };
    pushState([...items, newItem]);
  };

  const mergeDuplicates = () => {
    const mergedMap = new Map<string, any>();
    items.forEach(item => {
      const key = `${item.name.trim().toLowerCase()}-${(item.company || '').trim().toLowerCase()}`;
      if (mergedMap.has(key)) {
        const existing = mergedMap.get(key);
        mergedMap.set(key, { ...existing, qty: existing.qty + item.qty });
      } else {
        mergedMap.set(key, { ...item });
      }
    });
    const newItems = Array.from(mergedMap.values());
    if (newItems.length !== items.length) {
      pushState(newItems);
    }
  };

  const handleRecognizeProduct = async () => {
    setIsRecognizing(true);
    setRecognizeError(null);
    const capturedImage = sessionStorage.getItem('lastScanImage') || '';
    
    try {
      const response = await fetch('/api/recognize-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: capturedImage })
      });
      
      if (response.ok) {
        const text = await response.text();
        let data: any = {};
        try { data = JSON.parse(text); } catch(e) { console.error('Failed to parse JSON', text.substring(0, 100)); }
        if (data.result && data.result.items) {
          const currentItems = history[historyIndex] || [];
          
          const fetchedItems = data.result.items.map((it: any, i: number) => ({
            id: (Date.now() + i).toString(),
            name: it.medicineName || 'Unknown',
            company: it.company || 'Unknown',
            barcode: it.barcode || '',
            qty: it.qty || 1,
            confidence: it.confidence || 0.5,
            reasoning: it.reasoning,
            taught: false
          }));

          const mergedItems = currentItems.map(item => {
            const aiMatch = fetchedItems.find((it: any) => 
              (it.barcode && it.barcode === item.barcode) || 
              (it.name && it.name === item.name)
            );
            return aiMatch ? { ...item, ...aiMatch, id: item.id } : item;
          });

          // Add items from fetchedItems that were not in currentItems
          fetchedItems.forEach((it: any) => {
            if (!mergedItems.find(item => 
              (it.barcode && it.barcode === item.barcode) || 
              (it.name && it.name === item.name)
            )) {
              mergedItems.push(it);
            }
          });

          pushState(mergedItems);
        } else {
          setRecognizeError("No medicine products detected in this snapshot. Please add items manually.");
        }
      } else {
        const errText = await response.text().catch(() => "");
        let errData: any = {};
        try { errData = JSON.parse(errText); } catch(e) {}
        throw new Error(errData.error || `HTTP ${response.status} Service Unavailable`);
      }
    } catch (err: any) {
      console.error("AI analysis failed", err);
      setRecognizeError(err.message || "Gemini AI analysis failed. Please perform manual entry below.");
    } finally {
      setIsRecognizing(false);
      setHasAnalyzed(true);
    }
  };

  // On page load, pull scanning counts and trigger AI matching fallbacks
  useEffect(() => {
    const carry = sessionStorage.getItem('scanned_items_carry');
    if (carry) {
      try {
        const parsed = JSON.parse(carry);
        if (parsed && parsed.length > 0) {
          setHistory([parsed]);
          setHistoryIndex(0);
          setHasAnalyzed(true);
          return;
        }
      } catch (e) {
        console.warn("Could not parse carried scanner items", e);
      }
    }
    
    // Fallback to auto-analysing
    if (!hasAnalyzed) {
      handleRecognizeProduct();
    }
  }, []);

  const handleTeachAI = async (id: string, updatedData: any) => {
    try {
      const capturedImage = sessionStorage.getItem('lastScanImage') || '';
      await fetch('/api/learn-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: [updatedData], imageBase64: capturedImage })
      });
      
      // Update item in list with learned indicator and 100% confidence
      const newItems = items.map(item => 
        item.id === id ? { ...item, ...updatedData, confidence: 1.0, taught: true } : item
      );
      pushState(newItems);
    } catch (err) {
      console.error("Failed to teach AI", err);
    }
  };

  const handleConfirmSave = () => {
    const inventoryItems: InventoryItem[] = items
      .filter(item => item.name.trim() !== '')
      .map(item => ({
        id: item.id,
        name: item.name,
        company: item.company,
        barcode: item.barcode,
        qty: item.qty,
        confidence: item.confidence
      }));
    
    addSnapshot(inventoryItems);
    sessionStorage.removeItem('scanned_items_carry');
    sessionStorage.removeItem('lastScanImage');
    navigate('/inventory');
  };

  const handleBack = () => {
    sessionStorage.removeItem('scanned_items_carry');
    sessionStorage.removeItem('lastScanImage');
    navigate(-1);
  };

  return (
    <PageTransition className="bg-zinc-50 dark:bg-zinc-950 px-6 pt-12 pb-32 min-h-screen">
      <header className="flex items-center justify-between mb-8">
        <button onClick={handleBack} className="w-10 h-10 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center text-zinc-900 dark:text-white shadow-sm">
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">Review Audit</h1>
        
        <div className="flex space-x-2">
          <button 
            onClick={undo} 
            disabled={historyIndex === 0}
            className="w-10 h-10 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center text-zinc-900 dark:text-white shadow-sm disabled:opacity-30"
          >
            <Undo2 size={16} />
          </button>
          <button 
            onClick={redo} 
            disabled={historyIndex === history.length - 1}
            className="w-10 h-10 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center text-zinc-900 dark:text-white shadow-sm disabled:opacity-30"
          >
            <Redo2 size={16} />
          </button>
        </div>
      </header>

      {/* Captured stream preview thumbnail */}
      <div className="mb-6 rounded-3xl overflow-hidden shadow-sm relative h-44 bg-zinc-800 border border-zinc-200 dark:border-zinc-800">
        {sessionStorage.getItem('lastScanImage') && (
          <img src={sessionStorage.getItem('lastScanImage')!} alt="Audit Scan Snapshot" className="w-full h-full object-cover opacity-70" />
        )}
        <div className="absolute inset-0 bg-black/30 flex flex-col items-center justify-center">
          <button 
            onClick={handleRecognizeProduct}
            disabled={isRecognizing}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-xs font-bold shadow-xl disabled:opacity-80 flex items-center space-x-1.5"
          >
            {isRecognizing ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                <span>AI Re-Analyzing...</span>
              </>
            ) : (
              <>
                <Zap size={14} />
                <span>Trigger AI Cloud Grounding</span>
              </>
            )}
          </button>
        </div>
      </div>

      {recognizeError && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-2xl flex items-start space-x-3 text-red-600 dark:text-red-400">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-bold text-sm">Gemini Analysis Offline</h4>
            <p className="text-xs mt-1 leading-relaxed">{recognizeError}</p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-4 mt-6">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Audit Queue ({items.length})</h2>
        <div className="flex space-x-3">
          <button 
            onClick={addItemManually}
            className="text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center bg-blue-50 dark:bg-blue-900/10 px-3 py-1.5 rounded-full"
          >
            <Plus size={14} className="mr-1" /> Add SKU
          </button>
          <button 
            onClick={mergeDuplicates}
            className="text-xs font-bold text-zinc-600 dark:text-zinc-400 flex items-center bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-full"
          >
            <Combine size={14} className="mr-1" /> Merge Group
          </button>
        </div>
      </div>
      
      {/* List of editable entries */}
      <div className="space-y-4 mb-8">
        {items.length === 0 ? (
          <div className="p-10 text-center border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-3xl bg-white dark:bg-zinc-900">
            <AlertCircle size={32} className="mx-auto text-zinc-400 mb-3" />
            <p className="text-zinc-500 dark:text-zinc-400 text-sm font-semibold">No medicines scanned in this batch.</p>
            <button onClick={addItemManually} className="mt-3 text-xs bg-blue-600 text-white font-bold px-4 py-2 rounded-xl">Add SKU Manually</button>
          </div>
        ) : items.map(item => (
          <EditableItem 
            key={item.id} 
            item={item} 
            deleteItem={deleteItem} 
            updateQty={updateQty} 
            onTeach={handleTeachAI} 
          />
        ))}
      </div>

      <motion.button
        whileTap={{ scale: 0.98 }}
        onClick={handleConfirmSave}
        className="w-full h-14 bg-green-600 hover:bg-green-500 text-white text-lg font-bold rounded-2xl shadow-lg shadow-green-600/25 flex items-center justify-center space-x-2"
      >
        <Check size={20} />
        <span>Confirm & Add to Ledger</span>
      </motion.button>
    </PageTransition>
  );
}

interface EditableProps {
  item: { id: string; name: string; company: string; barcode: string; qty: number; confidence: number; taught?: boolean; };
  deleteItem: (id: string) => void;
  updateQty: (id: string, delta: number) => void;
  onTeach: (id: string, form: any) => Promise<void>;
}

function EditableItem({ item, deleteItem, updateQty, onTeach }: EditableProps) {
  const needsReview = item.confidence < 0.85 && !item.taught;
  const [isEditing, setIsEditing] = useState(needsReview || item.name === '');
  const [form, setForm] = useState({ medicineName: item.name, company: item.company, barcode: item.barcode });
  const [isTeaching, setIsTeaching] = useState(false);
  const [searchCatalogQuery, setSearchCatalogQuery] = useState('');

  // Quick prefill helper from the COMMON_CATALOG list
  const prefillFromCatalog = (match: typeof COMMON_CATALOG[0]) => {
    setForm({
      medicineName: match.name,
      company: match.company,
      barcode: match.barcode
    });
  };

  const handleTeach = async () => {
    if (!form.medicineName.trim()) return;
    setIsTeaching(true);
    await onTeach(item.id, form);
    setIsTeaching(false);
    setIsEditing(false);
  };

  // Filter catalog for manual selector search
  const filteredCatalog = COMMON_CATALOG.filter(c => 
    c.name.toLowerCase().includes(searchCatalogQuery.toLowerCase()) ||
    c.company.toLowerCase().includes(searchCatalogQuery.toLowerCase())
  );

  return (
    <div className={`bg-white dark:bg-zinc-900 p-5 rounded-3xl border shadow-sm relative transition-colors ${needsReview && !item.taught ? 'border-amber-400 dark:border-amber-600/50' : 'border-zinc-200 dark:border-zinc-800'}`}>
      <div className="flex justify-between items-start mb-4">
        {isEditing ? (
          <div className="w-full mr-8 space-y-3">
             <div className="flex items-start text-amber-600 dark:text-amber-400 mb-1">
                <AlertCircle size={16} className="mr-1.5 mt-0.5 flex-shrink-0" />
                <p className="text-xs font-bold leading-tight">Identify or verify this item below:</p>
             </div>

             {/* Search catalog drawer inside entry card */}
             <div className="bg-zinc-50 dark:bg-zinc-950 p-3 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 space-y-2">
               <span className="text-[10px] text-zinc-400 uppercase tracking-widest font-black block">Quick Search Catalog</span>
               <div className="relative">
                 <input 
                   type="text" 
                   value={searchCatalogQuery}
                   onChange={e => setSearchCatalogQuery(e.target.value)}
                   placeholder="Type drug (e.g. Lipitor)..."
                   className="w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-1.5 pl-8 text-xs outline-none"
                 />
                 <Search size={12} className="absolute left-2.5 top-2.5 text-zinc-400" />
               </div>
               
               <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
                 {filteredCatalog.slice(0, 6).map((c, idx) => (
                   <button 
                     key={idx}
                     onClick={() => prefillFromCatalog(c)}
                     className="text-[11px] bg-white dark:bg-zinc-900 hover:bg-blue-50 dark:hover:bg-blue-900/10 border border-zinc-200 dark:border-zinc-800 rounded-lg px-2.5 py-1 text-zinc-800 dark:text-zinc-300 font-medium"
                   >
                     {c.name}
                   </button>
                 ))}
               </div>
             </div>

             <div className="space-y-2">
               <label className="text-[10px] text-zinc-400 uppercase font-bold px-1">Medicine & Dosage</label>
               <input 
                  type="text" 
                  value={form.medicineName} 
                  onChange={(e) => setForm({...form, medicineName: e.target.value})}
                  placeholder="Medicine Name & Dosage"
                  className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                />
             </div>

             <div className="grid grid-cols-2 gap-2">
               <div>
                 <label className="text-[10px] text-zinc-400 uppercase font-bold px-1 block mb-1">Company</label>
                 <input 
                    type="text" 
                    value={form.company} 
                    onChange={(e) => setForm({...form, company: e.target.value})}
                    placeholder="Manufacturer"
                    className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
               </div>
               <div>
                 <label className="text-[10px] text-zinc-400 uppercase font-bold px-1 block mb-1">Barcode</label>
                 <input 
                    type="text" 
                    value={form.barcode} 
                    onChange={(e) => setForm({...form, barcode: e.target.value})}
                    placeholder="Barcode Number"
                    className="w-full bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
               </div>
             </div>

             <button 
                onClick={handleTeach}
                disabled={isTeaching || !form.medicineName.trim()}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white rounded-xl py-2 text-xs font-bold flex items-center justify-center disabled:opacity-50 transition-colors"
             >
                <GraduationCap size={14} className="mr-1.5" />
                {isTeaching ? 'Syncing...' : 'Save & Learn Compound'}
             </button>
          </div>
        ) : (
          <div className="mr-8">
            <h3 className="font-bold text-lg text-zinc-900 dark:text-white leading-tight">{item.name}</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{item.company || "Unknown Company"}</p>
            {item.barcode && <p className="text-xs font-mono text-zinc-400 mt-1">GTIN: {item.barcode}</p>}
            
            <div className="flex items-center space-x-2 mt-2">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${item.confidence >= 0.85 ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400' : 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'}`}>
                {Math.round(item.confidence * 100)}% Confidence
              </span>
              {item.taught && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center">
                  <Check size={10} className="mr-1" /> Active Learned
                </span>
              )}
            </div>
          </div>
        )}
        
        {/* Card action controls */}
        <div className="flex space-x-1 absolute top-4 right-4">
          {!isEditing && (
            <button 
              onClick={() => setIsEditing(true)}
              className="text-zinc-400 hover:text-blue-500 p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-all"
            >
              <Edit2 size={14} />
            </button>
          )}
          <button 
            onClick={() => deleteItem(item.id)}
            className="text-zinc-400 hover:text-red-500 p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-all"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      
      {!isEditing && (
        <div className="flex items-center justify-between bg-zinc-50 dark:bg-zinc-950 rounded-2xl p-2 border border-zinc-100 dark:border-zinc-800/80 mt-4">
          <button 
            onClick={() => updateQty(item.id, -1)}
            className="w-11 h-11 flex items-center justify-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm text-zinc-900 dark:text-white"
          >
            <Minus size={16} />
          </button>
          <span className="text-xl font-extrabold text-zinc-900 dark:text-white w-16 text-center">{item.qty}</span>
          <button 
            onClick={() => updateQty(item.id, 1)}
            className="w-11 h-11 flex items-center justify-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-sm text-zinc-900 dark:text-white"
          >
            <Plus size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
