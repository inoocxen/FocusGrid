const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      devTools: false
    }
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, '../dist/index.html'));
}

app.whenReady().then(() => {
  const dataFilePath = path.join(app.getPath('userData'), 'database.json');
  if (!fs.existsSync(dataFilePath)) {
    fs.writeFileSync(dataFilePath, JSON.stringify({}));
  }
  ipcMain.handle('load-data', () => {
    try {
      const data = fs.readFileSync(dataFilePath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Failed to load data:', error);
      return {};
    }
  });
  ipcMain.handle('save-data', (event, data) => {
    try {
      fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2));
      return true;
    } catch (error) {
      console.error('Failed to save data:', error);
      return false;
    }
  });
  createWindow();
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
