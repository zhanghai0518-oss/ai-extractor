const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false  // 允许跨域请求
    },
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#f5f5f5'
  });

  mainWindow.loadFile('index.html');
  mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC处理程序

// 选择图片文件
ipcMain.handle('select-images', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: '所有支持的文件', extensions: ['jpg', 'jpeg', 'png', 'bmp', 'gif', 'webp', 'pdf'] },
      { name: '图片文件', extensions: ['jpg', 'jpeg', 'png', 'bmp', 'gif', 'webp'] },
      { name: 'PDF文件', extensions: ['pdf'] }
    ]
  });
  return result.filePaths;
});

// 选择文件夹
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return result.filePaths[0];
});

// 读取图片文件
ipcMain.handle('read-image', (event, filePath) => {
  try {
    const buffer = fs.readFileSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    
    if (ext === '.pdf') {
      return {
        data: `data:application/pdf;base64,${buffer.toString('base64')}`,
        name: path.basename(filePath),
        size: buffer.length,
        isPDF: true
      };
    }
    
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg';
    return {
      data: `data:${mime};base64,${buffer.toString('base64')}`,
      name: path.basename(filePath),
      size: buffer.length
    };
  } catch (err) {
    return { error: err.message };
  }
});

// 扫描文件夹
ipcMain.handle('scan-folder', (event, folderPath) => {
  try {
    const exts = ['.jpg', '.jpeg', '.png', '.bmp', '.gif', '.webp', '.pdf'];
    const files = fs.readdirSync(folderPath)
      .filter(f => exts.includes(path.extname(f).toLowerCase()))
      .map(f => path.join(folderPath, f));
    return files;
  } catch (err) {
    return [];
  }
});

// OCR识别（调用本地OCR）
ipcMain.handle('ocr-image', async (event, imagePath) => {
  const { execFile } = require('child_process');
  const util = require('util');
  const execFileAsync = util.promisify(execFile);
  
  const platform = process.platform;
  
  try {
    // macOS: Vision OCR
    if (platform === 'darwin') {
      const ocrTool = path.join(app.getPath('desktop'), 'OCR工具包', 'ocr_image');
      
      if (fs.existsSync(ocrTool)) {
        const { stdout } = await execFileAsync(ocrTool, [imagePath]);
        return { success: true, text: stdout };
      } else {
        return { success: false, error: 'OCR工具未找到' };
      }
    }
    
    // Windows: PaddleOCR
    if (platform === 'win32') {
      const paddleOcrPath = path.join(process.resourcesPath, 'PaddleOCR-json', 'PaddleOCR-json.exe');
      
      if (fs.existsSync(paddleOcrPath)) {
        const { stdout } = await execFileAsync(paddleOcrPath, ['-image_path=' + imagePath]);
        
        // 解析JSON输出
        const lines = stdout.split('\n');
        for (let i = lines.length - 1; i >= 0; i--) {
          const line = lines[i].trim();
          if (line.startsWith('{"code"')) {
            const result = JSON.parse(line);
            if (result.code === 100 && Array.isArray(result.data)) {
              const text = result.data.map(item => item.text).join('\n');
              return { success: true, text };
            }
          }
        }
        return { success: false, error: 'OCR解析失败' };
      }
      
      return { success: false, error: 'PaddleOCR未找到' };
    }
    
    return { success: false, error: '不支持的平台' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// 保存Excel
ipcMain.handle('save-excel', async (event, defaultName) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '保存Excel文件',
    defaultPath: defaultName || '提取结果.xlsx',
    filters: [{ name: 'Excel文件', extensions: ['xlsx'] }]
  });
  return result.filePath;
});

// 写入文件
ipcMain.handle('write-file', async (event, filePath, buffer) => {
  try {
    const bufferData = Buffer.from(buffer);
    await fs.promises.writeFile(filePath, bufferData);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 通过Node.js调用AI API（绕过浏览器CORS限制）
ipcMain.handle('call-ai-api', async (event, { url, apiKey, model, messages }) => {
  const http = require('http');
  const https = require('https');
  
  return new Promise((resolve, reject) => {
    try {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === 'https:';
      const client = isHttps ? https : http;
      const body = JSON.stringify({ model, messages, temperature: 0.1 });
      
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey,
          'Content-Length': Buffer.byteLength(body)
        }
      };
      
      const req = client.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          console.log('API响应状态:', res.statusCode, '数据长度:', data.length);
          if (res.statusCode === 200) {
            try {
              const result = JSON.parse(data);
              resolve({ success: true, data: result });
            } catch (e) {
              resolve({ success: false, error: 'JSON解析失败: ' + data.substring(0, 200) });
            }
          } else {
            resolve({ success: false, error: 'HTTP ' + res.statusCode + ': ' + data.substring(0, 200), status: res.statusCode });
          }
        });
      });
      
      req.on('error', (e) => {
        resolve({ success: false, error: e.message });
      });
      
      // 设置30秒超时（API响应可能很慢）
      req.setTimeout(30000, () => {
        req.destroy();
        resolve({ success: false, error: '请求超时(30秒)' });
      });
      
      req.write(body);
      req.end();
    } catch (e) {
      resolve({ success: false, error: e.message });
    }
  });
});

// 读取配置
ipcMain.handle('read-config', async () => {
  try {
    const configPath = path.join(app.getPath('userData'), 'config.json');
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, 'utf-8');
      return JSON.parse(data);
    }
    return null;
  } catch {
    return null;
  }
});

// 保存配置
ipcMain.handle('save-config', async (event, config) => {
  try {
    const configPath = path.join(app.getPath('userData'), 'config.json');
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 保存临时文件
ipcMain.handle('save-temp-file', async (event, base64Data) => {
  try {
    const tempDir = path.join(app.getPath('temp'), 'ai-extractor');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
    
    const tempFile = path.join(tempDir, `temp_${Date.now()}.png`);
    const buffer = Buffer.from(base64Data, 'base64');
    await fs.promises.writeFile(tempFile, buffer);
    
    return { success: true, path: tempFile };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 删除临时文件
ipcMain.handle('delete-temp-file', async (event, filePath) => {
  try {
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
