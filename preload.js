/**
 * preload.js - Secure Electron Context Bridge
 * 
 * Exposes safe window control methods and IPC events to the renderer process
 * without exposing the entire Node.js environment directly.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Minimize the application window
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  
  // Close the application window
  closeWindow: () => ipcRenderer.send('window-close'),
  
  // Trigger lock mode from the UI lock button
  toggleLockClick: () => ipcRenderer.send('toggle-lock-click'),
  
  // Register a listener for lock state changes triggered globally (e.g. keyboard shortcut)
  onToggleLock: (callback) => {
    const subscription = (_event, value) => callback(value);
    ipcRenderer.on('toggle-lock', subscription);
    return () => ipcRenderer.removeListener('toggle-lock', subscription);
  },

  // Notify the main process of cursor hover events for screen snapping transitions
  setHoverState: (isHovered) => ipcRenderer.send('window-hover', isHovered),

  // Invoke file system log appending for daily archiving
  writeHistoryLog: (logText) => ipcRenderer.invoke('write-history-log', logText),

  // Invoke file system log reading for history viewer
  readHistoryLog: () => ipcRenderer.invoke('read-history-log')
});
