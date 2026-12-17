const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vinaOfficeDesktop', {
  isDesktop: true,
  platform: process.platform,
  signInWithGoogleExternal: () => ipcRenderer.invoke('vinaoffice:google-auth-external'),
  cancelGoogleExternal: () => ipcRenderer.invoke('vinaoffice:google-auth-cancel'),
});
