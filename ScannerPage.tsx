import React from "react";
import { LiveScanner } from "@/components/LiveScanner";

/**
 * Scanner Page
 * Main page for the live scanning interface
 */
export function ScannerPage() {
  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Medicine Scanner</h1>
          <p className="text-slate-400">
            Real-time camera scanning with AI-powered object detection and tracking
          </p>
        </div>

        <LiveScanner />
      </div>
    </div>
  );
}

export default ScannerPage;
