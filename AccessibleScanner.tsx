import React, { useEffect, useRef } from 'react';
import { announceToScreenReader, FocusManager, prefersReducedMotion } from '../utils/accessibility';
import { profiler } from '../utils/performance-profiler';

interface AccessibleScannerProps {
  children: React.ReactNode;
  onScanStart?: () => void;
  onScanEnd?: () => void;
  onError?: (error: Error) => void;
}

/**
 * Accessible Scanner Component Wrapper
 * Adds accessibility features to the scanner interface
 */
export function AccessibleScanner({
  children,
  onScanStart,
  onScanEnd,
  onError,
}: AccessibleScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const focusManagerRef = useRef(new FocusManager());
  const prefersNoMotion = prefersReducedMotion();

  useEffect(() => {
    // Announce scanner ready to screen readers
    announceToScreenReader('Scanner is ready. Press Space to start scanning.');

    // Handle keyboard shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      // Space to start/stop scanning
      if (e.code === 'Space' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (onScanStart) {
          onScanStart();
          announceToScreenReader('Scanning started.');
        }
      }

      // Escape to stop scanning
      if (e.code === 'Escape') {
        e.preventDefault();
        if (onScanEnd) {
          onScanEnd();
          announceToScreenReader('Scanning stopped.');
        }
      }

      // Tab to navigate
      if (e.code === 'Tab') {
        // Allow default tab behavior
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onScanStart, onScanEnd]);

  // Performance monitoring
  useEffect(() => {
    profiler.start('scanner-render');
    return () => {
      const metric = profiler.end('scanner-render');
      if (metric && metric.duration > 100) {
        console.warn(`Scanner render took ${metric.duration.toFixed(2)}ms`);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full"
      role="region"
      aria-label="Camera scanner interface"
      aria-describedby="scanner-instructions"
    >
      {/* Screen reader instructions */}
      <div id="scanner-instructions" className="sr-only">
        <p>
          Press Space to start scanning, Escape to stop. Use arrow keys to navigate through detected items.
          The scanner will automatically detect medicine packages in the camera view.
        </p>
      </div>

      {/* Live region for scan updates */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        id="scan-status"
      />

      {/* Main scanner content */}
      <div
        className={prefersNoMotion ? 'no-motion' : ''}
        style={{
          // Ensure sufficient touch targets
          '--min-touch-target': '44px',
        } as React.CSSProperties}
      >
        {children}
      </div>

      {/* Keyboard help overlay (hidden by default) */}
      <div
        className="sr-only"
        role="complementary"
        aria-label="Keyboard shortcuts"
      >
        <h2>Keyboard Shortcuts</h2>
        <ul>
          <li>Space: Start/Stop scanning</li>
          <li>Escape: Cancel current operation</li>
          <li>Tab: Navigate to next element</li>
          <li>Shift+Tab: Navigate to previous element</li>
          <li>Enter: Select highlighted item</li>
        </ul>
      </div>
    </div>
  );
}

/**
 * Hook for accessible scan results
 */
export function useAccessibleScanResults(results: any[]) {
  const previousCountRef = useRef(0);

  useEffect(() => {
    if (results.length > previousCountRef.current) {
      const newCount = results.length - previousCountRef.current;
      announceToScreenReader(
        `${newCount} new item${newCount > 1 ? 's' : ''} detected. ${results[results.length - 1]?.name || 'Unknown item'}.`,
        'polite'
      );
    }
    previousCountRef.current = results.length;
  }, [results]);
}

/**
 * Accessible button for scanner actions
 */
interface AccessibleScannerButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: React.ReactNode;
  isActive?: boolean;
  description?: string;
}

export function AccessibleScannerButton({
  label,
  icon,
  isActive,
  description,
  ...props
}: AccessibleScannerButtonProps) {
  return (
    <button
      {...props}
      aria-label={label}
      aria-description={description}
      aria-pressed={isActive}
      className="min-h-[44px] min-w-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
    >
      {icon}
      <span className="sr-only">{label}</span>
      {!icon && label}
    </button>
  );
}

/**
 * Accessible detection results list
 */
interface DetectionResult {
  id: string;
  name: string;
  confidence: number;
  barcode?: string;
}

interface AccessibleDetectionListProps {
  results: DetectionResult[];
  onSelect?: (result: DetectionResult) => void;
  selectedId?: string;
}

export function AccessibleDetectionList({
  results,
  onSelect,
  selectedId,
}: AccessibleDetectionListProps) {
  const [focusedIndex, setFocusedIndex] = React.useState(0);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(Math.min(index + 1, results.length - 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(Math.max(index - 1, 0));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (onSelect) {
          onSelect(results[index]);
        }
        break;
    }
  };

  return (
    <ul
      role="listbox"
      aria-label="Detected items"
      className="space-y-2"
    >
      {results.map((result, index) => (
        <li key={result.id} role="presentation">
          <button
            role="option"
            aria-selected={selectedId === result.id}
            onClick={() => onSelect?.(result)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            autoFocus={focusedIndex === index}
            className={`w-full p-4 rounded-lg text-left transition-colors ${
              selectedId === result.id
                ? 'bg-blue-500 text-white'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-zinc-700'
            }`}
          >
            <div className="font-medium">{result.name}</div>
            <div className="text-sm opacity-75">
              Confidence: {(result.confidence * 100).toFixed(1)}%
              {result.barcode && ` • Barcode: ${result.barcode}`}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
