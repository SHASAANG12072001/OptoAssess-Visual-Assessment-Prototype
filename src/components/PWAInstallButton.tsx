import { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Suppress button completely once running as an installed standalone Android/iOS/Desktop app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be restricted in sandboxed frames
    }
  };

  const buttonLabel = isInstallable
    ? isAndroid
      ? 'Install Android App'
      : 'Install App'
    : 'Install App';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <Download className="w-4 h-4 text-blue-600" />
        ) : (
          <Smartphone className="w-4 h-4 text-blue-600" />
        )}
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden shadow-lg">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-4 h-4 text-blue-600 shrink-0" />
                <h2 id="install-guide-title" className="text-base font-semibold text-slate-900">
                  Install OptoAssess on Android
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-slate-700">
              <p className="text-xs text-slate-600 leading-relaxed">
                OptoAssess is configured as an installable, offline-ready Android Progressive Web App
                with full-screen standalone mode and adaptive Android launcher icons.
              </p>

              {!isIOS ? (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Android Chrome Steps (1-Minute Install)
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-800 leading-relaxed">
                    <li>
                      Open this app link directly in <strong>Google Chrome</strong> on your Android
                      phone or tablet.
                    </li>
                    <li>
                      Tap the <strong>Install App</strong> banner at the top, or tap the Chrome{' '}
                      <strong>⋮</strong> menu and choose <strong>Install app</strong> (or{' '}
                      <strong>Add to Home screen</strong>).
                    </li>
                    <li>
                      Launch <strong>OptoAssess</strong> from your Android Home Screen — all 3 tests
                      and PDF reports work offline in full-screen app mode.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    iPhone / iPad Safari Steps
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-800 leading-relaxed">
                    <li>
                      Tap the <strong>Share</strong> button in the Safari toolbar.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> to install OptoAssess as a full-screen app.
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Link Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy App Link
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
