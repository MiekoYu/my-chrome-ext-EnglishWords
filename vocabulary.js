// 全局变量
let vocabularyData = {};

// 初始化页面
document.addEventListener('DOMContentLoaded', function() {
    loadVocabularyData();
    setupEventListeners();
});

// 设置事件监听器
function setupEventListeners() {
    // 搜索框实时搜索
    document.getElementById('vocab-search').addEventListener('input', function(e) {
        searchVocabulary(e.target.value);
    });
    
    // 搜索框回车事件
    document.getElementById('vocab-search').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchVocabulary(e.target.value);
        }
    });
    
    // 表格事件委托
    const tableBody = document.getElementById('word-table-body');
    if (tableBody) {
        tableBody.addEventListener('click', function(e) {
            // 处理发音按钮点击
            if (e.target.classList.contains('play-button')) {
                const word = e.target.getAttribute('data-word');
                if (word) playAudio(word);
            }
            
            // 处理删除按钮点击
            if (e.target.classList.contains('delete-button')) {
                const word = e.target.getAttribute('data-word');
                if (word) deleteWord(word);
            }
            
            // 处理编辑按钮点击
            if (e.target.classList.contains('edit-button')) {
                const word = e.target.getAttribute('data-word');
                if (word) showEditModal(word);
            }
        });
    }
}

// 加载单词本数据
async function loadVocabularyData() {
    try {
        console.log('开始加载单词本数据...');
        
        // 尝试从Chrome存储获取数据
        if (typeof chrome !== 'undefined' && chrome.storage) {
            console.log('使用Chrome存储加载数据');
            const result = await chrome.storage.local.get(['vocabulary']);
            vocabularyData = result.vocabulary || {};
            console.log('从Chrome存储加载到数据:', Object.keys(vocabularyData).length, '个单词');
        } else {
            console.log('Chrome存储不可用，使用本地存储');
            // 如果没有Chrome环境，尝试从本地存储获取
            const localData = localStorage.getItem('vocabularyData');
            vocabularyData = localData ? JSON.parse(localData) : {};
            console.log('从本地存储加载到数据:', Object.keys(vocabularyData).length, '个单词');
        }
        
        console.log('单词本数据加载完成，开始显示表格');
        displayVocabularyTable();
        updateStats();
        
    } catch (error) {
        console.error('加载单词本失败:', error);
        showMessage('加载单词本失败: ' + error.message, 'error');
        displayEmptyState();
    }
}

// 显示单词本表格
function displayVocabularyTable(searchTerm = '') {
    const tableBody = document.getElementById('word-table-body');
    const words = Object.keys(vocabularyData);
    
    // 过滤单词（支持多字段搜索）
    const filteredWords = words.filter(word => {
        if (!searchTerm) return true;
        
        const searchLower = searchTerm.toLowerCase();
        const data = vocabularyData[word];
        
        return word.toLowerCase().includes(searchLower) ||
               (data.phonetic && data.phonetic.toLowerCase().includes(searchLower)) ||
               (data.definition && data.definition.toLowerCase().includes(searchLower)) ||
               (data.chineseTranslation && data.chineseTranslation.toLowerCase().includes(searchLower));
    });
    
    // 按查询次数排序
    filteredWords.sort((a, b) => vocabularyData[b].count - vocabularyData[a].count);
    
    if (filteredWords.length === 0) {
        displayEmptyState(searchTerm);
        return;
    }
    
    tableBody.innerHTML = filteredWords.map(word => {
        const data = vocabularyData[word];
        
        return `
            <tr>
                <td class="word-column">${word}</td>
                <td class="phonetic-column">${data.phonetic || '-'}</td>
                <td class="definition-column" title="${escapeHtml(data.definition || '')}">${escapeHtml(data.definition || '-')} </td>
                <td class="chinese-column">
                    <span class="chinese-text" id="chinese-${word}">${escapeHtml(data.chineseTranslation || '-')}</span>
                    <button class="edit-button" data-word="${word}" title="编辑中文释义">✏️</button>
                </td>
                <td class="count-column">${data.count || 1}</td>
                <td class="actions-column">
                    <button class="action-button play-button" data-word="${word}" title="发音">🔊</button>
                    <button class="action-button delete-button" data-word="${word}" title="删除">🗑️</button>
                </td>
            </tr>
        `;
    }).join('');
}

// 显示空状态
function displayEmptyState(searchTerm = '') {
    const tableBody = document.getElementById('word-table-body');
    
    if (Object.keys(vocabularyData).length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <div class="empty-state-icon">📚</div>
                    <h3>单词本为空</h3>
                    <p>在网页中选择单词并添加到单词本，或手动添加新单词</p>
                    <button class="btn btn-primary" onclick="showAddWordModal()">➕ 添加新单词</button>
                </td>
            </tr>
        `;
    } else {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    <div class="empty-state-icon">🔍</div>
                    <h3>未找到匹配的单词</h3>
                    <p>尝试其他搜索关键词，或清除搜索条件</p>
                    <button class="btn btn-secondary" onclick="clearSearch()">🔄 清除搜索</button>
                </td>
            </tr>
        `;
    }
}

// 搜索单词本
function searchVocabulary(searchTerm = '') {
    displayVocabularyTable(searchTerm);
}

// 清除搜索
function clearSearch() {
    document.getElementById('vocab-search').value = '';
    displayVocabularyTable();
}

// 播放发音
function playAudio(word) {
    // 优先使用Web Speech API
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(word);
        utterance.lang = 'en-US';
        utterance.rate = 0.8;
        speechSynthesis.speak(utterance);
        return;
    }
    
    // 备用方案：使用Google TTS
    const audio = new Audio(`https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(word)}`);
    audio.play().catch(error => {
        console.error('播放发音失败:', error);
        showMessage('发音播放失败', 'error');
    });
}

// 删除单词
async function deleteWord(word) {
    if (!confirm(`确定要删除单词 "${word}" 吗？`)) {
        return;
    }
    
    try {
        // 删除数据
        delete vocabularyData[word];
        
        // 保存到存储
        if (typeof chrome !== 'undefined' && chrome.storage) {
            await chrome.storage.local.set({ vocabulary: vocabularyData });
        } else {
            localStorage.setItem('vocabularyData', JSON.stringify(vocabularyData));
        }
        
        // 通知数据变化
        notifyDataChange('delete', word);
        
        // 刷新显示
        displayVocabularyTable();
        updateStats();
        showMessage('单词已删除', 'success');
        
    } catch (error) {
        console.error('删除单词失败:', error);
        showMessage('删除失败，请重试', 'error');
    }
}

// 刷新数据
function refreshData() {
    showMessage('正在刷新数据...', 'info');
    loadVocabularyData();
}

// 更新统计信息
function updateStats() {
    const words = Object.keys(vocabularyData);
    const totalWords = words.length;
    const totalQueries = words.reduce((sum, word) => sum + (vocabularyData[word].count || 1), 0);
    
    // 计算今日添加数
    const today = new Date().toDateString();
    const todayWords = words.filter(word => {
        const lastAdded = new Date(vocabularyData[word].lastAdded).toDateString();
        return lastAdded === today;
    }).length;
    
    document.getElementById('total-words').textContent = totalWords;
    document.getElementById('today-words').textContent = todayWords;
    document.getElementById('total-queries').textContent = totalQueries;
}

// 导出单词本
function exportVocabulary() {
    const words = Object.keys(vocabularyData);
    if (words.length === 0) {
        showMessage('单词本为空，无法导出', 'error');
        return;
    }
    
    try {
        // 按查询次数排序
        words.sort((a, b) => vocabularyData[b].count - vocabularyData[a].count);
        
        // 创建CSV内容，包含所有字段
        let csvContent = '单词,音标,英文释义,中文释义,查询次数,首次添加,最后学习\n';
        words.forEach(word => {
            const data = vocabularyData[word];
            const firstAdded = new Date(data.firstAdded).toLocaleDateString('zh-CN');
            const lastAdded = new Date(data.lastAdded).toLocaleDateString('zh-CN');
            
            // 处理CSV中的特殊字符
            const definition = (data.definition || '').replace(/"/g, '""');
            const chineseTranslation = (data.chineseTranslation || '').replace(/"/g, '""');
            const phonetic = (data.phonetic || '').replace(/"/g, '""');
            
            csvContent += `"${word}","${phonetic}","${definition}","${chineseTranslation}",${data.count},"${firstAdded}","${lastAdded}"\n`;
        });
        
        // 创建下载链接
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `单词本_${new Date().toLocaleDateString('zh-CN')}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showMessage(`成功导出 ${words.length} 个单词！`, 'success');
        
    } catch (error) {
        console.error('导出失败:', error);
        showMessage('导出失败，请重试', 'error');
    }
}

// 显示消息
function showMessage(text, type = 'success') {
    const messageContainer = document.getElementById('message-container');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type === 'error' ? 'error-message' : type === 'info' ? 'success-message' : 'success-message'}`;
    messageDiv.textContent = text;
    
    messageContainer.appendChild(messageDiv);
    
    // 3秒后自动移除
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.parentNode.removeChild(messageDiv);
        }
    }, 3000);
}

// HTML转义函数
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// 通知数据变化
function notifyDataChange(action, word, data = null) {
    // 触发存储变化事件，确保popup能收到通知
    if (typeof chrome !== 'undefined' && chrome.storage) {
        // 强制触发存储变化事件
        chrome.storage.local.get(['vocabulary'], function(result) {
            const currentData = result.vocabulary || {};
            
            // 确保数据已更新
            if (data && word) {
                currentData[word] = data;
            }
            
            // 重新设置数据，触发onChanged事件
            chrome.storage.local.set({ vocabulary: currentData }, function() {
                console.log(`数据变化通知已发送：${action} - ${word}`);
            });
        });
    }
}

// 显示添加单词模态框（可选功能）
function showAddWordModal() {
    const word = prompt('请输入要添加的单词：');
    if (word && word.trim()) {
        addNewWord(word.trim());
    }
}

// 显示编辑中文释义模态框
function showEditModal(word) {
    const currentTranslation = vocabularyData[word]?.chineseTranslation || '';
    
    // 创建模态框HTML
    const modalHtml = `
        <div class="edit-modal-overlay" id="editModal">
            <div class="edit-modal">
                <div class="edit-modal-header">
                    <h3>编辑中文释义</h3>
                    <button class="close-button" id="closeModal">&times;</button>
                </div>
                <div class="edit-modal-body">
                    <div class="word-display">
                        <strong>单词：</strong>${escapeHtml(word)}
                    </div>
                    <div class="form-group">
                        <label for="chineseTranslation">中文释义：</label>
                        <textarea id="chineseTranslation" class="translation-textarea" placeholder="请输入中文释义...">${escapeHtml(currentTranslation)}</textarea>
                    </div>
                </div>
                <div class="edit-modal-footer">
                    <button class="btn btn-secondary" id="cancelEdit">取消</button>
                    <button class="btn btn-primary" id="saveEdit">保存</button>
                </div>
            </div>
        </div>
    `;
    
    // 添加到页面
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    
    // 绑定事件
    const modal = document.getElementById('editModal');
    const closeBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelEdit');
    const saveBtn = document.getElementById('saveEdit');
    const textarea = document.getElementById('chineseTranslation');
    
    // 关闭模态框函数
    function closeModal() {
        modal.remove();
    }
    
    // 保存编辑函数
    async function saveEdit() {
        const newTranslation = textarea.value.trim();
        
        try {
            // 更新数据
            if (!vocabularyData[word]) {
                vocabularyData[word] = {};
            }
            vocabularyData[word].chineseTranslation = newTranslation;
            vocabularyData[word].lastAdded = new Date().toISOString();
            
            // 保存到存储
            if (typeof chrome !== 'undefined' && chrome.storage) {
                await chrome.storage.local.set({ vocabulary: vocabularyData });
            } else {
                localStorage.setItem('vocabularyData', JSON.stringify(vocabularyData));
            }
            
            // 通知数据变化
            notifyDataChange('edit', word, vocabularyData[word]);
            
            // 更新页面显示
            const chineseSpan = document.getElementById(`chinese-${word}`);
            if (chineseSpan) {
                chineseSpan.textContent = newTranslation || '-';
            }
            
            // 更新统计
            updateStats();
            
            // 显示成功消息
            showMessage('中文释义已更新', 'success');
            
            // 关闭模态框
            closeModal();
            
        } catch (error) {
            console.error('保存中文释义失败:', error);
            showMessage('保存失败，请重试', 'error');
        }
    }
    
    // 绑定事件监听器
    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    saveBtn.addEventListener('click', saveEdit);
    
    // 点击遮罩层关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            closeModal();
        }
    });
    
    // ESC键关闭
    function handleEsc(e) {
        if (e.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', handleEsc);
        }
    }
    document.addEventListener('keydown', handleEsc);
    
    // 自动聚焦到文本框
    textarea.focus();
    textarea.select();
}

// 添加新单词（可选功能）
async function addNewWord(word) {
    try {
        // 查询单词信息
        const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`);
        const data = await response.json();
        
        if (data.title === 'No Definitions Found') {
            showMessage('未找到该单词的定义', 'error');
            return;
        }
        
        const wordData = data[0];
        const phonetic = wordData.phonetic || wordData.phonetics?.[0]?.text || '';
        const definition = wordData.meanings?.[0]?.definitions?.[0]?.definition || '';
        
        // 查询中文翻译
        const translationResponse = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(definition)}&langpair=en|zh`);
        const translationData = await translationResponse.json();
        const chineseTranslation = translationData.responseData.translatedText || '';
        
        // 添加到词汇表
        vocabularyData[word] = {
            count: 1,
            phonetic: phonetic,
            definition: definition,
            chineseTranslation: chineseTranslation,
            firstAdded: new Date().toISOString(),
            lastAdded: new Date().toISOString()
        };
        
        // 保存到存储
        if (typeof chrome !== 'undefined' && chrome.storage) {
            await chrome.storage.local.set({ vocabulary: vocabularyData });
        } else {
            localStorage.setItem('vocabularyData', JSON.stringify(vocabularyData));
        }
        
        // 通知数据变化
        notifyDataChange('add', word, vocabularyData[word]);
        
        // 刷新显示
        displayVocabularyTable();
        updateStats();
        showMessage(`成功添加单词 "${word}"`, 'success');
        
    } catch (error) {
        console.error('添加单词失败:', error);
        showMessage('添加单词失败，请重试', 'error');
    }
}