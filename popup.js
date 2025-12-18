let vocabularyData = {};
let dataSyncTimer = null;
let isInitializing = false;

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('Popup页面开始初始化...');
    
    // 防止重复初始化
    if (isInitializing) {
        console.log('正在初始化中，跳过重复初始化');
        return;
    }
    
    isInitializing = true;
    
    try {
        // 每次打开都强制刷新数据
        await forceRefreshData();
        
        // 添加事件监听器
        setupEventListeners();
        
        // 监听存储变化，实现数据自动同步
        setupStorageListener();
        
        // 设置定期同步（每5秒检查一次数据变化）
        setupPeriodicSync();
        
        console.log('Popup页面初始化完成');
        
    } catch (error) {
        console.error('Popup初始化失败:', error);
        showMessage('初始化失败，请重试', 'error');
    } finally {
        isInitializing = false;
    }
});

// 强制刷新数据（每次打开popup时调用）
async function forceRefreshData() {
    console.log('🔄 强制刷新数据中...');
    
    // 显示加载指示器
    showLoadingIndicator(true);
    
    try {
        // 记录刷新前的数据量
        const beforeCount = Object.keys(vocabularyData).length;
        
        // 强制重新加载数据
        await loadVocabulary();
        
        // 记录刷新后的数据量
        const afterCount = Object.keys(vocabularyData).length;
        
        // 更新显示
        updateStats();
        displayRecentWords();
        
        // 根据数据变化显示不同的消息
        if (afterCount > beforeCount) {
            showMessage(`已加载最新数据，新增了 ${afterCount - beforeCount} 个单词`, 'success');
        } else if (afterCount < beforeCount) {
            showMessage(`已加载最新数据，删除了 ${beforeCount - afterCount} 个单词`, 'success');
        } else if (afterCount === 0) {
            showMessage('单词本为空，开始学习吧！', 'info');
        } else {
            showMessage('数据已是最新', 'success');
        }
        
        console.log(`✅ 强制刷新完成：${beforeCount} -> ${afterCount} 个单词`);
        
    } catch (error) {
        console.error('强制刷新数据失败:', error);
        showMessage('加载数据失败', 'error');
    } finally {
        // 隐藏加载指示器
        showLoadingIndicator(false);
    }
}

// 显示/隐藏加载指示器
function showLoadingIndicator(show) {
    const indicator = document.getElementById('loadingIndicator');
    if (indicator) {
        indicator.style.display = show ? 'block' : 'none';
    }
}

// 设置存储变化监听器
function setupStorageListener() {
    if (chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, namespace) => {
            if (namespace === 'local' && changes.vocabulary) {
                console.log('检测到单词本数据变化，自动同步...');
                const newValue = changes.vocabulary.newValue;
                const oldValue = changes.vocabulary.oldValue;
                
                // 检查是否有实际的数据变化
                if (JSON.stringify(newValue) !== JSON.stringify(oldValue)) {
                    vocabularyData = newValue || {};
                    updateStats();
                    displayRecentWords();
                    console.log('数据已自动同步');
                }
            }
        });
    }
}

// 设置定期同步
function setupPeriodicSync() {
    // 每5秒检查一次数据是否有变化
    dataSyncTimer = setInterval(async () => {
        try {
            const result = await chrome.storage.local.get(['vocabulary']);
            const currentData = result.vocabulary || {};
            
            // 检查数据是否有变化
            if (JSON.stringify(currentData) !== JSON.stringify(vocabularyData)) {
                console.log('检测到数据变化，更新popup显示...');
                vocabularyData = currentData;
                updateStats();
                displayRecentWords();
                console.log('定期同步完成');
            }
        } catch (error) {
            console.error('定期同步失败:', error);
        }
    }, 5000); // 5秒检查一次
}

// 页面卸载时清理定时器
window.addEventListener('beforeunload', () => {
    if (dataSyncTimer) {
        clearInterval(dataSyncTimer);
    }
});

// 设置事件监听器
function setupEventListeners() {
    // 打开单词本按钮
    const openVocabBtn = document.getElementById('openVocabularyBtn');
    if (openVocabBtn) {
        openVocabBtn.addEventListener('click', openVocabularyPage);
    }
    
    // 导出单词本按钮
    const exportBtn = document.getElementById('exportVocabularyBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportVocabulary);
    }
    
    // 刷新数据按钮
    const refreshBtn = document.getElementById('refreshDataBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', refreshData);
    }
}

// 加载单词本
async function loadVocabulary() {
    try {
        console.log('📥 正在从存储加载词汇数据...');
        
        let data = null;
        
        // 优先使用chrome.storage API
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
            // 使用Promise包装chrome.storage.local.get
            data = await new Promise((resolve, reject) => {
                chrome.storage.local.get(['vocabulary'], (result) => {
                    if (chrome.runtime.lastError) {
                        console.error('Chrome存储读取错误:', chrome.runtime.lastError);
                        reject(new Error(chrome.runtime.lastError.message));
                    } else {
                        resolve(result.vocabulary || {});
                    }
                });
            });
            console.log('✅ 从Chrome存储加载成功');
        } else {
            // 备用方案：使用localStorage
            const storedData = localStorage.getItem('vocabularyData');
            data = storedData ? JSON.parse(storedData) : {};
            console.log('✅ 从localStorage加载成功');
        }
        
        // 更新全局数据
        vocabularyData = data;
        console.log(`📚 词汇数据加载完成，共 ${Object.keys(vocabularyData).length} 个单词`);
        
        return vocabularyData;
        
    } catch (error) {
        console.error('❌ 加载词汇数据失败:', error);
        vocabularyData = {};
        showMessage('加载单词本失败', 'error');
        throw error;
    }
}

// 显示最近学习的单词
function displayRecentWords() {
    const recentWordsContainer = document.getElementById('recent-words');
    const words = Object.keys(vocabularyData);
    
    if (words.length === 0) {
        recentWordsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <div>暂无学习记录</div>
            </div>
        `;
        return;
    }
    
    // 按最后学习时间排序，取前6个
    const recentWords = words
        .map(word => ({
            word,
            lastAdded: new Date(vocabularyData[word].lastAdded || 0)
        }))
        .sort((a, b) => b.lastAdded - a.lastAdded)
        .slice(0, 6);
    
    recentWordsContainer.innerHTML = recentWords.map(item => 
        `<div class="recent-word">${item.word}</div>`
    ).join('');
}

// 打开独立单词本页面
async function openVocabularyPage() {
    console.log('🚀 开始打开单词本页面...');
    
    // 检查Chrome API可用性
    if (typeof chrome === 'undefined') {
        console.error('❌ Chrome API不可用');
        showMessage('Chrome API不可用，请确保在Chrome浏览器中使用', 'error');
        return;
    }
    
    console.log('✅ Chrome API可用');
    
    // 检查runtime API
    if (!chrome.runtime) {
        console.error('❌ chrome.runtime API不可用');
        showMessage('扩展运行时API不可用', 'error');
        return;
    }
    
    console.log('✅ chrome.runtime API可用');
    
    try {
        // 获取单词本页面URL
        const vocabularyUrl = chrome.runtime.getURL('vocabulary.html');
        console.log('📍 单词本页面URL:', vocabularyUrl);
        
        if (!vocabularyUrl) {
            throw new Error('无法获取单词本页面URL');
        }
        
        // 方法1: 使用chrome.tabs API（推荐）
        if (chrome.tabs) {
            console.log('🔄 尝试使用chrome.tabs.create...');
            try {
                const tab = await new Promise((resolve, reject) => {
                    chrome.tabs.create({ url: vocabularyUrl, active: true }, (tab) => {
                        if (chrome.runtime.lastError) {
                            reject(new Error(chrome.runtime.lastError.message));
                        } else {
                            resolve(tab);
                        }
                    });
                });
                
                console.log('✅ 成功使用chrome.tabs.create打开标签页:', tab.id);
                showMessage('单词本已在新标签页中打开', 'success');
                return;
            } catch (tabsError) {
                console.warn('⚠️ chrome.tabs.create失败:', tabsError.message);
            }
        } else {
            console.warn('⚠️ chrome.tabs API不可用');
        }
        
        // 方法2: 使用window.open
        console.log('🔄 尝试使用window.open...');
        try {
            const newWindow = window.open(vocabularyUrl, '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
            if (newWindow) {
                console.log('✅ 成功使用window.open打开窗口');
                showMessage('单词本已在新窗口中打开', 'success');
                return;
            } else {
                throw new Error('window.open返回null，可能被弹窗拦截');
            }
        } catch (windowError) {
            console.warn('⚠️ window.open失败:', windowError.message);
        }
        
        // 方法3: 复制URL到剪贴板
        console.log('🔄 尝试复制URL到剪贴板...');
        try {
            await navigator.clipboard.writeText(vocabularyUrl);
            console.log('✅ URL已复制到剪贴板');
            showMessage('无法自动打开，URL已复制到剪贴板，请手动粘贴到地址栏', 'info');
            
            // 显示URL给用户
            setTimeout(() => {
                if (confirm(`单词本地址已复制，是否现在打开？\n\n${vocabularyUrl}`)) {
                    window.open(vocabularyUrl, '_blank');
                }
            }, 1000);
            return;
        } catch (clipboardError) {
            console.warn('⚠️ 复制到剪贴板失败:', clipboardError.message);
        }
        
        // 方法4: 显示URL让用户手动打开
        console.log('🔄 显示URL供用户手动打开...');
        const urlMessage = `请手动复制以下URL到浏览器地址栏打开单词本：\n\n${vocabularyUrl}`;
        showMessage(urlMessage, 'info');
        
        // 尝试在当前窗口打开（最后手段）
        if (confirm('所有自动打开方法都失败了，是否在当前窗口打开单词本？')) {
            window.location.href = vocabularyUrl;
        }
        
    } catch (error) {
        console.error('❌ 打开单词本页面失败:', error);
        showMessage(`打开单词本失败: ${error.message}`, 'error');
        
        // 显示详细的错误信息
        const errorDetails = {
            chromeAvailable: typeof chrome !== 'undefined',
            runtimeAvailable: !!chrome?.runtime,
            tabsAvailable: !!chrome?.tabs,
            lastError: chrome?.runtime?.lastError?.message
        };
        console.error('📊 错误详情:', errorDetails);
    }
}

// 备用方法：使用window.open
function openVocabularyPageMethod2(url) {
    try {
        console.log('尝试方法2：使用window.open');
        const newWindow = window.open(url, '_blank', 'width=1200,height=800,scrollbars=yes,resizable=yes');
        
        if (newWindow) {
            console.log('使用window.open成功打开页面');
            showMessage('单词本已打开', 'success');
            
            // 检查窗口是否被正确加载
            setTimeout(() => {
                if (newWindow.closed) {
                    console.log('窗口被关闭，可能是弹窗拦截');
                    showMessage('浏览器阻止了弹窗，请允许弹窗后重试', 'error');
                    openVocabularyPageMethod3(url);
                }
            }, 1000);
        } else {
            console.log('window.open失败，可能是弹窗拦截');
            showMessage('浏览器阻止了弹窗，尝试其他方法', 'error');
            openVocabularyPageMethod3(url);
        }
    } catch (error) {
        console.error('方法2失败:', error);
        openVocabularyPageMethod3(url);
    }
}

// 备用方法3：复制URL到剪贴板
function openVocabularyPageMethod3(url) {
    try {
        console.log('尝试方法3：复制URL到剪贴板');
        
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(() => {
                console.log('URL已复制到剪贴板');
                showMessage('已复制单词本链接，请在新标签页粘贴打开', 'info');
                
                // 尝试直接导航
                setTimeout(() => {
                    showMessage('正在尝试直接打开...', 'info');
                    window.location.href = url;
                }, 2000);
            }).catch(err => {
                console.error('复制失败:', err);
                openVocabularyPageMethod4(url);
            });
        } else {
            openVocabularyPageMethod4(url);
        }
    } catch (error) {
        console.error('方法3失败:', error);
        openVocabularyPageMethod4(url);
    }
}

// 备用方法4：直接在当前窗口打开
function openVocabularyPageMethod4(url) {
    try {
        console.log('尝试方法4：直接在当前窗口打开');
        showMessage('正在打开单词本页面...', 'info');
        window.location.href = url;
    } catch (error) {
        console.error('所有方法都失败了:', error);
        showMessage('无法打开单词本，请手动复制链接: ' + url, 'error');
        
        // 显示URL供用户手动复制
        showUrlForManualCopy(url);
    }
}

// 显示URL供用户手动复制
function showUrlForManualCopy(url) {
    const messageContainer = document.getElementById('message-container');
    const urlDisplay = document.createElement('div');
    urlDisplay.style.cssText = `
        background: #f8f9fa;
        border: 2px solid #4285f4;
        border-radius: 8px;
        padding: 15px;
        margin-top: 10px;
        word-break: break-all;
        font-family: monospace;
        font-size: 12px;
    `;
    urlDisplay.innerHTML = `
        <div style="margin-bottom: 10px; font-weight: bold;">请手动复制以下链接在新标签页打开：</div>
    `;
    
    const urlDiv = document.createElement('div');
    urlDiv.style.background = 'white';
    urlDiv.style.padding = '10px';
    urlDiv.style.borderRadius = '4px';
    urlDiv.style.cursor = 'pointer';
    urlDiv.style.wordBreak = 'break-all';
    urlDiv.textContent = url;
    
    urlDiv.addEventListener('click', function() {
        navigator.clipboard.writeText(url).then(() => {
            this.textContent = '已复制！';
            setTimeout(() => {
                this.textContent = url;
            }, 2000);
        });
    });
    
    urlDisplay.appendChild(urlDiv);
    messageContainer.appendChild(urlDisplay);
}

// 刷新数据（保留原函数以兼容其他可能的调用）
async function refreshData() {
    await forceRefreshData();
}

// 更新统计信息
function updateStats() {
    const words = Object.keys(vocabularyData);
    const totalWords = words.length;
    const totalQueries = words.reduce((sum, word) => sum + (vocabularyData[word].count || 1), 0);
    
    // 计算今日添加数
    const today = new Date().toDateString();
    const todayWords = words.filter(word => {
        const lastAdded = new Date(vocabularyData[word].lastAdded || 0).toDateString();
        return lastAdded === today;
    }).length;
    
    // 更新头部统计
    document.getElementById('total-words').textContent = totalWords;
    document.getElementById('today-words').textContent = todayWords;
    document.getElementById('total-queries').textContent = totalQueries;
    
    // 更新快速统计
    document.getElementById('quick-total').textContent = totalWords;
    document.getElementById('quick-today').textContent = todayWords;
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
        words.sort((a, b) => (vocabularyData[b].count || 1) - (vocabularyData[a].count || 1));
        
        // 创建CSV内容，包含所有字段
        let csvContent = '单词,音标,英文释义,中文释义,查询次数,首次添加,最后学习\n';
        words.forEach(word => {
            const data = vocabularyData[word];
            const firstAdded = new Date(data.firstAdded || data.lastAdded).toLocaleDateString('zh-CN');
            const lastAdded = new Date(data.lastAdded).toLocaleDateString('zh-CN');
            
            // 处理CSV中的特殊字符
            const definition = (data.definition || '').replace(/"/g, '""');
            const chineseTranslation = (data.chineseTranslation || '').replace(/"/g, '""');
            const phonetic = (data.phonetic || '').replace(/"/g, '""');
            
            csvContent += `"${word}","${phonetic}","${definition}","${chineseTranslation}",${data.count || 1},"${firstAdded}","${lastAdded}"\n`;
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
        
        // 显示成功提示
        showMessage(`成功导出 ${words.length} 个单词！`, 'success');
        
    } catch (error) {
        console.error('导出失败:', error);
        showMessage('导出失败，请重试', 'error');
    }
}

// 显示消息提示
function showMessage(text, type = 'success') {
    const messageContainer = document.getElementById('message-container');
    if (!messageContainer) return;
    
    const className = type === 'error' ? 'error-message' : 'success-message';
    messageContainer.innerHTML = `<div class="${className}">${text}</div>`;
    
    // 3秒后自动隐藏
    setTimeout(() => {
        messageContainer.innerHTML = '';
    }, 3000);
}