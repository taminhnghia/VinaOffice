import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { hasAnyUnsavedWork } from './utils/safePwaUpdate';

declare global {
  interface Window {
    __vinaOfficeApplySwUpdate?: () => void;
  }
}

// Safe Service Worker update flow: checks periodically, notifies UI, and never force-reloads while docs are dirty.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    const updateSW = registerSW({
      immediate: false,
      onNeedRefresh() {
        window.__vinaOfficeApplySwUpdate = () => {
          void updateSW(true);
        };
        if (hasAnyUnsavedWork()) {
          window.dispatchEvent(new CustomEvent('vinaoffice:pwa-update-ready', { detail: { deferred: true } }));
        } else {
          window.dispatchEvent(new CustomEvent('vinaoffice:pwa-update-ready', { detail: { deferred: false } }));
        }
      },
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkUpdate = () => {
          registration.update().catch(() => {});
        };
        window.setInterval(checkUpdate, 15 * 60 * 1000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkUpdate();
          }
        });
      },
    });
  } catch {
    // Ignore SW registration issues in restricted contexts
  }
}

createRoot(document.getElementById('root')!).render(<App />);
