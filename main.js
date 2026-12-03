const { app, BrowserWindow, Menu, Tray, ipcMain, screen, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// ---------- 设置持久化 ----------
const SETTINGS_FILE = path.join(app.getPath('userData'), 'capybara-lulu-settings.json');
const DEFAULTS = {
  scale: 1,
  opacity: 1,
  muted: false,
  bubbles: true,
  autoLaunch: false,
  clickThrough: false,
  alwaysOnTop: true,
};

let settings = { ...DEFAULTS };
try {
  if (fs.existsSync(SETTINGS_FILE)) {
    settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) };
  }
} catch (err) {
  console.warn('读取设置失败，使用默认值:', err.message);
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
  } catch (err) {
    console.warn('保存设置失败:', err.message);
  }
}

const BASE_SIZE = { width: 380, height: 380 };

// ---------- 窗口 ----------
let petWindow = null;
let settingsWindow = null;
let tray = null;
let drag = { active: false, startX: 0, startY: 0, cursorX: 0, cursorY: 0 };

function createPetWindow() {
  const primary = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  const width = Math.round(BASE_SIZE.width * settings.scale);
  const height = Math.round(BASE_SIZE.height * settings.scale);

  petWindow = new BrowserWindow({
    width,
    height,
    x: Math.round(primary.x + primary.width - width - 40),
    y: Math.round(primary.y + primary.height - height - 40),
    transparent: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: settings.alwaysOnTop,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  petWindow.setAlwaysOnTop(settings.alwaysOnTop, 'floating');
  petWindow.setOpacity(settings.opacity);
  petWindow.loadFile(path.join(__dirname, 'index.html'));

  if (process.argv.includes('--dev')) petWindow.webContents.openDevTools({ mode: 'detach' });

  petWindow.on('closed', () => { petWindow = null; });
}

function applyWindowSettings() {
  if (!petWindow || petWindow.isDestroyed()) return;
  const width = Math.round(BASE_SIZE.width * settings.scale);
  const height = Math.round(BASE_SIZE.height * settings.scale);
  const bounds = petWindow.getBounds();
  petWindow.setBounds({
    x: bounds.x,
    y: Math.round(bounds.y + bounds.height - height),
    width,
    height,
  });
  petWindow.setOpacity(settings.opacity);
  petWindow.setAlwaysOnTop(settings.alwaysOnTop, 'floating');
  petWindow.setIgnoreMouseEvents(settings.clickThrough, { forward: true });
  petWindow.webContents.send('settings-changed', settings);
}

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 480,
    height: 640,
    title: '水豚噜噜 · 设置',
    resizable: false,
    minimizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    backgroundColor: '#fdf6ec',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  settingsWindow.loadFile(path.join(__dirname, 'settings.html'));
  settingsWindow.on('closed', () => { settingsWindow = null; });
}

// ---------- 托盘 ----------
function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('水豚噜噜 · 桌面水豚');
  tray.setContextMenu(buildContextMenu());
  tray.on('click', () => {
    if (!petWindow) return;
    if (petWindow.isVisible()) petWindow.hide();
    else petWindow.show();
  });
}

function buildContextMenu() {
  return Menu.buildFromTemplate([
    { label: '摸摸噜噜', click: () => petWindow?.webContents.send('pet-action', 'petted') },
    { label: '投喂柚子', click: () => petWindow?.webContents.send('pet-action', 'eat') },
    { label: '去睡觉', click: () => petWindow?.webContents.send('pet-action', 'sleep') },
    { type: 'separator' },
    {
      label: '显示 / 隐藏',
      click: () => {
        if (!petWindow) return;
        petWindow.isVisible() ? petWindow.hide() : petWindow.show();
      },
    },
    { label: '设置…', click: createSettingsWindow },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ]);
}

function showPetContextMenu() {
  const menu = Menu.buildFromTemplate([
    { label: '摸摸头', click: () => petWindow?.webContents.send('pet-action', 'petted') },
    { label: '投喂柚子', click: () => petWindow?.webContents.send('pet-action', 'eat') },
    { label: '陪我打字', click: () => petWindow?.webContents.send('pet-action', 'typing') },
    { label: '睡一会儿', click: () => petWindow?.webContents.send('pet-action', 'sleep') },
    { type: 'separator' },
    {
      label: settings.clickThrough ? '解除鼠标穿透' : '锁定鼠标穿透',
      click: () => updateSettings({ clickThrough: !settings.clickThrough }),
    },
    {
      label: '隐藏窗口',
      click: () => petWindow?.hide(),
    },
    { label: '设置…', click: createSettingsWindow },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ]);
  menu.popup({ window: petWindow });
}

// ---------- 全局键盘监听（用于打字动画） ----------
let typingTimer = null;
let typingActive = false;
function onKeyActivity() {
  const win = petWindow;
  if (!win || win.isDestroyed()) return;
  if (!typingActive) {
    typingActive = true;
    win.webContents.send('input-activity', 'start');
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    typingActive = false;
    win.webContents.send('input-activity', 'stop');
  }, 1400);
}

let inputHook = null;
function registerGlobalInput() {
  try {
    const { uIOhook } = require('uiohook-napi');
    inputHook = uIOhook;
    inputHook.on('keydown', onKeyActivity);
    inputHook.start();
  } catch (err) {
    console.warn('全局键盘监听不可用，打字动画将仅在桌宠窗口内生效:', err.message);
  }
}

// ---------- IPC ----------
ipcMain.on('drag-start', () => {
  if (!petWindow) return;
  const bounds = petWindow.getBounds();
  const cursor = screen.getCursorScreenPoint();
  drag.active = true;
  drag.startX = bounds.x;
  drag.startY = bounds.y;
  drag.cursorX = cursor.x;
  drag.cursorY = cursor.y;
});

ipcMain.on('drag-move', () => {
  if (!drag.active || !petWindow) return;
  const cursor = screen.getCursorScreenPoint();
  const dx = cursor.x - drag.cursorX;
  const dy = cursor.y - drag.cursorY;
  if (Math.hypot(dx, dy) < 5) return;
  const bounds = petWindow.getBounds();
  petWindow.setBounds({
    x: Math.round(drag.startX + dx),
    y: Math.round(drag.startY + dy),
    width: bounds.width,
    height: bounds.height,
  });
});

ipcMain.on('drag-end', () => { drag.active = false; });
ipcMain.on('show-context-menu', showPetContextMenu);
ipcMain.on('pet-action', (_event, action) => {
  petWindow?.webContents.send('pet-action', action);
});
ipcMain.on('hide-pet', () => petWindow?.hide());
ipcMain.on('quit-app', () => app.quit());

ipcMain.handle('get-settings', () => settings);

ipcMain.handle('update-settings', (_event, patch) => {
  updateSettings(patch);
  return settings;
});

function updateSettings(patch) {
  settings = { ...settings, ...patch };
  saveSettings();
  applyWindowSettings();
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send('settings-changed', settings);
  }
  try {
    app.setLoginItemSettings({
      openAtLogin: settings.autoLaunch,
      path: app.getPath('exe'),
    });
  } catch (err) {
    console.warn('设置开机自启失败:', err.message);
  }
}

// ---------- 生命周期 ----------
app.whenReady().then(() => {
  createPetWindow();
  createTray();
  registerGlobalInput();
  applyWindowSettings();

  try {
    app.setLoginItemSettings({
      openAtLogin: settings.autoLaunch,
      path: app.getPath('exe'),
    });
  } catch (err) {
    console.warn('开机自启设置失败:', err.message);
  }

  app.on('activate', () => {
    if (!petWindow && BrowserWindow.getAllWindows().length === 0) createPetWindow();
    else petWindow?.show();
  });
});

app.on('window-all-closed', (event) => {
  // 桌宠常驻，关闭窗口不退出
  event.preventDefault();
});

app.on('will-quit', () => {
  try { inputHook?.stop(); } catch (err) { /* 忽略退出时的钩子清理错误 */ }
});
