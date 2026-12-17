const { app, BrowserWindow, session, shell, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

const APP_URL = process.env.VINAOFFICE_URL || 'https://www.vinaoffice.asia';

let mainWindow = null;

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

function createMainWindow() {
  const cleanUA = getCleanChromeUserAgent(app.userAgentFallback);
  app.userAgentFallback = cleanUA;
  session.defaultSession.setUserAgent(cleanUA);

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'VinaOffice AI',
    autoHideMenuBar: true,
    icon: path.resolve(__dirname, 'build/icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  attachAuthFriendlyWindowHandlers(mainWindow.webContents, cleanUA, mainWindow);

  // Always load live production web app so GitHub web deployments appear instantly without reinstalling
  mainWindow.loadURL(APP_URL, { userAgent: cleanUA });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAutoUpdater() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-downloaded', (info) => {
    if (!mainWindow) return;
    dialog
      .showMessageBox(mainWindow, {
        type: 'info',
        title: 'Đã có bản cập nhật VinaOffice AI',
        message: `Phiên bản mới (${info.version}) đã tải xong từ GitHub.`,
        detail: 'Khởi động lại ngay để áp dụng bản cập nhật hoặc cập nhật tự động khi đóng ứng dụng.',
        buttons: ['Cập nhật ngay', 'Để sau'],
        defaultId: 0,
      })
      .then((res) => {
        if (res.response === 0) {
          autoUpdater.quitAndInstall();
        }
      });
  });

  autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  // Re-check every 4 hours
  setInterval(() => {
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  }, 4 * 60 * 60 * 1000);
}

app.whenReady().then(() => {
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
