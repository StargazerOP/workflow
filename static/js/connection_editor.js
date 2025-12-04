// 连接线编辑器 - 实现节点之间的连接交互
// 负责处理节点连接点的显示、拖拽创建连接和修改连接

// 全局变量
let connectionDragging = false;  // 是否正在拖拽连接线
let dragSourceNode = null;       // 拖拽起始节点
let dragSourcePoint = null;      // 拖拽起始连接点类型
let dragLine = null;             // 拖拽过程中的临时连接线
let activeConnectors = {};       // 当前活跃的连接点
let connectionTypeModal = null;  // 连接类型选择模态框

// 连接点类型定义
const CONNECTOR_TYPES = {
    OUTPUT: 'output',        // 普通输出
    INPUT: 'input',          // 普通输入
    TRUE_OUT: 'true-out',    // 条件节点的真值输出
    FALSE_OUT: 'false-out',  // 条件节点的假值输出
    BRANCH_OUT: 'branch-out',// 并行节点的分支输出
    BACK_OUT: 'back-out'     // 循环返回输出
};

// 初始化连接编辑器
function initConnectionEditor() {
    console.log("初始化连接编辑器...");

    // 确保SVG元素存在，如果不存在则等待d3加载完成
    if (!svg) {
        console.log("SVG元素不存在，等待d3加载完成...");
        if (!window.d3Loaded) {
            window.addEventListener('d3Loaded', function() {
                console.log("d3加载完成，重新初始化连接编辑器");
                initConnectionEditor();
            }, { once: true });
            return;
        }
        console.error("SVG元素不存在，无法初始化连接编辑器");
        return;
    }

    // 创建拖拽线元素
    createDragLine();
    
    // 创建连接类型选择模态框
    createConnectionTypeModal();
    
    // 绑定工作流画布事件
    bindCanvasEvents();
    
    console.log("连接编辑器初始化完成");
}

// 创建拖拽线元素
function createDragLine() {
    if (!svg) {
        console.error("SVG元素不存在，无法创建拖拽线");
        return;
    }
    
// 创建一个临时拖拽线，初始隐藏
    dragLine = svg.select('g.links').append('path')
        .attr('class', 'link drag-line')
        .style('stroke', '#CCCCCC')
        .style('stroke-width', '3px')
        .style('opacity', 0);
}

// 创建连接类型选择模态框
function createConnectionTypeModal() {
    // 创建模态框容器
    connectionTypeModal = document.createElement('div');
    connectionTypeModal.id = 'connection-type-modal';
    connectionTypeModal.className = 'modal hidden';
    
    // 创建模态框内容
    const modalContent = document.createElement('div');
    modalContent.className = 'modal-content';
    
    // 添加标题
    const modalTitle = document.createElement('h3');
    modalTitle.textContent = '选择连接类型';
    modalContent.appendChild(modalTitle);
    
    // 添加连接类型选项
    const typeOptions = [
        { id: 'next', name: '常规连接', description: '节点执行完成后的下一步' },
        { id: 'true_branch', name: '条件真值', description: '条件判断为真时执行的分支' },
        { id: 'false_branch', name: '条件假值', description: '条件判断为假时执行的分支' },
        { id: 'branch', name: '并行分支', description: '并行执行的任务分支' },
        { id: 'back', name: '循环返回', description: '循环执行时返回到循环节点' }
    ];
    
    const optionsContainer = document.createElement('div');
    optionsContainer.className = 'connection-options';
    
    typeOptions.forEach(option => {
        const optionBtn = document.createElement('button');
        optionBtn.className = 'connection-option';
        optionBtn.dataset.type = option.id;
        optionBtn.innerHTML = `<strong>${option.name}</strong><br><span>${option.description}</span>`;
        
        // 添加点击事件
        optionBtn.addEventListener('click', function() {
            completeConnection(this.dataset.type);
            hideConnectionTypeModal();
        });
        
        optionsContainer.appendChild(optionBtn);
    });
    
    modalContent.appendChild(optionsContainer);
    
    // 添加取消按钮
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'cancel-btn';
    cancelBtn.textContent = '取消';
    cancelBtn.addEventListener('click', function() {
        cancelConnection();
        hideConnectionTypeModal();
    });
    
    modalContent.appendChild(cancelBtn);
    connectionTypeModal.appendChild(modalContent);
    
    // 添加到页面
    document.body.appendChild(connectionTypeModal);
}

// 检查节点是否已有指定类型的连接
function hasExistingConnection(node, connectionType) {
    if (!node) return false;
    
    switch (connectionType) {
        case 'true_branch':
            return node.true_branch !== undefined && node.true_branch !== null;
        case 'false_branch':
            return node.false_branch !== undefined && node.false_branch !== null;
        case 'next':
            return node.next !== undefined && node.next !== null;
        case 'back':
            return node.back !== undefined && node.back !== null;
        default:
            return false;
    }
}

// 显示连接类型选择模态框
function showConnectionTypeModal(sourceNode, targetNode, x, y) {
    // 设置模态框位置
    connectionTypeModal.style.left = `${x}px`;
    connectionTypeModal.style.top = `${y}px`;
    
    // 保存当前拖拽信息
    connectionTypeModal.dataset.sourceNodeId = sourceNode.id;
    connectionTypeModal.dataset.targetNodeId = targetNode.id;
    
    // 获取预先存在的连接信息
    const hasTrueBranch = hasExistingConnection(sourceNode, 'true_branch');
    const hasFalseBranch = hasExistingConnection(sourceNode, 'false_branch');
    const hasBackConnection = hasExistingConnection(sourceNode, 'back');
    const hasBranches = sourceNode.branches && Array.isArray(sourceNode.branches) && sourceNode.branches.length > 0;
    
    // 根据节点类型启用/禁用特定选项
    const options = connectionTypeModal.querySelectorAll('.connection-option');
    options.forEach(option => {
        const type = option.dataset.type;
        
        // 设置所有选项默认为禁用状态
        option.disabled = true;
        
        // 根据源节点类型启用相应选项
        if (sourceNode.type === 'condition' && dragSourcePoint === CONNECTOR_TYPES.OUTPUT) {
            // 条件节点的输出连接可以是真分支或假分支
            // 但如果已经有真分支/假分支连接，则禁用相应选项
            if (type === 'true_branch') {
                option.disabled = hasTrueBranch;
            } else if (type === 'false_branch') {
                option.disabled = hasFalseBranch;
            }
        } else if (sourceNode.type === 'parallel' && dragSourcePoint === CONNECTOR_TYPES.OUTPUT) {
            // 并行节点的输出连接只能创建并行分支连接，不能创建常规连接
            if (type === 'branch') {
                option.disabled = false;
            } else if (type === 'next') {
                // 并行节点不允许创建常规连接
                option.disabled = true;
            }
        } else if (sourceNode.type === 'loop' && dragSourcePoint === CONNECTOR_TYPES.OUTPUT) {
            // 循环节点的输出连接可以是常规连接或循环返回
            if (type === 'next') {
                option.disabled = false;
            } else if (type === 'back') {
                option.disabled = hasBackConnection; // 如果已有循环返回连接则禁用
            }
        } else if (type === 'back') {
            const isRepeatTool = (node) => node.tool && node.tool.name === 'is.workflow.actions.repeat.each';
            
            // 新逻辑：如果源和目标都是“逐项重复”工具，则启用“循环返回”
            if (isRepeatTool(sourceNode) && isRepeatTool(targetNode)) {
                option.disabled = hasBackConnection;
            } else {
                // 其他节点创建的"循环返回"只在目标节点是循环类型时可用
                option.disabled = !(targetNode.type === 'loop');
            }
        } else if (type === 'next') {
            // 常规连接通常是可用的（除了上面排除的情况）
            option.disabled = false;
        }
        
        option.classList.toggle('disabled', option.disabled);
        
        // 为禁用的选项添加提示信息
        if (option.disabled) {
            if (type === 'true_branch' && hasTrueBranch) {
                option.title = '该节点已有真值分支连接';
            } else if (type === 'false_branch' && hasFalseBranch) {
                option.title = '该节点已有假值分支连接';
            } else if (type === 'back' && hasBackConnection) {
                option.title = '该节点已有循环返回连接';
            } else if (type === 'next' && sourceNode.type === 'parallel') {
                option.title = '并行节点不允许创建常规连接，只能创建分支连接';
            } else {
                option.title = '此连接类型不适用于当前节点';
            }
        } else {
            option.title = '';
        }
    });
    
    // 检查是否所有选项都被禁用，如果是，则显示提示
    const allDisabled = Array.from(options).every(option => option.disabled);
    
    if (allDisabled) {
        // 可以添加一个提示元素
        const modalContent = connectionTypeModal.querySelector('.modal-content');
        let warningMsg = modalContent.querySelector('.warning-message');
        
        if (!warningMsg) {
            warningMsg = document.createElement('div');
            warningMsg.className = 'warning-message';
            warningMsg.style.color = '#e74c3c';
            warningMsg.style.marginTop = '10px';
            warningMsg.style.textAlign = 'center';
            modalContent.appendChild(warningMsg);
        }
        
        if (sourceNode.type === 'condition') {
            let message = '';
            if (hasTrueBranch && hasFalseBranch) {
                message = '该条件节点已有真值和假值分支连接';
            } else if (hasTrueBranch) {
                message = '该条件节点已有真值分支连接';
            } else if (hasFalseBranch) {
                message = '该条件节点已有假值分支连接';
            } else {
                message = '没有可用的连接类型';
            }
            warningMsg.textContent = message;
        } else if (sourceNode.type === 'loop') {
            if (hasBackConnection) {
                warningMsg.textContent = '该循环节点已有循环返回连接';
            } else {
                warningMsg.textContent = '没有可用的连接类型';
            }
        } else if (sourceNode.type === 'parallel') {
            warningMsg.textContent = '没有可用的连接类型';
        } else {
            warningMsg.textContent = '没有可用的连接类型';
        }
    } else {
        // 移除可能存在的警告消息
        const warningMsg = connectionTypeModal.querySelector('.warning-message');
        if (warningMsg) {
            warningMsg.remove();
        }
    }
    
    // 显示模态框
    connectionTypeModal.classList.remove('hidden');

    // 添加外部点击和Esc键关闭的监听器
    // 使用命名函数以便移除
    document.addEventListener('click', handleClickOutsideModal);
    document.addEventListener('keydown', handleEscapeKeyModal);
}

function handleClickOutsideModal(event) {
    if (connectionTypeModal && !connectionTypeModal.classList.contains('hidden')) {
        const modalContent = connectionTypeModal.querySelector('.modal-content');
        if (modalContent && !modalContent.contains(event.target) && !event.target.closest('.connector')) {
            // 确保点击的不是打开模态框的连接点本身
            if (connectionTypeModal.contains(event.target)) return; // 如果点击在模态框内部，则不关闭
            
            console.log("Clicked outside connection type modal, closing.");
            cancelConnection();
            hideConnectionTypeModal();
        }
    }
}

function handleEscapeKeyModal(event) {
    if (connectionTypeModal && !connectionTypeModal.classList.contains('hidden') && event.key === 'Escape') {
        console.log("Escape key pressed, closing connection type modal.");
        cancelConnection();
        hideConnectionTypeModal();
    }
}

// 隐藏连接类型选择模态框
function hideConnectionTypeModal() {
    if (connectionTypeModal) {
        connectionTypeModal.classList.add('hidden');
    }
    // 移除监听器
    document.removeEventListener('click', handleClickOutsideModal);
    document.removeEventListener('keydown', handleEscapeKeyModal);
}

// 绑定画布事件
function bindCanvasEvents() {
    // 监听画布的鼠标移动事件（用于更新拖拽线）
    svg.on('mousemove', function(event) {
        if (connectionDragging) {
            // 更新拖拽线的位置
            const mouse = d3.pointer(event);
            updateDragLine(mouse[0], mouse[1]);
        }
    });
    
    // 监听画布的鼠标抬起事件（用于取消拖拽）
    svg.on('mouseup', function() {
        if (connectionDragging) {
            // 没有连接到有效目标，取消拖拽
            cancelConnection();
        }
    });
}

// 显示节点的连接点
function showNodeConnectors(node) {
    if (!nodeGroup || !node) return;
    
    // 获取节点元素
    const nodeElement = nodeGroup.select(`#node-${node.id}`);
    if (nodeElement.empty()) return;
    
    // 创建连接点组
    const connectorGroup = nodeElement.append('g')
        .attr('class', 'connectors');
    
    // 记录激活的连接点
    activeConnectors[node.id] = connectorGroup;
    
    // 如果是条件节点，添加真假分支状态的数据属性
    if (node.type === 'condition') {
        const hasTrueBranch = hasExistingConnection(node, 'true_branch');
        const hasFalseBranch = hasExistingConnection(node, 'false_branch');
        
        nodeElement
            .attr('data-has-true-branch', hasTrueBranch ? 'true' : 'false')
            .attr('data-has-false-branch', hasFalseBranch ? 'true' : 'false');
        
        // 添加状态标记，以便用户知道连接状态
        if (hasTrueBranch || hasFalseBranch) {
            // 如果节点已经有状态标记，先移除
            nodeElement.selectAll('.branch-status').remove();
            
            // 添加状态文本
            let statusText = '';
            if (hasTrueBranch && hasFalseBranch) {
                statusText = '已连接: 真/假分支';
            } else if (hasTrueBranch) {
                statusText = '已连接: 真分支';
            } else if (hasFalseBranch) {
                statusText = '已连接: 假分支';
            }
            
            // 添加状态提示（作为悬停标题）
            nodeElement.attr('title', statusText);
        } else {
            nodeElement.attr('title', '');
        }
    }
    // 如果是循环节点，添加是否有循环返回的数据属性
    else if (node.type === 'loop') {
        const hasBackConnection = hasExistingConnection(node, 'back');
        nodeElement.attr('data-has-back-connection', hasBackConnection ? 'true' : 'false');
        
        // 添加状态提示
        if (hasBackConnection) {
            nodeElement.attr('title', '已有循环返回连接');
        } else {
            nodeElement.attr('title', '');
        }
    }
    // 如果是并行节点，添加是否有分支连接的数据属性
    else if (node.type === 'parallel') {
        // 检查是否有分支连接
        const hasBranches = node.branches && Array.isArray(node.branches) && node.branches.length > 0;
        nodeElement.attr('data-has-branches', hasBranches ? 'true' : 'false');
        
        // 添加状态提示
        if (hasBranches) {
            nodeElement.attr('title', `已有${node.branches.length}个并行分支连接`);
        } else {
            nodeElement.attr('title', '');
        }
    }
    
    // 根据节点类型添加不同的连接点
    switch (node.type) {
        case 'start':
            // 开始节点只有输出
            addOutputConnector(connectorGroup, node);
            break;
            
        case 'end':
            // 结束节点只有输入
            addInputConnector(connectorGroup, node);
            break;
            
        case 'condition':
            // 条件节点只有输入和输出（不再有单独的真/假连接点）
            addInputConnector(connectorGroup, node);
            addOutputConnector(connectorGroup, node);
            break;
            
        case 'parallel':
            // 并行节点只保留输入和输出连接点（移除顶部的分支连接点）
            addInputConnector(connectorGroup, node);
            addOutputConnector(connectorGroup, node);
            break;
            
        case 'loop':
            // 循环节点只保留输入和输出连接点（移除单独的循环返回连接点）
            addInputConnector(connectorGroup, node);
            addOutputConnector(connectorGroup, node);
            break;
            
        default:
            // 默认节点有输入和输出
            addInputConnector(connectorGroup, node);
            addOutputConnector(connectorGroup, node);
    }
}

// 隐藏节点的连接点
function hideNodeConnectors(node) {
    if (!node || !activeConnectors[node.id]) return;
    
    // 移除连接点组
    activeConnectors[node.id].remove();
    delete activeConnectors[node.id];
}

// 添加输入连接点
function addInputConnector(group, node) {
    // 计算连接点位置
    let cx = 0; // 默认位置：节点左侧中心
    const cy = node.height / 2;

    
    // 创建连接点
    const connector = group.append('circle')
        .attr('class', 'connector input-connector')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', 6)
        .attr('data-type', CONNECTOR_TYPES.INPUT)
        .attr('data-node-id', node.id);
    
    // 添加连接点事件
    connector.on('mouseenter', function() {
            d3.select(this).classed('connector-hover', true);
        })
        .on('mouseleave', function() {
            d3.select(this).classed('connector-hover', false);
        })
        .on('mouseup', function() {
            if (connectionDragging) {
                // 如果正在拖拽连接，这里是目标节点
                const targetNode = nodeMap[node.id];
                handleConnectionDrop(targetNode, CONNECTOR_TYPES.INPUT);
            }
        });
}

// 添加输出连接点
function addOutputConnector(group, node) {
    // 计算连接点位置
    let cx = node.width; // 默认位置：节点右侧中心
    const cy = node.height / 2;
    

    
    // 创建连接点
    const connector = group.append('circle')
        .attr('class', 'connector output-connector')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', 6)
        .attr('data-type', CONNECTOR_TYPES.OUTPUT)
        .attr('data-node-id', node.id);
    
    // 添加连接点事件
    connector.on('mouseenter', function() {
            d3.select(this).classed('connector-hover', true);
        })
        .on('mouseleave', function() {
            d3.select(this).classed('connector-hover', false);
        })
        .on('mousedown', function(event) {
            // 开始拖拽连接
            event.stopPropagation(); // 阻止事件冒泡
            startConnectionDrag(node, CONNECTOR_TYPES.OUTPUT, event);
        });
}

// 开始连接拖拽
function startConnectionDrag(sourceNode, connectorType, event) {
    // 设置拖拽状态
    connectionDragging = true;
    dragSourceNode = sourceNode;
    dragSourcePoint = connectorType;
    
    // 显示所有节点的输入连接点
    Object.values(nodeMap).forEach(node => {
        // 不显示源节点的连接点（防止自连接）
        if (node.id !== sourceNode.id) {
            showNodeConnectors(node);
        }
    });
    
    // 计算拖拽起始位置
    let startX, startY;
    
    // 根据连接点类型确定起始位置
    if (connectorType === CONNECTOR_TYPES.OUTPUT) {
        startX = sourceNode.x + sourceNode.width; // 统一从节点右侧中心开始
        startY = sourceNode.y + sourceNode.height / 2;
    }
    
    // 获取鼠标当前位置
    const mouse = d3.pointer(event, svg.node());
    
// 不显示拖拽线
    dragLine
        .style('opacity', 0)
        .attr('d', `M${startX},${startY} L${mouse[0]},${mouse[1]}`);
    
    // 阻止事件冒泡和默认行为
    event.stopPropagation();
    event.preventDefault();
}

// 更新拖拽线
function updateDragLine(mouseX, mouseY) {
    if (!connectionDragging || !dragSourceNode || !svg || !dragLine) {
        console.warn('无法更新拖拽线：缺少必要对象', { connectionDragging, dragSourceNode, svg, dragLine });
        return;
    }
    
    // 计算拖拽线起始位置
    let startX, startY;
    
    // 根据连接点类型确定起始位置
    if (dragSourcePoint === CONNECTOR_TYPES.OUTPUT) {
        startX = dragSourceNode.x + dragSourceNode.width; // 统一从节点右侧中心开始
        startY = dragSourceNode.y + dragSourceNode.height / 2;
    }
    
    // 修正鼠标坐标，考虑 SVG 和 zoomGroup 的变换
    const svgNode = svg.node();
    const point = svgNode.createSVGPoint();
    point.x = mouseX;
    point.y = mouseY;
    
    // 获取 zoomGroup 的当前变换
    const zoomTransform = d3.zoomTransform(svgNode);
    const svgPoint = point.matrixTransform(svgNode.getScreenCTM().inverse());
    
    // 应用 zoomGroup 的逆变换
    const transformedPoint = {
        x: (svgPoint.x - zoomTransform.x) / zoomTransform.k,
        y: (svgPoint.y - zoomTransform.y) / zoomTransform.k
    };
    
    // 更新拖拽线路径
    dragLine.attr('d', `M${startX},${startY} L${transformedPoint.x},${transformedPoint.y}`);
}

// 处理连接放置
function handleConnectionDrop(targetNode, targetType) {
    if (!connectionDragging || !dragSourceNode) return;
    
    // 检查是否可以创建连接
    if (isValidConnection(dragSourceNode, targetNode, dragSourcePoint, targetType)) {
        // 获取鼠标位置，用于显示连接类型选择模态框
        const svgRect = svg.node().getBoundingClientRect();
        const x = (event.clientX - svgRect.left);
        const y = (event.clientY - svgRect.top);
        
        // 显示连接类型选择模态框
        showConnectionTypeModal(dragSourceNode, targetNode, x, y);
    } else {
        // 连接无效，取消拖拽
        cancelConnection();
    }
}

// 检查连接是否有效
function isValidConnection(sourceNode, targetNode, sourceType, targetType) {
    // 不允许连接到自己
    if (sourceNode.id === targetNode.id) {
        return false;
    }
    
    // 只允许从输出连接到输入
    if (targetType !== CONNECTOR_TYPES.INPUT) {
        return false;
    }
    
    // 不允许结束节点有输出连接
    if (sourceNode.type === 'end') {
        return false;
    }
    
    // 不允许开始节点有输入连接
    if (targetNode.type === 'start') {
        return false;
    }
    
    // 检查循环返回连接：目标必须是循环节点
    if (sourceType === CONNECTOR_TYPES.BACK_OUT && targetNode.type !== 'loop') {
        return false;
    }
    
    // 所有检查通过，连接有效
    return true;
}

// 完成连接创建
function completeConnection(connectionType) {
    // 设置创建连接标志，告知工作流保持节点位置
    if (typeof window.setCreatingConnectionFlag === 'function') {
        window.setCreatingConnectionFlag(true);
    }
    
    // 保存当前的缩放状态
    let savedTransform = null;
    if (svg && !svg.empty()) {
        try {
            savedTransform = d3.zoomTransform(svg.node());
            console.log("保存了缩放状态:", savedTransform);
        } catch (e) {
            console.warn("保存缩放状态失败:", e);
        }
    }
    
    // 获取源节点和目标节点ID
    const sourceNodeId = connectionTypeModal.dataset.sourceNodeId;
    const targetNodeId = connectionTypeModal.dataset.targetNodeId;
    
    if (!sourceNodeId || !targetNodeId) {
        console.error("缺少源节点或目标节点ID");
        cancelConnection();
        return;
    }
    
    // 获取源节点和目标节点
    const sourceNode = nodeMap[sourceNodeId];
    const targetNode = nodeMap[targetNodeId];
    
    if (!sourceNode || !targetNode) {
        console.error("无法找到源节点或目标节点");
        cancelConnection();
        return;
    }
    
    // 根据连接类型更新节点连接关系
    updateNodeConnection(sourceNode, targetNode, connectionType);
    
    // 重新构建节点图以更新关系
    buildNodeMap();
    
    // 重新计算节点布局
    calculateLayout();
    
    // 重新绘制工作流
    drawWorkflow();
    
    // 恢复之前的缩放状态
    if (savedTransform && svg && !svg.empty()) {
        try {
            const zoom = d3.zoom()
                .scaleExtent([0.1, 3])
                .on('zoom', function(event) {
                    zoomGroup.attr('transform', event.transform);
                })
                .filter(event => {
                    return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown');
                });
            
            svg.call(zoom);
            svg.call(zoom.transform, savedTransform);
            console.log("恢复了缩放状态");
        } catch (e) {
            console.warn("恢复缩放状态失败:", e);
        }
    }
    
    // 清理拖拽状态
    resetDragState();
    
    // 重置创建连接标志
    if (typeof window.setCreatingConnectionFlag === 'function') {
        window.setCreatingConnectionFlag(false);
    }
    
    // 记录历史：将一次连接创建作为独立撤销步骤
    if (window.HistoryManager) {
        window.HistoryManager.push();
    }

    console.log(`完成从 ${sourceNodeId} 到 ${targetNodeId} 的连接创建，连接类型: ${connectionType}`);
}

// 更新节点连接关系 (修正版：只更新 workflowData)
function updateNodeConnection(sourceNode, targetNode, connectionType) {
    // 获取源节点在 workflowData 中的数据引用
    const sourceData = workflowData.nodes[sourceNode.id];
    
    // 检查源数据是否存在
    if (!sourceData) {
        console.error(`严重错误：在 workflowData 中找不到节点 ${sourceNode.id}！`);
        return;
    }

    // 根据连接类型更新 workflowData
    switch (connectionType) {
        case 'next':
            sourceData.next = targetNode.id;
            break;
            
        case 'true_branch':
            if (sourceNode.type === 'condition') {
                sourceData.true_branch = targetNode.id;
            } else {
                console.error("只有条件节点才能有真值分支");
                return;
            }
            break;
            
        case 'false_branch':
            if (sourceNode.type === 'condition') {
                sourceData.false_branch = targetNode.id;
            } else {
                console.error("只有条件节点才能有假值分支");
                return;
            }
            break;
            
        case 'branch':
            if (sourceNode.type !== 'parallel') {
                console.error("只有并行节点才能有分支");
                return;
            }
            if (!sourceData.branches) {
                sourceData.branches = [];
            }
            if (!sourceData.branches.includes(targetNode.id)) {
                sourceData.branches.push(targetNode.id);
            } else {
                console.warn(`分支已存在，跳过添加: ${sourceNode.id} -> ${targetNode.id}`);
            }
            break;
            
        case 'back':
            sourceData.back = targetNode.id;
            break;
            
        default:
            console.error(`未知的连接类型: ${connectionType}`);
            return; // 未知类型则直接返回
    }
    
    // **调试日志**：打印更新后的节点数据和整个工作流数据
    console.log(`已更新 workflowData: ${sourceNode.id} -> ${connectionType} -> ${targetNode.id}`);
    console.log('更新后的源节点数据:', JSON.parse(JSON.stringify(sourceData)));
    console.log('当前 workflowData:', JSON.parse(JSON.stringify(workflowData)));
}

// 取消连接
function cancelConnection() {
    resetDragState();
}

// 重置拖拽状态
function resetDragState() {
    // 隐藏拖拽线
    if (dragLine) {
        dragLine.style('opacity', 0);
    }
    
    // 隐藏所有节点的连接点
    Object.keys(activeConnectors).forEach(nodeId => {
        hideNodeConnectors(nodeMap[nodeId]);
    });
    
    // 重置拖拽状态变量
    connectionDragging = false;
    dragSourceNode = null;
    dragSourcePoint = null;
}

// 添加/删除节点连接点的悬停事件
function setupNodeConnectorEvents() {
    // 为所有节点添加悬停事件
    nodeGroup.selectAll('.node')
        .on('mouseenter.connectors', function(event, d) {
            // 如果没有在拖拽连接，则显示当前节点的连接点
            if (!connectionDragging) {
                showNodeConnectors(d);
            }
        })
        .on('mouseleave.connectors', function(event, d) {
            // 如果没有在拖拽连接，则隐藏当前节点的连接点
            if (!connectionDragging) {
                hideNodeConnectors(d);
            }
        });
}

// 删除连接
function deleteConnection(sourceNodeId, targetNodeId, connectionType) {
    console.log(`开始删除连接: ${sourceNodeId} -> ${targetNodeId} (类型: ${connectionType})`);
    
    // 设置删除连接标志，告知工作流保持节点位置
    if (typeof window.setDeletingConnectionFlag === 'function') {
        window.setDeletingConnectionFlag(true);
    }
    
    // 保存当前的缩放状态
    let savedTransform = null;
    if (svg && !svg.empty()) {
        try {
            savedTransform = d3.zoomTransform(svg.node());
            console.log("保存了缩放状态:", savedTransform);
        } catch (e) {
            console.warn("保存缩放状态失败:", e);
        }
    }
    
    try {
        // 获取源节点
        const sourceNode = nodeMap[sourceNodeId];
        const sourceData = workflowData.nodes[sourceNodeId];
        
        if (!sourceNode || !sourceData) {
            console.error(`无法找到源节点: ${sourceNodeId}`);
            return;
        }
        
        // 根据连接类型删除相应的连接
        switch (connectionType) {
            case 'next':
                if (sourceData.next === targetNodeId) {
                    console.log(`删除常规连接: ${sourceNodeId}.next = ${targetNodeId}`);
                    delete sourceData.next;
                    delete sourceNode.next;
                }
                break;
                
            case 'true':
            case 'true_branch':
                if (sourceData.true_branch === targetNodeId) {
                    console.log(`删除真值分支: ${sourceNodeId}.true_branch = ${targetNodeId}`);
                    delete sourceData.true_branch;
                    delete sourceNode.true_branch;
                }
                break;
                
            case 'false':
            case 'false_branch':
                if (sourceData.false_branch === targetNodeId) {
                    console.log(`删除假值分支: ${sourceNodeId}.false_branch = ${targetNodeId}`);
                    delete sourceData.false_branch;
                    delete sourceNode.false_branch;
                }
                break;
                
            case 'parallel':
            case 'branch':
                if (sourceData.branches && Array.isArray(sourceData.branches)) {
                    const index = sourceData.branches.indexOf(targetNodeId);
                    if (index !== -1) {
                        console.log(`删除并行分支: ${sourceNodeId}.branches[${index}] = ${targetNodeId}`);
                        sourceData.branches.splice(index, 1);
                        if (sourceNode.branches && Array.isArray(sourceNode.branches)) {
                            sourceNode.branches.splice(index, 1);
                        }
                    }
                }
                break;
                
            case 'back':
                if (sourceData.back === targetNodeId) {
                    console.log(`删除循环返回: ${sourceNodeId}.back = ${targetNodeId}`);
                    delete sourceData.back;
                    delete sourceNode.back;
                }
                break;
                
            default:
                console.error(`未知的连接类型: ${connectionType}`);
                break;
        }
        
        // 重新构建节点图以更新关系
        buildNodeMap();
        
        // 重新计算节点布局
        calculateLayout();
        
        // 重新绘制工作流
        drawWorkflow();
        
        // 恢复之前的缩放状态
        if (savedTransform && svg && !svg.empty()) {
            try {
                const zoom = d3.zoom()
                    .scaleExtent([0.1, 3])
                    .on('zoom', function(event) {
                        zoomGroup.attr('transform', event.transform);
                    })
                    .filter(event => {
                        return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown');
                    });
                
                svg.call(zoom);
                svg.call(zoom.transform, savedTransform);
                console.log("恢复了缩放状态");
            } catch (e) {
                console.warn("恢复缩放状态失败:", e);
            }
        }
        
        console.log(`连接已删除: ${sourceNodeId} -> ${targetNodeId} (类型: ${connectionType})`);

        // 记录历史：将一次连接删除作为独立撤销步骤
        if (window.HistoryManager) {
            window.HistoryManager.push();
        }
    } catch (error) {
        console.error('删除连接时出错:', error);
    } finally {
        // 重置删除连接标志
        if (typeof window.setDeletingConnectionFlag === 'function') {
            window.setDeletingConnectionFlag(false);
        }
        
        // 隐藏上下文菜单
        hideContextMenu();
    }
}

// 初始化连接线右键菜单
function setupLinkContextMenu() {
    if (!linkGroup) return;
    
    // 为连接线添加右键菜单事件
    linkGroup.selectAll('.link')
        .on('contextmenu', function(event, d) {
            // 阻止默认右键菜单
            event.preventDefault();
            event.stopPropagation();
            
            // 高亮当前连接线
            d3.selectAll('.link').classed('link-selected', false);
            d3.select(this).classed('link-selected', true);
            
            // 获取连接信息
            const sourceId = d.source.id;
            const targetId = d.target.id;
            const connectionType = d.type;
            
            console.log(`捕获右键点击：从 ${sourceId} 到 ${targetId} 的 ${connectionType} 连接`);
            
            // 显示上下文菜单
            showLinkContextMenu(event.clientX, event.clientY, sourceId, targetId, connectionType);
        });
        
    // 为画布添加右键菜单事件来隐藏上下文菜单
    svg.on('contextmenu', function(event) {
        // 如果点击的不是连接线，则隐藏菜单
        if (!event.target.classList.contains('link')) {
            hideContextMenu();
        }
    });
}

// 显示连接线上下文菜单
function showLinkContextMenu(x, y, sourceId, targetId, connectionType) {
    // 移除现有菜单
    hideContextMenu(); // 调用全局 hideContextMenu
    
    console.log(`显示菜单：位置(${x}, ${y})，连接: ${sourceId} -> ${targetId}, 类型: ${connectionType}`);
    
    // 创建上下文菜单
    const menu = d3.select('body').append('div')
        .attr('id', 'link-context-menu')
        .attr('class', 'context-menu')
        .style('left', `${x}px`)
        .style('top', `${y}px`);
    
    // 添加菜单项
    menu.append('div')
        .attr('class', 'menu-item menu-title')
        .text(`从 ${sourceId} 到 ${targetId} 的连接`)
        .style('font-weight', 'bold')
        .style('pointer-events', 'none');
    
    menu.append('div')
        .attr('class', 'menu-item menu-delete')
        .text('删除连接')
        .on('click', function() {
            console.log(`删除连接: ${sourceId} -> ${targetId} (${connectionType})`);
            deleteConnection(sourceId, targetId, connectionType);
            hideContextMenu(); // 调用全局 hideContextMenu
        });
    
    // 添加全局一次性点击监听器来关闭菜单 (使用 window.addEventListener 和 setTimeout)
    setTimeout(() => {
        window.addEventListener('click', closeLinkMenuOnClickOutside);
    }, 100);

    function closeLinkMenuOnClickOutside(e) {
        // 检查点击是否在 #link-context-menu 外部
        const linkMenu = document.getElementById('link-context-menu');
        if (linkMenu && !e.target.closest('#link-context-menu')) {
            hideContextMenu(); // 调用全局 hideContextMenu
        }
        // 无论如何，一旦菜单意图关闭（无论是由此监听器还是其他方式），都应移除此监听器
        if (!linkMenu || (linkMenu && !e.target.closest('#link-context-menu'))) {
            window.removeEventListener('click', closeLinkMenuOnClickOutside);
        }
    }
}

// CSS样式
function addConnectionEditorStyles() {
    // 创建样式元素
    const style = document.createElement('style');
    style.textContent = `
        /* 连接点样式 */
        .connector {
            fill: var(--node-default-bg); /* #FCFCFD - Dify的工作流区块背景色 */
            stroke: var(--node-stroke); /* #FFFFFF - Dify的工作流区块边框色 */
            stroke-width: 2px;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        
        .connector-hover, .connector:hover {
            fill: var(--color-accent); /* #2970FF - Dify的高亮颜色 */
            stroke: var(--color-accent);
            r: 8;
            filter: drop-shadow(0 0 5px var(--color-accent-glow));
        }
        
        .input-connector {
            fill: var(--color-primary); /* #2970FF - 输入连接点颜色 */
        }
        
        .output-connector {
            fill: var(--color-primary); /* #2970FF - 输出连接点颜色 */
        }
        
        /* 条件节点的已连接提示 */
        .condition-node .output-connector {
            position: relative;
        }
        
        /* 真分支连接提示 - 绿色 */
        .condition-node[data-has-true-branch="true"] .output-connector {
            fill: var(--link-true); /* #22c55e - Dify的成功颜色 */
            stroke: var(--border-state-success-solid); /* #22c55e */
            stroke-width: 2px;
        }
        
        /* 假分支连接提示 - 红色 */
        .condition-node[data-has-false-branch="true"] .output-connector {
            fill: var(--link-false); /* #ef4444 - Dify的失败颜色 */
            stroke: var(--border-state-destructive-solid); /* #ef4444 */
            stroke-width: 2px;
        }
        
        /* 同时有真假分支 - 双色渐变 */
        .condition-node[data-has-true-branch="true"][data-has-false-branch="true"] .output-connector {
            fill: url(#dual-color-gradient);
            stroke: var(--color-accent); /* #2970FF */
            stroke-width: 2px;
        }
        
        /* 循环节点的返回连接提示 - 紫色 */
        [data-has-back-connection="true"] .output-connector {
            fill: var(--link-loop); /* #8b5cf6 */
            stroke: var(--link-loop);
            stroke-width: 2px;
        }
        
        /* 并行节点的分支连接提示 - 蓝色 */
        [data-has-branches="true"] .output-connector {
            fill: var(--link-parallel); /* #2970FF */
            stroke: var(--color-primary-dark); /* #155aef */
            stroke-width: 2px;
        }
        
        .true-connector {
            fill: var(--link-true); /* #22c55e */
        }
        
        .false-connector {
            fill: var(--link-false); /* #ef4444 */
        }
        
        .branch-connector {
            fill: var(--link-parallel); /* #2970FF */
        }
        
        .back-connector {
            fill: var(--link-loop); /* #8b5cf6 */
        }
        
        /* 连接类型选择模态框 */
        .modal {
            position: absolute;
            z-index: 1000;
            background: #FCFCFD; /* Dify的工作流区块背景色 */
            border-radius: 8px;
            box-shadow: var(--panel-shadow); /* Dify的阴影-10 */
            padding: 15px;
            min-width: 300px;
            border: 1px solid var(--node-stroke); /* #FFFFFF */
        }
        
        .modal h3 {
            margin-top: 0;
            margin-bottom: 15px;
            color: var(--text-primary);
            border-bottom: 1px solid rgba(133, 133, 173, 0.15); /* Dify的网点颜色 */
            padding-bottom: 8px;
            font-size: 14px;
            font-weight: 600;
            text-transform: uppercase;
        }
        
        .connection-options {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-bottom: 15px;
        }
        
        .connection-option {
            text-align: left;
            padding: 8px 12px;
            border: 1px solid rgba(133, 133, 173, 0.2);
            border-radius: 4px;
            background: rgba(252, 252, 253, 0.9); /* Dify的工作流区块透明背景色 */
            color: var(--text-primary);
            cursor: pointer;
            transition: all 0.2s ease;
        }
        
        .connection-option:hover {
            background: var(--node-default-bg);
            border-color: var(--color-accent);
        }
        
        .connection-option.disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        
        .connection-option span {
            font-size: 12px;
            color: var(--text-secondary);
        }
        
        .cancel-btn {
            background: var(--border-state-destructive-solid); /* #ef4444 */
            color: white;
            border: none;
            padding: 8px 15px;
            border-radius: 4px;
            cursor: pointer;
            transition: all 0.2s ease;
        }
        
        .cancel-btn:hover {
            background: #dc2626; /* 较深的红色 */
        }
        
        /* 上下文菜单 */
        .context-menu {
            position: fixed;
            z-index: 1000;
            background: #FCFCFD; /* Dify的工作流区块背景色 */
            border-radius: 8px;
            box-shadow: var(--panel-shadow);
            min-width: 200px;
            border: 1px solid var(--node-stroke);
            overflow: hidden;
        }
        
        .menu-item {
            padding: 10px 15px;
            cursor: pointer;
            transition: background 0.2s;
            border-bottom: 1px solid rgba(133, 133, 173, 0.15);
            color: var(--text-primary);
        }
        
        .menu-item:last-child {
            border-bottom: none;
        }
        
        .menu-title {
            background: rgba(252, 252, 253, 0.9); /* Dify的工作流区块透明背景色 */
            color: var(--text-primary);
            font-size: 13px;
            font-weight: 600;
        }
        
        .menu-delete {
            color: var(--border-state-destructive-solid); /* #ef4444 */
        }
        
        .menu-delete:hover {
            background: var(--node-default-bg);
        }
        
        .menu-item:hover {
            background: var(--node-default-bg);
        }
        
        /* 选中的连接线 */
        .link-selected {
            stroke-width: 3px !important;
            stroke: var(--color-accent) !important;
            filter: drop-shadow(0 0 5px var(--color-accent-glow));
        }
        
        /* 拖拽线样式 */
        .drag-line {
            stroke-width: 2px;
            pointer-events: none;
            stroke: var(--color-accent);
            stroke-dasharray: 5, 5;
        }
    `;
    
    // 将样式添加到页面头部
    document.head.appendChild(style);
    
    // 添加双色渐变定义，用于同时有真假分支的连接点
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.style.width = "0";
    svg.style.height = "0";
    svg.style.position = "absolute";
    
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    
    // 创建线性渐变
    const gradient = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
    gradient.setAttribute("id", "dual-color-gradient");
    gradient.setAttribute("x1", "0%");
    gradient.setAttribute("y1", "0%");
    gradient.setAttribute("x2", "0%");
    gradient.setAttribute("y2", "100%");
    
    // 渐变起点颜色（假分支红色）
    const stop1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
    stop1.setAttribute("offset", "0%");
    stop1.setAttribute("stop-color", "var(--link-false)"); /* #ef4444 */
    
    // 渐变终点颜色（真分支绿色）
    const stop2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
    stop2.setAttribute("offset", "100%");
    stop2.setAttribute("stop-color", "var(--link-true)"); /* #22c55e */
    
    gradient.appendChild(stop1);
    gradient.appendChild(stop2);
    defs.appendChild(gradient);
    svg.appendChild(defs);
    
    document.body.appendChild(svg);
}

// 初始化函数
function initNodeConnectionEditor() {
    // 添加样式
    addConnectionEditorStyles();
    
    // 初始化连接编辑器
    initConnectionEditor();
    
    // 设置节点连接点事件
    setupNodeConnectorEvents();
    
    // 设置连接线右键菜单
    setupLinkContextMenu();
    
    // 覆盖原来的drawWorkflow函数，在绘制完成后重新绑定事件
    const originalDrawWorkflow = window.drawWorkflow;
    if (originalDrawWorkflow) {
        window.drawWorkflow = function() {
            // 保存原始的zoom和事件
            const oldSvg = svg;
            let savedZoom = null;
            let savedTransform = null;
            
            if (oldSvg && !oldSvg.empty()) {
                try {
                    // 尝试获取当前的zoom行为
                    savedZoom = d3.zoom(oldSvg.node());
                    // 获取当前的变换
                    savedTransform = d3.zoomTransform(oldSvg.node());
                    console.log("保存了当前的zoom状态");
                } catch (e) {
                    console.warn("保存zoom状态失败:", e);
                }
            }
            
            // 调用原始的drawWorkflow函数
            originalDrawWorkflow.apply(this, arguments);
            
            // 图形绘制完成后，重新绑定事件
            setupNodeConnectorEvents();
            setupLinkContextMenu();
            
            // 如果有保存的zoom和transform，恢复它们
            if (savedTransform && svg && !svg.empty()) {
                try {
                    // 创建新的zoom行为
                    const zoom = d3.zoom()
                        .scaleExtent([0.1, 3])
                        .on('zoom', function(event) {
                            zoomGroup.attr('transform', event.transform);
                        })
                        .filter(event => {
                            return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown');
                        });
                    
                    // 应用缩放行为到SVG元素
                    svg.call(zoom);
                    
                    // 恢复之前的变换
                    svg.call(zoom.transform, savedTransform);
                    
                    console.log("恢复了zoom状态");
                } catch (e) {
                    console.warn("恢复zoom状态失败:", e);
                }
            }
        };
    }
    
    console.log("节点连接编辑器初始化完成");
}

// 导出初始化函数
window.initNodeConnectionEditor = initNodeConnectionEditor;
