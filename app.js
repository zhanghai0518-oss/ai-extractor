/**
 * AI信息提取工具 - 完整版
 */

// 状态管理
const state = {
  files: [],
  currentIndex: -1,
  config: {
    aiPlatform: 'openai',
    apiKey: '',
    customApiUrl: '',
    model: 'gpt-4'
  },
  fieldConfig: [],
  naturalLanguagePrompt: '',
  results: [],
  isProcessing: false
};

// DOM元素
const dom = {
  fileList: document.getElementById('fileList'),
  fileCount: document.getElementById('fileCount'),
  previewContainer: document.getElementById('previewContainer'),
  currentFileName: document.getElementById('currentFileName'),
  fieldList: document.getElementById('fieldList'),
  naturalLanguagePrompt: document.getElementById('naturalLanguagePrompt'),
  extractMode: document.getElementById('extractMode'),
  tableHeader: document.getElementById('tableHeader'),
  tableBody: document.getElementById('tableBody'),
  recordCount: document.getElementById('recordCount'),
  
  aiSettings: document.getElementById('aiSettings'),
  importImages: document.getElementById('importImages'),
  importFolder: document.getElementById('importFolder'),
  extractAll: document.getElementById('extractAll'),
  exportExcel: document.getElementById('exportExcel'),
  clearAll: document.getElementById('clearAll'),
  addField: document.getElementById('addField'),
  importConfig: document.getElementById('importConfig'),
  exportConfig: document.getElementById('exportConfig'),
  
  aiModal: document.getElementById('aiModal'),
  progressModal: document.getElementById('progressModal'),
  
  aiPlatform: document.getElementById('aiPlatform'),
  apiKey: document.getElementById('apiKey'),
  customApiUrl: document.getElementById('customApiUrl'),
  aiModel: document.getElementById('aiModel'),
  testConnection: document.getElementById('testConnection'),
  connectionStatus: document.getElementById('connectionStatus'),
  saveAiConfig: document.getElementById('saveAiConfig'),
  
  progressText: document.getElementById('progressText'),
  progressPercent: document.getElementById('progressPercent'),
  progressFill: document.getElementById('progressFill'),
  aiProgressLog: document.getElementById('aiProgressLog')
};

// 初始化
async function init() {
  await loadConfig();
  bindEvents();
}

// 加载配置
async function loadConfig() {
  const savedConfig = await window.electronAPI.readConfig();
  if (savedConfig) {
    state.config = { ...state.config, ...savedConfig };
    dom.aiPlatform.value = state.config.aiPlatform;
    dom.apiKey.value = state.config.apiKey;
    dom.customApiUrl.value = state.config.customApiUrl;
    dom.aiModel.value = state.config.model;
    updateAiStatus();
  }
  
  const savedFields = localStorage.getItem('fieldConfig');
  if (savedFields) {
    state.fieldConfig = JSON.parse(savedFields);
    renderFieldList();
  } else {
    addDefaultFields();
  }
  
  const savedPrompt = localStorage.getItem('naturalLanguagePrompt');
  if (savedPrompt) {
    state.naturalLanguagePrompt = savedPrompt;
    dom.naturalLanguagePrompt.value = savedPrompt;
  }
}

// 保存配置
async function saveConfig() {
  await window.electronAPI.saveConfig(state.config);
  localStorage.setItem('fieldConfig', JSON.stringify(state.fieldConfig));
  localStorage.setItem('naturalLanguagePrompt', state.naturalLanguagePrompt);
}

// 更新AI状态
function updateAiStatus() {
  const statusDiv = document.getElementById('aiStatus');
  const statusDot = statusDiv.querySelector('.status-dot');
  const statusText = statusDiv.querySelector('.status-text');
  
  if (state.config.apiKey) {
    statusDiv.classList.add('connected');
    statusText.textContent = state.config.aiPlatform.toUpperCase();
  } else {
    statusDiv.classList.remove('connected');
    statusText.textContent = '未配置';
  }
}

// 绑定事件
function bindEvents() {
  dom.importImages.addEventListener('click', importImages);
  dom.importFolder.addEventListener('click', importFolder);
  dom.clearAll.addEventListener('click', clearAll);
  
  dom.aiSettings.addEventListener('click', () => {
    dom.aiModal.style.display = 'flex';
  });
  document.getElementById('closeAiModal').addEventListener('click', () => {
    dom.aiModal.style.display = 'none';
  });
  document.getElementById('cancelAiConfig').addEventListener('click', () => {
    dom.aiModal.style.display = 'none';
  });
  dom.aiPlatform.addEventListener('change', onPlatformChange);
  dom.testConnection.addEventListener('click', testAiConnection);
  dom.saveAiConfig.addEventListener('click', saveAiConfig);
  
  dom.extractAll.addEventListener('click', extractAll);
  dom.exportExcel.addEventListener('click', exportExcel);
  
  dom.addField.addEventListener('click', addFieldRow);
  dom.importConfig.addEventListener('click', importConfig);
  dom.exportConfig.addEventListener('click', exportConfig);
  document.getElementById('addCommonFields').addEventListener('click', addCommonFields);
  
  dom.naturalLanguagePrompt.addEventListener('change', (e) => {
    state.naturalLanguagePrompt = e.target.value;
    saveConfig();
  });
  
  document.getElementById('cancelProgress').addEventListener('click', cancelProcessing);
}

// AI平台变化
function onPlatformChange(e) {
  const platform = e.target.value;
  const customGroup = document.getElementById('customApiGroup');
  const modelSelect = dom.aiModel;
  const modelGroup = modelSelect.parentElement;
  
  modelSelect.innerHTML = '';
  
  if (platform === 'openai') {
    modelSelect.innerHTML = '<option value="gpt-4">GPT-4（推荐）</option><option value="gpt-3.5-turbo">GPT-3.5（快速）</option>';
    // 恢复为select
    if (document.getElementById('customModelInput')) {
      document.getElementById('customModelInput').remove();
    }
    modelSelect.style.display = 'block';
  } else if (platform === 'zhipu') {
    modelSelect.innerHTML = '<option value="glm-4">GLM-4（推荐）</option><option value="glm-3-turbo">GLM-3（快速）</option>';
    if (document.getElementById('customModelInput')) {
      document.getElementById('customModelInput').remove();
    }
    modelSelect.style.display = 'block';
  } else if (platform === 'custom') {
    customGroup.style.display = 'block';
    
    // 自定义平台：创建可输入的文本框
    modelSelect.style.display = 'none';
    
    let modelInput = document.getElementById('customModelInput');
    if (!modelInput) {
      modelInput = document.createElement('input');
      modelInput.type = 'text';
      modelInput.id = 'customModelInput';
      modelInput.placeholder = '例如：Qzhou/glm-5';
      modelInput.style.cssText = 'width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px; margin-top: 5px;';
      modelGroup.appendChild(modelInput);
      
      // 同步到 state.config.model
      modelInput.addEventListener('change', (e) => {
        state.config.model = e.target.value;
      });
    }
    modelInput.value = state.config.model || '';
    
    // 显示帮助提示
    let helpText = document.getElementById('customApiHelp');
    if (!helpText) {
      helpText = document.createElement('small');
      helpText.id = 'customApiHelp';
      helpText.className = 'api-help';
      customGroup.appendChild(helpText);
    }
    helpText.innerHTML = '<br>💡 <strong>填写完整URL示例：</strong><br>• OpenAI格式: https://api.openai.com/v1/chat/completions<br>• 金山内部: http://model-hanhai-prod-kclaw.ai.kingsoft.com/chat/completions<br><br>⚠️ 注意：请填写完整端点URL';
  }
  
  if (platform !== 'custom') {
    customGroup.style.display = 'none';
    if (document.getElementById('customApiHelp')) {
      document.getElementById('customApiHelp').remove();
    }
  }
}

// 测试AI连接
async function testAiConnection() {
  dom.connectionStatus.textContent = '测试中...';
  dom.connectionStatus.style.color = 'var(--warning)';
  
  try {
    const platform = dom.aiPlatform.value;
    const apiKey = dom.apiKey.value;
    
    // 自定义平台时，从输入框获取模型名称
    let model;
    if (platform === 'custom') {
      const modelInput = document.getElementById('customModelInput');
      model = modelInput ? modelInput.value : dom.aiModel.value;
    } else {
      model = dom.aiModel.value;
    }
    
    console.log('=== AI连接测试 ===');
    console.log('平台:', platform);
    console.log('API Key:', apiKey ? '已填写' : '未填写');
    console.log('模型:', model);
    
    if (platform === 'custom') {
      console.log('自定义API地址:', state.config.customApiUrl);
      
      // 通过Node.js主进程调用API（绕过浏览器限制）
      const apiUrl = state.config.customApiUrl.replace(/\/$/, '');
      console.log('通过Node.js调用:', apiUrl);
      
      const result = await window.electronAPI.callAiApi({
        url: apiUrl,
        apiKey: apiKey,
        model: model,
        messages: [{ role: 'user', content: '请回复"连接成功"' }]
      });
      
      console.log('API调用结果:', result);
      
      if (result.success && result.data && result.data.choices && result.data.choices[0]) {
        const content = result.data.choices[0].message?.content || result.data.choices[0].text;
        console.log('AI回复:', content);
        dom.connectionStatus.textContent = '✅ 连接成功';
        dom.connectionStatus.style.color = 'var(--success)';
      } else {
        throw new Error(result.error || 'API响应格式错误');
      }
    } else {
      // 其他平台用原来的逻辑
      if (!apiKey) {
        throw new Error('请输入API Key');
      }
      
      if (!model) {
        throw new Error('请输入模型名称');
      }
      
      const result = await callAI('测试连接', '请回复"连接成功"', platform, apiKey, model);
      
      if (result.success) {
        dom.connectionStatus.textContent = '✅ 连接成功';
        dom.connectionStatus.style.color = 'var(--success)';
      } else {
        dom.connectionStatus.textContent = '❌ ' + (result.error || '未知错误');
        dom.connectionStatus.style.color = 'var(--danger)';
        console.error('AI连接测试失败:', result.error);
      }
    }
  } catch (error) {
    dom.connectionStatus.textContent = '❌ ' + error.message;
    dom.connectionStatus.style.color = 'var(--danger)';
    console.error('AI连接测试失败:', error);
  }
}

// 保存AI配置
async function saveAiConfig() {
  state.config.aiPlatform = dom.aiPlatform.value;
  state.config.apiKey = dom.apiKey.value;
  state.config.customApiUrl = dom.customApiUrl.value;
  
  // 自定义平台时，从输入框获取模型名称
  if (state.config.aiPlatform === 'custom') {
    const modelInput = document.getElementById('customModelInput');
    state.config.model = modelInput ? modelInput.value : dom.aiModel.value;
  } else {
    state.config.model = dom.aiModel.value;
  }
  
  await saveConfig();
  updateAiStatus();
  
  dom.aiModal.style.display = 'none';
  alert('✅ AI配置已保存');
}

// 导入文件
async function importImages() {
  const filePaths = await window.electronAPI.selectImages();
  if (filePaths && filePaths.length > 0) {
    await addFiles(filePaths);
  }
}

async function importFolder() {
  const folderPath = await window.electronAPI.selectFolder();
  if (folderPath) {
    const files = await window.electronAPI.scanFolder(folderPath);
    if (files && files.length > 0) {
      await addFiles(files);
    }
  }
}

async function addFiles(filePaths) {
  for (const filePath of filePaths) {
    const ext = filePath.split('.').pop().toLowerCase();
    
    if (ext === 'pdf') {
      try {
        const fileData = await window.electronAPI.readImage(filePath);
        if (!fileData.error) {
          const pdfResult = await pdfToImages(fileData);
          
          for (const img of pdfResult.images) {
            state.files.push({
              path: filePath,
              name: img.name,
              data: img.data,
              size: fileData.size,
              status: 'pending',
              isPDF: true,
              pageNum: img.pageNum,
              pdfText: img.pdfText
            });
          }
        }
      } catch (err) {
        console.error('PDF处理失败:', err);
      }
    } else {
      const fileData = await window.electronAPI.readImage(filePath);
      if (!fileData.error) {
        state.files.push({
          path: filePath,
          name: fileData.name,
          data: fileData.data,
          size: fileData.size,
          status: 'pending'
        });
      }
    }
  }
  
  renderFileList();
  updateButtons();
  
  if (state.currentIndex === -1 && state.files.length > 0) {
    selectFile(0);
  }
}

async function pdfToImages(fileData) {
  try {
    let pdfData;
    if (fileData.data.startsWith('data:application/pdf;base64,')) {
      const base64String = fileData.data.split(',')[1];
      pdfData = Uint8Array.from(atob(base64String), c => c.charCodeAt(0));
    } else {
      pdfData = fileData.data;
    }
    
    const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise;
    const images = [];
    const allText = [];
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      allText.push(pageText);
      
      const scale = 2;
      const viewport = page.getViewport({ scale });
      
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;
      
      const imageData = canvas.toDataURL('image/png');
      images.push({
        data: imageData,
        name: fileData.name.replace('.pdf', '') + ' - 第' + i + '页',
        pageNum: i,
        pdfText: pageText
      });
    }
    
    return { images, fullText: allText.join('\n') };
  } catch (err) {
    throw err;
  }
}

function renderFileList() {
  if (state.files.length === 0) {
    dom.fileList.innerHTML = '<div class="empty-state"><div class="empty-icon">📄</div><p>导入图片或PDF文件</p></div>';
  } else {
    dom.fileList.innerHTML = state.files.map((file, index) => 
      '<div class="file-item ' + (index === state.currentIndex ? 'active' : '') + '" data-index="' + index + '">' +
        '<img src="' + file.data + '" alt="' + file.name + '">' +
        '<span class="name" title="' + file.name + '">' + file.name + '</span>' +
        '<span class="status ' + file.status + '">' + getStatusText(file.status) + '</span>' +
      '</div>'
    ).join('');
    
    dom.fileList.querySelectorAll('.file-item').forEach(item => {
      item.addEventListener('click', () => selectFile(parseInt(item.dataset.index)));
    });
  }
  
  dom.fileCount.textContent = state.files.length + ' 个文件';
}

function getStatusText(status) {
  switch (status) {
    case 'pending': return '⏳';
    case 'processing': return '🔄';
    case 'done': return '✅';
    case 'error': return '❌';
    default: return '';
  }
}

function selectFile(index) {
  if (index >= 0 && index < state.files.length) {
    state.currentIndex = index;
    const file = state.files[index];
    
    renderFileList();
    dom.previewContainer.innerHTML = '<img src="' + file.data + '" alt="' + file.name + '">';
    dom.currentFileName.textContent = file.name;
  }
}

function clearAll() {
  if (state.files.length > 0 && confirm('确定要清空所有文件吗？')) {
    state.files = [];
    state.currentIndex = -1;
    state.results = [];
    renderFileList();
    updateButtons();
    updateResultTable();
    dom.previewContainer.innerHTML = '<div class="empty-state"><div class="empty-icon">🖼️</div><p>选择文件查看预览</p></div>';
    dom.currentFileName.textContent = '';
  }
}

function updateButtons() {
  const hasFiles = state.files.length > 0;
  const hasConfig = state.config.apiKey && (state.fieldConfig.length > 0 || state.naturalLanguagePrompt);
  
  dom.extractAll.disabled = !hasFiles || !hasConfig;
  dom.exportExcel.disabled = state.results.length === 0;
}

function addDefaultFields() {
  state.fieldConfig = [
    { name: '标题', description: '提取文档标题或主要内容', enabled: true },
    { name: '金额', description: '提取所有金额信息', enabled: true },
    { name: '日期', description: '提取日期信息', enabled: true }
  ];
  renderFieldList();
}

function addCommonFields() {
  const commonFields = [
    { name: '姓名', description: '提取人名', enabled: true },
    { name: '公司', description: '提取公司名称', enabled: true },
    { name: '地址', description: '提取地址信息', enabled: true },
    { name: '电话', description: '提取电话号码', enabled: true },
    { name: '邮箱', description: '提取邮箱地址', enabled: true }
  ];
  
  commonFields.forEach(field => {
    if (!state.fieldConfig.some(f => f.name === field.name)) {
      state.fieldConfig.push(field);
    }
  });
  
  renderFieldList();
  saveConfig();
}

function addFieldRow() {
  state.fieldConfig.push({ name: '', description: '', enabled: true });
  renderFieldList();
}

function renderFieldList() {
  dom.fieldList.innerHTML = state.fieldConfig.map((field, index) => 
    '<div class="field-item">' +
      '<input type="checkbox" ' + (field.enabled ? 'checked' : '') + ' data-index="' + index + '" class="field-enable">' +
      '<input type="text" value="' + field.name + '" placeholder="字段名" data-index="' + index + '" class="field-name">' +
      '<input type="text" value="' + (field.description || '') + '" placeholder="描述" data-index="' + index + '" class="field-desc">' +
      '<span class="remove-field" data-index="' + index + '">✖️</span>' +
    '</div>'
  ).join('');
  
  dom.fieldList.querySelectorAll('.field-enable').forEach(input => {
    input.addEventListener('change', (e) => {
      const index = parseInt(e.target.dataset.index);
      state.fieldConfig[index].enabled = e.target.checked;
      saveConfig();
      updateButtons();
    });
  });
  
  dom.fieldList.querySelectorAll('.field-name').forEach(input => {
    input.addEventListener('change', (e) => {
      const index = parseInt(e.target.dataset.index);
      state.fieldConfig[index].name = e.target.value;
      saveConfig();
    });
  });
  
  dom.fieldList.querySelectorAll('.field-desc').forEach(input => {
    input.addEventListener('change', (e) => {
      const index = parseInt(e.target.dataset.index);
      state.fieldConfig[index].description = e.target.value;
      saveConfig();
    });
  });
  
  dom.fieldList.querySelectorAll('.remove-field').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(e.target.dataset.index);
      state.fieldConfig.splice(index, 1);
      renderFieldList();
      saveConfig();
      updateButtons();
    });
  });
}

function importConfig() {
  alert('配置导入功能开发中...');
}

function exportConfig() {
  const configData = {
    fields: state.fieldConfig,
    prompt: state.naturalLanguagePrompt,
    version: '1.0'
  };
  
  const blob = new Blob([JSON.stringify(configData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '提取配置.json';
  a.click();
  URL.revokeObjectURL(url);
}

async function callAI(text, prompt, platform, apiKey, model) {
  try {
    let apiUrl, headers, body, useLegacyFormat = false;
    
    if (platform === 'openai') {
      apiUrl = 'https://api.openai.com/v1/chat/completions';
      headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey };
      body = {
        model: model,
        messages: [
          { role: 'system', content: '你是一个数据提取专家。请直接返回JSON格式结果。' },
          { role: 'user', content: prompt + '\n\n文本内容：\n' + text }
        ],
        temperature: 0.1
      };
    } else if (platform === 'custom') {
      // 自定义API - 直接使用用户填写的URL，不修改
      apiUrl = state.config.customApiUrl;
      
      if (!apiUrl) {
        throw new Error('请配置自定义API地址');
      }
      
      // 只去掉末尾的斜杠
      apiUrl = apiUrl.replace(/\/$/, '');
      
      console.log('调用自定义API:', apiUrl);
      
      headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey };
      
      // 默认使用新版 chat/completions 格式（messages参数）
      body = {
        model: model,
        messages: [
          { role: 'system', content: '你是一个数据提取专家。请直接返回JSON格式结果。' },
          { role: 'user', content: prompt + '\n\n文本内容：\n' + text }
        ],
        temperature: 0.1
      };
    } else if (platform === 'zhipu') {
      apiUrl = 'https://open.bigmodel.cn/api/coding/paas/v4/chat/completions';
      headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey };
      body = {
        model: model,
        messages: [
          { role: 'system', content: '你是一个数据提取专家。请直接返回JSON格式结果。' },
          { role: 'user', content: prompt + '\n\n文本内容：\n' + text }
        ],
        temperature: 0.1
      };
    } else {
      throw new Error('未知的AI平台: ' + platform);
    }
    
    const response = await fetch(apiUrl, { 
      method: 'POST', 
      headers: headers, 
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000)
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('API错误响应:', response.status, errorText);
      
      // 友好的错误提示
      if (response.status === 404) {
        throw new Error('API端点不存在(404)，请检查URL是否正确。可能需要VPN或内网访问。');
      } else if (response.status === 401) {
        throw new Error('认证失败(401)，请检查API Key是否正确');
      } else if (response.status === 403) {
        throw new Error('权限不足(403)，请检查API Key权限或网络访问权限');
      } else if (response.status === 429) {
        throw new Error('请求过于频繁(429)，请稍后重试');
      } else if (response.status >= 500) {
        throw new Error('服务器错误(' + response.status + ')，请稍后重试');
      } else {
        throw new Error('API错误 ' + response.status + ': ' + errorText.substring(0, 100));
      }
    }
    
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      const respText = await response.text();
      throw new Error('API返回非JSON内容，可能是网络重定向或代理问题');
    }
    
    const result = await response.json();
    
    // 处理新旧两种API响应格式
    let content;
    if (result.choices && result.choices[0]) {
      // 新版: choices[0].message.content
      // 旧版: choices[0].text
      content = result.choices[0].message?.content || result.choices[0].text;
    }
    
    if (!content) {
      console.error('API响应格式异常:', result);
      throw new Error('API响应格式错误: 无法提取内容');
    }
    
    return { success: true, content };
  } catch (error) {
    console.error('callAI错误:', error);
    return { success: false, error: error.message };
  }
}

function buildExtractPrompt() {
  if (state.naturalLanguagePrompt) {
    return state.naturalLanguagePrompt;
  }
  
  const enabledFields = state.fieldConfig.filter(f => f.enabled);
  
  if (enabledFields.length === 0) {
    return '请分析文本内容，提取关键信息，返回JSON格式结果。';
  }
  
  return '请从文本中提取信息，返回JSON格式结果。\n\n要提取的字段：\n' +
    enabledFields.map(f => '- ' + f.name + ': ' + (f.description || '提取相关内容')).join('\n') +
    '\n\n请直接返回JSON。';
}

async function extractAll() {
  if (!state.config.apiKey) {
    alert('请先配置AI');
    return;
  }
  
  if (state.files.length === 0) {
    alert('请先导入文件');
    return;
  }
  
  if (!state.naturalLanguagePrompt && state.fieldConfig.filter(f => f.enabled).length === 0) {
    alert('请配置提取字段或输入自然语言指令');
    return;
  }
  
  state.isProcessing = true;
  showProgressModal();
  
  const total = state.files.length;
  
  for (let i = 0; i < total; i++) {
    if (!state.isProcessing) break;
    
    const file = state.files[i];
    file.status = 'processing';
    renderFileList();
    
    updateProgress(i, '正在处理: ' + file.name);
    
    try {
      let text = '';
      
      if (file.isPDF && file.pdfText) {
        text = file.pdfText;
        dom.aiProgressLog.textContent = '📝 使用PDF文本';
      } else {
        let imagePath = file.path;
        
        if (!file.path || file.path.endsWith('.pdf')) {
          const base64Data = file.data.split(',')[1];
          const tempResult = await window.electronAPI.saveTempFile(base64Data);
          if (tempResult.success) {
            imagePath = tempResult.path;
          }
        }
        
        const ocrResult = await window.electronAPI.ocrImage(imagePath);
        
        if (ocrResult.success) {
          text = ocrResult.text;
          dom.aiProgressLog.textContent = '🔍 OCR识别完成';
        } else {
          throw new Error('OCR失败: ' + ocrResult.error);
        }
        
        if (imagePath !== file.path) {
          await window.electronAPI.deleteTempFile(imagePath);
        }
      }
      
      const prompt = buildExtractPrompt();
      dom.aiProgressLog.textContent = '🤖 AI正在分析...';
      
      const aiResult = await callAI(text, prompt, state.config.aiPlatform, state.config.apiKey, state.config.model);
      
      if (aiResult.success) {
        try {
          let jsonContent = aiResult.content;
          const jsonMatch = jsonContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) jsonContent = jsonMatch[0];
          
          const result = JSON.parse(jsonContent);
          
          state.results.push({ fileName: file.name, data: result });
          file.status = 'done';
          file.result = result;
          
          dom.aiProgressLog.textContent = '✅ 提取成功';
        } catch (parseError) {
          file.status = 'done';
          file.result = { '原始结果': aiResult.content };
          state.results.push({ fileName: file.name, data: { '原始结果': aiResult.content } });
          dom.aiProgressLog.textContent = '⚠️ JSON解析失败';
        }
      } else {
        throw new Error('AI提取失败: ' + aiResult.error);
      }
    } catch (err) {
      file.status = 'error';
      file.error = err.message;
      dom.aiProgressLog.textContent = '❌ ' + err.message;
    }
    
    renderFileList();
    updateResultTable();
    updateButtons();
    
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  hideProgressModal();
  state.isProcessing = false;
  
  alert('✅ 提取完成！');
}

function updateResultTable() {
  if (state.results.length === 0) {
    dom.tableBody.innerHTML = '<tr class="empty-row"><td colspan="100"><div class="empty-state small"><p>暂无数据</p></div></td></tr>';
    dom.recordCount.textContent = '(0条)';
    return;
  }
  
  const allFields = new Set();
  state.results.forEach(r => Object.keys(r.data).forEach(key => allFields.add(key)));
  const fieldNames = Array.from(allFields);
  
  dom.tableHeader.innerHTML = '<th>序号</th><th>来源文件</th>' + fieldNames.map(f => '<th>' + f + '</th>').join('');
  
  dom.tableBody.innerHTML = state.results.map((item, index) => 
    '<tr>' +
      '<td>' + (index + 1) + '</td>' +
      '<td>' + item.fileName + '</td>' +
      fieldNames.map(f => '<td>' + (item.data[f] || '') + '</td>').join('') +
    '</tr>'
  ).join('');
  
  dom.recordCount.textContent = '(' + state.results.length + '条)';
}

async function exportExcel() {
  if (state.results.length === 0) {
    alert('没有可导出的数据');
    return;
  }
  
  const filePath = await window.electronAPI.saveExcel('AI提取结果_' + new Date().toISOString().slice(0,10) + '.xlsx');
  if (!filePath) return;
  
  alert('导出功能开发中，文件将保存到: ' + filePath);
}

function showProgressModal() {
  dom.progressModal.style.display = 'flex';
  dom.progressFill.style.width = '0%';
  dom.progressPercent.textContent = '0%';
  dom.aiProgressLog.textContent = '';
}

function hideProgressModal() {
  dom.progressModal.style.display = 'none';
}

function updateProgress(current, text) {
  const total = state.files.length;
  const percent = Math.round((current + 1) / total * 100);
  
  dom.progressFill.style.width = percent + '%';
  dom.progressPercent.textContent = percent + '%';
  dom.progressText.textContent = text;
}

function cancelProcessing() {
  state.isProcessing = false;
  hideProgressModal();
}

// 启动
init();
