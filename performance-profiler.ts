/**
 * Performance Profiling Utility
 * Measures and reports performance metrics for the AI pipeline and UI components
 */

export interface PerformanceMetric {
  name: string;
  duration: number;
  startTime: number;
  endTime: number;
  tags?: Record<string, string | number>;
}

export interface PerformanceReport {
  metrics: PerformanceMetric[];
  summary: {
    totalDuration: number;
    averageDuration: number;
    minDuration: number;
    maxDuration: number;
    count: number;
  };
}

class PerformanceProfiler {
  private marks: Map<string, number> = new Map();
  private metrics: PerformanceMetric[] = [];
  private enabled: boolean = true;
  private maxMetrics: number = 1000;

  /**
   * Enable/disable profiling
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Start measuring a metric
   */
  start(name: string): void {
    if (!this.enabled) return;

    const startTime = performance.now();
    this.marks.set(name, startTime);

    if (typeof performance.mark === 'function') {
      performance.mark(`${name}-start`);
    }
  }

  /**
   * End measuring a metric
   */
  end(name: string, tags?: Record<string, string | number>): PerformanceMetric | null {
    if (!this.enabled || !this.marks.has(name)) {
      return null;
    }

    const startTime = this.marks.get(name)!;
    const endTime = performance.now();
    const duration = endTime - startTime;

    const metric: PerformanceMetric = {
      name,
      duration,
      startTime,
      endTime,
      tags,
    };

    this.metrics.push(metric);

    // Keep metrics array bounded
    if (this.metrics.length > this.maxMetrics) {
      this.metrics.shift();
    }

    this.marks.delete(name);

    if (typeof performance.mark === 'function') {
      performance.mark(`${name}-end`);
      try {
        performance.measure(name, `${name}-start`, `${name}-end`);
      } catch (e) {
        // Ignore measurement errors
      }
    }

    return metric;
  }

  /**
   * Measure a synchronous function
   */
  measure<T>(name: string, fn: () => T, tags?: Record<string, string | number>): T {
    this.start(name);
    try {
      const result = fn();
      this.end(name, tags);
      return result;
    } catch (error) {
      this.end(name, { ...tags, error: 'true' });
      throw error;
    }
  }

  /**
   * Measure an async function
   */
  async measureAsync<T>(
    name: string,
    fn: () => Promise<T>,
    tags?: Record<string, string | number>
  ): Promise<T> {
    this.start(name);
    try {
      const result = await fn();
      this.end(name, tags);
      return result;
    } catch (error) {
      this.end(name, { ...tags, error: 'true' });
      throw error;
    }
  }

  /**
   * Get metrics for a specific name
   */
  getMetrics(name: string): PerformanceMetric[] {
    return this.metrics.filter((m) => m.name === name);
  }

  /**
   * Get performance report for a specific metric name
   */
  getReport(name: string): PerformanceReport {
    const metrics = this.getMetrics(name);

    if (metrics.length === 0) {
      return {
        metrics: [],
        summary: {
          totalDuration: 0,
          averageDuration: 0,
          minDuration: 0,
          maxDuration: 0,
          count: 0,
        },
      };
    }

    const durations = metrics.map((m) => m.duration);
    const totalDuration = durations.reduce((a, b) => a + b, 0);
    const averageDuration = totalDuration / durations.length;
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);

    return {
      metrics,
      summary: {
        totalDuration,
        averageDuration,
        minDuration,
        maxDuration,
        count: metrics.length,
      },
    };
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): PerformanceMetric[] {
    return [...this.metrics];
  }

  /**
   * Get summary of all metrics grouped by name
   */
  getSummary(): Record<string, PerformanceReport['summary']> {
    const grouped = new Map<string, PerformanceMetric[]>();

    for (const metric of this.metrics) {
      if (!grouped.has(metric.name)) {
        grouped.set(metric.name, []);
      }
      grouped.get(metric.name)!.push(metric);
    }

    const summary: Record<string, PerformanceReport['summary']> = {};

    for (const [name, metrics] of grouped.entries()) {
      const durations = metrics.map((m) => m.duration);
      const totalDuration = durations.reduce((a, b) => a + b, 0);
      const averageDuration = totalDuration / durations.length;
      const minDuration = Math.min(...durations);
      const maxDuration = Math.max(...durations);

      summary[name] = {
        totalDuration,
        averageDuration,
        minDuration,
        maxDuration,
        count: metrics.length,
      };
    }

    return summary;
  }

  /**
   * Log performance report to console
   */
  logReport(name?: string): void {
    if (name) {
      const report = this.getReport(name);
      console.table(report.summary);
      console.log(`${name} metrics:`, report.metrics);
    } else {
      const summary = this.getSummary();
      console.table(summary);
    }
  }

  /**
   * Export metrics as JSON
   */
  export(): string {
    return JSON.stringify(
      {
        metrics: this.metrics,
        summary: this.getSummary(),
        timestamp: new Date().toISOString(),
      },
      null,
      2
    );
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics = [];
    this.marks.clear();
  }

  /**
   * Get memory usage (if available)
   */
  getMemoryUsage(): {
    usedJSHeapSize?: number;
    totalJSHeapSize?: number;
    jsHeapSizeLimit?: number;
  } | null {
    if (typeof performance !== 'undefined' && (performance as any).memory) {
      return (performance as any).memory;
    }
    return null;
  }

  /**
   * Create a performance observer for long tasks
   */
  observeLongTasks(threshold: number = 50): PerformanceObserver | null {
    if (typeof PerformanceObserver === 'undefined') {
      return null;
    }

    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > threshold) {
            console.warn(`Long task detected: ${entry.name} (${entry.duration.toFixed(2)}ms)`);
          }
        }
      });

      observer.observe({ entryTypes: ['longtask', 'measure'] });
      return observer;
    } catch (error) {
      console.error('Failed to observe long tasks:', error);
      return null;
    }
  }
}

// Export singleton instance
export const profiler = new PerformanceProfiler();

/**
 * Decorator for measuring function performance
 */
export function Profile(target: any, propertyKey: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;

  descriptor.value = async function (...args: any[]) {
    const name = `${target.constructor.name}.${propertyKey}`;
    return profiler.measureAsync(name, () => originalMethod.apply(this, args));
  };

  return descriptor;
}

/**
 * Hook for React components to measure render time
 */
export function usePerformanceMonitor(componentName: string) {
  const startTimeRef = React.useRef<number>(0);

  React.useEffect(() => {
    startTimeRef.current = performance.now();

    return () => {
      const renderTime = performance.now() - startTimeRef.current;
      profiler.end(`render-${componentName}`, { renderTime: Math.round(renderTime) });
    };
  }, [componentName]);

  React.useEffect(() => {
    profiler.start(`render-${componentName}`);
  }, [componentName]);
}

/**
 * Measure frame rate (FPS)
 */
export class FPSMonitor {
  private frameCount: number = 0;
  private lastTime: number = performance.now();
  private fps: number = 0;
  private animationFrameId: number | null = null;

  start(): void {
    const measure = () => {
      this.frameCount++;
      const currentTime = performance.now();
      const elapsed = currentTime - this.lastTime;

      if (elapsed >= 1000) {
        this.fps = Math.round((this.frameCount * 1000) / elapsed);
        this.frameCount = 0;
        this.lastTime = currentTime;
      }

      this.animationFrameId = requestAnimationFrame(measure);
    };

    this.animationFrameId = requestAnimationFrame(measure);
  }

  stop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  getFPS(): number {
    return this.fps;
  }
}

// Import React for the hook
import React from 'react';
