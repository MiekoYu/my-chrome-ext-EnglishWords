// 调试脚本 - 用于测试Chrome扩展功能
console.log('=== Chrome扩展调试脚本开始 ===');

// 测试Chrome API可用性
function testChromeAPIs() {
    console.log('1. 测试Chrome API可用性:');
    console.log('   chrome对象:', typeof chrome);
    console.log('   chrome.storage:', typeof chrome?.storage);
    console.log('   chrome.tabs:', typeof chrome?.tabs);
    console.log('   chrome.runtime:', typeof chrome?.runtime);
}

// 测试存储功能
async function testStorage() {
    console.log('2. 测试存储功能:');
    try {
        // 写入测试数据
        await chrome.storage.local.set({ 
            testKey: 'testValue',
            timestamp: new Date().toISOString()
        });
        console.log('   ✓ 写入测试数据成功');
        
        // 读取测试数据
        const result = await chrome.storage.local.get(['testKey', 'vocabulary']);
        console.log('   ✓ 读取测试数据:', result);
        console.log('   单词本数据:', Object.keys(result.vocabulary || {}).length, '个单词');
        
        // 清理测试数据
        await chrome.storage.local.remove(['testKey']);
        console.log('   ✓ 清理测试数据完成');
        
    } catch (error) {
        console.error('   ✗ 存储测试失败:', error);
    }
}

// 测试标签页创建功能
function testTabCreation() {
    console.log('3. 测试标签页创建功能:');
    try {
        const url = chrome.runtime.getURL('vocabulary.html');
        console.log('   单词本页面URL:', url);
        
        chrome.tabs.create({ url: url }, function(tab) {
            if (chrome.runtime.lastError) {
                console.error('   ✗ 创建标签页失败:', chrome.runtime.lastError);
            } else {
                console.log('   ✓ 标签页创建成功:', tab.id);
            }
        });
    } catch (error) {
        console.error('   ✗ 标签页创建测试失败:', error);
    }
}

// 测试文件URL生成
function testFileURLs() {
    console.log('4. 测试文件URL生成:');
    const files = ['vocabulary.html', 'vocabulary.js', 'popup.html', 'manifest.json'];
    files.forEach(file => {
        try {
            const url = chrome.runtime.getURL(file);
            console.log(`   ✓ ${file}: ${url}`);
        } catch (error) {
            console.error(`   ✗ ${file}: ${error.message}`);
        }
    });
}

// 运行所有测试
async function runAllTests() {
    testChromeAPIs();
    await testStorage();
    testTabCreation();
    testFileURLs();
    console.log('=== 调试脚本完成 ===');
}

// 如果在控制台中运行，可以调用这个函数
window.runExtensionDebug = runAllTests;

// 自动运行测试
runAllTests();