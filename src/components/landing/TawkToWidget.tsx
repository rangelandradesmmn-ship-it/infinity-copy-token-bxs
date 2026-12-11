'use client';

import { useEffect } from 'react';

const TAWK_SCRIPT_SRC = 'https://embed.tawk.to/6b1bf021a176bc43c45cf539/1k9ii40vm';

interface TawkApiWindow extends Window {
  Tawk_API?: {
    onLoad?: () => void;
    showWidget?: () => void;
    hideWidget?: () => void;
    customStyle?: {
      zIndex?: number | string;
      visibility?: {
        desktop?: {
          position?: 'br' | 'bl' | 'tr' | 'tl' | 'cr' | 'cl';
          xOffset?: number;
          yOffset?: number;
        };
        mobile?: {
          position?: 'br' | 'bl' | 'tr' | 'tl' | 'cr' | 'cl';
          xOffset?: number;
          yOffset?: number;
        };
      };
    };
  };
  Tawk_LoadStart?: Date;
}

/**
 * Loads the official Tawk.to chat widget fixed at the bottom-right corner,
 * floating above existing page buttons without disrupting navigation.
 */
export function TawkToWidget() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    let mounted = true;
    const win = window as TawkApiWindow;

    win.Tawk_API = win.Tawk_API || {};
    win.Tawk_LoadStart = win.Tawk_LoadStart || new Date();
    win.Tawk_API.customStyle = {
      zIndex: 2147483647,
      visibility: {
        desktop: {
          position: 'br',
          xOffset: 16,
          yOffset: 16,
        },
        mobile: {
          position: 'br',
          xOffset: 12,
          yOffset: 12,
        },
      },
    };

    const previousOnLoad = win.Tawk_API.onLoad;
    win.Tawk_API.onLoad = () => {
      if (typeof previousOnLoad === 'function') {
        try {
          previousOnLoad();
        } catch {
          // ignore third-party callback error
        }
      }
      if (mounted) {
        try {
          win.Tawk_API?.showWidget?.();
        } catch {
          // ignore
        }
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${TAWK_SCRIPT_SRC}"]`
    );

    if (existingScript) {
      try {
        win.Tawk_API?.showWidget?.();
      } catch {
        // ignore
      }
    } else {
      const s1 = document.createElement('script');
      const s0 = document.getElementsByTagName('script')[0];
      s1.async = true;
      s1.src = TAWK_SCRIPT_SRC;
      s1.charset = 'UTF-8';
      s1.setAttribute('crossorigin', '*');
      if (s0 && s0.parentNode) {
        s0.parentNode.insertBefore(s1, s0);
      } else {
        document.head.appendChild(s1);
      }
    }

    return () => {
      mounted = false;
      try {
        win.Tawk_API?.hideWidget?.();
      } catch {
        // ignore
      }
    };
  }, []);

  return null;
}
