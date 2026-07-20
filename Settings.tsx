import React, { useState } from 'react';
import { PageTransition } from '../components/PageTransition';
import { User, Moon, LogOut, Database, Shield, ScanText, Cpu } from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';

export function Settings() {
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [ocrEngine, setOcrEngine] = useState(localStorage.getItem('ocrEngine') || 'gemini');
  const [showOcrOptions, setShowOcrOptions] = useState(false);
  const [debugPanelEnabled, setDebugPanelEnabled] = useState(localStorage.getItem('debugPanelEnabled') === 'true');

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const toggleDebugPanel = () => {
    const newVal = !debugPanelEnabled;
    setDebugPanelEnabled(newVal);
    localStorage.setItem('debugPanelEnabled', newVal.toString());
  };

  const handleLogout = () => {
    navigate('/splash');
  };

  const handleOcrChange = (engine: string) => {
    setOcrEngine(engine);
    localStorage.setItem('ocrEngine', engine);
    setShowOcrOptions(false);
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

      <div className="space-y-6">
        {/* App Settings */}
        <div>
          <h3 className="text-sm font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3 px-2">App Settings</h3>
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
            <div className="p-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <Moon size={18} />
                </div>
                <span className="font-medium text-zinc-900 dark:text-white text-lg">Dark Mode</span>
              </div>
              
              {/* iOS style toggle */}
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
            
            {/* OCR Settings */}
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
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">Current: {ocrEngine === 'gemini' ? 'Gemini 2.5 AI' : ocrEngine === 'tesseract' ? 'Tesseract.js' : ocrEngine === 'paddleocr' ? 'PaddleOCR' : 'EasyOCR'}</span>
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
                        className={`w-full p-3 pl-14 text-left font-medium border-t border-zinc-100 dark:border-zinc-800/50 ${ocrEngine === engine ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-700 dark:text-zinc-300'}`}
                      >
                        {engine === 'gemini' ? 'Gemini 2.5 Flash AI (Recommended)' : 
                         engine === 'tesseract' ? 'Tesseract.js (Offline basic)' : 
                         engine === 'paddleocr' ? 'PaddleOCR (Requires Python)' : 
                         'EasyOCR (Requires Python)'}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="p-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <Database size={18} />
                </div>
                <span className="font-medium text-zinc-900 dark:text-white text-lg">ERP Integration</span>
              </div>
              <span className="text-sm text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded-md font-medium">Coming Soon</span>
            </div>

            <button 
              onClick={() => navigate('/settings/model')}
              className="w-full p-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 text-left active:bg-zinc-50 dark:active:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <Cpu size={18} />
                </div>
                <span className="font-medium text-zinc-900 dark:text-white text-lg">Model Status</span>
              </div>
            </button>

            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <ScanText size={18} />
                </div>
                <span className="font-medium text-zinc-900 dark:text-white text-lg">Performance Debug Panel</span>
              </div>
              
              {/* iOS style toggle */}
              <button 
                onClick={toggleDebugPanel}
                className={`w-14 h-8 rounded-full p-1 transition-colors ${debugPanelEnabled ? 'bg-green-500' : 'bg-zinc-300 dark:bg-zinc-700'}`}
              >
                <motion.div 
                  layout
                  className="w-6 h-6 bg-white rounded-full shadow-sm"
                  animate={{ x: debugPanelEnabled ? 24 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Account */}
        <div>
          <h3 className="text-sm font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3 px-2">Account</h3>
          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden">
            <div className="p-4 flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300">
                  <Shield size={18} />
                </div>
                <span className="font-medium text-zinc-900 dark:text-white text-lg">Privacy & Security</span>
              </div>
            </div>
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
