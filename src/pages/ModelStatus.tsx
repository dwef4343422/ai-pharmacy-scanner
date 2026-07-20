import React, { useState, useEffect, useRef } from 'react';
import { PageTransition } from '../components/PageTransition';
import { ArrowLeft, Cpu, Activity, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { loadYoloModel, ObjectDetector } from '../lib/ml';

export function ModelStatus() {
  const navigate = useNavigate();
  const [modelInfo, setModelInfo] = useState<ObjectDetector | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchModelInfo = async () => {
    setLoading(true);
    setError(null);
    try {
      const model = await loadYoloModel();
      setModelInfo(model);
    } catch (e: any) {
      setError(e.message || 'Failed to load model info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchModelInfo();
  }, []);

  return (
    <PageTransition className="px-6 pt-12 pb-32">
      <header className="mb-8 flex items-center space-x-4">
        <button 
          onClick={() => navigate(-1)}
          className="w-10 h-10 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 shadow-sm"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">Model Status</h1>
      </header>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
          <RefreshCw className="w-8 h-8 animate-spin mb-4" />
          <p>Analyzing Inference Pipeline...</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className={`p-5 rounded-3xl border shadow-sm ${modelInfo?.name.includes('Fallback') ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800' : 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800'}`}>
            <div className="flex items-start space-x-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${modelInfo?.name.includes('Fallback') ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400' : 'bg-green-100 dark:bg-green-900/50 text-green-600 dark:text-green-400'}`}>
                {modelInfo?.name.includes('Fallback') ? <AlertTriangle size={24} /> : <CheckCircle size={24} />}
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">
                  {modelInfo?.name.includes('Fallback') ? 'Using Fallback Model' : 'Custom Model Loaded'}
                </h2>
                <p className={`text-sm ${modelInfo?.name.includes('Fallback') ? 'text-amber-700 dark:text-amber-500' : 'text-green-700 dark:text-green-500'}`}>
                  {modelInfo?.name.includes('Fallback') 
                    ? 'The custom ONNX model at /public/models/medicine_detector.onnx was not found. Using COCO SSD for development.'
                    : 'The ONNX model was successfully initialized and is ready for inference.'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden p-5">
            <h3 className="font-bold text-zinc-900 dark:text-white mb-4 flex items-center">
              <Cpu className="mr-2" size={20} />
              Inference Configuration
            </h3>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Model Name</span>
                <span className="font-bold text-zinc-900 dark:text-white">{modelInfo?.name}</span>
              </div>
              <div className="flex justify-between items-center border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Model Version</span>
                <span className="font-bold text-zinc-900 dark:text-white">{modelInfo?.version || 'Unknown'}</span>
              </div>
              <div className="flex justify-between items-center border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <span className="text-zinc-500 dark:text-zinc-400 font-medium">Inference Backend</span>
                <span className="font-bold text-zinc-900 dark:text-white">{modelInfo?.backend || 'Unknown'}</span>
              </div>
            </div>
            
            <button 
              onClick={fetchModelInfo}
              className="mt-6 w-full py-3 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-bold rounded-xl flex items-center justify-center transition-colors"
            >
              <RefreshCw size={18} className="mr-2" />
              Reload Models
            </button>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
