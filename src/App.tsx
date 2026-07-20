import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { ThemeProvider } from './theme/ThemeProvider';
import { AppLayout } from './components/AppLayout';
import { Splash, Login } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { LiveScanner, ReviewScreen } from './pages/Scanner';
import { Inventory } from './pages/Inventory';
import { History } from './pages/History';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { ModelStatus } from './pages/ModelStatus';
import { DatasetManager } from './pages/DatasetManager';

function AnimatedRoutes() {
  const location = useLocation();
  
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Full Screen Auth & Onboarding */}
        <Route path="/splash" element={<Splash />} />
        <Route path="/login" element={<Login />} />
        
        {/* Full Screen Scanner */}
        <Route path="/scan" element={<LiveScanner />} />
        <Route path="/scan/review" element={<ReviewScreen />} />

        {/* Main App with Bottom Navigation */}
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/history" element={<History />} />
          <Route path="/dataset" element={<DatasetManager />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/model" element={<ModelStatus />} />
        </Route>
        
        {/* Fallback */}
        <Route path="*" element={<Navigate to="/splash" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ThemeProvider defaultTheme="system">
      <BrowserRouter>
        <AnimatedRoutes />
      </BrowserRouter>
    </ThemeProvider>
  );
}
