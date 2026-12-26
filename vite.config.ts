import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['brand-logo.jpg', 'favicon-32x32.png', 'apple-touch-icon.png', 'og-thumbnail.jpg', 'og-thumbnail-v2.jpg', 'og-thumbnail-v3.jpg'],
        manifest: {
          id: '/',
          name: 'VinaOffice AI — Bộ Ứng Dụng Văn Phòng Đám Mây',
          short_name: 'VinaOffice',
          description:
            'VinaDoc NĐ 30, VinaSheet, VinaSlide 7 Tab, VinaPDF, VinaDrive Cloud từ 9k và 65+ tiện ích văn phòng 0đ chuẩn Việt Nam.',
          theme_color: '#1d4ed8',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          cacheId: 'vinaoffice-shell-v451',
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//, /^\/installers\//],
          // Smart PWA Cache V4.5: precache ONLY essential app shell + core icons/styles.
          // Heavy editors, PDF/Office parsers, ML vision bundles & template catalogs cache on demand.
          globPatterns: [
            '**/*.{html,css,ico,png,svg,woff,woff2}',
            'assets/index-*.js',
            'assets/vendor-react-*.js',
            'assets/vendor-icons-*.js',
          ],
          globIgnores: [
            '**/node_modules/**/*',
            'assets/aistudio/**/*',
            'src/assets/images/**/*',
            'assets/tpl_*.jpg',
            'assets/slide_*.jpg',
            'assets/vina_template_*.jpg',
            'assets/vendor-pdf-*.js',
            'assets/vendor-office-io-*.js',
            'assets/vendor-charts-*.js',
            'assets/vendor-firebase-*.js',
            'assets/WordEditor-*.js',
            'assets/ExcelEditor-*.js',
            'assets/PowerPointEditor-*.js',
            'assets/VinaBookChatView-*.js',
            'assets/data-templates-*.js',
            'assets/vision_bundle-*.js',
            'assets/pdf.worker*.mjs',
          ],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(WordEditor|ExcelEditor|PowerPointEditor|VinaPdfModuleView|VinaDriveCloudView|VinaBookChatView|VinaMeetRoomModal|AdminCmsView|SalesLandingPage)-.*\.js$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'vinaoffice-editors-v451',
                expiration: {
                  maxEntries: 24,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /\/assets\/(vendor-pdf|vendor-office-io|vendor-charts|vendor-firebase|data-templates|vision_bundle)-.*\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'vinaoffice-vendors-v451',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: process.env.DISABLE_HMR !== 'true',
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      chunkSizeWarningLimit: 1200,
      modulePreload: {
        resolveDependencies(_filename, deps) {
          return deps.filter(
            (dep) =>
              !dep.includes('vendor-pdf') &&
              !dep.includes('vendor-office-io') &&
              !dep.includes('vendor-charts') &&
              !dep.includes('data-templates') &&
              !dep.includes('vision_bundle')
          );
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            const norm = id.replace(/\\/g, '/');
            if (norm.includes('/node_modules/')) {
              if (norm.includes('/node_modules/firebase/') || norm.includes('/node_modules/@firebase/')) return 'vendor-firebase';
              if (norm.includes('/node_modules/lucide-react/')) return 'vendor-icons';
              if (norm.includes('/node_modules/recharts/') || norm.includes('/node_modules/d3-') || norm.includes('/node_modules/victory-vendor/')) return 'vendor-charts';
              if (norm.includes('/node_modules/pdfjs-dist/') || norm.includes('/node_modules/pdf-lib/') || norm.includes('/node_modules/jspdf/') || norm.includes('/node_modules/html2canvas-pro/')) return 'vendor-pdf';
              if (norm.includes('/node_modules/exceljs/') || norm.includes('/node_modules/docx/') || norm.includes('/node_modules/mammoth/') || norm.includes('/node_modules/jszip/')) return 'vendor-office-io';
              if (norm.includes('/node_modules/motion/') || norm.includes('/node_modules/framer-motion/')) return 'vendor-motion';
              if (norm.includes('/node_modules/react-dom/') || norm.includes('/node_modules/react/') || norm.includes('/node_modules/scheduler/') || norm.includes('/node_modules/react-is/')) return 'vendor-react';
            }
            if (norm.includes('/src/data/richVietnameseTemplates') || norm.includes('/src/data/workspaceTemplates')) {
              return 'data-templates';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
