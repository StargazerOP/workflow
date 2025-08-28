/**
 * 字体优化补丁 - 移除内联样式，让CSS生效
 * 在原有JavaScript执行后运行，确保字体样式正确应用
 */

// 等待页面加载完成
document.addEventListener('DOMContentLoaded', function() {
    // 延迟执行，确保原有JavaScript已经运行
    setTimeout(applyFontOptimization, 100);
});

// 监听工作流重绘事件
document.addEventListener('workflowRedrawn', function() {
    setTimeout(applyFontOptimization, 50);
});

function applyFontOptimization() {
    console.log('应用字体和间距优化补丁...');
    
    // 移除节点描述的内联样式
    const descElements = document.querySelectorAll('.node-desc');
    descElements.forEach(element => {
        // 移除内联样式，让CSS生效
        element.style.removeProperty('font-size');
        element.style.removeProperty('font-weight');
        element.style.removeProperty('fill');
    });
    
    // 移除参数名称的内联样式
    const paramNameElements = document.querySelectorAll('.param-name-column');
    paramNameElements.forEach(element => {
        // 移除内联样式，让CSS生效
        element.style.removeProperty('font-size');
        element.style.removeProperty('font-weight');
        element.style.removeProperty('color');
        element.style.removeProperty('margin-right');
    });
    
    // 移除参数类型选择器的内联样式
    const typeSelectors = document.querySelectorAll('.param-type-selector');
    typeSelectors.forEach(element => {
        element.style.removeProperty('font-size');
        element.style.removeProperty('margin-right');
    });
    
    // 移除参数值输入框的内联样式
    const valueInputs = document.querySelectorAll('.param-value-input');
    valueInputs.forEach(element => {
        element.style.removeProperty('font-size');
        element.style.removeProperty('font-weight');
    });
    
    // 移除参数容器的内联样式
    const paramContainers = document.querySelectorAll('.param-container');
    paramContainers.forEach(element => {
        element.style.removeProperty('padding');
    });
    
    console.log('字体和间距优化补丁应用完成');
}

// 监听动态内容变化
const observer = new MutationObserver(function(mutations) {
    mutations.forEach(function(mutation) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
            // 检查是否有新的节点描述或参数名称元素
            mutation.addedNodes.forEach(function(node) {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    if (node.classList && (
                        node.classList.contains('node-desc') ||
                        node.classList.contains('param-name-column') ||
                        node.classList.contains('param-type-selector') ||
                        node.classList.contains('param-value-input')
                    )) {
                        setTimeout(applyFontOptimization, 10);
                    }
                }
            });
        }
    });
});

// 开始观察DOM变化
observer.observe(document.body, {
    childList: true,
    subtree: true
});

// 导出函数供外部调用
window.applyFontOptimization = applyFontOptimization;
