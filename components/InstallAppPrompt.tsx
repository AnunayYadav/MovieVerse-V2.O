import React, { useEffect, useState } from 'react';
import { X, Download, Smartphone, PlusSquare, CheckCircle2, Sparkles } from 'lucide-react';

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
    }, 2800);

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
      className="fixed inset-x-0 z-[95] flex justify-center px-3 pointer-events-none"
      style={{
        bottom: 'calc(5.25rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div
        role="dialog"
        aria-label="Install MovieVerse App"
        className="pointer-events-auto w-full max-w-md rounded-3xl bg-[#111114]/95 backdrop-blur-2xl border border-white/[0.12] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-4 sm:p-5 text-white ios-sheet-enter"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src="/apple-touch-icon.png"
              alt="MovieVerse"
              className="w-12 h-12 rounded-2xl border border-white/15 bg-black object-cover shrink-0 shadow-md"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-white">
                  Install MovieVerse
                </h3>
                {os === 'ios' && (
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 border border-white/10">
                    iOS Web App
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-0.5 leading-snug">
                {os === 'ios'
                  ? 'Add to your Home Screen for a full-screen, native app experience.'
                  : os === 'android'
                  ? 'Install as a web app or download the native Android APK.'
                  : 'Add MovieVerse to your device for quick full-screen access.'}
              </p>
            </div>
          </div>

          <button
            onClick={() => dismissPrompt(false)}
            aria-label="Close install prompt"
            className="p-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-white transition-colors shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Success state */}
        {installedJustNow ? (
          <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-emerald-300 text-xs font-medium">
            <CheckCircle2 size={18} className="shrink-0" />
            <span>MovieVerse has been added to your device!</span>
          </div>
        ) : os === 'ios' ? (
          /* iOS Step-by-step Add to Home Screen instructions */
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center gap-3 text-xs text-zinc-200">
                <span className="w-7 h-7 rounded-xl bg-blue-500/15 border border-blue-400/25 text-blue-400 flex items-center justify-center shrink-0">
                  <IOSShareIcon className="w-4 h-4" />
                </span>
                <span>
                  <strong className="text-white">1.</strong> Tap the{' '}
                  <strong className="text-white">Share</strong> button in{' '}
                  {safariOnIOS ? "Safari's toolbar" : 'your browser bar'}.
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-zinc-200">
                <span className="w-7 h-7 rounded-xl bg-white/[0.08] border border-white/15 text-white flex items-center justify-center shrink-0">
                  <PlusSquare size={15} />
                </span>
                <span>
                  <strong className="text-white">2.</strong> Scroll down and tap{' '}
                  <strong className="text-white">"Add to Home Screen"</strong>.
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs text-zinc-200">
                <span className="w-7 h-7 rounded-xl bg-white/[0.08] border border-white/15 text-white flex items-center justify-center shrink-0">
                  <Sparkles size={14} />
                </span>
                <span>
                  <strong className="text-white">3.</strong> Tap{' '}
                  <strong className="text-white">"Add"</strong> in the top-right to launch full-screen.
                </span>
              </div>
            </div>

            {!safariOnIOS && (
              <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                Tip: If "Add to Home Screen" isn't visible here, open this site in{' '}
                <strong>Safari</strong>.
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                onClick={() => dismissPrompt(true)}
                className="text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors px-2 py-1.5"
              >
                Don't show again
              </button>
              <button
                onClick={() => dismissPrompt(false)}
                className="px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-all active:scale-[0.97]"
              >
                Got it
              </button>
            </div>
          </div>
        ) : (
          /* Android & Other Browsers */
          <div className="mt-4 space-y-3">
            {!deferredPrompt && (
              <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 text-xs text-zinc-300 leading-relaxed">
                {os === 'android' ? (
                  <>
                    Tap your browser menu (<strong className="text-white">⋮</strong>) and select{' '}
                    <strong className="text-white">"Add to Home screen"</strong> or{' '}
                    <strong className="text-white">"Install app"</strong>.
                  </>
                ) : (
                  <>
                    Use your browser's address bar install icon or menu to{' '}
                    <strong className="text-white">Install MovieVerse</strong>.
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {deferredPrompt && (
                <button
                  onClick={handleNativeInstall}
                  className="flex-1 min-w-[140px] px-4 py-2.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-all active:scale-[0.97] flex items-center justify-center gap-2"
                >
                  <Smartphone size={15} />
                  Install Web App
                </button>
              )}

              {os === 'android' && (
                <a
                  href="/movieverse.apk"
                  download
                  className={`px-4 py-2.5 rounded-full text-xs font-semibold transition-all active:scale-[0.97] flex items-center justify-center gap-1.5 ${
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
                className="px-3.5 py-2.5 rounded-full text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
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
