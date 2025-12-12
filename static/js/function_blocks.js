/**
 * 功能块管理模块
 * 负责工作流节点的智能分组、展开/折叠、渲染等功能
 */

// 全局状态
let functionBlocksEnabled = false;
let functionBlocks = []; // [{ id, nodeIds: [], description, isExpanded, bounds: {x, y, width, height}, color }]
let functionBlockIdCounter = 1;

/**
 * 初始化功能块系统
 */
function initFunctionBlocks() {
    console.log('[FunctionBlocks] 初始化功能块系统');
    // 状态已在全局变量中初始化
}

/**
 * 切换功能块开关
 * @param {boolean} enabled - 是否启用
 */
async function toggleFunctionBlocks(enabled) {
    console.log('[FunctionBlocks] 切换功能块开关:', enabled);
    functionBlocksEnabled = enabled;
    
    if (enabled) {
        // 启用：调用AI进行自动分块
        await autoGroupWorkflow();
    } else {
        // 禁用：清除所有功能块
        clearFunctionBlocks();
    }
    
    // 重新绘制工作流
    if (typeof drawWorkflow === 'function') {
        drawWorkflow();
    }
}

/**
 * 显示功能块加载提示
 */
function showFunctionBlockLoadingToast() {
    const toast = document.getElementById('function-block-toast');
    if (toast) {
        toast.classList.add('show');
    }
}

/**
 * 隐藏功能块加载提示
 */
function hideFunctionBlockLoadingToast() {
    const toast = document.getElementById('function-block-toast');
    if (toast) {
        toast.classList.remove('show');
    }
}

/**
 * 调用AI自动分组工作流
 */
async function autoGroupWorkflow() {
    try {
        console.log('[FunctionBlocks] 开始AI自动分组...');
        
        if (!window.workflowData || !window.workflowData.nodes) {
            console.error('[FunctionBlocks] 工作流数据为空或无效');
            return;
        }

        // 显示加载提示
        showFunctionBlockLoadingToast();

        // 清空旧的功能块并立即重绘，避免在等待新结果时仍展示上一份工作流的分块
        functionBlocks = [];
        if (typeof window.drawWorkflow === 'function') {
            window.drawWorkflow();
        } else if (typeof drawWorkflow === 'function') {
            drawWorkflow();
        }

        const payload = {
            workflow_data: window.workflowData
        };
        console.log('[FunctionBlocks] 发送请求 payload:', JSON.stringify(payload).substring(0, 500) + "...");

        // 调用专门的分组API端点
        const response = await fetch('/ai_group_workflow', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });
        
        console.log('[FunctionBlocks] 收到响应状态:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[FunctionBlocks] 分组请求失败:', response.status, errorText);
            throw new Error('AI分组请求失败: ' + response.status);
        }
        
        const result = await response.json();
        console.log('[FunctionBlocks] 解析后响应:', result);
        
        if (result.success && result.blocks && Array.isArray(result.blocks)) {
            // 使用API返回的结构化数据
            functionBlocks = [];
            result.blocks.forEach((blockData, index) => {
                // 兼容两种命名方式：node_ids (下划线) 和 nodeIds (驼峰)
                const nodeIds = blockData.node_ids || blockData.nodeIds || [];
                
                // 确保 node_ids 存在且为数组
                if (!Array.isArray(nodeIds) || nodeIds.length === 0) {
                    console.warn('[FunctionBlocks] 功能块缺少有效的 node_ids 或 nodeIds:', blockData);
                    return;
                }

                // 统一使用 node_ids 字段（下划线命名），并支持可选的详细说明 detail
                const shortDesc = blockData.description || `功能块 ${index + 1}`;
                const longDetail = blockData.detail || blockData.long_description || '';

                functionBlocks.push({
                    id: blockData.id || `block_${functionBlockIdCounter++}`,
                    node_ids: nodeIds,
                    description: shortDesc,
                    detail: longDetail,
                    isExpanded: true,
                    color: blockData.color || getBlockColor(index)
                });
                
                console.log(`[FunctionBlocks] 创建功能块 ${functionBlocks.length}:`, {
                    id: functionBlocks[functionBlocks.length - 1].id,
                    node_ids: nodeIds,
                    description: shortDesc,
                    detail: longDetail
                });
            });
            
            console.log('[FunctionBlocks] 成功创建', functionBlocks.length, '个功能块:', functionBlocks);
            calculateBlockBounds();
        } else {
            // 如果API返回失败，使用备用分组
            console.warn('[FunctionBlocks] API返回空结果或格式不符，尝试备用分组');
            console.log('[FunctionBlocks] Result content:', result);
            // fallbackGrouping(); // 暂时注释掉备用分组，以便专注于调试 API 问题
        }
        
    } catch (error) {
        console.error('[FunctionBlocks] AI自动分组失败:', error);
        // 失败时使用简单的启发式分组
        // fallbackGrouping(); 
    } finally {
        // 隐藏加载提示
        hideFunctionBlockLoadingToast();
        
        // 确保重新绘制
        if (typeof window.drawWorkflow === 'function') {
            console.log('[FunctionBlocks] 触发重绘 drawWorkflow()');
            window.drawWorkflow();
        } else {
            console.warn('[FunctionBlocks] window.drawWorkflow 未定义');
        }
    }
}

/**
 * 构建工作流摘要（用于AI分析）
 */
function buildWorkflowSummary() {
    const nodes = Object.values(workflowData.nodes || {});
    const nodeDescriptions = nodes
        .filter(n => n.type !== 'start' && n.type !== 'end')
        .map((n, index) => {
            const nodeId = Object.keys(workflowData.nodes).find(k => workflowData.nodes[k] === n);
            return `${index + 1}. [${nodeId}] ${n.name || n.tool?.name || '未命名节点'}`;
        });
    
    return `工作流包含 ${nodeDescriptions.length} 个节点：\n${nodeDescriptions.join('\n')}`;
}

/**
 * 解析AI返回的分组结果
 * @param {string} aiResponse - AI返回的文本
 */
function parseAIGrouping(aiResponse) {
    console.log('[FunctionBlocks] 解析AI分组结果:', aiResponse);
    
    // 清除现有分组
    functionBlocks = [];
    
    // 尝试从AI响应中提取分组信息
    // AI应该返回类似这样的格式：
    // 功能块1: [node_2, node_3, node_4] - 描述文字
    // 功能块2: [node_5, node_6] - 描述文字
    
    const lines = aiResponse.split('\n').filter(line => line.trim());
    const blockPattern = /(?:功能块|分组|块)\s*(\d+)[:：]\s*\[([^\]]+)\]\s*[-–]\s*(.+)/i;
    
    lines.forEach(line => {
        const match = line.match(blockPattern);
        if (match) {
            const nodeIdsStr = match[2].trim();
            const description = match[3].trim();
            const nodeIds = nodeIdsStr.split(',').map(id => id.trim()).filter(id => id);
            
            if (nodeIds.length > 0) {
                // 验证节点ID是否存在
                const validNodeIds = nodeIds.filter(id => workflowData.nodes[id]);
                
                if (validNodeIds.length > 0) {
                    functionBlocks.push({
                        id: `block_${functionBlockIdCounter++}`,
                        nodeIds: validNodeIds,
                        description: description || '功能块',
                        isExpanded: true, // 默认展开
                        color: getBlockColor(functionBlocks.length)
                    });
                }
            }
        }
    });
    
    // 如果AI解析失败，使用备用分组
    if (functionBlocks.length === 0) {
        console.warn('[FunctionBlocks] AI解析失败，使用备用分组');
        fallbackGrouping();
    } else {
        console.log('[FunctionBlocks] 成功创建', functionBlocks.length, '个功能块');
        calculateBlockBounds();
    }
}

/**
 * 备用分组策略（简单的顺序分组）
 */
function fallbackGrouping() {
    const nodes = Object.keys(workflowData.nodes || {})
        .filter(id => {
            const node = workflowData.nodes[id];
            return node && node.type !== 'start' && node.type !== 'end';
        });
    
    if (nodes.length === 0) {
        return;
    }
    
    // 每3-4个节点一组
    const groupSize = 3;
    for (let i = 0; i < nodes.length; i += groupSize) {
        const groupNodes = nodes.slice(i, i + groupSize);
        if (groupNodes.length > 0) {
            functionBlocks.push({
                id: `block_${functionBlockIdCounter++}`,
                nodeIds: groupNodes,
                description: `功能块 ${Math.floor(i / groupSize) + 1}`,
                isExpanded: true,
                color: getBlockColor(functionBlocks.length)
            });
        }
    }
    
    calculateBlockBounds();
}

/**
 * 计算功能块的边界（用于渲染矩形）
 */
function calculateBlockBounds() {
    // 使用 window.nodeMap 而不是全局 nodeMap
    const nodeMap = window.nodeMap;
    if (!nodeMap) {
        console.warn('[FunctionBlocks] window.nodeMap未初始化，无法计算边界');
        console.log('[FunctionBlocks] 尝试从 workflowData 获取节点位置信息');
    }
    
    // 获取全局NODE_WIDTH（如果未定义则使用默认值）
    const nodeWidth = (typeof window.NODE_WIDTH !== 'undefined' && window.NODE_WIDTH) ? window.NODE_WIDTH : 330;
    
    functionBlocks.forEach(block => {
        // 统一使用 node_ids 字段（与 API 返回一致）
        const nodeIds = block.node_ids || block.nodeIds || [];
        console.log(`[FunctionBlocks] 计算功能块 ${block.id} 的边界，包含节点:`, nodeIds);
        
        const blockNodes = nodeIds
            .map(id => {
                // 优先从 window.nodeMap 获取（包含位置信息）
                if (nodeMap && nodeMap[id]) {
                    console.log(`[FunctionBlocks] 从 nodeMap 获取节点 ${id}:`, nodeMap[id]);
                    return nodeMap[id];
                }
                // 如果 nodeMap 中没有，尝试从 workflowData.nodes 获取并构建临时节点对象
                const nodeData = window.workflowData?.nodes?.[id];
                if (nodeData) {
                    console.log(`[FunctionBlocks] 从 workflowData 获取节点 ${id}:`, nodeData);
                    return {
                        id: id,
                        x: nodeData.x || 0,
                        y: nodeData.y || 0,
                        width: nodeData.width || nodeWidth,
                        height: nodeData.height || 60
                    };
                }
                console.warn(`[FunctionBlocks] 节点 ${id} 不存在于 nodeMap 或 workflowData`);
                return null;
            })
            .filter(node => node); // 过滤掉不存在的节点
        
        console.log(`[FunctionBlocks] 功能块 ${block.id} 的有效节点数量:`, blockNodes.length);
        
        if (blockNodes.length === 0) {
            console.warn(`[FunctionBlocks] 功能块 ${block.id} 没有有效节点，跳过边界计算`);
            block.bounds = null;
            return;
        }
        
        // 计算包围盒
        const xs = blockNodes.map(n => n.x || 0);
        const ys = blockNodes.map(n => n.y || 0);
        const widths = blockNodes.map(n => n.width || nodeWidth);
        const heights = blockNodes.map(n => n.height || 60);
        
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs.map((x, i) => x + widths[i]));
        const maxY = Math.max(...ys.map((y, i) => y + heights[i]));
        
        // 添加边距（上边距更大，为文本留出空间）
        const paddingX = 20;
        const paddingYTop = 40; // 上边距更大
        const paddingYBottom = 20;
        block.bounds = {
            x: minX - paddingX,
            y: minY - paddingYTop,
            width: Math.max(maxX - minX + paddingX * 2, 100), // 最小宽度100
            height: Math.max(maxY - minY + paddingYTop + paddingYBottom, 60)   // 最小高度60
        };
        
        console.log(`[FunctionBlocks] 功能块 ${block.id} 边界计算完成:`, block.bounds);
    });
    
    console.log('[FunctionBlocks] 已计算所有功能块边界，功能块数量:', functionBlocks.length);
}

/**
 * 获取功能块颜色（统一使用蓝色）
 */
function getBlockColor(index) {
    // 统一使用蓝色，与工具栏主题色一致
    return 'rgba(33, 150, 243, 0.15)'; // 蓝色
}

/**
 * 清除所有功能块
 */
function clearFunctionBlocks() {
    functionBlocks = [];
    console.log('[FunctionBlocks] 已清除所有功能块');
}

/**
 * 切换功能块的展开/折叠状态
 * @param {string} blockId - 功能块ID
 */
function toggleBlock(blockId) {
    const block = functionBlocks.find(b => b.id === blockId);
    if (block) {
        block.isExpanded = !block.isExpanded;
        console.log('[FunctionBlocks] 切换功能块:', blockId, block.isExpanded ? '展开' : '折叠');
        console.log('[FunctionBlocks] 功能块包含的节点:', block.node_ids || block.nodeIds);
        console.log('[FunctionBlocks] 功能块当前状态:', {
            id: block.id,
            isExpanded: block.isExpanded,
            node_ids: block.node_ids || block.nodeIds
        });
        
        // 重新绘制工作流
        if (typeof window.drawWorkflow === 'function') {
            console.log('[FunctionBlocks] 调用 window.drawWorkflow()');
            window.drawWorkflow();
        } else if (typeof drawWorkflow === 'function') {
            console.log('[FunctionBlocks] 调用 drawWorkflow()');
            drawWorkflow();
        } else {
            console.error('[FunctionBlocks] drawWorkflow 函数未找到');
        }
    } else {
        console.error('[FunctionBlocks] 未找到功能块:', blockId);
    }
}

/**
 * 展开所有功能块
 */
function expandAllBlocks() {
    functionBlocks.forEach(block => {
        block.isExpanded = true;
    });
    console.log('[FunctionBlocks] 已展开所有功能块');
    
    if (typeof window.drawWorkflow === 'function') {
        window.drawWorkflow();
    } else if (typeof drawWorkflow === 'function') {
        drawWorkflow();
    }
}

/**
 * 折叠所有功能块
 */
function collapseAllBlocks() {
    functionBlocks.forEach(block => {
        block.isExpanded = false;
    });
    console.log('[FunctionBlocks] 已折叠所有功能块');
    
    if (typeof window.drawWorkflow === 'function') {
        window.drawWorkflow();
    } else if (typeof drawWorkflow === 'function') {
        drawWorkflow();
    }
}

/**
 * 更新功能块描述
 * @param {string} blockId - 功能块ID
 * @param {string} description - 新描述
 */
function updateBlockDescription(blockId, description) {
    const block = functionBlocks.find(b => b.id === blockId);
    if (block) {
        block.description = description;
        console.log('[FunctionBlocks] 更新功能块描述:', blockId, description);
        
        // 重新绘制工作流
        if (typeof drawWorkflow === 'function') {
            drawWorkflow();
        }
    }
}

/**
 * 更新功能块详细说明
 * @param {string} blockId - 功能块ID
 * @param {string} detail - 新的详细说明
 */
function updateBlockDetail(blockId, detail) {
    const block = functionBlocks.find(b => b.id === blockId);
    if (block) {
        block.detail = detail;
        console.log('[FunctionBlocks] 更新功能块详细说明:', blockId, detail);

        // 重新绘制工作流以反映文案变化
        if (typeof drawWorkflow === 'function') {
            drawWorkflow();
        }
    }
}

/**
 * 检查节点是否属于某个功能块
 * @param {string} nodeId - 节点ID
 * @returns {Object|null} 功能块对象，如果不存在则返回null
 */
function getBlockForNode(nodeId) {
    // 兼容 node_ids 和 nodeIds 两种字段名
    return functionBlocks.find(block => {
        const nodeIds = block.node_ids || block.nodeIds || [];
        return nodeIds.includes(nodeId);
    }) || null;
}

/**
 * 检查节点是否应该显示（根据功能块的展开/折叠状态）
 * @param {string} nodeId - 节点ID
 * @returns {boolean} 是否应该显示
 */
function shouldShowNode(nodeId) {
    if (!functionBlocksEnabled) {
        return true; // 功能块未启用，显示所有节点
    }
    
    const block = getBlockForNode(nodeId);
    if (!block) {
        return true; // 节点不属于任何功能块，显示
    }
    
    const shouldShow = block.isExpanded;
    console.log(`[shouldShowNode] 节点 ${nodeId} 属于功能块 ${block.id}, isExpanded: ${block.isExpanded}, 应该显示: ${shouldShow}`);
    return shouldShow; // 根据功能块的展开状态决定
}

/**
 * 编辑功能块描述（保留用于右键菜单，但实际使用内联编辑）
 * @param {string} blockId - 功能块ID
 * @param {string} currentDescription - 当前描述
 */
function editBlockDescription(blockId, currentDescription) {
    // 内联编辑已通过双击文本实现，此函数保留用于兼容
    console.log('[FunctionBlocks] editBlockDescription 已废弃，请使用双击文本进行内联编辑');
}

/**
 * 编辑功能块详细说明（保留用于兼容，但实际使用内联编辑）
 * @param {string} blockId - 功能块ID
 * @param {string} currentDetail - 当前详细说明
 */
function editBlockDetail(blockId, currentDetail) {
    // 内联编辑已通过双击文本实现，此函数保留用于兼容
    console.log('[FunctionBlocks] editBlockDetail 已废弃，请使用双击文本进行内联编辑');
}

/**
 * 显示功能块右键菜单
 * @param {number} x - 鼠标X坐标
 * @param {number} y - 鼠标Y坐标
 * @param {string} blockId - 功能块ID
 */
function showFunctionBlockContextMenu(x, y, blockId) {
    // 隐藏其他上下文菜单
    if (typeof window.hideContextMenu === 'function') {
        window.hideContextMenu();
    }

    // 移除可能存在的旧菜单
    const oldMenu = document.querySelector('.function-block-context-menu');
    if (oldMenu) {
        oldMenu.remove();
    }

    const menu = document.createElement('div');
    menu.className = 'context-menu function-block-context-menu'; // 添加特定类以便识别
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.style.zIndex = 2000; // 确保在最上层
    menu.style.position = 'fixed';

    const block = functionBlocks.find(b => b.id === blockId);
    if (!block) return;

    const items = [
        { label: block.isExpanded ? '折叠当前功能块' : '展开当前功能块', action: 'toggle_current', blockId: blockId },
        { label: '全部展开', action: 'expand_all' },
        { label: '全部折叠', action: 'collapse_all' },
        { label: '编辑标题', action: 'edit_description', blockId: blockId }
    ];
    
    // 只有在存在详细说明时才显示"编辑详细说明"菜单项
    const hasDetail = block.detail && block.detail.trim().length > 0;
    if (hasDetail) {
        items.push({ label: '编辑详细说明', action: 'edit_detail', blockId: blockId });
    }

    items.forEach(item => {
        const menuItem = document.createElement('div');
        menuItem.className = 'context-menu-item';
        menuItem.style.padding = '8px 12px';
        menuItem.style.cursor = 'pointer';
        menuItem.style.fontSize = '13px';
        menuItem.textContent = item.label;
        
        menuItem.onmouseover = () => { menuItem.style.backgroundColor = '#f3f4f6'; };
        menuItem.onmouseout = () => { menuItem.style.backgroundColor = 'transparent'; };

        menuItem.onclick = (e) => {
            e.stopPropagation();
            menu.remove(); // 关闭菜单

            switch (item.action) {
                case 'toggle_current':
                    toggleBlock(item.blockId);
                    break;
                case 'expand_all':
                    expandAllBlocks();
                    break;
                case 'collapse_all':
                    collapseAllBlocks();
                    break;
                case 'edit_description':
                    // 触发标题文本的内联编辑
                    const titleText = d3.select(`text[data-block-id="${item.blockId}"][data-edit-type="description"]`);
                    if (!titleText.empty()) {
                        titleText.dispatch('dblclick');
                    }
                    break;
                case 'edit_detail':
                    // 触发详细说明文本的内联编辑（现在始终存在，即使没有详细说明也有占位符）
                    const detailText = d3.select(`text[data-block-id="${item.blockId}"][data-edit-type="detail"]`);
                    if (!detailText.empty()) {
                        detailText.dispatch('dblclick');
                    }
                    break;
            }
        };
        menu.appendChild(menuItem);
    });

    document.body.appendChild(menu);
    
    // 点击其他地方关闭菜单
    const closeMenu = (e) => {
        if (!menu.contains(e.target)) {
            menu.remove();
            document.removeEventListener('click', closeMenu);
            document.removeEventListener('contextmenu', closeMenu);
        }
    };
    
    // 延迟一点绑定，防止当前点击触发
    setTimeout(() => {
        document.addEventListener('click', closeMenu);
        document.addEventListener('contextmenu', closeMenu); // 右键点击其他地方也关闭
    }, 100);
}

/**
 * 当工作流被修改时调用（自动关闭功能块）
 */
function onWorkflowModified() {
    if (functionBlocksEnabled) {
        console.log('[FunctionBlocks] 工作流已修改，自动关闭功能块功能');
        functionBlocksEnabled = false;
        clearFunctionBlocks();
        
        // 更新UI开关状态
        const toggle = document.getElementById('function-block-toggle');
        if (toggle) {
            toggle.checked = false;
        }
        
        // 重新绘制工作流
        if (typeof drawWorkflow === 'function') {
            drawWorkflow();
        }
    }
}

// 导出到全局
window.FunctionBlocks = {
    init: initFunctionBlocks,
    toggle: toggleFunctionBlocks,
    toggleBlock,
    expandAll: expandAllBlocks,
    collapseAll: collapseAllBlocks,
    updateDescription: updateBlockDescription,
    updateDetail: updateBlockDetail,
    editDescription: editBlockDescription,
    editDetail: editBlockDetail,
    showContextMenu: showFunctionBlockContextMenu,
    getBlockForNode, // 导出以便 drawLinks 可以调用
    shouldShowNode,
    onWorkflowModified,
    isEnabled: () => functionBlocksEnabled,
    getBlocks: () => functionBlocks,
    calculateBlockBounds
};

