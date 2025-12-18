// 存储选中的单词
let selectedWord = '';
let wordData = {};

// 创建单词查询弹窗
function createWordPopup(word, x, y) {
  // 移除已存在的弹窗
  removeExistingPopup();
  
  // 创建弹窗元素
  const popup = document.createElement('div');
  popup.id = 'word-helper-popup';
  popup.className = 'word-helper-popup';
  popup.style.cssText = `
    position: fixed;
    top: ${y}px;
    left: ${x}px;
    background: white;
    border: 2px solid #4285f4;
    border-radius: 8px;
    padding: 15px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 10000;
    max-width: 300px;
    font-family: Arial, sans-serif;
    font-size: 14px;
  `;
  
  // 显示加载状态
  popup.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
      <strong style="color: #4285f4;">${word}</strong>
      <button id="close-popup" style="background: none; border: none; font-size: 18px; cursor: pointer;">×</button>
    </div>
    <div id="word-meaning">正在查询...</div>
    <div style="margin-top: 10px; display: flex; gap: 10px;">
      <button id="add-to-vocab" style="background: #4285f4; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer;">添加到单词本</button>
      <button id="play-audio" style="background: #34a853; color: white; border: none; padding: 5px 10px; border-radius: 4px; cursor: pointer;">🔊 发音</button>
    </div>
  `;
  
  document.body.appendChild(popup);
  
  // 查询单词含义
  queryWord(word).then(data => {
    wordData = data;
    const meaningDiv = popup.querySelector('#word-meaning');
    if (data) {
      let content = '';
      
      // 添加音标
      if (data.phonetic) {
        content += `<div style="color: #666; font-style: italic; margin-bottom: 5px;">音标: ${data.phonetic}</div>`;
      }
      
      // 添加中文翻译
      if (data.chineseTranslation) {
        content += `<div style="color: #34a853; font-weight: bold; margin-bottom: 8px;">中文: ${data.chineseTranslation}</div>`;
      }
      
      // 添加英文释义
      if (data.meanings && data.meanings.length > 0) {
        content += data.meanings.map(meaning => 
          `<div style="margin-bottom: 8px;">
            <strong style="color: #4285f4;">${meaning.partOfSpeech}:</strong><br>
            ${meaning.definitions.slice(0, 2).map(def => `• ${def.definition}`).join('<br>')}
          </div>`
        ).join('');
      }
      
      meaningDiv.innerHTML = content || '未找到该单词的含义';
    } else {
      meaningDiv.innerHTML = '未找到该单词的含义';
    }
  }).catch(error => {
    popup.querySelector('#word-meaning').innerHTML = '查询失败，请稍后重试';
  });
  
  // 添加事件监听器
  setTimeout(() => {
    const closeButton = popup.querySelector('#close-popup');
    const addButton = popup.querySelector('#add-to-vocab');
    const audioButton = popup.querySelector('#play-audio');
    
    if (closeButton) {
      closeButton.addEventListener('click', () => popup.remove());
    }
    
    if (addButton) {
      addButton.addEventListener('click', () => addToVocabulary(word));
    }
    
    if (audioButton) {
      audioButton.addEventListener('click', () => playAudio(word));
    }
  }, 100);
}

// 移除已存在的弹窗
function removeExistingPopup() {
  const existingPopup = document.getElementById('word-helper-popup');
  if (existingPopup) {
    existingPopup.remove();
  }
}

// 查询单词含义
async function queryWord(word) {
  try {
    // 同时查询英文词典和中文翻译
    const [dictResponse, translateResponse] = await Promise.all([
      fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`),
      fetch(`https://api.mymemory.translated.net/get?q=${word}&langpair=en|zh-CN`)
    ]);
    
    const dictData = await dictResponse.json();
    const translateData = await translateResponse.json();
    
    let result = null;
    
    // 处理英文释义
    if (dictData && dictData.length > 0) {
      result = dictData[0];
      
      // 添加中文翻译到结果中
      if (translateData && translateData.responseStatus === 200) {
        result.chineseTranslation = translateData.responseData.translatedText;
      }
    }
    
    return result;
  } catch (error) {
    console.error('查询单词失败:', error);
    throw error;
  }
}

// 添加到单词本
async function addToVocabulary(word) {
    try {
        console.log('开始添加单词到单词本:', word);
        
        // 获取现有单词本
        const result = await chrome.storage.local.get(['vocabulary']);
        let vocabulary = result.vocabulary || {};
        console.log('当前单词本包含', Object.keys(vocabulary).length, '个单词');
        
        // 查询单词获取详细信息
        let wordData = null;
        try {
            console.log('正在查询单词详细信息...');
            const [dictResponse, translateResponse] = await Promise.all([
                fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`),
                fetch(`https://api.mymemory.translated.net/get?q=${word}&langpair=en|zh-CN`)
            ]);
            
            const dictData = await dictResponse.json();
            const translateData = await translateResponse.json();
            
            if (dictData && dictData.length > 0) {
                wordData = dictData[0];
                if (translateData && translateData.responseStatus === 200) {
                    wordData.chineseTranslation = translateData.responseData.translatedText;
                }
                console.log('成功获取单词详细信息');
            }
        } catch (queryError) {
            console.log('查询单词详细信息失败，使用基础信息:', queryError);
        }
        
        // 更新单词计数
        if (vocabulary[word]) {
            vocabulary[word].count += 1;
            vocabulary[word].lastAdded = new Date().toISOString();
            console.log('更新现有单词:', word, '新计数:', vocabulary[word].count);
        } else {
            vocabulary[word] = {
                count: 1,
                firstAdded: new Date().toISOString(),
                lastAdded: new Date().toISOString(),
                meanings: wordData ? wordData.meanings || [] : [],
                chineseTranslation: wordData ? wordData.chineseTranslation || '' : '',
                phonetic: wordData ? wordData.phonetic || '' : '',
                definition: wordData && wordData.meanings && wordData.meanings[0] && wordData.meanings[0].definitions && wordData.meanings[0].definitions[0] ? wordData.meanings[0].definitions[0].definition : ''
            };
            console.log('添加新单词:', word);
        }
        
        // 保存到存储
        await chrome.storage.local.set({ vocabulary: vocabulary });
        console.log('单词本已保存到存储');
        
        // 显示成功提示
        showNotification(`"${word}" 已添加到单词本！`, 'success');
        
        // 更新按钮状态
        const addButton = document.querySelector('#add-to-vocab');
        if (addButton) {
            addButton.textContent = '已添加';
            addButton.style.background = '#34a853';
            addButton.disabled = true;
        }
        
    } catch (error) {
        console.error('添加到单词本失败:', error);
        showNotification('添加到单词本失败: ' + error.message, 'error');
    }
}

// 播放发音
async function playAudio(word) {
  try {
    // 使用Web Speech API作为首选
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      utterance.pitch = 1;
      
      // 等待语音加载完成
      speechSynthesis.getVoices();
      
      // 如果语音列表为空，等待加载
      if (speechSynthesis.getVoices().length === 0) {
        speechSynthesis.addEventListener('voiceschanged', () => {
          const voices = speechSynthesis.getVoices();
          const englishVoice = voices.find(voice => voice.lang.startsWith('en'));
          if (englishVoice) {
            utterance.voice = englishVoice;
          }
          speechSynthesis.speak(utterance);
        }, { once: true });
      } else {
        const voices = speechSynthesis.getVoices();
        const englishVoice = voices.find(voice => voice.lang.startsWith('en'));
        if (englishVoice) {
          utterance.voice = englishVoice;
        }
        speechSynthesis.speak(utterance);
      }
    } else {
      // 备用方案：使用在线TTS服务
      const audio = new Audio(`https://ssl.gstatic.com/dictionary/static/sounds/oxford/${word}--_gb_1.mp3`);
      audio.play().catch(() => {
        // 如果Oxford音频不可用，尝试Google TTS
        const fallbackAudio = new Audio(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(word)}`);
        fallbackAudio.play().catch(error => {
          console.error('播放发音失败:', error);
          showNotification('发音播放失败', 'error');
        });
      });
    }
  } catch (error) {
    console.error('播放发音失败:', error);
    showNotification('发音播放失败', 'error');
  }
}

// 显示通知
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = 'word-helper-notification';
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${type === 'success' ? '#34a853' : type === 'error' ? '#ea4335' : '#4285f4'};
    color: white;
    padding: 12px 20px;
    border-radius: 6px;
    font-family: Arial, sans-serif;
    font-size: 14px;
    z-index: 10001;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    animation: slideIn 0.3s ease-out;
  `;
  notification.textContent = message;
  
  document.body.appendChild(notification);
  
  // 3秒后自动移除
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-in';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  @keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
  }
`;
document.head.appendChild(style);

// 监听文本选择事件
document.addEventListener('mouseup', (e) => {
  const selection = window.getSelection();
  const selectedText = selection.toString().trim();
  
  // 检查是否选择了文本
  if (selectedText && selectedText.length > 0 && selectedText.length <= 20) {
    // 确保只包含英文字母
    if (/^[a-zA-Z]+$/.test(selectedText)) {
      selectedWord = selectedText.toLowerCase();
      
      // 获取鼠标位置
      const x = e.clientX;
      const y = e.clientY;
      
      // 创建弹窗
      setTimeout(() => {
        createWordPopup(selectedWord, x + 10, y + 10);
      }, 100);
    }
  }
});

// 点击其他地方关闭弹窗
document.addEventListener('click', (e) => {
  if (!e.target.closest('#word-helper-popup')) {
    removeExistingPopup();
  }
});