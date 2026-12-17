const { app, BrowserWindow, session, shell, dialog, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const APP_URL = process.env.VINAOFFICE_URL || 'https://www.vinaoffice.asia';

let mainWindow = null;
let lastUpdateCheckAt = 0;
let updateDownloadedInfo = null;
let activeAuthCancel = null;

function getCleanChromeUserAgent(rawUa) {
  return String(rawUa || '')
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*vinaoffice[^\s]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAllowedInAppPopup(url) {
  if (!url || url === 'about:blank' || url.startsWith('about:blank#') || url.startsWith('javascript:')) {
    return true;
  }
  try {
    const target = new URL(url);
    const base = new URL(APP_URL);
    if (target.origin === base.origin) return true;
  } catch {
    return false;
  }
  return false;
}

function attachWindowHandlers(targetWebContents, cleanUA, parentWin) {
  targetWebContents.setUserAgent(cleanUA);

  targetWebContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedInAppPopup(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1080,
          height: 760,
          autoHideMenuBar: true,
          parent: parentWin || undefined,
          icon: path.resolve(__dirname, 'build/icon.png'),
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  targetWebContents.on('did-create-window', (childWin) => {
    attachWindowHandlers(childWin.webContents, cleanUA, parentWin);
  });
}

function buildCallbackHtml(ok, message) {
  const accent = ok ? '#059669' : '#dc2626';
  const title = ok ? 'Đăng nhập VinaOffice AI thành công' : 'Đăng nhập chưa hoàn tất';
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <style>
    body { margin:0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background:#f8fafc; color:#0f172a; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; }
    .card { max-width:440px; width:100%; background:#fff; border:1px solid #e2e8f0; border-radius:20px; padding:32px 28px; box-shadow:0 18px 40px rgba(15,23,42,.08); text-align:center; }
    .badge { width:56px; height:56px; border-radius:16px; background:${accent}18; color:${accent}; font-size:28px; display:inline-flex; align-items:center; justify-content:center; margin-bottom:14px; font-weight:700; }
    h1 { font-size:19px; margin:0 0 8px; }
    p { font-size:14px; color:#475569; margin:0; line-height:1.55; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${ok ? '✓' : '!'}</div>
    <h1>${title}</h1>
    <p>${message}</p>
  </div>
  ${ok ? '<script>setTimeout(function(){ try { window.close(); } catch(e){} }, 1800);</script>' : ''}
</body>
</html>`;
}

// RFC 8252 Native App System-Browser OAuth Handoff (avoids Google "This browser or app may not be secure")
function startExternalGoogleAuth() {
  if (typeof activeAuthCancel === 'function') {
    activeAuthCancel('replaced');
    activeAuthCancel = null;
  }

  return new Promise((resolve, reject) => {
    const state = crypto.randomBytes(24).toString('hex');
    let settled = false;
    let timeoutId = null;

    const server = http.createServer((req, res) => {
      if (!req.url || !req.url.startsWith('/auth-callback')) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }

      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': new URL(APP_URL).origin,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        });
        res.end();
        return;
      }

      const finish = (ok, payloadOrMsg) => {
        if (settled) return;
        settled = true;
        activeAuthCancel = null;
        if (timeoutId) clearTimeout(timeoutId);
        try {
          server.close();
        } catch {
          // ignore
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        }
        if (ok) resolve(payloadOrMsg);
        else reject(new Error(String(payloadOrMsg)));
      };

      const handleParams = (params) => {
        const incomingState = params.get('state') || '';
        const idToken = params.get('id_token') || '';
        const accessToken = params.get('access_token') || '';
        const errText = params.get('error') || '';

        if (incomingState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(buildCallbackHtml(false, 'Phiên xác thực không hợp lệ hoặc đã hết hạn. Vui lòng thử lại từ ứng dụng VinaOffice AI.'));
          return;
        }
        if (errText || (!idToken && !accessToken)) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(buildCallbackHtml(false, 'Bạn đã hủy hoặc không hoàn tất đăng nhập Google. Vui lòng thử lại từ ứng dụng VinaOffice AI.'));
          finish(false, errText || 'desktop-auth-cancelled');
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          buildCallbackHtml(
            true,
            'Tài khoản Google đã được kết nối an toàn với ứng dụng VinaOffice AI. Bạn có thể đóng tab trình duyệt này và quay lại làm việc.'
          )
        );
        finish(true, { idToken, accessToken });
      };

      if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString('utf8');
          if (body.length > 65536) {
            req.destroy();
          }
        });
        req.on('end', () => {
          const contentType = String(req.headers['content-type'] || '').toLowerCase();
          if (contentType.includes('application/json')) {
            try {
              const json = JSON.parse(body || '{}');
              const p = new URLSearchParams();
              if (json.state) p.set('state', String(json.state));
              if (json.id_token) p.set('id_token', String(json.id_token));
              if (json.access_token) p.set('access_token', String(json.access_token));
              if (json.error) p.set('error', String(json.error));
              handleParams(p);
            } catch {
              res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
              res.end('Invalid JSON');
            }
          } else {
            handleParams(new URLSearchParams(body));
          }
        });
      } else {
        const parsed = new URL(req.url, 'http://127.0.0.1');
        handleParams(parsed.searchParams);
      }
    });

    activeAuthCancel = (reason) => {
      if (settled) return;
      settled = true;
      if (timeoutId) clearTimeout(timeoutId);
      try {
        server.close();
      } catch {
        // ignore
      }
      reject(new Error(reason === 'replaced' ? 'desktop-auth-replaced' : 'desktop-auth-cancelled'));
    };

    server.on('error', (err) => {
      if (settled) return;
      settled = true;
      activeAuthCancel = null;
      if (timeoutId) clearTimeout(timeoutId);
      reject(err);
    });

    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        activeAuthCancel?.('listen-failed');
        return;
      }
      const authUrl = new URL(APP_URL);
      authUrl.searchParams.set('desktop_auth_port', String(addr.port));
      authUrl.searchParams.set('desktop_auth_state', state);
      shell.openExternal(authUrl.toString());

      timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          activeAuthCancel = null;
          try {
            server.close();
          } catch {
            // ignore
          }
          reject(new Error('desktop-auth-timeout'));
        }
      }, 5 * 60 * 1000);
    });
  });
}

async function clearStaleCacheOnVersionUpgrade() {
  try {
    const markerPath = path.join(app.getPath('userData'), 'last-version.txt');
    const currentVersion = app.getVersion();
    const prevVersion = fs.existsSync(markerPath) ? fs.readFileSync(markerPath, 'utf8').trim() : '';
    if (prevVersion && prevVersion !== currentVersion) {
      await session.defaultSession.clearCache();
    }
    fs.writeFileSync(markerPath, currentVersion, 'utf8');
  } catch {
    // ignore cache marker error
  }
}

function triggerUpdateCheck(force = false) {
  if (!app.isPackaged || updateDownloadedInfo) return;
  const now = Date.now();
  if (!force && now - lastUpdateCheckAt < 15 * 60 * 1000) return;
  lastUpdateCheckAt = now;
  autoUpdater.checkForUpdates().catch(() => {});
}

function createMainWindow() {
  const cleanUA = getCleanChromeUserAgent(app.userAgentFallback);
  app.userAgentFallback = cleanUA;
  session.defaultSession.setUserAgent(cleanUA);

  const iconFile =
    process.platform === 'win32' && fs.existsSync(path.resolve(__dirname, 'build/icon.ico'))
      ? path.resolve(__dirname, 'build/icon.ico')
      : path.resolve(__dirname, 'build/icon.png');

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: `VinaOffice AI v${app.getVersion()}`,
    autoHideMenuBar: true,
    icon: iconFile,
    webPreferences: {
      preload: path.resolve(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  attachWindowHandlers(mainWindow.webContents, cleanUA, mainWindow);

  // Support quick reload (F5 / Ctrl+R / Cmd+R) to pull latest web deployment instantly
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' || ((input.control || input.meta) && input.key.toLowerCase() === 'r')) {
      event.preventDefault();
      if (input.shift) {
        mainWindow?.webContents.reloadIgnoringCache();
      } else {
        mainWindow?.webContents.reload();
      }
    }
  });

  // Always load live production web app so GitHub web deployments appear instantly without reinstalling
  mainWindow.loadURL(APP_URL, { userAgent: cleanUA });

  mainWindow.on('focus', () => {
    triggerUpdateCheck(false);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on('download-progress', (progress) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const pct = Math.max(0, Math.min(100, Math.round(progress.percent || 0)));
    mainWindow.setProgressBar(pct / 100);
    mainWindow.setTitle(`VinaOffice AI — Đang tải bản cập nhật (${pct}%)`);
  });

  autoUpdater.on('update-downloaded', (info) => {
    updateDownloadedInfo = info;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setProgressBar(-1);
    mainWindow.setTitle(`VinaOffice AI — Sẵn sàng nâng cấp v${info.version}`);

    dialog
      .showMessageBox(mainWindow, {
        type: 'info',
        title: 'Đã có bản cập nhật VinaOffice AI mới',
        message: `Phiên bản VinaOffice AI v${info.version} đã tải xong tự động từ GitHub.`,
        detail:
          'Bấm "Cập nhật ngay" để nâng cấp và khởi động lại ngay, hoặc chọn "Khi đóng ứng dụng" để tự nâng cấp ngầm sau.',
        buttons: ['Cập nhật ngay', 'Khi đóng ứng dụng'],
        defaultId: 0,
        cancelId: 1,
      })
      .then((res) => {
        if (res.response === 0) {
          autoUpdater.quitAndInstall(false, true);
        }
      })
      .catch(() => {});
  });

  autoUpdater.on('error', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setProgressBar(-1);
      mainWindow.setTitle(`VinaOffice AI v${app.getVersion()}`);
    }
  });

  // Initial check 3 seconds after launch + background check every 30 minutes
  setTimeout(() => triggerUpdateCheck(true), 3000);
  setInterval(() => triggerUpdateCheck(true), 30 * 60 * 1000);
}

ipcMain.handle('vinaoffice:google-auth-external', async () => {
  return startExternalGoogleAuth();
});

ipcMain.handle('vinaoffice:google-auth-cancel', async () => {
  if (typeof activeAuthCancel === 'function') {
    activeAuthCancel('cancelled');
    activeAuthCancel = null;
  }
  return true;
});

app.whenReady().then(async () => {
  await clearStaleCacheOnVersionUpgrade();
  createMainWindow();
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (typeof activeAuthCancel === 'function') {
    activeAuthCancel('quit');
    activeAuthCancel = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
