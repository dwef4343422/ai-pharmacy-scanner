import React, { ReactNode } from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';
import { motion } from 'motion/react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

/**
 * Error Boundary Component
 * Catches errors in child components and displays a user-friendly error page
 */
export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({
      errorInfo,
    });

    // Log error to console
    console.error('Error caught by boundary:', error, errorInfo);

    // Call optional error handler
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  resetError = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="w-full h-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-900 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-md w-full"
            >
              <div className="bg-white dark:bg-zinc-800 rounded-2xl shadow-lg p-8 text-center">
                <div className="flex justify-center mb-4">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                    <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
                  </div>
                </div>

                <h2 className="text-2xl font-bold text-zinc-900 dark:text-white mb-2">
                  Something went wrong
                </h2>

                <p className="text-zinc-600 dark:text-zinc-400 mb-6">
                  We encountered an unexpected error. Please try again or contact support if the problem persists.
                </p>

                {this.state.error && (
                  <details className="mb-6 text-left">
                    <summary className="cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white">
                      Error details
                    </summary>
                    <pre className="mt-2 p-3 bg-zinc-100 dark:bg-zinc-900 rounded text-xs text-zinc-600 dark:text-zinc-400 overflow-auto max-h-40">
                      {this.state.error.toString()}
                      {this.state.errorInfo?.componentStack}
                    </pre>
                  </details>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={this.resetError}
                    className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={18} />
                    Try Again
                  </button>
                  <button
                    onClick={() => (window.location.href = '/')}
                    className="flex-1 px-4 py-2 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-900 dark:text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Home size={18} />
                    Home
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}

/**
 * Camera Permission Error Component
 */
export interface CameraPermissionErrorProps {
  onRetry: () => void;
  onCancel: () => void;
}

export function CameraPermissionError({ onRetry, onCancel }: CameraPermissionErrorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-50"
    >
      <div className="bg-white dark:bg-zinc-800 rounded-2xl shadow-2xl p-8 max-w-sm mx-4">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2 text-center">
          Camera Access Required
        </h3>

        <p className="text-zinc-600 dark:text-zinc-400 mb-6 text-center">
          The AI Pharmacy Scanner needs access to your camera to scan medicine packages. Please enable camera permissions in your device settings.
        </p>

        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-6">
          <h4 className="font-medium text-blue-900 dark:text-blue-300 mb-2">How to enable camera access:</h4>
          <ol className="text-sm text-blue-800 dark:text-blue-400 space-y-1 list-decimal list-inside">
            <li>Go to Settings</li>
            <li>Find this app in the list</li>
            <li>Enable Camera permission</li>
            <li>Return to the app</li>
          </ol>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onRetry}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg transition-colors"
          >
            Try Again
          </button>
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-900 dark:text-white font-medium rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Model Loading Error Component
 */
export interface ModelLoadingErrorProps {
  modelName: string;
  error: string;
  onRetry: () => void;
  onCancel: () => void;
}

export function ModelLoadingError({
  modelName,
  error,
  onRetry,
  onCancel,
}: ModelLoadingErrorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-50"
    >
      <div className="bg-white dark:bg-zinc-800 rounded-2xl shadow-2xl p-8 max-w-sm mx-4">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
          </div>
        </div>

        <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2 text-center">
          Failed to Load {modelName}
        </h3>

        <p className="text-zinc-600 dark:text-zinc-400 mb-4 text-center">
          There was an error loading the AI model. This might be due to:
        </p>

        <ul className="text-sm text-zinc-600 dark:text-zinc-400 mb-6 space-y-2 list-disc list-inside">
          <li>Insufficient internet connection</li>
          <li>Device storage is full</li>
          <li>Browser cache issues</li>
          <li>Temporary server error</li>
        </ul>

        <details className="mb-6">
          <summary className="cursor-pointer text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white">
            Technical details
          </summary>
          <pre className="mt-2 p-3 bg-zinc-100 dark:bg-zinc-900 rounded text-xs text-zinc-600 dark:text-zinc-400 overflow-auto max-h-32">
            {error}
          </pre>
        </details>

        <div className="flex gap-3">
          <button
            onClick={onRetry}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <RefreshCw size={18} />
            Retry
          </button>
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-900 dark:text-white font-medium rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Network Error Component
 */
export interface NetworkErrorProps {
  onRetry: () => void;
  onCancel: () => void;
}

export function NetworkError({ onRetry, onCancel }: NetworkErrorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-50"
    >
      <div className="bg-white dark:bg-zinc-800 rounded-2xl shadow-2xl p-8 max-w-sm mx-4">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-orange-600 dark:text-orange-400" />
          </div>
        </div>

        <h3 className="text-xl font-bold text-zinc-900 dark:text-white mb-2 text-center">
          No Internet Connection
        </h3>

        <p className="text-zinc-600 dark:text-zinc-400 mb-6 text-center">
          You're currently offline. Some features may not be available. The app will work offline for previously cached data.
        </p>

        <div className="flex gap-3">
          <button
            onClick={onRetry}
            className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg transition-colors"
          >
            Retry
          </button>
          <button
            onClick={onCancel}
            className="flex-1 px-4 py-2 bg-zinc-200 dark:bg-zinc-700 hover:bg-zinc-300 dark:hover:bg-zinc-600 text-zinc-900 dark:text-white font-medium rounded-lg transition-colors"
          >
            Continue Offline
          </button>
        </div>
      </div>
    </motion.div>
  );
}
