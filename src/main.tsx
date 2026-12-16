import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Auto-update Service Worker so every GitHub deployment syncs automatically to installed Windows/macOS/iOS/Android apps
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        const checkUpdate = () => {
          registration.update().catch(() => {});
        };
        // Check for fresh builds every 15 minutes and whenever the user returns to the app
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
