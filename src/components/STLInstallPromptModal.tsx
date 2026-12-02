import React, { useState, useEffect } from 'react';
import { Download, Smartphone, Share, MoreVertical, CheckCircle2, X } from 'lucide-react';

interface STLInstallPromptModalProps {
  isOpen: boolean;
  isInstallable: boolean;
  isIOS: boolean;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onMarkInstalled: () => void;
  onCancel: () => void;
}

export const STLInstallPromptModal: React.FC<STLInstallPromptModalProps> = ({
  isOpen,
  isInstallable,
  isIOS,
  onInstall,
  onMarkInstalled,
  onCancel,
}) => {
  const [isPrompting, setIsPrompting] = useState(false);
  const [showManualSteps, setShowManualSteps] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsPrompting(false);
      setShowManualSteps(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      setIsPrompting(true);
      const result = await onInstall();
      setIsPrompting(false);
      if (result === 'accepted') {
        return;
      }
      if (result === 'dismissed') {
        onCancel();
        return;
      }
    }

    // Fallback instructions for iOS Safari or browsers without native prompt support
    setShowManualSteps(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-app-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full overflow-hidden text-slate-900">
        {/* Formal Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="UnitySTL App Icon"
              className="w-10 h-10 rounded-md border border-slate-200 shrink-0"
            />
            <div>
              <h3
                id="install-app-title"
                className="font-display text-sm sm:text-base font-bold text-slate-900 leading-tight"
              >
                Install STL Mobile App
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unity Earning E-Learning Platform
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isPrompting}
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 rounded-md transition-colors"
            aria-label="Close install prompt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {!showManualSteps ? (
            <div className="space-y-3">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-[#0F294A] shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 leading-relaxed space-y-1">
                  <p className="font-semibold text-slate-900">
                    Download &amp; install the portal directly on your phone.
                  </p>
                  <p>
                    Install this app to launch your STL Attendance Portal directly from your home screen without opening a browser.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2.5 text-xs text-slate-700">
              <div className="font-semibold text-slate-900 flex items-center gap-2">
                {isIOS ? (
                  <>
                    <Share className="w-4 h-4 text-[#0F294A]" />
                    <span>Install on iPhone / iPad (Safari)</span>
                  </>
                ) : (
                  <>
                    <MoreVertical className="w-4 h-4 text-[#0F294A]" />
                    <span>Add to Phone Home Screen</span>
                  </>
                )}
              </div>

              {isIOS ? (
                <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                  <li>
                    Tap the <strong>Share</strong> button in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong>Add</strong> in the top-right corner to finish installing.
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                  <li>
                    Open this portal directly in your phone&apos;s <strong>Chrome</strong> or <strong>Edge</strong> browser.
                  </li>
                  <li>
                    Tap the browser menu (<strong>⋮</strong>) and select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </li>
                </ol>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPrompting}
            className="min-h-[40px] px-4 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-xs transition-colors disabled:opacity-50"
          >
            Cancel
          </button>

          {!showManualSteps ? (
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={isPrompting}
              className="min-h-[40px] px-5 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white font-semibold text-xs transition-colors inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isPrompting ? 'Installing...' : 'Install'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onMarkInstalled}
              className="min-h-[40px] px-5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs transition-colors inline-flex items-center gap-2"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Done, Installed</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
