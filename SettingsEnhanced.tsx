import React, { useState, useEffect } from 'react';
import { PageTransition } from '../components/PageTransition';
import { User, Moon, LogOut, Database, Shield, ScanText, Cpu, Save, Loader2 } from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';

interface UserSettings {
  userId?: string;
  geminiApiKey: string | null;
  confidenceThreshold: number;
  selectedCamera: string | null;
  ocrEngine: string;
  darkMode: boolean;
  debugPanelEnabled: boolean;
}

interface CameraDevice {
  deviceId: string;
  label: string;
}

export function SettingsEnhanced() {
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  
  // Settings state
  const [settings, setSettings] = useState<UserSettings>({
    geminiApiKey: null,
    confidenceThreshold: 0.5,
    selectedCamera: null,
    ocrEngine: 'gemini',
    darkMode: false,
    debugPanelEnabled: false,
  });

  const [cameraDevices, setCameraDevices] = useState<CameraDevice[]>([]);
  const [showOcrOptions, setShowOcrOptions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showGeminiInput, setShowGeminiInput] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');

  // Load available camera devices
  useEffect(() => {
    const loadCameras = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices
          .filter(device => device.kind === 'videoinput')
          .map(device => ({
            deviceId: device.deviceId,
            label: device.label || `Camera ${device.deviceId.slice(0, 5)}...`,
          }));
        setCameraDevices(videoDevices);
        
        // Load saved settings from localStorage or backend
        const savedCamera = localStorage.getItem('selectedCamera');
        if (savedCamera) {
          setSettings(prev => ({ ...prev, selectedCamera: savedCamera }));
        }
      } catch (error) {
        console.error('Error enumerating camera devices:', error);
      }
    };

    loadCameras();

    // Listen for camera device changes
    navigator.mediaDevices.addEventListener('devicechange', loadCameras);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', loadCameras);
    };
  }, []);

  // Load settings from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('userSettings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings(prev => ({ ...prev, ...parsed }));
      } catch (error) {
        console.error('Error parsing saved settings:', error);
      }
    }

    // Load individual settings from localStorage
    const confidenceThreshold = localStorage.getItem('confidenceThreshold');
    const ocrEngine = localStorage.getItem('ocrEngine');
    const debugPanelEnabled = localStorage.getItem('debugPanelEnabled');
    const darkMode = localStorage.getItem('darkMode');

    if (confidenceThreshold) setSettings(prev => ({ ...prev, confidenceThreshold: parseFloat(confidenceThreshold) }));
    if (ocrEngine) setSettings(prev => ({ ...prev, ocrEngine }));
    if (debugPanelEnabled) setSettings(prev => ({ ...prev, debugPanelEnabled: debugPanelEnabled === 'true' }));
    if (darkMode) setSettings(prev => ({ ...prev, darkMode: darkMode === 'true' }));
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    setSettings(prev => ({ ...prev, darkMode: newTheme === 'dark' }));
    localStorage.setItem('darkMode', (newTheme === 'dark').toString());
  };

  const handleConfidenceThresholdChange = (value: number) => {
    setSettings(prev => ({ ...prev, confidenceThreshold: value }));
    localStorage.setItem('confidenceThreshold', value.toString());
  };

  const handleCameraChange = (cameraId: string) => {
    setSettings(prev => ({ ...prev, selectedCamera: cameraId }));
    localStorage.setItem('selectedCamera', cameraId);
  };

  const handleOcrChange = (engine: string) => {
    setSettings(prev => ({ ...prev, ocrEngine: engine }));
    localStorage.setItem('ocrEngine', engine);
    setShowOcrOptions(false);
  };

  const toggleDebugPanel = () => {
    const newVal = !settings.debugPanelEnabled;
    setSettings(prev => ({ ...prev, debugPanelEnabled: newVal }));
    localStorage.setItem('debugPanelEnabled', newVal.toString());
  };

  const handleSaveGeminiKey = async () => {
    if (!geminiKeyInput.trim()) {
      setSaveError('API key cannot be empty');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      // In a real implementation, call the backend API
      // await trpc.settings.updateGeminiApiKey.mutate({ apiKey: geminiKeyInput });
      
      setSettings(prev => ({ ...prev, geminiApiKey: geminiKeyInput }));
      localStorage.setItem('geminiApiKey', geminiKeyInput);
      setSaveSuccess(true);
      setShowGeminiInput(false);
      setGeminiKeyInput('');

      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Failed to save API key');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAllSettings = async () => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      // In a real implementation, call the backend API
      // await trpc.settings.update.mutate(settings);
      
      localStorage.setItem('userSettings', JSON.stringify(settings));
      setSaveSuccess(true);

      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/splash');
  };

  return (
    <PageTransition className="px-6 pt-12 pb-32">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">Settings</h1>
      </header>

      {/* Profile Card */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center space-x-4 mb-8">
        <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-full flex items-center justify-center">
          <User size={32} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Dr. Sarah Jenkins</h2>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm">Head Pharmacist</p>
        </div>
      </div>

      {/* Success/Error Messages */}
      <AnimatePresence>
        {saveSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-4 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-green-700 dark:text-green-300 text-sm"
          >
            ✓ Settings saved successfully!
          </motion.div>
        )}
        {saveError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-sm"
          >
            ✗ {saveError}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-6">
        {/* App Settings */}
        <div>
          <h3 className="text-sm font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3 px-2">App Settings</h3>
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
            {/* Dark Mode Toggle */}
            <div className="p-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <Moon size={18} />
                </div>
                <span className="font-medium text-zinc-900 dark:text-white text-lg">Dark Mode</span>
              </div>
              <button 
                onClick={toggleTheme}
                className={`w-14 h-8 rounded-full p-1 transition-colors ${theme === 'dark' ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-700'}`}
              >
                <motion.div 
                  layout
                  className="w-6 h-6 bg-white rounded-full shadow-sm"
                  animate={{ x: theme === 'dark' ? 24 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              </button>
            </div>

            {/* Confidence Threshold Slider */}
            <div className="p-4 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                    <ScanText size={18} />
                  </div>
                  <span className="font-medium text-zinc-900 dark:text-white text-lg">Detection Confidence</span>
                </div>
                <span className="text-sm font-bold text-blue-600 dark:text-blue-400">{Math.round(settings.confidenceThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(settings.confidenceThreshold * 100)}
                onChange={(e) => handleConfidenceThresholdChange(parseInt(e.target.value) / 100)}
                className="w-full h-2 bg-zinc-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer"
              />
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">Lower = more detections, Higher = fewer false positives</p>
            </div>

            {/* Camera Selection */}
            {cameraDevices.length > 0 && (
              <div className="p-4 border-b border-zinc-100 dark:border-zinc-800">
                <label className="block text-sm font-medium text-zinc-900 dark:text-white mb-3">Select Camera</label>
                <select
                  value={settings.selectedCamera || ''}
                  onChange={(e) => handleCameraChange(e.target.value)}
                  className="w-full px-4 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Default Camera</option>
                  {cameraDevices.map(device => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* OCR Engine Selection */}
            <div className="border-b border-zinc-100 dark:border-zinc-800">
              <button 
                onClick={() => setShowOcrOptions(!showOcrOptions)}
                className="w-full p-4 flex items-center justify-between text-left"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                    <ScanText size={18} />
                  </div>
                  <div>
                    <span className="font-medium text-zinc-900 dark:text-white text-lg block">OCR Engine</span>
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">Current: {settings.ocrEngine === 'gemini' ? 'Gemini AI' : settings.ocrEngine === 'tesseract' ? 'Tesseract.js' : settings.ocrEngine}</span>
                  </div>
                </div>
              </button>
              
              <AnimatePresence>
                {showOcrOptions && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="bg-zinc-50 dark:bg-zinc-950/50 overflow-hidden"
                  >
                    {['gemini', 'tesseract', 'paddleocr', 'easyocr'].map(engine => (
                      <button 
                        key={engine}
                        onClick={() => handleOcrChange(engine)}
                        className={`w-full p-3 pl-14 text-left font-medium border-t border-zinc-100 dark:border-zinc-800/50 ${settings.ocrEngine === engine ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-700 dark:text-zinc-300'}`}
                      >
                        {engine === 'gemini' ? 'Gemini AI (Recommended)' : 
                         engine === 'tesseract' ? 'Tesseract.js (Offline)' : 
                         engine === 'paddleocr' ? 'PaddleOCR (Python)' : 
                         'EasyOCR (Python)'}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Gemini API Key */}
            <div className="p-4 border-b border-zinc-100 dark:border-zinc-800">
              <button 
                onClick={() => setShowGeminiInput(!showGeminiInput)}
                className="w-full flex items-center justify-between text-left"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                    <Database size={18} />
                  </div>
                  <span className="font-medium text-zinc-900 dark:text-white text-lg">Gemini API Key</span>
                </div>
                <span className="text-xs text-zinc-400">{settings.geminiApiKey ? '✓ Set' : 'Not set'}</span>
              </button>
              
              <AnimatePresence>
                {showGeminiInput && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 overflow-hidden"
                  >
                    <input
                      type="password"
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      placeholder="Enter your Gemini API key"
                      className="w-full px-4 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
                    />
                    <button
                      onClick={handleSaveGeminiKey}
                      disabled={isSaving}
                      className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                      {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                      {isSaving ? 'Saving...' : 'Save API Key'}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Debug Panel Toggle */}
            <div className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                    <Cpu size={18} />
                  </div>
                  <span className="font-medium text-zinc-900 dark:text-white text-lg">Performance Debug Panel</span>
                </div>
                
                <button 
                  onClick={toggleDebugPanel}
                  className={`w-14 h-8 rounded-full p-1 transition-colors ${settings.debugPanelEnabled ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-700'}`}
                >
                  <motion.div 
                    layout
                    className="w-6 h-6 bg-white rounded-full shadow-sm"
                    animate={{ x: settings.debugPanelEnabled ? 24 : 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Save All Settings Button */}
        <button
          onClick={handleSaveAllSettings}
          disabled={isSaving}
          className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {isSaving ? 'Saving Settings...' : 'Save All Settings'}
        </button>

        {/* Account */}
        <div>
          <h3 className="text-sm font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3 px-2">Account</h3>
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
            <button onClick={handleLogout} className="w-full p-4 flex items-center justify-between text-red-600 active:bg-red-50 dark:active:bg-red-900/10 transition-colors">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                  <LogOut size={18} />
                </div>
                <span className="font-medium text-lg">Log Out</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
