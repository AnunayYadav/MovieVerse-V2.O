import React, { useEffect, useState } from 'react';
import { X, Download, Smartphone, PlusSquare, CheckCircle2 } from 'lucide-react';

export type MobileOS = 'ios' | 'android' | 'other';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_STORAGE_KEY = 'movieverse_install_prompt_dismissed_at';
const DISMISS_PERMANENT_KEY = 'movieverse_install_prompt_never';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.includes('android-app://')
  );
}

export function detectMobileOS(): MobileOS {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  const isIOS =
    (/iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) &&
    !(window as any).MSStream;
  if (isIOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

export function isIOSSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua) && /Safari/i.test(ua);
}

export function triggerInstallPromptModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('movieverse:open-install-prompt'));
  }
}

// Authentic iOS Share icon (square with upward arrow)
const IOSShareIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.9}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3v12" />
    <path d="m7.5 7.5 4.5-4.5 4.5 4.5" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

interface InstallAppPromptProps {
  disabled?: boolean;
}

export const InstallAppPrompt: React.FC<InstallAppPromptProps> = ({ disabled = false }) => {
  const [visible, setVisible] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [os, setOs] = useState<MobileOS>('other');
  const [safariOnIOS, setSafariOnIOS] = useState(true);
  const [standalone, setStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedJustNow, setInstalledJustNow] = useState(false);

  useEffect(() => {
    const detectedOS = detectMobileOS();
    const isApp = isStandaloneMode();
    setOs(detectedOS);
    setSafariOnIOS(isIOSSafari());
    setStandalone(isApp);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalledJustNow(true);
      setStandalone(true);
      setTimeout(() => {
        setVisible(false);
        setManualOpen(false);
      }, 2000);
    };

    const handleManualOpen = () => {
      setManualOpen(true);
      setVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('movieverse:open-install-prompt', handleManualOpen);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('movieverse:open-install-prompt', handleManualOpen);
    };
  }, []);

  // Auto-show on iOS / Android browsers when not already installed
  useEffect(() => {
    if (disabled || standalone || manualOpen) return;
    if (os !== 'ios' && os !== 'android') return;

    try {
      if (localStorage.getItem(DISMISS_PERMANENT_KEY) === 'true') return;
      const lastDismissed = localStorage.getItem(DISMISS_STORAGE_KEY);
      if (lastDismissed && Date.now() - Number(lastDismissed) < DISMISS_COOLDOWN_MS) {
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [os, standalone, disabled, manualOpen]);

  const dismissPrompt = (permanent = false) => {
    setVisible(false);
    setManualOpen(false);
    try {
      if (permanent) {
        localStorage.setItem(DISMISS_PERMANENT_KEY, 'true');
      } else {
        localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
      }
    } catch {
      // Ignore storage access errors
    }
  };

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalledJustNow(true);
        setDeferredPrompt(null);
        setTimeout(() => {
          setVisible(false);
          setManualOpen(false);
        }, 1800);
      }
    } catch {
      // Ignore prompt errors
    }
  };

  if (!visible || (disabled && !manualOpen)) return null;

  return (
    <div
      className="fixed inset-x-0 z-[95] flex justify-center px-4 pointer-events-none"
      style={{
        bottom: 'calc(2.25rem + 60px + env(safe-area-inset-bottom, 0px) + var(--mobile-viewport-offset, 0px))',
      }}
    >
      <div
        role="dialog"
        aria-label="Install MovieVerse App"
        className="pointer-events-auto w-full max-w-[380px] rounded-3xl bg-[#101013]/92 backdrop-blur-2xl border border-white/[0.1] shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-3.5 text-white ios-sheet-enter"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/apple-touch-icon.png"
              alt="MovieVerse"
              className="w-10 h-10 rounded-xl border border-white/10 bg-black object-cover shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-white truncate">
                Install MovieVerse
              </h3>
              <p className="text-[11px] text-zinc-400 leading-snug line-clamp-2">
                {os === 'ios'
                  ? 'Tap below, then choose "Add to Home Screen" in Share.'
                  : os === 'android'
                  ? 'Add to Home Screen or download the Android APK.'
                  : 'Install MovieVerse for full-screen app access.'}
              </p>
            </div>
          </div>

          <button
            onClick={() => dismissPrompt(false)}
            aria-label="Close install prompt"
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        {/* Success state */}
        {installedJustNow ? (
          <div className="mt-3 p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-emerald-300 text-xs font-medium">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>MovieVerse has been added to your device!</span>
          </div>
        ) : os === 'ios' ? (
          /* iOS Direct Share Sheet + Add to Home Screen */
          <div className="mt-3 space-y-2">
            {!safariOnIOS && (
              <p className="text-[11px] text-amber-300/90 px-1">
                Tip: Open in <strong>Safari</strong> if "Add to Home Screen" is missing.
              </p>
            )}

            <div className="flex items-center gap-2">
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                <button
                  onClick={async () => {
                    try {
                      await navigator.share({
                        title: 'MovieVerse',
                        text: 'Add MovieVerse to your Home Screen',
                        url: window.location.origin,
                      });
                    } catch {
                      // User cancelled Share Sheet or unsupported context
                    }
                  }}
                  className="flex-1 px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusSquare size={14} />
                  Add to Home Screen
                </button>
              ) : (
                <div className="flex-1 flex items-center gap-2 text-[11px] text-zinc-300 bg-white/[0.05] rounded-full px-3 py-2">
                  <IOSShareIcon className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Tap Share → Add to Home Screen</span>
                </div>
              )}

              <button
                onClick={() => dismissPrompt(true)}
                className="px-3 py-2 rounded-full text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
              >
                Not now
              </button>
            </div>
          </div>
        ) : (
          /* Android & Other Browsers */
          <div className="mt-3 space-y-2">
            {!deferredPrompt && (
              <p className="text-[11px] text-zinc-300 px-1">
                {os === 'android' ? (
                  <>
                    Tap browser menu (<strong className="text-white">⋮</strong>) →{' '}
                    <strong className="text-white">"Add to Home screen"</strong>
                  </>
                ) : (
                  <>Use your browser's install icon to add MovieVerse.</>
                )}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {deferredPrompt && (
                <button
                  onClick={handleNativeInstall}
                  className="flex-1 min-w-[130px] px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-all active:scale-[0.97] flex items-center justify-center gap-1.5"
                >
                  <Smartphone size={14} />
                  Install App
                </button>
              )}

              {os === 'android' && (
                <a
                  href="/movieverse.apk"
                  download
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 ${
                    deferredPrompt
                      ? 'bg-white/[0.08] hover:bg-white/[0.14] text-white border border-white/10'
                      : 'flex-1 bg-white text-black hover:bg-zinc-200'
                  }`}
                >
                  <Download size={14} />
                  Download APK
                </a>
              )}

              <button
                onClick={() => dismissPrompt(false)}
                className="px-3 py-2 rounded-full text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                Not now
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
