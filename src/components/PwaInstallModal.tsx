import React, { useEffect, useState } from 'react';
import {
  X,
  Smartphone,
  Monitor,
  Share,
  MoreVertical,
  Download,
  CheckCircle2,
} from 'lucide-react';

const DISMISS_FOREVER_KEY = 'fitquest_pwa_install_dismissed_v1';

type PlatformKind = 'ios' | 'android' | 'macos' | 'desktop';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isRunningAsInstalledPwa(): boolean {
  if (typeof window === 'undefined') return true;

  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;

  const displayModes = ['standalone', 'fullscreen', 'minimal-ui'];
  return displayModes.some(
    (mode) => window.matchMedia && window.matchMedia(`(display-mode: ${mode})`).matches
  );
}

function detectPlatform(): PlatformKind {
  if (typeof window === 'undefined') return 'desktop';

  const ua = window.navigator.userAgent || '';
  const platform = window.navigator.platform || '';
  const maxTouchPoints = window.navigator.maxTouchPoints || 0;

  // iPhone / iPod / iPad (including iPadOS 13+ reporting MacIntel with touch)
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (/Mac/.test(platform) && maxTouchPoints > 1);
  if (isIos) return 'ios';

  if (/Android/i.test(ua)) return 'android';
  if (/Mac|Macintosh/i.test(ua) || /Mac/i.test(platform)) return 'macos';

  return 'desktop';
}

function isDismissedForever(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_FOREVER_KEY) === 'true';
  } catch {
    return false;
  }
}

function persistDismissForever(): void {
  try {
    window.localStorage.setItem(DISMISS_FOREVER_KEY, 'true');
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

interface PwaInstallModalProps {
  /** Optional delay in ms before showing on browser visit (default: 800ms) */
  delayMs?: number;
  /** Optional hook to suppress while another blocking modal/tutorial is active */
  suppressed?: boolean;
  /** Called once the prompt is not eligible, installed, or dismissed */
  onResolved?: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  delayMs = 800,
  suppressed = false,
  onResolved,
}) => {
  const [visible, setVisible] = useState(false);
  const [platform, setPlatform] = useState<PlatformKind>('desktop');
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  const hasShownOrResolvedRef = React.useRef(false);
  const onResolvedRef = React.useRef(onResolved);

  useEffect(() => {
    onResolvedRef.current = onResolved;
  }, [onResolved]);

  useEffect(() => {
    if (hasShownOrResolvedRef.current) return;

    if (isRunningAsInstalledPwa() || isDismissedForever()) {
      hasShownOrResolvedRef.current = true;
      setVisible(false);
      onResolvedRef.current?.();
      return;
    }

    setPlatform(detectPlatform());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      hasShownOrResolvedRef.current = true;
      setDeferredPrompt(null);
      setVisible(false);
      onResolvedRef.current?.();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    const timer = window.setTimeout(() => {
      if (hasShownOrResolvedRef.current) return;
      if (!isRunningAsInstalledPwa() && !isDismissedForever()) {
        hasShownOrResolvedRef.current = true;
        setVisible(true);
      } else {
        hasShownOrResolvedRef.current = true;
        onResolvedRef.current?.();
      }
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [delayMs]);

  // Re-check if the user enters standalone mode
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = () => {
      if (mq.matches) {
        setVisible(false);
      }
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  if (!visible || suppressed || isRunningAsInstalledPwa() || isDismissedForever()) {
    return null;
  }

  const handleDismissTemporary = () => {
    setVisible(false);
    onResolved?.();
  };

  const handleDismissForever = () => {
    persistDismissForever();
    setVisible(false);
    onResolved?.();
  };

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
        setVisible(false);
        onResolved?.();
      }
    } finally {
      setInstalling(false);
    }
  };

  const platformLabelMap: Record<PlatformKind, string> = {
    ios: 'iOS (SAFARI)',
    android: 'ANDROID',
    macos: 'MACOS',
    desktop: 'DESKTOP BROWSER',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/85 p-4 sm:items-center">
      <div
        className="rpg-window w-full max-w-md space-y-4 p-4 text-slate-100"
        style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-modal-title"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-slate-700 pb-2.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {platform === 'ios' || platform === 'android' ? (
                <Smartphone className="h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <Monitor className="h-4 w-4 shrink-0 text-amber-300" />
              )}
              <h2
                id="pwa-modal-title"
                className="font-pixel-title text-[10px] text-amber-300"
              >
                INSTALL AS REALM APP
              </h2>
            </div>
            <span className="inline-block border border-sky-400/50 bg-sky-950/80 px-2 py-0.5 font-pixel-title text-[7px] text-sky-300">
              DETECTED: {platformLabelMap[platform]}
            </span>
          </div>

          <button
            type="button"
            onClick={handleDismissTemporary}
            className="rpg-window-steel p-1.5 text-slate-300 hover:text-white"
            aria-label="Close install instructions"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Intro */}
        <p className="text-base leading-snug text-slate-200">
          You are viewing this in a browser. Install it to your home screen or device for full-screen play, safe-area layout, and quick launch.
        </p>

        {/* Native One-Click Prompt when Supported */}
        {deferredPrompt && (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleNativeInstall()}
            className="rpg-btn-gold flex w-full items-center justify-center gap-2 py-3 text-[9px] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{installing ? 'OPENING INSTALLER...' : 'INSTALL APP NOW'}</span>
          </button>
        )}

        {/* OS-Specific Instructions */}
        <div className="border-2 border-slate-700 bg-slate-950/90 p-3 space-y-2.5">
          <div className="font-pixel-title text-[8px] text-amber-200">
            HOW TO INSTALL ON {platformLabelMap[platform]}
          </div>

          {platform === 'ios' && (
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-200">
              <li>
                Open this page in <strong className="text-amber-200">Safari</strong> if you are using another iOS browser.
              </li>
              <li>
                Tap the <strong className="text-amber-200">Share</strong> button{' '}
                <Share className="inline h-3.5 w-3.5 text-sky-300" /> in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and tap <strong className="text-emerald-300">Add to Home Screen</strong>, then confirm <strong className="text-amber-200">Add</strong>.
              </li>
            </ol>
          )}

          {platform === 'android' && (
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-200">
              <li>
                Tap the browser menu{' '}
                <MoreVertical className="inline h-3.5 w-3.5 text-sky-300" /> in the top-right corner.
              </li>
              <li>
                Select <strong className="text-emerald-300">Install app</strong> or <strong className="text-emerald-300">Add to Home screen</strong>.
              </li>
              <li>
                Confirm <strong className="text-amber-200">Install</strong> to launch it as a standalone app.
              </li>
            </ol>
          )}

          {platform === 'macos' && (
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-200">
              <li>
                In <strong className="text-amber-200">Chrome</strong> or <strong className="text-amber-200">Edge</strong>, click the install icon in the address bar or open the browser menu and choose <strong className="text-emerald-300">Install</strong>.
              </li>
              <li>
                In <strong className="text-amber-200">Safari</strong> (macOS Sonoma+), open <strong className="text-amber-200">File</strong> → <strong className="text-emerald-300">Add to Dock</strong>.
              </li>
            </ol>
          )}

          {platform === 'desktop' && (
            <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-200">
              <li>
                Look for the <strong className="text-emerald-300">Install</strong> icon on the right side of the browser address bar, or open the browser menu <strong className="text-amber-200">⋮</strong>.
              </li>
              <li>
                Click <strong className="text-emerald-300">Install app</strong> and confirm to open it in its own window.
              </li>
            </ol>
          )}
        </div>

        {/* Actions: Dismiss vs Don't Show Again */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDismissTemporary}
            className="border-2 border-slate-600 bg-slate-900 py-2.5 font-pixel-title text-[8px] text-slate-200 transition hover:border-slate-400"
          >
            MAYBE LATER
          </button>

          <button
            type="button"
            onClick={handleDismissForever}
            className="flex items-center justify-center gap-1.5 border-2 border-amber-400/60 bg-amber-950/60 py-2.5 font-pixel-title text-[8px] text-amber-200 transition hover:border-amber-300 hover:bg-amber-900/60"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>DON&apos;T SHOW THIS AGAIN</span>
          </button>
        </div>
      </div>
    </div>
  );
};