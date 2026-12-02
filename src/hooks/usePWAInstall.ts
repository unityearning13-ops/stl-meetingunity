import { useEffect, useState, useCallback } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const INSTALLED_STORAGE_KEY = 'unity_pwa_app_installed_v2';
const LEGACY_STORAGE_KEY = 'unity_pwa_installed';

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

function notifyPromptListeners() {
  promptListeners.forEach((cb) => cb());
}

if (typeof window !== 'undefined') {
  // Clean up any stale legacy install flag from earlier builds
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // ignore
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    // If beforeinstallprompt fired, browser guarantees the app is NOT installed
    try {
      localStorage.removeItem(INSTALLED_STORAGE_KEY);
    } catch {
      // ignore
    }
    notifyPromptListeners();
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    try {
      localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
    notifyPromptListeners();
  });
}

export function checkIfAppAlreadyInstalled(): boolean {
  if (typeof window === 'undefined') return false;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

  if (isStandalone) return true;

  // If browser gave us a native install prompt, it is definitely not installed
  if (globalDeferredPrompt) return false;

  try {
    if (localStorage.getItem(INSTALLED_STORAGE_KEY) === 'true') {
      return true;
    }
  } catch {
    // ignore storage errors
  }

  return false;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    checkIfAppAlreadyInstalled()
  );
  const [isIOS, setIsIOS] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    const syncState = () => {
      setDeferredPrompt(globalDeferredPrompt);
      setIsInstalled(checkIfAppAlreadyInstalled());
    };

    promptListeners.add(syncState);
    syncState();

    // Detect iframe embedding
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    // Detect iOS / iPadOS devices
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);

    // Check Chromium getInstalledRelatedApps if supported (outside standalone)
    const navWithRelated = window.navigator as Navigator & {
      getInstalledRelatedApps?: () => Promise<Array<{ platform?: string }>>;
    };
    const isStandaloneNow =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (!isStandaloneNow && typeof navWithRelated.getInstalledRelatedApps === 'function') {
      navWithRelated
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            try {
              localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
            } catch {
              // ignore
            }
            setIsInstalled(true);
          } else if (Array.isArray(apps) && apps.length === 0 && !globalDeferredPrompt) {
            // If Chromium checked related apps and found none installed, ensure we don't hold a false positive
            // (Keep manual confirmation only on iOS where getInstalledRelatedApps doesn't exist)
            if (!isIOSDevice) {
              try {
                localStorage.removeItem(INSTALLED_STORAGE_KEY);
              } catch {
                // ignore
              }
              setIsInstalled(false);
            }
          }
        })
        .catch(() => {
          // ignore unsupported context
        });
    }

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        try {
          localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
        } catch {
          // ignore
        }
        setIsInstalled(true);
      }
    };
    mediaQuery.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      promptListeners.delete(syncState);
      mediaQuery.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const markAsInstalled = useCallback(() => {
    try {
      localStorage.setItem(INSTALLED_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
    globalDeferredPrompt = null;
    setDeferredPrompt(null);
    setIsInstalled(true);
    notifyPromptListeners();
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = globalDeferredPrompt || deferredPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        markAsInstalled();
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt, markAsInstalled]);

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isInIframe,
    install,
    markAsInstalled,
  };
}
