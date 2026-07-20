/**
 * Accessibility (a11y) Utilities
 * Ensures the app is usable by all users, including those with disabilities
 */

/**
 * Check if user prefers reduced motion
 */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Check if user prefers high contrast
 */
export function prefersHighContrast(): boolean {
  return window.matchMedia('(prefers-contrast: more)').matches;
}

/**
 * Check if user prefers dark mode
 */
export function prefersDarkMode(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Check if user prefers light mode
 */
export function prefersLightMode(): boolean {
  return window.matchMedia('(prefers-color-scheme: light)').matches;
}

/**
 * Announce a message to screen readers
 */
export function announceToScreenReader(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const announcement = document.createElement('div');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', priority);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = 'sr-only'; // Visually hidden but readable by screen readers
  announcement.textContent = message;

  document.body.appendChild(announcement);

  // Remove after announcement
  setTimeout(() => {
    document.body.removeChild(announcement);
  }, 1000);
}

/**
 * Focus management utility
 */
export class FocusManager {
  private previousActiveElement: HTMLElement | null = null;

  /**
   * Save current focus
   */
  saveFocus(): void {
    this.previousActiveElement = document.activeElement as HTMLElement;
  }

  /**
   * Restore previous focus
   */
  restoreFocus(): void {
    if (this.previousActiveElement && this.previousActiveElement.focus) {
      this.previousActiveElement.focus();
    }
  }

  /**
   * Set focus to an element
   */
  setFocus(element: HTMLElement | null): void {
    if (element && element.focus) {
      element.focus();
    }
  }

  /**
   * Trap focus within a container (for modals)
   */
  trapFocus(container: HTMLElement): () => void {
    const focusableElements = container.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    ) as NodeListOf<HTMLElement>;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement.focus();
          e.preventDefault();
        }
      }
    };

    container.addEventListener('keydown', handleKeyDown);

    // Return cleanup function
    return () => {
      container.removeEventListener('keydown', handleKeyDown);
    };
  }
}

/**
 * Color contrast checker
 */
export class ContrastChecker {
  /**
   * Get relative luminance of a color
   */
  private getLuminance(r: number, g: number, b: number): number {
    const [rs, gs, bs] = [r, g, b].map((x) => {
      x = x / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  /**
   * Parse CSS color to RGB
   */
  private parseColor(color: string): [number, number, number] | null {
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = color;
    const computed = ctx.fillStyle;

    if (computed === '#000000') {
      // Fallback parsing
      const match = color.match(/\d+/g);
      if (match && match.length >= 3) {
        return [parseInt(match[0]), parseInt(match[1]), parseInt(match[2])];
      }
      return null;
    }

    const rgb = computed.match(/\d+/g);
    if (rgb && rgb.length >= 3) {
      return [parseInt(rgb[0]), parseInt(rgb[1]), parseInt(rgb[2])];
    }

    return null;
  }

  /**
   * Calculate contrast ratio between two colors
   */
  getContrastRatio(foreground: string, background: string): number | null {
    const fgRgb = this.parseColor(foreground);
    const bgRgb = this.parseColor(background);

    if (!fgRgb || !bgRgb) return null;

    const fgLum = this.getLuminance(...fgRgb);
    const bgLum = this.getLuminance(...bgRgb);

    const lighter = Math.max(fgLum, bgLum);
    const darker = Math.min(fgLum, bgLum);

    return (lighter + 0.05) / (darker + 0.05);
  }

  /**
   * Check if contrast meets WCAG AA standard (4.5:1 for normal text)
   */
  meetsWCAG_AA(foreground: string, background: string, isLargeText: boolean = false): boolean {
    const ratio = this.getContrastRatio(foreground, background);
    if (ratio === null) return false;

    // 4.5:1 for normal text, 3:1 for large text
    return isLargeText ? ratio >= 3 : ratio >= 4.5;
  }

  /**
   * Check if contrast meets WCAG AAA standard (7:1 for normal text)
   */
  meetsWCAG_AAA(foreground: string, background: string, isLargeText: boolean = false): boolean {
    const ratio = this.getContrastRatio(foreground, background);
    if (ratio === null) return false;

    // 7:1 for normal text, 4.5:1 for large text
    return isLargeText ? ratio >= 4.5 : ratio >= 7;
  }
}

/**
 * Keyboard navigation helper
 */
export class KeyboardNavigationHelper {
  /**
   * Check if a key is an arrow key
   */
  static isArrowKey(key: string): boolean {
    return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key);
  }

  /**
   * Check if a key is an activation key (Enter or Space)
   */
  static isActivationKey(key: string): boolean {
    return ['Enter', ' '].includes(key);
  }

  /**
   * Handle arrow key navigation in a list
   */
  static handleArrowNavigation(
    items: HTMLElement[],
    currentIndex: number,
    key: string
  ): number {
    if (key === 'ArrowDown' || key === 'ArrowRight') {
      return Math.min(currentIndex + 1, items.length - 1);
    }
    if (key === 'ArrowUp' || key === 'ArrowLeft') {
      return Math.max(currentIndex - 1, 0);
    }
    if (key === 'Home') {
      return 0;
    }
    if (key === 'End') {
      return items.length - 1;
    }
    return currentIndex;
  }
}

/**
 * Accessibility audit utility
 */
export class AccessibilityAudit {
  /**
   * Audit all images for alt text
   */
  static auditImages(): { passed: number; failed: number; issues: string[] } {
    const images = document.querySelectorAll('img');
    const issues: string[] = [];
    let passed = 0;
    let failed = 0;

    images.forEach((img, index) => {
      if (!img.alt || img.alt.trim() === '') {
        issues.push(`Image ${index} missing alt text: ${img.src}`);
        failed++;
      } else {
        passed++;
      }
    });

    return { passed, failed, issues };
  }

  /**
   * Audit all buttons for accessible labels
   */
  static auditButtons(): { passed: number; failed: number; issues: string[] } {
    const buttons = document.querySelectorAll('button, [role="button"]');
    const issues: string[] = [];
    let passed = 0;
    let failed = 0;

    buttons.forEach((btn, index) => {
      const text = btn.textContent?.trim();
      const ariaLabel = btn.getAttribute('aria-label');
      const title = btn.getAttribute('title');

      if (!text && !ariaLabel && !title) {
        issues.push(`Button ${index} has no accessible label`);
        failed++;
      } else {
        passed++;
      }
    });

    return { passed, failed, issues };
  }

  /**
   * Audit all form inputs for labels
   */
  static auditFormInputs(): { passed: number; failed: number; issues: string[] } {
    const inputs = document.querySelectorAll('input, select, textarea');
    const issues: string[] = [];
    let passed = 0;
    let failed = 0;

    inputs.forEach((input, index) => {
      const id = input.id;
      const ariaLabel = input.getAttribute('aria-label');
      const label = id ? document.querySelector(`label[for="${id}"]`) : null;

      if (!label && !ariaLabel) {
        issues.push(`Input ${index} (${input.tagName}) has no associated label`);
        failed++;
      } else {
        passed++;
      }
    });

    return { passed, failed, issues };
  }

  /**
   * Audit heading hierarchy
   */
  static auditHeadings(): { passed: boolean; issues: string[] } {
    const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
    const issues: string[] = [];
    let lastLevel = 0;

    headings.forEach((heading, index) => {
      const level = parseInt(heading.tagName[1]);

      if (index === 0 && level !== 1) {
        issues.push('First heading should be H1');
      }

      if (level > lastLevel + 1) {
        issues.push(`Heading hierarchy skipped from H${lastLevel} to H${level}`);
      }

      lastLevel = level;
    });

    return { passed: issues.length === 0, issues };
  }

  /**
   * Run full accessibility audit
   */
  static runFullAudit(): Record<string, any> {
    return {
      images: this.auditImages(),
      buttons: this.auditButtons(),
      formInputs: this.auditFormInputs(),
      headings: this.auditHeadings(),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Screen reader test utility
 */
export function enableScreenReaderMode(): void {
  // Add visual indicators for screen reader users
  const style = document.createElement('style');
  style.textContent = `
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border-width: 0;
    }

    [aria-live] {
      border: 2px solid blue;
      padding: 4px;
      background: rgba(0, 0, 255, 0.1);
    }

    [role="region"] {
      border: 2px solid green;
      padding: 4px;
      background: rgba(0, 255, 0, 0.1);
    }

    button:focus,
    a:focus,
    input:focus,
    select:focus,
    textarea:focus {
      outline: 3px solid orange !important;
      outline-offset: 2px !important;
    }
  `;
  document.head.appendChild(style);

  console.log('Screen reader mode enabled. Visual indicators added.');
}
