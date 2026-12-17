const { app, BrowserWindow, session, shell, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('fs');
const path = require('path');

const APP_URL = process.env.VINAOFFICE_URL || 'https://www.vinaoffice.asia';

let mainWindow = null;
let lastUpdateCheckAt = 0;
let updateDownloadedInfo = null;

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
    const host = target.hostname.toLowerCase();
    // Allow Firebase Auth & Google OAuth popups directly inside Electron so signInWithPopup works seamlessly
    if (
      host === 'accounts.google.com' ||
      host.endsWith('.google.com') ||
      host === 'google.com' ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app') ||
      host.endsWith('.googleapis.com') ||
      host.endsWith('.googleusercontent.com') ||
      host.endsWith('.gstatic.com') ||
      host.endsWith('.google.com.vn')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function attachAuthFriendlyWindowHandlers(targetWebContents, cleanUA, parentWin) {
  targetWebContents.setUserAgent(cleanUA);

  targetWebContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedInAppPopup(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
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
    attachAuthFriendlyWindowHandlers(childWin.webContents, cleanUA, parentWin);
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
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  attachAuthFriendlyWindowHandlers(mainWindow.webContents, cleanUA, mainWindow);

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
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
