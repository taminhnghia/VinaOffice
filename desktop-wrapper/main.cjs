const { app, BrowserWindow, shell, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

const APP_URL = process.env.VINAOFFICE_URL || 'https://www.vinaoffice.asia';

let mainWindow = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'VinaOffice AI',
    autoHideMenuBar: true,
    icon: path.resolve(__dirname, '../public/installers/VinaOffice.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Always load live production web app so GitHub web deployments appear instantly without reinstalling
  mainWindow.loadURL(APP_URL);

  // Open external links in system default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      const base = new URL(APP_URL);
      if (target.origin === base.origin) {
        return { action: 'allow' };
      }
    } catch {
      // ignore invalid URLs
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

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
