/**
 * main.js - Electron Main Process Backend Configuration
 * 
 * Handles application lifecycle, bottom-right spawning location,
 * Ctrl+Shift+L global lock mode, smooth edge-snapping slide animations,
 * window control bindings, and filesystem archiving.
 */

const { app, BrowserWindow, Menu, screen, globalShortcut, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Global reference to the main window
let mainWindow = null;

// State management variables for Lock and Snapping modes
let isLocked = false;
let snapMode = null;       // Can be 'left' | 'right' | null
let isMouseInside = false;  // Tracks hover state sent from the frontend
let slideTimer = null;      // Holds the active sliding animation interval ID

// Animation constants
const SNAP_THRESHOLD = 15;  // Distance in px to trigger snapping near screen sides
const DEFAULT_WIDTH = 440;  // Upgraded: larger default width for prominence and history view
const DEFAULT_HEIGHT = 340; // Upgraded: larger default height for prominence and history view
const SLIDE_DURATION = 250; // Duration of slide transitions in ms

/**
 * Creates and initializes the browser window
 */
function createWindow(x, y) {
  mainWindow = new BrowserWindow({
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    x: x,
    y: y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,         // Upgraded: window is now manually resizable
    minWidth: 380,           // Upgraded: sets safety minimum width bounds
    minHeight: 260,          // Upgraded: sets safety minimum height bounds
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js') // Exposes context bridge methods safely
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Remove default menus
  Menu.setApplicationMenu(null);

  // Keep visible across virtual desktops
  if (typeof mainWindow.setVisibleOnAllWorkspaces === 'function') {
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  // Graceful visual fade-in
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Track window movements to check if user dragged it near screen borders
  mainWindow.on('move', () => {
    checkSnapPosition(mainWindow);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * Toggles click-through and dim opacity states on the application
 */
function toggleLockMode() {
  if (!mainWindow) return;
  
  isLocked = !isLocked;
  if (isLocked) {
    mainWindow.setOpacity(0.4);            // Dim widget visual density
    mainWindow.setIgnoreMouseEvents(true); // Clicks pass through window to desktop
  } else {
    mainWindow.setOpacity(1.0);            // Restore original visual density
    mainWindow.setIgnoreMouseEvents(false); // Enable mouse click captures
  }
  
  // Inform the frontend of the lock toggled state to update UI elements
  mainWindow.webContents.send('toggle-lock', isLocked);
}

/**
 * Checks window coordinates and identifies if window borders touch screen edge boundaries.
 * Upgraded to dynamically read window width instead of relying on constants.
 */
function checkSnapPosition(win) {
  // If we are currently running an off-screen slide transition, do not recalculate snap state
  if (slideTimer) return;
  
  const [winX] = win.getPosition();
  const [winWidth] = win.getSize();
  const primaryDisplay = screen.getPrimaryDisplay();
  const { x: workX, width: workWidth } = primaryDisplay.workArea;

  if (winX <= workX + SNAP_THRESHOLD) {
    snapMode = 'left';
  } else if (winX + winWidth >= workX + workWidth - SNAP_THRESHOLD) {
    snapMode = 'right';
  } else {
    snapMode = null;
  }
}

/**
 * Slide animation helper function using cubic ease-out transitions
 */
function animateWindowToX(win, targetX, duration = SLIDE_DURATION) {
  if (slideTimer) clearInterval(slideTimer);
  
  const startX = win.getX();
  const startTime = Date.now();
  
  slideTimer = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    // Cubic ease-out calculation: f(t) = 1 - (1 - t)^3
    const ease = 1 - Math.pow(1 - progress, 3);
    const currentX = Math.round(startX + (targetX - startX) * ease);
    
    if (win && !win.isDestroyed()) {
      win.setX(currentX);
    }
    
    if (progress === 1) {
      clearInterval(slideTimer);
      slideTimer = null;
    }
  }, 10);
}

/**
 * Handles sliding transitions to snap widget 50% off-screen or drag it back on-screen.
 * Upgraded to dynamically calculate offsets based on current window size.
 */
function handleSnapSlide(win) {
  if (!snapMode) return;
  
  const primaryDisplay = screen.getPrimaryDisplay();
  const { x: workX, width: workWidth } = primaryDisplay.workArea;
  const [winWidth] = win.getSize();

  if (snapMode === 'left') {
    if (isMouseInside) {
      animateWindowToX(win, workX); // Restore fully visible on-screen
    } else {
      animateWindowToX(win, workX - winWidth / 2); // Slide 50% off-screen
    }
  } else if (snapMode === 'right') {
    if (isMouseInside) {
      animateWindowToX(win, workX + workWidth - winWidth); // Restore fully visible on-screen
    } else {
      animateWindowToX(win, workX + workWidth - winWidth / 2); // Slide 50% off-screen
    }
  }
}

// --- IPC Communication Channel Events ---

// Trigger lock toggles manually from custom close/lock button events
ipcMain.on('toggle-lock-click', () => {
  toggleLockMode();
});

// Window controls IPC
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

// Hover updates trigger slide actions if snapped to edges
ipcMain.on('window-hover', (event, inside) => {
  isMouseInside = inside;
  if (mainWindow) {
    handleSnapSlide(mainWindow);
  }
});

// Appends state values into local history file logs
ipcMain.handle('write-history-log', async (event, logText) => {
  try {
    const logPath = path.join(app.getAppPath(), 'history_log.txt');
    fs.appendFileSync(logPath, logText + '\n\n', 'utf8');
    return { success: true };
  } catch (error) {
    console.error('Failed to append daily log item:', error);
    return { success: false, error: error.message };
  }
});

// Upgraded: Reads history logs from disk to render in the log viewer panel
ipcMain.handle('read-history-log', async () => {
  try {
    const logPath = path.join(app.getAppPath(), 'history_log.txt');
    if (!fs.existsSync(logPath)) {
      return { success: true, content: '' };
    }
    const content = fs.readFileSync(logPath, 'utf8');
    return { success: true, content: content };
  } catch (error) {
    console.error('Failed to read daily log items:', error);
    return { success: false, error: error.message };
  }
});

// --- App Lifecycle Handlers ---

app.whenReady().then(() => {
  // Query screen layout geometry properties
  const primaryDisplay = screen.getPrimaryDisplay();
  const { x: workX, y: workY, width: workWidth, height: workHeight } = primaryDisplay.workArea;

  // Compute bottom-right corner alignment (accounting for standard OS taskbar layout margins)
  const windowMargin = 20;
  const startX = workX + workWidth - DEFAULT_WIDTH - windowMargin;
  const startY = workY + workHeight - DEFAULT_HEIGHT - windowMargin;

  createWindow(startX, startY);

  // Register shortcut bind: Ctrl + Shift + L
  globalShortcut.register('CommandOrControl+Shift+L', () => {
    toggleLockMode();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow(startX, startY);
    }
  });
});

app.on('will-quit', () => {
  // Free shortcut hook properties
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});