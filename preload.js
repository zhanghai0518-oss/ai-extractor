const { contextBridge, ipcRenderer } = require('electron');

// 暴露安全的API给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  
  // 文件操作
  selectImages: () => ipcRenderer.invoke('select-images'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  readImage: (filePath) => ipcRenderer.invoke('read-image', filePath),
  scanFolder: (folderPath) => ipcRenderer.invoke('scan-folder', folderPath),
  
  // OCR
  ocrImage: (imagePath) => ipcRenderer.invoke('ocr-image', imagePath),
  
  // 配置
  readConfig: () => ipcRenderer.invoke('read-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  
  // 文件保存
  saveExcel: (defaultName) => ipcRenderer.invoke('save-excel', defaultName),
  writeFile: (filePath, buffer) => ipcRenderer.invoke('write-file', filePath, buffer),
  
  // 临时文件
  saveTempFile: (base64Data) => ipcRenderer.invoke('save-temp-file', base64Data),
  deleteTempFile: (filePath) => ipcRenderer.invoke('delete-temp-file', filePath),
  
  // AI API调用（通过Node.js）
  callAiApi: (params) => ipcRenderer.invoke('call-ai-api', params),
  
  // 菜单事件
  onMenuImport: (callback) => ipcRenderer.on('menu-import', callback),
  onMenuExport: (callback) => ipcRenderer.on('menu-export', callback)
});
