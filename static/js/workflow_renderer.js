function drawWorkflow() {
    try {
        console.log("开始绘制工作流");
        
        // 获取SVG元素
        svg = d3.select('#workflow-canvas');
        if (svg.empty()) {
            console.error("找不到SVG元素 #workflow-canvas");
            return;
        }
        
        // 清空现有内容
        svg.selectAll('*').remove();
        
        // 计算SVG画布尺寸
        const containerWidth = document.getElementById('workflow-container').clientWidth;
        const containerHeight = document.getElementById('workflow-container').clientHeight;
        svg.attr('width', containerWidth)
           .attr('height', containerHeight);
        
        // 创建缩放组
        zoomGroup = svg.append('g');
        
        // 创建节点组、连接线组和其他组
        // **重要**：调整添加顺序以控制渲染层级。先添加的在下层。
        linkGroup = zoomGroup.append('g').attr('class', 'links'); // 先添加连接线组，使其位于底层
        const functionBlockGroup = zoomGroup.append('g').attr('class', 'function-blocks'); // 功能块组（在节点背后）
        const stickyNoteGroup = zoomGroup.append('g').attr('class', 'sticky-notes');
        nodeGroup = zoomGroup.append('g').attr('class', 'nodes'); // 后添加节点组，使其位于上层
        const sharedDescGroup = zoomGroup.append('g').attr('class', 'shared-descriptions');
        
        // 绘图函数的调用顺序保持不变，因为 drawLinks 依赖于 drawNodes 计算出的节点位置
        // 先绘制节点（更新高度）
        drawNodes(stickyNoteGroup, sharedDescGroup);
        
        // 绘制功能块（在节点背后）
        drawFunctionBlocks(functionBlockGroup);
        
        // 再绘制连接线（使用更新后的高度）
        drawLinks();
        
        // 设置初始缩放位置
        const maxLevel = Math.max(...Object.values(nodeMap).map(node => node.level));
        const contentWidth = (maxLevel + 1) * LEVEL_WIDTH + 200;
        
        // 自适应缩放
        const scale = Math.min(containerWidth / contentWidth, 1);
        const translateX = 20;
        const translateY = containerHeight / 2 - containerHeight * scale / 2;
        
        // 应用变换
        zoomGroup.attr('transform', `translate(${translateX}, ${translateY}) scale(${scale})`);
        
        // 添加缩放和平移行为
        const zoom = d3.zoom()
            .scaleExtent([0.1, 3])
            .on('zoom', function(event) {
                zoomGroup.attr('transform', event.transform);
            })
            .filter(event => {
                return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown');
            });
        
        svg.call(zoom);
        svg.call(zoom.transform, d3.zoomIdentity.translate(translateX, translateY).scale(scale));

        // Add event listener for prediction switch if not already added
        const predictionSwitch = document.getElementById('prediction-switch');
        if (predictionSwitch && !predictionSwitch.dataset.listenerAdded) {
            predictionSwitch.addEventListener('change', () => {
                // A full redraw is the simplest way to ensure consistency
                drawWorkflow();
            });
            predictionSwitch.dataset.listenerAdded = 'true';
        }

        // 尝试恢复预测节点显示
        if (window.refreshPredictions) {
            window.refreshPredictions();
        }

    } catch (error) {
        console.error("绘制工作流时出错:", error);
    }
}

function getLinkDomId(sourceId, targetId, type) {
    const safeType = String(type || 'next').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `link-${sourceId}-${targetId}-${safeType}`;
}

// 绘制连接线
function drawLinks() {
    // 收集所有连接关系
    const links = [];
    // 用于检测重复连接的映射
    const linkMap = new Map();
    
    Object.values(nodeMap).forEach(node => {
        if (!node.children || node.children.length === 0) {
            return; // 跳过没有子节点的节点
        }
        
        node.children.forEach(child => {
            const targetNode = nodeMap[child.nodeId];
            if (targetNode) {
                // 过滤掉类型为join的连接线（并行节点到join节点的连接）
                if (child.type === 'join' || child.type === 'next_after_loop') {
                    return; // 跳过所有join连接
                }
                
                // 创建连接的唯一标识
                const linkId = `${node.id}-${targetNode.id}-${child.type}`;
                
                // 检查是否已存在相同的连接
                if (!linkMap.has(linkId)) {
                    linkMap.set(linkId, true);
                    links.push({
                        source: node,
                        target: targetNode,
                        type: child.type
                    });
                } else {
                    console.warn(`跳过重复连接: ${linkId}`);
                }
            } else {
                console.warn(`找不到节点 ${node.id} 的目标节点 ${child.nodeId}`);
            }
        });
    });
    
    console.log(`准备绘制 ${links.length} 条连接线`);
    
    // 定义不同类型的箭头标记
    const defs = svg.append('defs');
    
    // 标准箭头
    defs.append('marker')
        .attr('id', 'arrowhead')
        .attr('viewBox', '-10 -10 20 20')
        .attr('refX', 0)
        .attr('refY', 0)
        .attr('markerWidth', 12)
        .attr('markerHeight', 12)
        .attr('orient', 'auto-start-reverse')
        .append('path')
        .attr('d', 'M -10,-6 L 0,0 L -10,6')
        .attr('fill', '#999');
    
    // 为条件真分支定义绿色箭头
    defs.append('marker')
        .attr('id', 'arrowhead-true')
        .attr('viewBox', '-10 -10 20 20') 
        .attr('refX', 0)
        .attr('refY', 0)
        .attr('markerWidth', 12)
        .attr('markerHeight', 12)
        .attr('orient', 'auto-start-reverse')
        .append('path')
        .attr('d', 'M -10,-6 L 0,0 L -10,6')
        .attr('fill', '#2ecc71');
    
    // 为条件假分支定义红色箭头
    defs.append('marker')
        .attr('id', 'arrowhead-false')
        .attr('viewBox', '-10 -10 20 20')
        .attr('refX', 0)
        .attr('refY', 0)
        .attr('markerWidth', 12)
        .attr('markerHeight', 12)
        .attr('orient', 'auto-start-reverse')
        .append('path')
        .attr('d', 'M -10,-6 L 0,0 L -10,6')
        .attr('fill', '#e74c3c');
    
    // 为循环返回定义紫色箭头
    defs.append('marker')
        .attr('id', 'arrowhead-back')
        .attr('viewBox', '-10 -10 20 20')
        .attr('refX', 0)
        .attr('refY', 0)
        .attr('markerWidth', 12)
        .attr('markerHeight', 12)
        .attr('orient', 'auto-start-reverse')
        .append('path')
        .attr('d', 'M -10,-6 L 0,0 L -10,6')
        .attr('fill', '#9b59b6');
    
    // 创建连接线元素
    const linkElements = linkGroup.selectAll('.link')
        .data(links)
        .enter()
        .append('path')
        .attr('class', d => `link link-${d.type}`)
        .attr('id', d => getLinkDomId(d.source.id, d.target.id, d.type))
        .style('opacity', 0); // 初始透明度为0，用于动画
    
    // 为不同类型的连接设置不同的箭头标记并添加渐变动画
    linkElements.each(function(d) {
        const path = d3.select(this);
        if (d.type === 'true' || d.type === 'true_branch') {
            path.attr('marker-end', 'url(#arrowhead-true)')
                .style('stroke', '#2ecc71'); // 绿色
        } else if (d.type === 'false' || d.type === 'false_branch') {
            path.attr('marker-end', 'url(#arrowhead-false)')
                .style('stroke', '#e74c3c'); // 红色
        } else if (d.type === 'back') {
            path.attr('marker-end', 'url(#arrowhead-back)')
                .style('stroke', '#9b59b6'); // 紫色
        } else {
            path.attr('marker-end', 'url(#arrowhead)');
        }
        
        // 计算并设置路径
        const points = calculateLinkPoints(d.source, d.target, d.type);
        const pathData = createPathFromPoints(points);
        path.attr('d', pathData);
        
        // 添加路径淡入动画
        path.transition()
            .duration(1000)
            .ease(d3.easeCubic)
            .style('opacity', 1);
    });
}

/**
 * 重绘指定 ID 的节点
 * @param {string} nodeId - 需要重绘的节点ID
 */
function redrawNode(nodeId) {
    const node = d3.select(`#node-${nodeId}`);
    if (!node.empty()) {
        const d = node.datum(); // 获取节点绑定的数据
        // 清空节点当前所有内容
        node.selectAll('*').remove();
        // 重新绘制节点内容
        drawNodeContent(node, d);
        // 重绘后需要更新连接线
        updateConnectedLinks(d);
        
        // 如果功能块已启用，重新计算并绘制功能块（因为节点位置/大小可能改变）
        if (window.FunctionBlocks && window.FunctionBlocks.isEnabled()) {
            if (window.FunctionBlocks.calculateBlockBounds) {
                window.FunctionBlocks.calculateBlockBounds();
            }
            // 重新绘制功能块
            const functionBlockGroup = svg.select('.function-blocks');
            if (!functionBlockGroup.empty()) {
                drawFunctionBlocks(functionBlockGroup);
            }
        }
    }
}


// 绘制节点到 SVG 画布上，包括节点形状、图标、名称、参数框和描述框
/**
 * @param {Object} stickyNoteGroup - 用于存储粘贴便签的 SVG 组
 * @param {Object} sharedDescGroup - 用于存储共享描述的 SVG 组
 */
function getBlockNodes(block) {
    const nodeIds = block.node_ids || block.nodeIds || [];
    return nodeIds
        .map(id => (window.nodeMap && window.nodeMap[id]) || null)
        .filter(Boolean);
}

function syncWorkflowNodePosition(node) {
    if (window.workflowData && window.workflowData.nodes && window.workflowData.nodes[node.id]) {
        window.workflowData.nodes[node.id].x = node.x;
        window.workflowData.nodes[node.id].y = node.y;
    }
}

function updateMovedNodeViews(nodes) {
    nodes.forEach(node => {
        d3.select(document.getElementById(`node-${node.id}`))
            .attr('transform', `translate(${node.x}, ${node.y})`);
        updateConnectedLinks(node);
    });
}

function pushWorkflowHistory() {
    if (window.HistoryManager && typeof window.HistoryManager.push === 'function') {
        window.HistoryManager.push();
    }
}

function createFunctionBlockDragBehavior(rect, block, textGroup) {
    let blockNodes = [];
    let initialBounds = null;
    let dragDistance = 0;

    return d3.drag()
        .filter(event => !event.button && !event.target.closest('text'))
        .on('start', function(event) {
            event.sourceEvent && event.sourceEvent.stopPropagation();
            blockNodes = getBlockNodes(block);
            initialBounds = { ...block.bounds };
            dragDistance = 0;
            block._isDragging = true;
            d3.select(this).classed('dragging', true);
            d3.select(this.parentNode).raise();
        })
        .on('drag', function(event) {
            event.sourceEvent && event.sourceEvent.stopPropagation();
            dragDistance += Math.abs(event.dx) + Math.abs(event.dy);
            blockNodes.forEach(node => {
                node.x += event.dx;
                node.y += event.dy;
                node.manuallyPositioned = true;
                syncWorkflowNodePosition(node);
            });
            block.bounds.x += event.dx;
            block.bounds.y += event.dy;
            rect.attr('x', block.bounds.x).attr('y', block.bounds.y);
            textGroup.attr('transform', `translate(${block.bounds.x - initialBounds.x}, ${block.bounds.y - initialBounds.y})`);
            updateMovedNodeViews(blockNodes);
        })
        .on('end', function(event) {
            event.sourceEvent && event.sourceEvent.stopPropagation();
            d3.select(this).classed('dragging', false);

            const snapDx = blockNodes.length
                ? Math.round(blockNodes[0].x / GRID_SIZE) * GRID_SIZE - blockNodes[0].x
                : 0;
            const snapDy = blockNodes.length
                ? Math.round(blockNodes[0].y / GRID_SIZE) * GRID_SIZE - blockNodes[0].y
                : 0;
            if (snapDx || snapDy) {
                blockNodes.forEach(node => {
                    node.x += snapDx;
                    node.y += snapDy;
                    syncWorkflowNodePosition(node);
                });
                updateMovedNodeViews(blockNodes);
            }

            if (window.FunctionBlocks && window.FunctionBlocks.calculateBlockBounds) {
                window.FunctionBlocks.calculateBlockBounds();
            }
            const currentFunctionBlockGroup = svg.select('.function-blocks');
            if (!currentFunctionBlockGroup.empty()) {
                drawFunctionBlocks(currentFunctionBlockGroup);
            }
            if (dragDistance > 2) {
                pushWorkflowHistory();
            }
            setTimeout(() => {
                block._isDragging = false;
            }, 100);
        });
}

function drawNodes(stickyNoteGroup, sharedDescGroup) {
    // 创建拖拽行为，用于节点拖动交互
    const drag = createDragBehavior();
    // 定义节点相关常量
    const NODE_HEIGHT = 60; // 默认节点高度
    const CONDITION_NODE_HEIGHT = 60; // 条件节点高度
    const MAX_PARAM_NAME_LENGTH = 16; // 参数名称的最大字符长度

    /**
     * 重绘指定 ID 的节点
     * @param {string} nodeId - 需要重绘的节点ID
     */
    function redrawNode(nodeId) {
        const node = d3.select(`#node-${nodeId}`);
        if (!node.empty()) {
            const d = node.datum(); // 获取节点绑定的数据
            // 清空节点当前所有内容
            node.selectAll('*').remove();
            // 重新绘制节点内容
            drawNodeContent(node, d);
            // 重绘后需要更新连接线
            updateConnectedLinks(d);
        }
    }

    /**
     * 绘制单个节点的全部内容（形状、参数、描述等）
     * @param {d3.Selection} node - D3 选择器，指向要绘制的节点
     * @param {Object} d - 该节点的数据对象
     */
    function drawNodeContent(node, d) {
        // 所有节点使用统一宽度
        const nodeWidth = NODE_WIDTH;
        
        // 绘制节点的基础矩形形状
        const nodeShape = node.append('rect')
            .attr('class', 'node-shape')
            .attr('width', nodeWidth)
            .attr('rx', 14) // 统一圆角
            .attr('ry', 14);

        // === 1. 头部区域 (Header) - 使用 foreignObject 实现复杂布局 ===
        const headerHeight = 56; // 统一高度
        const headerFO = node.append('foreignObject')
            .attr('x', 0)
            .attr('y', 0)
            .attr('width', nodeWidth)
            .attr('height', headerHeight);

        const headerDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        headerDiv.setAttribute('class', 'node-header');

        // 左侧区域：图标 + 标题
        const headerLeft = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        headerLeft.setAttribute('class', 'node-header-left');

        // 节点图标
        const iconDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        iconDiv.setAttribute('class', 'node-header-icon');
        const actionIdentifier = d.tool ? d.tool.name : null;
        const categoryIcon = actionIdentifier ? actionIdentifierToIcon[actionIdentifier] : null;
        iconDiv.textContent = categoryIcon || d.icon || '🧩';
        headerLeft.appendChild(iconDiv);

        // 标题包装器
        const titleWrap = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        titleWrap.setAttribute('class', 'node-title-wrap');

        // --- 标题和副标题动态设置 ---
        let mainTitle = d.name || '未命名节点';
        let subTitleText = getNodeMenuPath(d); // 默认副标题为菜单路径

        const wfControlFlowMode = d.WFControlFlowMode; // CORRECTED: Access hoisted property

        if (actionIdentifier === 'is.workflow.actions.conditional') {
            const originalName = d.name;
            switch (wfControlFlowMode) {
                case 0:
                    mainTitle = "If (如果)";
                    // 如果有自定义名称，则将其作为副标题
                    if (originalName && originalName !== 'Conditional') subTitleText = originalName;
                    break;
                case 1:
                    mainTitle = "Otherwise (否则)";
                    subTitleText = 'If...End If'; // 清晰指示其所属结构
                    break;
                case 2:
                    mainTitle = "End If (结束如果)";
                    // 如果有自定义输出名称，则将其作为副标题
                    subTitleText = d.tool?.params?.CustomOutputName || 'If...End If';
                    break;
                default:
                    // 保持默认标题
                    break;
            }
        } else if (actionIdentifier === 'is.workflow.actions.repeat.each' || actionIdentifier === 'is.workflow.actions.repeat.count') {
            const originalName = d.name;
            switch (wfControlFlowMode) {
                case 0:
                    mainTitle = (actionIdentifier === 'is.workflow.actions.repeat.count') ? "Repeat Count (循环n次)" : "Repeat with Each (循环处理)";
                    if (originalName && originalName !== 'Repeat with Each' && originalName !== 'Repeat') subTitleText = originalName;
                    break;
                case 2:
                    mainTitle = "End Repeat (结束循环)";
                    subTitleText = d.tool?.params?.CustomOutputName || 'Repeat...End Repeat';
                    break;
                default:
                    // 保持默认标题
                    break;
            }
        }

        // 主标题
        const titleDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        titleDiv.setAttribute('class', 'node-title');
        titleDiv.textContent = mainTitle;
        titleWrap.appendChild(titleDiv);

        // 副标题
        if (subTitleText) {
            const subtitleDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
            subtitleDiv.setAttribute('class', 'node-subtitle');
            subtitleDiv.textContent = subTitleText;
            titleWrap.appendChild(subtitleDiv);
        }

        headerLeft.appendChild(titleWrap);

                // 右侧区域：所有节点都显示操作按钮
            const headerActions = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
            headerActions.setAttribute('class', 'node-header-actions');

            // 操作按钮
            const actionButtons = [
                { icon: 'fas fa-search-plus', title: '查看详情', action: 'details' },
                { icon: 'fas fa-robot', title: 'AI 分析', action: 'ai' },
                { icon: 'fas fa-trash-alt', title: '删除节点', action: 'delete' }
            ];

            actionButtons.forEach(btn => {
                const button = document.createElementNS('http://www.w3.org/1999/xhtml', 'button');
                button.setAttribute('class', 'icon-btn');
                button.setAttribute('title', btn.title);
                
                const icon = document.createElementNS('http://www.w3.org/1999/xhtml', 'i');
                icon.setAttribute('class', btn.icon);
                button.appendChild(icon);

                // 绑定点击事件
                button.onclick = (event) => {
            event.stopPropagation();
                    console.log('节点操作按钮被点击:', btn.action, '节点ID:', d.id);
                    switch(btn.action) {
                        case 'details':
            const detailPanel = document.getElementById('node-detail-panel');
            if (!detailPanel.classList.contains('hidden') && detailPanel.dataset.currentNodeId === d.id) {
                detailPanel.classList.add('hidden');
                d3.select(`#node-${d.id}`).classed('highlighted-node', false);
            } else {
                showNodeDetails(d.id);
            }
                            break;
                                                case 'ai':
                            console.log('=== AI按钮点击开始调试 ===');
                            console.log('节点数据:', d);
                            console.log('节点ID:', d.id);
                            console.log('当前AI节点ID:', currentAINodeId);
                            
                            // 检查AI面板是否存在
                            const aiPanel = document.getElementById('ai-chat-panel-container');
                            console.log('AI面板元素:', aiPanel);
                            console.log('AI面板类名:', aiPanel ? aiPanel.className : '未找到');
                            
                            // 检查 showAIDialog 函数是否存在
                            console.log('showAIDialog 函数类型:', typeof showAIDialog);
                            console.log('window.showAIDialog 函数类型:', typeof window.showAIDialog);
                            
                            // 直接调用 showAIDialog 函数
                            try {
                                console.log('尝试调用 showAIDialog...');
                showAIDialog(d.id);
                                console.log('showAIDialog 调用成功');
                            } catch (error) {
                                console.error('AI分析功能出错:', error);
                                console.error('错误堆栈:', error.stack);
                                // 简单的回退方案
                                if (aiPanel) {
                                    console.log('使用回退方案显示AI面板');
                                    aiPanel.classList.remove('hidden');
                                    aiPanel.classList.add('open');  // 添加 open 类
                                    currentAINodeId = d.id;
                                    console.log('AI面板已显示，当前节点ID设置为:', d.id);
                                } else {
                                    console.error('AI面板元素未找到');
                                    alert('AI分析面板未找到，请检查页面配置');
                                }
                            }
                            console.log('=== AI按钮点击调试结束 ===');
                            break;
                        case 'delete':
            if (confirm(`确定要删除节点 "${d.name || d.id}" 吗？`)) {
                deleteNode(d.id);
                            }
                            break;
                    }
                };
                headerActions.appendChild(button);
            });

            headerDiv.appendChild(headerLeft);
            headerDiv.appendChild(headerActions);
        
        headerFO.node().appendChild(headerDiv);

        // 所有节点都有完整的三部分结构
            // === 2. 内容区域 (Content) - 动态优先级参数展示 ===
            const contentStartY = headerHeight;
            const contentFO = node.append('foreignObject')
                .attr('x', 0)
                .attr('y', contentStartY)
                .attr('width', nodeWidth)
                .attr('height', 100); // 临时高度，后续调整

            const contentDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
            contentDiv.setAttribute('class', 'node-content');

            // 优先级参数显示
            const priorityParams = getPriorityParams(d);
            if (priorityParams.length > 0) {
                // 检查INPUT是否有内容
                const wfInputParam = priorityParams.find(p => p.key === 'WFInput');
                const wfInputInfo = wfInputParam ? extractParamInfo(wfInputParam.value) : null;
                const hasWFInputContent = wfInputInfo && wfInputInfo.type && wfInputInfo.value;
                
                // 获取其他动态参数
                const otherParams = priorityParams.filter(p => p.key !== 'WFInput');
                
                // INPUT行显示逻辑：有内容时显示，或没有其他动态参数时也显示
                const shouldShowInputRow = hasWFInputContent || otherParams.length === 0;
                
                priorityParams.forEach((param, index) => {
                    // 如果是WFInput且不应该显示，则跳过
                    if (param.key === 'WFInput' && !shouldShowInputRow) {
                        return;
                    }
                    
                    const paramsRow = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
                    paramsRow.setAttribute('class', 'node-params-row');

                    const label = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
                    label.setAttribute('class', 'node-params-label');
                    
                    // 第一个参数显示"INPUT"，其他参数显示参数名（去掉WF前缀，超6字符省略）
                    let displayKey = param.key;
                    if (param.key !== 'WFInput' && displayKey.startsWith('WF')) {
                        displayKey = displayKey.substring(2); // 去掉WF前缀
                    }
                    const finalLabel = (param.key === 'WFInput') ? 'INPUT' : displayKey;
                    const truncated = (finalLabel.length > 6) ? (finalLabel.slice(0,6) + '...') : finalLabel;
                    label.textContent = truncated;
                    // 悬浮显示完整文本
                    if (truncated !== finalLabel) {
                        label.setAttribute('title', finalLabel);
                    }
                    paramsRow.appendChild(label);

                    const chipsContainer = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
                    chipsContainer.setAttribute('class', 'node-params-chips');

                    const pill = createParamPill(param, d);
                    chipsContainer.appendChild(pill);

                    paramsRow.appendChild(chipsContainer);
                    contentDiv.appendChild(paramsRow);
                });
            }

            contentFO.node().appendChild(contentDiv);

            // === 3. 底部区域 (Footer) - 徽章 + 描述 ===
            let footerFO = null;
            const footerStartY = contentStartY + 60; // 内容区域高度暂定60px
            
            // 检查是否需要显示底部区域（有徽章或说明）
            const metaBadges = getNodeMetaBadges(d);
            const description = d.description || d.tool?.description || '';
            const hasFooterContent = metaBadges.length > 0 || description;
            
            if (hasFooterContent) {
                footerFO = node.append('foreignObject')
                    .attr('x', 0)
                    .attr('y', footerStartY)
                    .attr('width', nodeWidth)
                    .attr('height', 80); // 底部区域高度

                const footerDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
                footerDiv.setAttribute('class', 'node-footer');

                // 元信息徽章（开始和结束节点不显示徽章）
                if (metaBadges.length > 0 && d.type !== 'start' && d.type !== 'end') {
                    const metaDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
                    metaDiv.setAttribute('class', 'node-footer-meta');
                    
                    metaBadges.forEach(badge => {
                        const badgeSpan = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
                        badgeSpan.setAttribute('class', 'node-meta-badge');
                        badgeSpan.textContent = badge;
                        // 为徽章添加title属性，悬浮时显示完整文本
                        badgeSpan.setAttribute('title', badge);
                        metaDiv.appendChild(badgeSpan);
                    });
                    
                    footerDiv.appendChild(metaDiv);
                }

                // 描述信息（所有节点都显示说明）
                if (description) {
                    const descDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
                    descDiv.setAttribute('class', 'node-footer-desc');
                    descDiv.textContent = description;
                    footerDiv.appendChild(descDiv);
                }

                footerFO.node().appendChild(footerDiv);
            }

            // === 4. 计算并设置最终节点高度 ===
            // 根据实际显示的参数行数量动态计算内容高度
            const allParams = getPriorityParams(d);
            const wfInputParam = allParams.find(p => p.key === 'WFInput');
            const wfInputInfo = wfInputParam ? extractParamInfo(wfInputParam.value) : null;
            const hasWFInputContent = wfInputInfo && wfInputInfo.type && wfInputInfo.value;
            const otherParams = allParams.filter(p => p.key !== 'WFInput');
            const shouldShowInputRow = hasWFInputContent || otherParams.length === 0;
            
            // 计算实际显示的参数行数
            let actualParamRows = otherParams.length;
            if (shouldShowInputRow) {
                actualParamRows += 1; // 添加INPUT行
            }
            
            const paramRowHeight = 35; // 每行参数的高度
            const baseContentHeight = 20; // 基础内容高度
            const contentHeight = baseContentHeight + (actualParamRows * paramRowHeight);
            
            let totalHeight;
            if (d.type === 'start' || d.type === 'end') {
                // 开始和结束节点：头部 + 内容区域 + 说明（如果有）
                totalHeight = headerHeight + contentHeight;
                if (hasFooterContent) {
                    totalHeight += 80; // 添加底部区域高度
                }
            } else {
                // 普通节点：头部 + 内容 + 底部
                totalHeight = headerHeight + contentHeight + 80; // 头部 + 动态内容 + 底部
            }
            
            d.height = Math.max(NODE_HEIGHT, totalHeight);
            nodeShape.attr('height', d.height);

            // 调整内容区域的实际高度
            contentFO.attr('height', contentHeight);
            
            // 只有普通节点才调整底部区域位置
            if (footerFO) {
                footerFO.attr('y', headerHeight + contentHeight);
            }

        // 添加节点 ID 标签在顶部
        node.append('text')
            .attr('class', 'node-id-label')
            .attr('x', 30)
            .attr('y', -10)
            .style('font-size', '12px')
            .style('fill', '#888')
            .style('font-family', 'monospace')
            .text(d.id);


    }

    // === 新增辅助函数 ===




    /**
     * 获取优先级参数
     * @param {Object} d - 节点数据
     * @returns {Array} 优先级参数数组
     */
    function getPriorityParams(d) {
        if (!d.tool || !d.tool.params) return [];

        const params = d.tool.params;
        const result = [];

        // 始终显示INPUT框，无论是否有WFInput
        result.push({
            key: 'WFInput',
            value: params.WFInput || null,
            type: 'wfinput'
        });

        // 查找其他优先级参数（支持更多键，且可嵌套）
        const otherPriorityKeys = [
            'WFControlFlowMode', 'WFCondition', 'url', 'WFURL', 'condition', 'max_threads', 'format',
            'WFMatchTextPattern', 'WFVariableName', 'WFSerializationType', 'process_type', 'description', 'data'
        ];
        const otherParam = findNestedParam(params, otherPriorityKeys);
        
        if (otherParam) {
            result.push({
                key: otherParam.key,
                value: otherParam.value,
                type: getParamType(otherParam.key, otherParam.value),
                path: otherParam.path
            });
        }

        return result;
    }

    /**
     * 递归查找嵌套参数
     * @param {Object} obj - 要搜索的对象
     * @param {Array} targetKeys - 目标参数键数组
     * @param {string} currentPath - 当前路径
     * @returns {Object|null} 找到的参数信息
     */
    function findNestedParam(obj, targetKeys, currentPath = '') {
        if (!obj || typeof obj !== 'object') return null;

        // 检查当前层级是否包含目标键
        for (const key of targetKeys) {
            if (obj.hasOwnProperty(key)) {
                return {
                    key: key,
                    value: obj[key],
                    path: currentPath ? `${currentPath}.${key}` : key
                };
            }
        }

        // 递归搜索子对象
        for (const [key, value] of Object.entries(obj)) {
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                const result = findNestedParam(value, targetKeys, currentPath ? `${currentPath}.${key}` : key);
                if (result) return result;
            }
        }

        return null;
    }

    /**
     * 从参数结构中提取类型和值（支持WFInput、WFURL和简单值等）
     * @param {any} paramValue - 参数值
     * @returns {Object} 包含type和value的对象
     */
    function extractParamInfo(paramValue) {
        // 处理简单值类型（数字、字符串、布尔值）
        if (paramValue !== null && paramValue !== undefined && 
            (typeof paramValue === 'string' || typeof paramValue === 'number' || typeof paramValue === 'boolean')) {
            return {
                type: typeof paramValue === 'boolean' ? 'Boolean' : 
                     typeof paramValue === 'number' ? 'Number' : 'String',
                value: String(paramValue)
            };
        }

        // 处理对象类型
        if (!paramValue || typeof paramValue !== 'object') {
            return { type: null, value: null };
        }

        // 检查 Value.Type
        if (paramValue.Value && paramValue.Value.Type) {
            return {
                type: paramValue.Value.Type,
                value: paramValue.Value.OutputName || paramValue.Value.VariableName || null
            };
        }

        // 检查 Value.attachmentsByRange.{0,1}.Type
        if (paramValue.Value && paramValue.Value.attachmentsByRange) {
            const attachments = paramValue.Value.attachmentsByRange;
            
            // 检查 {0, 1} 格式
            if (attachments['{0, 1}'] && attachments['{0, 1}'].Type) {
                return {
                    type: attachments['{0, 1}'].Type,
                    value: attachments['{0, 1}'].OutputName || null
                };
            }
            
            // 检查索引0和1
            for (let i = 0; i <= 1; i++) {
                if (attachments[i] && attachments[i].Type) {
                    return {
                        type: attachments[i].Type,
                        value: attachments[i].OutputName || null
                    };
                }
            }
        }

        // 检查 Variable.Value.Type
        if (paramValue.Variable && paramValue.Variable.Value && paramValue.Variable.Value.Type) {
            return {
                type: paramValue.Variable.Value.Type,
                value: paramValue.Variable.Value.OutputName || null
            };
        }

        return { type: null, value: null };
    }

    /**
     * 获取参数类型
     * @param {string} key - 参数键
     * @param {any} value - 参数值
     * @returns {string} 参数类型
     */
    function getParamType(key, value) {
        if (key.toLowerCase().includes('url')) return 'url';
        if (typeof value === 'boolean') return 'select';
        if (Array.isArray(value)) return 'select';
        return 'text';
    }

    /**
     * 创建参数胶囊
     * @param {Object} param - 参数对象
     * @param {Object} nodeData - 节点数据
     * @returns {HTMLElement} 胶囊元素
     */
    function createParamPill(param, nodeData) {
        const pill = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        pill.setAttribute('class', 'node-param-pill');

        // 参数图标
        const icon = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
        icon.setAttribute('class', 'node-param-icon');
        icon.textContent = getParamIcon(param.key, param.type);
        
        // 如果是 WFInput，且其值中存在引用(包含 OutputUUID)，则使用被引用卡片的图标
        if (param.key === 'WFInput') {
            try {
                const refUuid = findReferenceValue(param.value);
                if (refUuid) {
                    const referencedNode = Object.values(nodeMap).find(n => n.tool && n.tool.params && n.tool.params.UUID === refUuid);
                    if (referencedNode) {
                        const actionIdentifier = referencedNode.tool ? referencedNode.tool.name : null;
                        const refIcon = actionIdentifier ? (actionIdentifierToIcon[actionIdentifier] || referencedNode.icon) : referencedNode.icon;
                        if (refIcon) {
                            icon.textContent = refIcon;
                        }
                    }
                }
            } catch (e) {
                // 安静失败，保持默认输入图标
            }
        }
        pill.appendChild(icon);

        // 处理所有参数（包括WFInput和其他优先级参数）
        const paramInfo = extractParamInfo(param.value);
        
        if (paramInfo.type && paramInfo.value) {
            // 显示类型徽章
            const typeBadge = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            typeBadge.setAttribute('class', 'node-param-type-badge');
            typeBadge.textContent = paramInfo.type;
            pill.appendChild(typeBadge);

            // 显示值/选择器
            if (param.key === 'WFInput') {
                // 使用全局 uuid->OutputName 映射构建下拉选项
                const select = document.createElementNS('http://www.w3.org/1999/xhtml', 'select');
                select.setAttribute('class', 'node-param-select');
                // 允许卡片直接修改 INPUT 来源
                select.style.cursor = 'pointer';
                
                // 占位项（不可选）
                const placeholder = document.createElementNS('http://www.w3.org/1999/xhtml', 'option');
                placeholder.value = '';
                placeholder.textContent = '选择来源(OUTPUTNAME)';
                placeholder.disabled = true;
                placeholder.style.color = '#999';
                select.appendChild(placeholder);
                
                // 构建选项列表（优先使用 uuidOutputNameMap，若不足则从各节点的 WFInput 中补齐）
                const optsMap = new Map();
                if (uuidOutputNameMap) {
                    Object.entries(uuidOutputNameMap).forEach(([uuid, name]) => {
                        if (uuid && name && !optsMap.has(uuid)) optsMap.set(uuid, name);
                    });
                }
                // 从所有节点中寻找 WFInput 的 Value.OutputUUID 与 OutputName 作为补充
                try {
                    Object.values(workflowData.nodes || {}).forEach(n => {
                        const v = n && n.tool && n.tool.params && n.tool.params.WFInput && n.tool.params.WFInput.Value;
                        const u = v && (v.OutputUUID || v.VariableUUID || v.VariableName);
                        const name = v && v.OutputName;
                        if (u && name && !optsMap.has(u)) optsMap.set(u, name);
                    });
                } catch {}
                const opts = Array.from(optsMap.entries()).map(([uuid, name]) => ({ uuid, name }));
                opts.forEach(opt => {
                    const o = document.createElementNS('http://www.w3.org/1999/xhtml', 'option');
                    o.value = opt.uuid;
                    o.textContent = opt.name;
                    o.setAttribute('data-output-name', opt.name);
                    select.appendChild(o);
                });
                
                // 设置当前选择（根据当前引用的 UUID）
                const currentUuid = findReferenceValue(param.value);
                if (currentUuid) {
                    select.value = currentUuid;
                } else {
                    // 没有当前引用时，让占位项显示为当前项但不可选
                    placeholder.selected = true;
                }
                
                // 变更时联动：仅更新 WFInput.Value.OutputUUID 与 OutputName，保留 WFInput 其他属性
                select.addEventListener('change', function() {
                    const selectedUuid = this.value;
                    const selectedName = this.selectedOptions && this.selectedOptions[0] 
                        ? this.selectedOptions[0].getAttribute('data-output-name')
                        : '';
                    if (!selectedUuid) return;
                    
                    try {
                        // 更新内存中的节点与源数据（仅局部字段）
                        const updateWFInputValue = (wfinputObj) => {
                            if (!wfinputObj || typeof wfinputObj !== 'object') return;
                            if (!wfinputObj.Value || typeof wfinputObj.Value !== 'object') wfinputObj.Value = {};
                            if (!wfinputObj.Value.Type) wfinputObj.Value.Type = 'ActionOutput';
                            wfinputObj.Value.OutputUUID = selectedUuid;
                            wfinputObj.Value.OutputName = selectedName;
                        };
                        if (nodeData && nodeData.tool && nodeData.tool.params) {
                            nodeData.tool.params.WFInput = nodeData.tool.params.WFInput || {};
                            updateWFInputValue(nodeData.tool.params.WFInput);
                        }
                        if (workflowData && workflowData.nodes && workflowData.nodes[nodeData.id]) {
                            const wfNode = workflowData.nodes[nodeData.id];
                            if (wfNode.tool && wfNode.tool.params) {
                                wfNode.tool.params.WFInput = wfNode.tool.params.WFInput || {};
                                updateWFInputValue(wfNode.tool.params.WFInput);
                            }
                        }
                        
                        // 推入历史并局部重绘
                        if (window.HistoryManager) {
                            window.HistoryManager.push();
                        }
                        try { redrawNode(nodeData.id); } catch(e) {
                            let savedTransform = null;
                            if (svg && !svg.empty()) { try { savedTransform = d3.zoomTransform(svg.node()); } catch {}
                            }
                            calculateLayout();
                            drawWorkflow();
                            if (savedTransform && svg && !svg.empty()) {
                                try {
                                    const zoom = d3.zoom()
                                        .scaleExtent([0.1, 3])
                                        .on('zoom', function(event) { zoomGroup.attr('transform', event.transform); })
                                        .filter(event => { return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown'); });
                                    svg.call(zoom);
                                    svg.call(zoom.transform, savedTransform);
                                } catch {}
                            }
                        }
                    } catch (e) {
                        console.error('更新WFInput失败:', e);
                    }
                });
                pill.appendChild(select);
            } else {
            const valueDisplay = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            valueDisplay.setAttribute('class', 'node-param-value-display');
            valueDisplay.textContent = paramInfo.value;
            pill.appendChild(valueDisplay);
            }
        } else {
            // 如果没有找到类型和值，显示空状态
            const emptyDisplay = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            emptyDisplay.setAttribute('class', 'node-param-empty-display');
            emptyDisplay.textContent = '';
            pill.appendChild(emptyDisplay);
        }

        return pill;
    }


    /**
     * 获取参数图标
     * @param {string} key - 参数键
     * @param {string} type - 参数类型
     * @returns {string} 图标
     */
    function getParamIcon(key, type) {
        if (key === 'WFInput') {
            return '📥'; // 输入图标
        }
        if (key.toLowerCase().includes('url')) return '🔗';
        if (type === 'select') return '🔽';
        return '🔤';
    }

    /**
     * 获取参数占位符
     * @param {string} key - 参数键
     * @returns {string} 占位符文本
     */
    function getParamPlaceholder(key) {
        if (key.toLowerCase().includes('url')) return 'https://example.com';
        if (key.toLowerCase().includes('text') || key.toLowerCase().includes('input')) return '输入文本...';
        return '输入值...';
    }

    /**
     * 获取节点元信息徽章
     * @param {Object} d - 节点数据
     * @returns {Array} 徽章数组
     */
    function getNodeMetaBadges(d) {
        const badges = [];
        
        if (d.tool) {
            // 根据工具类型添加徽章
            const identifier = d.tool.name;
            if (identifier) {
                if (identifier.includes('Text')) badges.push('文本');
                if (identifier.includes('Image')) badges.push('图像');
                if (identifier.includes('Web')) badges.push('网络');
                if (identifier.includes('File')) badges.push('文件');
            }

            // 添加输出类型徽章
            const outputVars = [];
            if (d.tool.output_var) {
                outputVars.push(d.tool.output_var);
            }
            if (Array.isArray(d.tool.outputs)) {
                d.tool.outputs.forEach(out => {
                    if (!outputVars.includes(out)) {
                        outputVars.push(out);
                    }
                });
            }
            
            // 为每个输出变量添加徽章
            outputVars.forEach(outputVar => {
                badges.push('输出: ' + outputVar);
            });
        }

        return badges;
    }

    /**
     * 递归绘制节点的参数和描述内容
     * @param {d3.Selection} parentGroup - 父级 SVG 组
     * @param {Object} d - 节点数据
     * @returns {number} 内容总高度
     */
    function drawNodeRecursiveContent(parentGroup, d) {
        let yOffset = 0; // 垂直偏移量，记录当前内容高度

        // --- 绘制参数部分 ---
        // 检查节点是否有参数，这个结果后续会用来调整布局
        const hasParams = d.tool && d.tool.params && Object.keys(d.tool.params).length > 0;

        if (hasParams) {
            // 创建参数标题组
            const paramsHeader = parentGroup.append('g')
                .attr('transform', `translate(0, ${yOffset})`); // 定位到当前垂直偏移
            paramsHeader.append('rect')
                .attr('x', 20)
                .attr('y', -8)
                .attr('width', 3)
                .attr('height', 10)
                .attr('rx', 1.5)
                .attr('ry', 1.5)
                .style('fill', '#2970FF');
            paramsHeader.append('text')
                .attr('class', 'param-title')
                .attr('x', 39)
                .attr('y', -2)
                .style('font-size', '11px')
                .style('font-weight', '600')
                .style('fill', '#555')
                .text('参数');
            yOffset += 0; // 参数标题之后直接接参数内容

            // 创建参数内容组
            const paramsContentGroup = parentGroup.append('g')
                .attr('class', 'params-content')
                .attr('transform', `translate(0, ${yOffset})`);
            const paramsHeight = drawParamsRecursive(paramsContentGroup, d, d.tool.params, 0, 'tool.params', null);
            yOffset += paramsHeight + 15 ; // 累加参数内容高度
        }

        // --- 绘制描述框部分 ---
        if (d.description) {
            // 根据是否存在参数来决定与上方内容的间距
            const gap = hasParams ? 32 : 10;

            // 创建描述组，使用动态计算的 gap 进行定位
            const descGroup = parentGroup.append('g')
                .attr('class', 'node-description-group')
                .attr('transform', `translate(0, ${yOffset + gap})`);

            descGroup.append('rect')
                .attr('x', 20)
                .attr('y', -16)
                .attr('width', 3)
                .attr('height', 10)
                .attr('rx', 1.5)
                .attr('ry', 1.5)
                .style('fill', '#2970FF');
            descGroup.append('text')
                .attr('class', 'desc-title')
                .attr('x', 50)
                .attr('y', -10)
                .style('font-size', '11px')
                .style('font-weight', '600')
                .style('fill', '#555')
                .text('节点描述');

            // 创建描述内容框
            const descBox = descGroup.append('g')
                .attr('class', 'desc-box')
                .attr('transform', `translate(0, 16)`);
            const descRect = descBox.append('rect')
                .attr('x', 10)
                .attr('y', -12)
                .attr('width', NODE_WIDTH - 20)
                .attr('rx', 3)
                .attr('ry', 3)
                .style('fill', 'rgba(85, 85, 85, 0.05)')
                .style('stroke', 'rgba(85, 85, 85, 0.5)')
                .style('stroke-width', 0.5);
            const descText = descBox.append('text')
                .attr('class', 'node-desc')
                .attr('x', NODE_WIDTH / 2)
                .attr('y', 0)
                .attr('text-anchor', 'middle')
                .style('font-size', '10px')
                .style('fill', 'rgba(51, 51, 51, 0.7)')
                .text(d.description)
                .call(wrapText, NODE_WIDTH - 30, NODE_WIDTH - 30, 0);

            const descHeight = Math.max(30, descText.node().getBBox().height + 10);
            descRect.attr('height', descHeight);
            
            yOffset += descHeight + gap + 16;
        }

        return yOffset; // 返回总内容高度
    }

    /**
     * 递归绘制参数内容 (根据 depth=1 和 depth=2 精确调整间距的最终版本)
     * @param {d3.Selection} parentGroup - 父级 SVG 组
     * @param {Object} d - 节点数据
     * @param {Object} params - 参数对象
     * @param {number} depth - 递归深度
     * @param {string} parentPath - 参数路径
     * @param {Object} parentFormat - 父级的格式对象
     * @returns {number} 参数内容高度
     */
    function drawParamsRecursive(parentGroup, d, params, depth, parentPath, parentFormat = null) {
        let yOffset = 0; // 垂直偏移量
        const currentLevelFormat = params.format || parentFormat;
        let lastWasSingleAtTopLevel = false; // 跟踪顶层上一个是否为单个参数
        let lastWasExpandedCollapsible = false; // 跟踪上一个是否为展开的可折叠组

        Object.entries(params).forEach(([key, paramData]) => {
            if (key === '_nodeId' || (key === 'description' && depth === 0) || key === 'format' || key === 'outputs') return;

            const currentPath = `${parentPath}.${key}`; // 当前参数路径

            // --- 核心修复：在决定是否将对象作为可折叠组之前，首先检查它是否代表一个引用 ---
            // 如果整个 `paramData` 对象本身就是一个引用（例如，一个包含 OutputUUID 的对象），
            // 我们应该将其视为一个单一的值，并为其显示一个引用选择器，而不是递归地展开它的键。
            if (isReference(paramData)) {
                const itemGroup = parentGroup.append('g')
                    .attr('transform', `translate(0, ${yOffset})`);
                
                const paramGroup = itemGroup.append('g')
                    .attr('class', 'param-box')
                    .style('pointer-events', 'none');
                
                drawSingleParameter(paramGroup, d, 12, key, paramData, currentPath, depth, currentLevelFormat);
                
                // 根据深度调整垂直偏移量
                if (depth === 1) yOffset += 29;
                else if (depth === 2) yOffset += 24;
                else yOffset += 26;

                lastWasSingleAtTopLevel = depth === 0;
                lastWasExpandedCollapsible = false;
                return; // 跳到 forEach 的下一次迭代
            }
            // --- 修复结束 ---

            const isCollapsible = typeof paramData === 'object' && paramData !== null && !Array.isArray(paramData) && Object.keys(paramData).length > 0; // 是否可折叠
            const isCollapsed = d._paramState[currentPath] === true; // 是否已折叠

            // --- 垂直间距微调逻辑 ---
            if (lastWasExpandedCollapsible && !isCollapsible) {
                yOffset += 2;
            }

            // 原有的额外间距逻辑
            let extraSpacing = 0;
            if (!lastWasSingleAtTopLevel && isCollapsible && depth === 0) {
                extraSpacing = 3;
            } else if (isCollapsible && depth > 0) {
                extraSpacing = 2;
            }
            yOffset += extraSpacing;

            // 创建参数项组
            const itemGroup = parentGroup.append('g')
                .attr('transform', `translate(0, ${yOffset})`);

            if (isCollapsible) {
                const hasDescription = depth === 0 && paramData.hasOwnProperty('description');
                const groupTitleY = (depth === 0 ? 12 + 5 : 12);
                const indentX = 30 + depth * 10;
                const titleGroup = itemGroup.append('g');
                const toggleIcon = titleGroup.append('text')
                    .attr('class', 'param-toggle-icon')
                    .attr('x', indentX)
                    .attr('y', groupTitleY)
                    .style('font-size', '10px')
                    .style('cursor', 'pointer')
                    .style('user-select', 'none')
                    .text(isCollapsed ? '▶' : '▼')
                    .on('click', function(event) {
                        event.stopPropagation();
                        toggleParamVisibility(d, currentPath, itemGroup, this, paramData);
                    });
                const titleText = titleGroup.append('text')
                    .attr('class', 'param-group-label')
                    .attr('x', indentX + 15)
                    .attr('y', groupTitleY)
                    .style('font-size', '11px')
                    .style('font-weight', '500')
                    .style('fill', '#666')
                    .style('text-anchor', 'start')
                    .text(`${key}:`);
                yOffset += 20;
                const titleBBox = titleText.node().getBBox();
                const infoIcon = titleGroup.append('text')
                    .attr('class', 'param-info-icon')
                    .attr('x', titleBBox.x + titleBBox.width + 8)
                    .attr('y', groupTitleY + 1)
                    .style('font-size', '12px')
                    .style('fill', '#999')
                    .style('cursor', 'help')
                    .text('ⓘ');
                infoIcon.append('title')
                    .text(paramData.description || `参数 '${key}' 的说明`);
                infoIcon.on('mouseenter', function() {
                    d3.select(this).style('fill', '#2970FF');
                }).on('mouseleave', function() {
                    d3.select(this).style('fill', '#999');
                });
                const childrenGroup = itemGroup.append('g')
                    .attr('class', 'param-children-group')
                    .attr('transform', `translate(0, ${hasDescription ? (depth === 0 ? 26 : 28) : (depth === 0 ? 18 : 20)})`);
                if (!isCollapsed) {
                    const innerParams = { ...paramData };
                    if (hasDescription) delete innerParams.description;
                    const nextLevelFormat = currentLevelFormat ? currentLevelFormat[key] : null;
                    const childrenHeight = drawParamsRecursive(childrenGroup, d, innerParams, depth + 1, currentPath, nextLevelFormat);
                    childrenGroup.attr('data-calculated-height', childrenHeight);
                    yOffset += childrenHeight;
                }
                childrenGroup.style('display', isCollapsed ? 'none' : null);
            } else {
                const paramGroup = itemGroup.append('g')
                    .attr('class', 'param-box')
                    .style('pointer-events', 'none');
                drawSingleParameter(paramGroup, d, 12, key, paramData, currentPath, depth, currentLevelFormat);
                
                // 根据深度(depth)来动态调整单个参数所占用的垂直高度
                if (depth === 1) {
                    // 需求1: depth=1 的 singleparam，高度为 25px + 1px
                    yOffset += 29;
                } else if (depth === 2) { 
                    // 本次修改：根据您的澄清，将 depth > 1 精确为 depth === 2
                    // 需求2: depth=2 的 singleparam，高度为 25px - 1px
                    yOffset += 24;
                } else {
                    // 其他情况 (主要是 depth=0 的顶层 singleparam) 保持默认的25px高度
                    yOffset += 26;
                }
            }

            // 在循环末尾更新所有状态标志
            lastWasSingleAtTopLevel = !isCollapsible && depth === 0;
            lastWasExpandedCollapsible = isCollapsible && !isCollapsed;
        });
        return yOffset;
    }


    /** 
     * 绘制单个参数行，包括名称、输入控件和信息图标 (已修改，支持根据depth缩进)
     * @param {d3.Selection} paramGroup - 用于容纳此参数所有SVG元素的父级组 
     * @param {Object} d - 节点数据对象 
     * @param {number} yOffset - 当前参数行的垂直偏移量 
     * @param {string} key - 参数的键名 
     * @param {any} value - 参数的值 
     * @param {string} paramPath - 参数的完整路径 
     * @param {number} depth - 参数的嵌套深度 
     * @param {Object} formatData - 用于查找描述的格式对象 
     */ 
    function drawSingleParameter(paramGroup, d, yOffset, key, value, paramPath, depth, formatData = null) { 
        const MAX_PARAM_NAME_LENGTH = 17; //截断参数名称的最大长度

        const formatParamName = (name) => {
            if (!name || typeof name !== 'string' || name.length === 0) return name;
            let formatted = name.charAt(0).toUpperCase() + name.slice(1);
            if (formatted.length > MAX_PARAM_NAME_LENGTH) {
                formatted = formatted.substring(0, MAX_PARAM_NAME_LENGTH - 3) + '...';
            }
            return formatted;
        };
        const formattedKey = formatParamName(key);
        
        let description = `参数 '${key}' 的说明信息`;
        if (formatData && formatData[key]) {
            if (typeof formatData[key] === 'string') {
                description = formatData[key];
            } else if (typeof formatData[key] === 'object' && formatData[key] !== null && formatData[key].description) {
                description = formatData[key].description;
            }
        }

        const tempText = paramGroup.append('text')
            .style('font-size', '12px')
            .style('visibility', 'hidden')
            .text(formattedKey);
        
        const textWidth = tempText.node().getBBox().width;
        tempText.remove();

        // --- 绘制部分 ---
        paramGroup.append('rect')
            .attr('x', 10)
            .attr('y', yOffset - 8)
            .attr('width', NODE_WIDTH - 20)
            .attr('height', 25);

        const foreignObject = paramGroup.append('foreignObject')
            .attr('x', 10)
            .attr('y', yOffset - 10)
            .attr('width', NODE_WIDTH - 20)
            .attr('height', 35);

        const container = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        container.setAttribute('class', 'param-container');
        
        const nameCol = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        nameCol.setAttribute('class', 'param-name-column');
        nameCol.textContent = formattedKey;
        nameCol.style.whiteSpace = 'nowrap';
        nameCol.style.overflow = 'hidden';
        nameCol.style.textOverflow = 'ellipsis';
        nameCol.style.marginRight = '3px';
        nameCol.style.fontSize = '12px';

        const indent = (depth) * 10; 
        nameCol.style.paddingLeft = indent + 'px';
        nameCol.style.flexShrink = '0';
            
        container.appendChild(nameCol);

        const valueCol = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        valueCol.setAttribute('class', 'param-value-column');
        valueCol.style.flexGrow = '1';

        const modeSelector = document.createElementNS('http://www.w3.org/1999/xhtml', 'select');
        modeSelector.setAttribute('class', 'param-type-selector');
        modeSelector.style.marginRight = '5px';
        modeSelector.innerHTML = '<option value="input">输入</option><option value="reference">引用</option>';
        modeSelector.style.pointerEvents = 'auto';
        modeSelector.style.fontSize = '11px';

        const isRef = isReference(value);
        modeSelector.value = isRef ? 'reference' : 'input';
        
        const stringValue = (typeof value === 'object' && value !== null) ? JSON.stringify(value) : value;
        container.dataset.inputValue = isRef ? '' : stringValue;
        container.dataset.referenceValue = isRef ? stringValue : '';

        const createValueControl = (isNowReference) => {
            const oldControl = valueCol.querySelector('.param-value-input, .param-value-selector');
            if (oldControl) oldControl.remove();
            let newControl;

            if (isNowReference) {
                newControl = document.createElementNS('http://www.w3.org/1999/xhtml', 'select');
                newControl.setAttribute('class', 'param-value-selector');
                
                const availableRefs = getAvailableReferences();
                newControl.innerHTML = '<option value="">选择引用...</option>' + availableRefs.map(r => 
                    `<option value="${r.value}" data-type="${r.type}" data-output-name="${r.outputName || ''}">${r.outputName || r.label}</option>`
                ).join('');

                const currentRefString = container.dataset.referenceValue;
                let currentRefIdentifier = null;
                try {
                    currentRefIdentifier = findReferenceValue(JSON.parse(currentRefString));
                } catch (e) {
                    currentRefIdentifier = findReferenceValue(currentRefString);
                }
                if (currentRefIdentifier) {
                    newControl.value = currentRefIdentifier;
                }

                newControl.addEventListener('change', function() {
                    const selectedOption = this.options[this.selectedIndex];
                    if (!selectedOption || !this.value) {
                        updateNodeWithoutRedraw(d.id, paramPath, "");
                        return;
                    }

                    const type = selectedOption.dataset.type;
                    const selectedValue = this.value;
                    let newValueObject;

                    if (type === 'uuid') {
                        const outputName = selectedOption.dataset.outputName;
                        // Patch only OutputUUID/OutputName inside existing structure
                        const template = JSON.parse(JSON.stringify(value));
                        function patchReference(current) {
                            if (typeof current !== 'object' || current === null) return false;
                            for (const key in current) {
                                if (!Object.prototype.hasOwnProperty.call(current, key)) continue;
                                    const child = current[key];
                                if (child && typeof child === 'object' && child.Type === 'ActionOutput' && 'OutputUUID' in child) {
                                    child.OutputUUID = selectedValue;
                                    child.OutputName = outputName;
                                    return true;
                                }
                                if (patchReference(child)) return true;
                            }
                            return false;
                        }
                        if (patchReference(template)) {
                            newValueObject = template;
                        } else {
                            // Fallback: add minimal structure without wiping other keys
                            newValueObject = template;
                            if (!newValueObject.Value || typeof newValueObject.Value !== 'object') newValueObject.Value = {};
                            newValueObject.Value.Type = 'ActionOutput';
                            newValueObject.Value.OutputUUID = selectedValue;
                            newValueObject.Value.OutputName = outputName;
                            if (!newValueObject.WFSerializationType) newValueObject.WFSerializationType = 'WFTextTokenAttachment';
                        }

                    } else { // type === 'variable'
                        newValueObject = selectedValue;
                    }
                    
                    updateNodeWithoutRedraw(d.id, paramPath, newValueObject);
                    container.dataset.referenceValue = JSON.stringify(newValueObject);
                    // 立即同步到节点卡片显示
                    try { redrawNode(d.id); } catch(e) {
                        let savedTransform = null;
                        if (svg && !svg.empty()) { try { savedTransform = d3.zoomTransform(svg.node()); } catch {}
                        }
                        calculateLayout();
                        drawWorkflow();
                        if (savedTransform && svg && !svg.empty()) {
                            try {
                                const zoom = d3.zoom()
                                    .scaleExtent([0.1, 3])
                                    .on('zoom', function(event) { zoomGroup.attr('transform', event.transform); })
                                    .filter(event => { return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown'); });
                                svg.call(zoom);
                                svg.call(zoom.transform, savedTransform);
                            } catch {}
                        }
                    }
                });

            } else {
        // 特殊处理：详情面板中 WFInput 多层嵌套下的 OutputName 使用下拉，并联动更新 OutputUUID
        const isWFInputOutputName = (key === 'OutputName') && /(^|\.)WFInput(\.|$)/.test(paramPath);
        if (isWFInputOutputName) {
            newControl = document.createElementNS('http://www.w3.org/1999/xhtml', 'select');
            newControl.setAttribute('class', 'param-value-selector');

            const availableRefs = getAvailableReferences();
            // 修复：确保标签显示正确
            newControl.innerHTML = '<option value="">选择引用...</option>' + availableRefs.map(r => 
                `<option value="${r.value}" data-type="${r.type}" data-output-name="${r.outputName || ''}">${r.label}</option>`
            ).join('');

            // 修复：当前值的匹配逻辑需要同时考虑 UUID 和 output_var
            const uuidPath = paramPath.replace(/\.OutputName$/, '.OutputUUID');
            let currentRefValue = null;
            try {
                // 尝试获取 UUID
                const parts = uuidPath.split('.');
                let cursor = d;
                for (const p of parts) {
                    if (p === 'tool' || p === 'params') { cursor = cursor[p]; continue; }
                    if (p in cursor) cursor = cursor[p]; else { cursor = null; break; }
                }
                if (cursor && typeof cursor === 'string') {
                    currentRefValue = cursor;
                }
            } catch {}
            
            // 如果没有找到 UUID，尝试用 OutputName 反查
            if (!currentRefValue) {
                const currentName = typeof value === 'string' ? value : '';
                if (currentName) {
                    const match = availableRefs.find(r => r.outputName === currentName);
                    if (match) {
                        currentRefValue = match.value; // value 可能是 UUID 或 output_var
                    }
                }
            }

            if (currentRefValue) {
                newControl.value = currentRefValue;
            }

            newControl.addEventListener('change', function() {
                const selectedOption = this.options[this.selectedIndex];
                if (!selectedOption || !this.value) return;

                const selectedValue = this.value;
                const selectedType = selectedOption.dataset.type;
                const outputName = selectedOption.dataset.outputName || '';
                
                // 修复：根据选择的类型，决定如何更新数据
                if (selectedType === 'uuid') {
                    // 更新 UUID 和 OutputName
                    updateNodeWithoutRedraw(d.id, uuidPath, selectedValue);
                    updateNodeWithoutRedraw(d.id, paramPath, outputName);
                } else { // 'variable'
                    // 对于变量类型，我们可能需要清空 UUID 并只设置 OutputName
                    // 或者根据具体的数据结构来决定。
                    // 一个简单的策略是，当选择变量时，也更新 OutputName，并清空 UUID。
                    updateNodeWithoutRedraw(d.id, uuidPath, ''); // 清空 UUID
                    updateNodeWithoutRedraw(d.id, paramPath, outputName); // 设置 OutputName
                }

                // 同步卡片显示
                try { redrawNode(d.id); } catch(e) {
                    let savedTransform = null;
                    if (svg && !svg.empty()) { try { savedTransform = d3.zoomTransform(svg.node()); } catch {}
                    }
                    calculateLayout();
                    drawWorkflow();
                    if (savedTransform && svg && !svg.empty()) {
                        try {
                            const zoom = d3.zoom()
                                .scaleExtent([0.1, 3])
                                .on('zoom', function(event) { zoomGroup.attr('transform', event.transform); })
                                .filter(event => { return !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown'); });
                            svg.call(zoom);
                            svg.call(zoom.transform, savedTransform);
                        } catch {}
                    }
                }
            });

                    // 允许交互，并阻止冒泡影响外层拖拽
                    newControl.style.pointerEvents = 'auto';
                    const stopPropagationOnly = (e) => e.stopPropagation();
                    ['mousedown', 'click', 'contextmenu', 'dragstart', 'drag', 'dragend', 'wheel'].forEach(event => {
                        newControl.addEventListener(event, stopPropagationOnly);
                    });
            } else {
                newControl = document.createElementNS('http://www.w3.org/1999/xhtml', 'input');
                newControl.setAttribute('type', 'text');
                newControl.setAttribute('class', 'param-value-input');
                newControl.value = container.dataset.inputValue || '';
                newControl.addEventListener('change', function() {
                    let newValue = this.value;
                    container.dataset.inputValue = newValue;
                    try { if (!newValue.startsWith('${')) newValue = JSON.parse(newValue); } catch (e) {}
                    updateNodeWithoutRedraw(d.id, paramPath, newValue);
                });
                }
            }
            newControl.style.pointerEvents = 'auto';
            newControl.dataset.paramPath = paramPath;
            const stopPropagationOnly = (e) => e.stopPropagation();
            ['mousedown', 'click', 'contextmenu', 'dragstart', 'drag', 'dragend'].forEach(event => {
                newControl.addEventListener(event, stopPropagationOnly);
            });
            valueCol.appendChild(newControl);
        };

        modeSelector.addEventListener('change', function() {
            const isNowReference = this.value === 'reference';
            createValueControl(isNowReference);
            
            if (!isNowReference) {
                let inputValue = container.dataset.inputValue;
                try {
                    inputValue = JSON.parse(inputValue);
                } catch(e) {}
                updateNodeWithoutRedraw(d.id, paramPath, inputValue);
            } else {
                updateNodeWithoutRedraw(d.id, paramPath, "");
            }
        });

        valueCol.appendChild(modeSelector);
        createValueControl(isRef);
        container.appendChild(valueCol);
        foreignObject.node().appendChild(container);

        const infoIcon = paramGroup.append('text')
            .attr('class', 'param-info-icon')
            .attr('x', 24 + indent + textWidth)
            .attr('y', yOffset + 9)
            .style('font-size', '12px')
            .style('fill', '#999')
            .style('cursor', 'help')
            .text('ⓘ');

        infoIcon.append('title')
            .text(description);

        infoIcon.on('mouseenter', function() {
            d3.select(this).style('fill', '#2970FF');
        }).on('mouseleave', function() {
            d3.select(this).style('fill', '#999');
        });
    }

    /**
     * 切换参数的折叠/展开状态
     * @param {Object} d - 节点数据
     * @param {string} path - 参数路径
     * @param {d3.Selection} itemGroup - 参数项 SVG 组
     * @param {Element} iconElement - 折叠图标元素
     * @param {Object} paramData - 参数数据
     */
    function toggleParamVisibility(d, path, itemGroup, iconElement, paramData) {
        const nodeElement = d3.select(`#node-${d.id}`);
        const isNowCollapsed = !d._paramState[path]; // 切换折叠状态
        d._paramState[path] = isNowCollapsed;

        // 更新折叠图标
        d3.select(iconElement).text(isNowCollapsed ? '▶' : '▼');

        const childrenGroup = itemGroup.select('.param-children-group');
        const duration = 250; // 动画持续时间

        // 保存旧高度
        const oldNodeHeight = d.height;

        // 如果展开且子节点为空，绘制子节点内容
        if (!isNowCollapsed && childrenGroup.selectAll('*').empty()) {
            const depth = path.split('.').length - 2; // 计算深度
            const innerParams = { ...paramData };
            if (innerParams.hasOwnProperty('description')) {
                delete innerParams.description;
            }
            const childrenHeight = drawParamsRecursive(childrenGroup, d, innerParams, depth + 1, path);
            childrenGroup.attr('data-calculated-height', childrenHeight);
        }

        // 动画：折叠或展开子节点组
        if (isNowCollapsed) {
            childrenGroup.transition().duration(duration)
                .style('opacity', 0)
                .on('end', () => {
                    childrenGroup.style('display', 'none');
                    childrenGroup.selectAll('*').remove(); // 清理子节点
                    redrawNode(d.id); // 重新绘制节点
                });
        } else {
            childrenGroup.style('opacity', 0).style('display', null);
            childrenGroup.transition().duration(duration)
                .style('opacity', 1)
                .on('end', () => {
                    redrawNode(d.id); // 重新绘制节点
                });
        }

        // 动画期间，临时更新连接线
        nodeElement.select('.node-shape').transition().duration(duration)
            .tween('linkUpdater', function() {
                return function(t) {
                    updateConnectedLinks(d); // 实时更新连接线
                };
            });
    }

    // --- 主流程开始 ---

    // 绑定节点数据并创建节点组
    // 绑定节点数据
    const nodesData = Object.values(nodeMap);
    const nodesSelection = nodeGroup.selectAll('.node')
        .data(nodesData, d => d.id); // 使用 key 函数以便 D3 正确追踪对象

    // 创建新节点
    const nodes = nodesSelection.enter()
        .append('g')
        .attr('class', d => `node ${d.type}-node`) // 设置节点类名
        .attr('id', d => `node-${d.id}`) // 设置节点 ID
        .attr('transform', d => `translate(${d.x}, ${d.y + 30})`) // 初始位置，y 轴偏移 30px 用于动画
        .style('opacity', 0) // 初始透明度为 0
        .call(drag); // 应用拖拽行为

    // 对每个新节点，调用 drawNodeContent 进行绘制
    nodes.each(function(d) {
        drawNodeContent(d3.select(this), d);
    });

    // 合并新节点和已存在的节点，统一更新显示状态
    const allNodes = nodesSelection.merge(nodes);
    
    // 根据功能块状态控制节点显示/隐藏（包括新节点和已存在的节点）
    allNodes.each(function(d) {
        const nodeElement = d3.select(this);
        if (window.FunctionBlocks && window.FunctionBlocks.isEnabled()) {
            const shouldShow = window.FunctionBlocks.shouldShowNode(d.id);
            nodeElement.style('display', shouldShow ? null : 'none');
        } else {
            nodeElement.style('display', null);
        }
    });

    // 动画显示节点（只对新创建的节点应用动画）
    nodes.transition()
        .duration(800) // 动画持续时间 800ms
        .ease(d3.easeCubic) // 使用立方缓动函数
        .attr('transform', d => `translate(${d.x}, ${d.y})`) // 移动到最终位置
        .style('opacity', 1); // 渐变为完全不透明
    
    // 更新已存在节点的位置（不应用动画，立即更新）
    nodesSelection.exit().remove(); // 移除不再需要的节点

    // 双击事件：显示节点详情或添加到聊天
    nodes.on('dblclick', function(event, d) {
        event.stopPropagation();
        if (d._isDragging) {
            d._isDragging = false;
            return;
        }

        // 检查浮动聊天面板是否在Explain模式下打开
        if (window.AIChatPanel && window.AIChatPanel.isOpen && window.AIChatPanel.currentMode === 'Explain') {
            // 如果是，则将节点添加到聊天中，而不是显示详情
            console.log(`Canvas: Node ${d.id} double-clicked for chat.`);
            window.dispatchEvent(new CustomEvent('add-node-to-chat', {
                detail: { id: d.id, title: d.name || d.id }
            }));
        } else {
            // 否则，执行默认的双击操作
            showNodeDetails(d.id);
        }
    });

    // 右键事件：显示上下文菜单
    nodes.on('contextmenu', function(event, d) {
        event.preventDefault();
        event.stopPropagation();
        d3.selectAll('.node').classed('node-selected', false); // 取消所有节点选中状态
        d3.select(this).classed('node-selected', true); // 选中当前节点
        showNodeContextMenu(event.clientX, event.clientY, d.id, d.name); // 显示上下文菜单
    });

    // 单击事件：选中节点或关闭上下文菜单
    nodes.on('click', function(event, d) {
        // 如果点击的是折叠/展开图标，则不执行任何操作
        if (d3.select(event.target).classed('param-toggle-icon')) {
            return;
        }
        
        event.stopPropagation();
        if (d._isDragging) {
            d._isDragging = false;
            return;
        }

        // --- UNIFIED NODE SELECTION LOGIC ---
        // Check if the selection was initiated by the floating chat panel
        if (window.isSelectingForChatPanel) {
            console.log(`Canvas: Node ${d.id} selected for floating chat panel.`);
            window.dispatchEvent(new CustomEvent('node-selected', {
                detail: { id: d.id, title: d.name || d.id }
            }));
            // The chat panel is responsible for resetting the flag and cursor
            return; // Stop further processing
        }

        // --- AI Agent Integration: Explain Mode (for main input box) ---
        const agentContainer = document.getElementById('agent-container');
        // Check if agent is initialized and has its state attached
        if (agentContainer && agentContainer._state) {
            const agentState = agentContainer._state;
            if (agentState.currentMode === 'Explain') {
                const nodeIndex = agentState.selectedNodes.findIndex(n => n.id === d.id);
                
                if (nodeIndex > -1) {
                    // If node is already selected, remove it (toggle off)
                    agentState.selectedNodes.splice(nodeIndex, 1);
                } else {
                    // If node is not selected, add it to the list
                    agentState.selectedNodes.push({ id: d.id, name: d.name });
                }
                
                agentContainer._updateUI(); // Trigger UI update for the agent
            }
        }
        // --- End AI Agent Integration ---

        // 检查上下文菜单是否可见
        const isMenuVisible = d3.select('.context-menu').node() !== null;

        // 如果菜单可见，则隐藏它
        if (isMenuVisible) {
            hideContextMenu();
        }

        // 确保点击的不是输入框或选择框
        if (event.target.tagName.toLowerCase() !== 'input' && event.target.tagName.toLowerCase() !== 'select') {
            d3.selectAll('.node').classed('node-selected', false); // 取消所有节点选中状态
            d3.select(this).classed('node-selected', true); // 选中当前节点
            if (window.DebugPanel && window.DebugPanel.isEnabled && window.DebugPanel.isEnabled()) {
                window.DebugPanel.selectNode(d.id);
            }
        }
    });
}

/**
 * 绘制功能块（矩形背景和描述）
 * @param {d3.Selection} functionBlockGroup - 功能块SVG组
 */
// 将函数导出到全局作用域
window.drawFunctionBlocks = function drawFunctionBlocks(functionBlockGroup) {
    console.log('[Renderer] drawFunctionBlocks called');
    if (!window.FunctionBlocks || !window.FunctionBlocks.isEnabled()) {
        console.log('[Renderer] FunctionBlocks disabled or missing');
        // 功能块未启用，清空并返回
        functionBlockGroup.selectAll('*').remove();
        return;
    }
    
    const blocks = window.FunctionBlocks.getBlocks();
    console.log('[Renderer] Blocks to draw:', blocks);
    if (!blocks || blocks.length === 0) {
        console.log('[Renderer] No blocks to draw');
        // 没有功能块，清空并返回
        functionBlockGroup.selectAll('*').remove();
        return;
    }
    
    // 重新计算边界（因为节点位置可能已改变）
    if (window.FunctionBlocks.calculateBlockBounds) {
        window.FunctionBlocks.calculateBlockBounds();
    }
    
    // 清空现有功能块
    functionBlockGroup.selectAll('*').remove();
    
    blocks.forEach(block => {
        if (!block.bounds) {
            console.warn('[Renderer] Block missing bounds:', block.id);
            return; // 没有边界信息，跳过
        }
        console.log('[Renderer] Drawing block:', block.id, block.bounds);
        
        // 创建功能块组
        const blockGroup = functionBlockGroup.append('g')
            .attr('class', 'function-block')
            .attr('id', `function-block-${block.id}`)
            .attr('data-block-id', block.id);
        
        // 绘制背景矩形（统一使用蓝色）
        const defaultColor = 'rgba(33, 150, 243, 0.15)'; // 蓝色背景
        const strokeColor = 'rgba(33, 150, 243, 0.4)'; // 蓝色边框
        const rect = blockGroup.append('rect')
            .attr('x', block.bounds.x)
            .attr('y', block.bounds.y)
            .attr('width', block.bounds.width)
            .attr('height', block.bounds.height)
            .attr('rx', 12) // 圆角
            .attr('ry', 12)
            .style('fill', defaultColor)
            .style('stroke', strokeColor)
            .style('stroke-width', 2)
            .style('cursor', 'grab')
            .style('pointer-events', 'all');
        
        // 绘制描述文字
        const textGroup = blockGroup.append('g')
            .attr('class', 'function-block-text');
        rect.call(createFunctionBlockDragBehavior(rect, block, textGroup));
        
        const nodeIds = block.node_ids || block.nodeIds || [];
        const nodeCount = nodeIds.length;
        
        if (block.isExpanded) {
            // 展开状态：文本在顶部
            const text = textGroup.append('text')
                .attr('x', block.bounds.x + 15)
                .attr('y', block.bounds.y + 20)
                .attr('data-edit-type', 'description')
                .attr('data-block-id', block.id)
                .style('font-size', '14px')
                .style('font-weight', '500')
                .style('fill', '#252529')
                .style('font-family', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif')
                .style('cursor', 'pointer')
                .style('user-select', 'none')
                .text(block.description || '功能块');
        } else {
            const centerX = block.bounds.x + block.bounds.width / 2;
            const centerY = block.bounds.y + block.bounds.height / 2;
            const blockNodeIds = block.node_ids || block.nodeIds || [];
            const blockNodes = blockNodeIds
                .map(id => (window.nodeMap && window.nodeMap[id]) || (window.workflowData && window.workflowData.nodes && window.workflowData.nodes[id]))
                .filter(Boolean);
            const hasBranchNode = blockNodes.some(node => {
                const actionId = String(node.actionId || node.action_id || node.toolId || node.tool_id || node.type || node.name || node.title || '');
                const children = Array.isArray(node.children) ? node.children : [];
                const branchChildren = children.filter(child => child && child.type && child.type !== 'next').length;
                return /choosefrommenu|conditional|if|menu|controlflow/i.test(actionId) || branchChildren > 0 || children.length > 1;
            });
            const isTallBlock = block.bounds.height > Math.max(220, block.bounds.width * 0.62);
            const isBranchBlock = hasBranchNode || isTallBlock;
            const textWidth = Math.max(120, block.bounds.width - 56);
            const getWrappedLines = (value, fontSize, maxLines) => {
                const text = String(value || '').replace(/\s+/g, ' ').trim();
                if (!text) return [''];
                const charsPerLine = Math.max(4, Math.floor(textWidth / (fontSize * 0.58)));
                const lines = [];
                let current = '';
                Array.from(text).forEach(char => {
                    const next = current + char;
                    if (next.length > charsPerLine && current) {
                        lines.push(current.trim());
                        current = char.trimStart();
                    } else {
                        current = next;
                    }
                });
                if (current) lines.push(current.trim());
                if (lines.length > maxLines) {
                    const kept = lines.slice(0, maxLines);
                    const last = kept[maxLines - 1];
                    kept[maxLines - 1] = `${last.slice(0, Math.max(1, last.length - 3))}...`;
                    return kept;
                }
                return lines;
            };
            const fitText = (value, preferredSize, minSize, maxLines) => {
                for (let size = preferredSize; size >= minSize; size -= 2) {
                    const lines = getWrappedLines(value, size, maxLines);
                    const overflowed = lines[lines.length - 1].endsWith('...');
                    if (!overflowed || size === minSize) {
                        return { size, lines };
                    }
                }
                return { size: minSize, lines: getWrappedLines(value, minSize, maxLines) };
            };
            const renderCenteredLines = (selection, lines, lineHeight) => {
                selection.text(null);
                lines.forEach((line, index) => {
                    selection.append('tspan')
                        .attr('x', centerX)
                        .attr('dy', index === 0 ? 0 : lineHeight)
                        .text(line);
                });
            };

            rect
                .style('fill', 'rgba(239, 246, 255, 0.22)')
                .style('stroke', 'rgba(37, 99, 235, 0.52)')
                .style('stroke-width', 2.5)
                .style('stroke-dasharray', '10 7')
                .style('filter', 'drop-shadow(0 6px 14px rgba(15, 23, 42, 0.07))');

            const titleFit = fitText(block.description || '\u529f\u80fd\u5757', isBranchBlock ? 42 : 32, isBranchBlock ? 30 : 24, isBranchBlock ? 3 : 2);
            const titleY = titleFit.lines.length > 1
                ? centerY - (isBranchBlock ? 74 : 44)
                : centerY - (isBranchBlock ? 38 : 26);
            const titleText = textGroup.append('text')
                .attr('x', centerX)
                .attr('y', titleY)
                .attr('text-anchor', 'middle')
                .attr('data-edit-type', 'description')
                .attr('data-block-id', block.id)
                .style('font-size', `${titleFit.size}px`)
                .style('font-weight', '800')
                .style('fill', '#0f172a')
                .style('font-family', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif')
                .style('cursor', 'pointer')
                .style('user-select', 'none');
            renderCenteredLines(titleText, titleFit.lines, titleFit.size * 1.08);

            const hasDetail = block.detail && block.detail.trim().length > 0;
            const detailFit = fitText(
                hasDetail ? block.detail.trim() : '\u53cc\u51fb\u6dfb\u52a0\u8be6\u7ec6\u8bf4\u660e...',
                isBranchBlock ? 24 : 19,
                isBranchBlock ? 18 : 15,
                isBranchBlock ? 3 : 2
            );
            const detailY = titleY + (titleFit.lines.length * titleFit.size * 1.08) + (isBranchBlock ? 24 : 16);
            const detailText = textGroup.append('text')
                .attr('x', centerX)
                .attr('y', detailY)
                .attr('text-anchor', 'middle')
                .attr('data-edit-type', 'detail')
                .attr('data-block-id', block.id)
                .style('font-size', `${detailFit.size}px`)
                .style('font-weight', '600')
                .style('fill', hasDetail ? '#475569' : '#94a3b8')
                .style('font-family', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif')
                .style('cursor', 'pointer')
                .style('user-select', 'none')
                .style('font-style', hasDetail ? 'normal' : 'italic');
            renderCenteredLines(detailText, detailFit.lines, detailFit.size * 1.15);

            const countText = `\u5305\u542b ${nodeCount} \u4e2a\u8282\u70b9`;
            const countY = Math.min(
                block.bounds.y + block.bounds.height - 30,
                detailY + (detailFit.lines.length * detailFit.size * 1.15) + (isBranchBlock ? 30 : 22)
            );
            const countFontSize = isBranchBlock ? 20 : 16;
            const countWidth = Math.max(isBranchBlock ? 166 : 136, String(countText).length * (isBranchBlock ? 17 : 14) + 34);
            textGroup.append('rect')
                .attr('x', centerX - countWidth / 2)
                .attr('y', countY - (isBranchBlock ? 28 : 23))
                .attr('width', countWidth)
                .attr('height', isBranchBlock ? 40 : 32)
                .attr('rx', isBranchBlock ? 20 : 16)
                .attr('ry', isBranchBlock ? 20 : 16)
                .style('fill', 'rgba(255, 255, 255, 0.76)')
                .style('stroke', 'rgba(191, 219, 254, 0.9)')
                .style('stroke-width', 1)
                .style('pointer-events', 'none');

            textGroup.append('text')
                .attr('x', centerX)
                .attr('y', countY)
                .attr('text-anchor', 'middle')
                .style('font-size', `${countFontSize}px`)
                .style('font-weight', '700')
                .style('fill', '#2563eb')
                .style('font-family', '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif')
                .style('pointer-events', 'none')
                .style('user-select', 'none')
                .text(countText);
        }

        // 双击文本时启动内联编辑
        textGroup.selectAll('text[data-edit-type]').on('dblclick', function(event) {
            event.stopPropagation();
            const textElement = d3.select(this);
            const editType = textElement.attr('data-edit-type');
            const blockId = textElement.attr('data-block-id');
            const currentText = textElement.text();
            
            if (!blockId || !editType) return;
            
            // 获取文本位置和样式
            const x = parseFloat(textElement.attr('x'));
            const y = parseFloat(textElement.attr('y'));
            const textAnchor = textElement.attr('text-anchor') || 'start';
            const fontSize = textElement.style('font-size');
            const fontWeight = textElement.style('font-weight');
            const fill = textElement.style('fill');
            
            // 计算输入框位置（考虑 text-anchor）
            let inputX = x;
            let inputY = y;
            const textWidth = textElement.node().getBBox().width;
            if (textAnchor === 'middle') {
                inputX = x - textWidth / 2;
            }
            inputY = y - parseFloat(fontSize) * 0.35; // 调整垂直对齐
            
            // 隐藏原文本
            textElement.style('display', 'none');
            
            // 创建输入框
            const foreignObject = textGroup.append('foreignObject')
                .attr('x', inputX - 5)
                .attr('y', inputY - 15)
                .attr('width', Math.max(textWidth + 20, 200))
                .attr('height', 30);
            
            const input = document.createElementNS('http://www.w3.org/1999/xhtml', 'input');
            input.type = 'text';
            // 如果是占位符文本，输入框初始为空
            input.value = (currentText === '双击添加详细说明...') ? '' : currentText;
            input.style.cssText = `
                width: 100%;
                height: 100%;
                padding: 4px 8px;
                border: 2px solid #3b82f6;
                border-radius: 4px;
                font-size: ${fontSize};
                font-weight: ${fontWeight};
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                color: ${fill};
                background: white;
                outline: none;
                box-sizing: border-box;
            `;
            
            foreignObject.node().appendChild(input);
            input.focus();
            // 将光标定位到文本末尾，而不是选中全部文本
            input.setSelectionRange(input.value.length, input.value.length);
            
            // 保存函数
            const saveEdit = () => {
                let newValue = input.value.trim();
                // 如果是详细说明且输入的是占位符文本，则清空
                if (editType === 'detail' && (newValue === '双击添加详细说明...' || newValue === '')) {
                    newValue = '';
                }
                if (newValue !== currentText && !(editType === 'detail' && currentText === '双击添加详细说明...' && newValue === '')) {
                    if (editType === 'description') {
                        if (window.FunctionBlocks && window.FunctionBlocks.updateDescription) {
                            window.FunctionBlocks.updateDescription(blockId, newValue);
                        }
                    } else if (editType === 'detail') {
                        if (window.FunctionBlocks && window.FunctionBlocks.updateDetail) {
                            window.FunctionBlocks.updateDetail(blockId, newValue);
                        }
                    }
                }
                foreignObject.remove();
                textElement.style('display', null);
            };
            
            // 取消编辑函数
            const cancelEdit = () => {
                foreignObject.remove();
                textElement.style('display', null);
            };
            
            // 绑定事件
            input.addEventListener('blur', saveEdit);
            input.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    input.blur();
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelEdit();
                }
            });
        });
        
        // 右键菜单（在矩形和文本上）
        rect.on('contextmenu', function(event) {
            event.preventDefault();
            event.stopPropagation();
            if (window.FunctionBlocks && window.FunctionBlocks.showContextMenu) {
                window.FunctionBlocks.showContextMenu(event.clientX, event.clientY, block.id);
            }
        });
        
        // 文本组也可以右键
        textGroup.on('contextmenu', function(event) {
            event.preventDefault();
            event.stopPropagation();
            if (window.FunctionBlocks && window.FunctionBlocks.showContextMenu) {
                window.FunctionBlocks.showContextMenu(event.clientX, event.clientY, block.id);
            }
        });
    });
    
    console.log('[FunctionBlocks] 已绘制', blocks.length, '个功能块');
}

/**
 * 编辑功能块描述
 */
function editBlockDescription(blockId, currentDescription) {
    const newDescription = prompt('请输入功能块描述:', currentDescription || '功能块');
    if (newDescription !== null && window.FunctionBlocks) {
        window.FunctionBlocks.updateDescription(blockId, newDescription);
    }
}

/**
 * 显示功能块右键菜单
 */
function showFunctionBlockContextMenu(x, y, blockId) {
    // 隐藏现有菜单（包括普通上下文菜单）
    const existingMenus = document.querySelectorAll('.function-block-context-menu, .context-menu');
    existingMenus.forEach(menu => menu.remove());
    
    const menu = document.createElement('div');
    menu.className = 'function-block-context-menu context-menu';
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    
    const items = [
        { label: '展开/折叠当前Block', action: 'toggle' },
        { label: '一键全部展开', action: 'expand_all' },
        { label: '一键全部折叠', action: 'collapse_all' },
        { label: '编辑描述', action: 'edit' }
    ];
    
    items.forEach(item => {
        const menuItem = document.createElement('div');
        menuItem.className = 'context-menu-item';
        menuItem.textContent = item.label;
        menuItem.onclick = (e) => {
            e.stopPropagation();
            menu.remove();
            
            if (window.FunctionBlocks) {
                switch(item.action) {
                    case 'toggle':
                        window.FunctionBlocks.toggleBlock(blockId);
                        break;
                    case 'expand_all':
                        window.FunctionBlocks.expandAll();
                        break;
                    case 'collapse_all':
                        window.FunctionBlocks.collapseAll();
                        break;
                    case 'edit':
                        const block = window.FunctionBlocks.getBlocks().find(b => b.id === blockId);
                        if (block) {
                            editBlockDescription(blockId, block.description);
                        }
                        break;
                }
            }
        };
        menu.appendChild(menuItem);
    });
    
    document.body.appendChild(menu);
    
    // 点击其他地方关闭菜单
    setTimeout(() => {
        const closeMenu = function(e) {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        };
        document.addEventListener('click', closeMenu);
    }, 0);
}

// 更新与节点相连的连接线
function updateConnectedLinks(node) {
    // 查找所有与该节点相连的连接线
    Object.values(nodeMap).forEach(sourceNode => {
        sourceNode.children.forEach(child => {
            if (child.type === 'join' || child.type === 'next_after_loop') {
                return;
            }
            if (child.nodeId === node.id || sourceNode.id === node.id) {
                const source = sourceNode;
                const target = nodeMap[child.nodeId];
                if (!target) {
                    return;
                }
                const linkId = getLinkDomId(source.id, target.id, child.type);
                const linkElement = d3.select(document.getElementById(linkId));
                
                if (!linkElement.empty()) {
                    const points = calculateLinkPoints(source, target, child.type);
                    const pathData = createPathFromPoints(points);
                    linkElement.attr('d', pathData);
                    
                    // 确保箭头正确应用
                    if (child.type === 'true') {
                        linkElement.attr('marker-end', 'url(#arrowhead-true)');
                    } else if (child.type === 'false') {
                        linkElement.attr('marker-end', 'url(#arrowhead-false)');
                    } else if (child.type === 'back') {
                        linkElement.attr('marker-end', 'url(#arrowhead-back)');
                    } else {
                        linkElement.attr('marker-end', 'url(#arrowhead)');
                    }
                }
            }
        });
    });
}

/**
 * Finds leaf nodes in the current workflow graph.
 * A leaf node is a node that has no outgoing connections (children), or only back-loops.
 * @returns {Array} An array of leaf node objects, sorted by position.
 */
function findLeafNodes() {
    if (!window.nodeMap) return [];
    
    return Object.values(window.nodeMap).filter(node => {
        // Exclude start node, and end node (unless we want to predict after end node? usually not)
        if (node.type === 'start' || node.type === 'end') return false;

        // If no children, it's a leaf
        if (!node.children || node.children.length === 0) return true;

        // If it has children, check if they are all 'back' links (loops)
        // or if they point to non-existent nodes (dangling pointers)
        const hasRealOutgoingLink = node.children.some(child => {
            return child.type !== 'back' && window.nodeMap[child.nodeId];
        });

        return !hasRealOutgoingLink;
    }).sort((a, b) => b.x - a.x || b.y - a.y); // Right-most and bottom-most first
}

/**
 * 渲染预测节点（精准对齐垂直位置）
 */
function renderPredictedNodes(predictedTools) {
    console.log('[DEBUG] renderPredictedNodes called with tools:', predictedTools);

    if (!svg || !zoomGroup) {
        console.error('[DEBUG] SVG or zoomGroup context is not available for rendering predicted nodes.');
        return;
    }

    clearPredictedNodes();

    const leafNodes = findLeafNodes();
    if (leafNodes.length === 0) {
        console.warn('[DEBUG] No leaf nodes found to attach predictions to. Aborting.');
        return;
    }
    const lastNode = leafNodes[0];
    console.log('[DEBUG] Attaching predictions to last leaf node:', lastNode);

    const lastNodeX = lastNode.x;
    const lastNodeY = lastNode.y;
    const lastNodeHeight = lastNode.height || 60;
    const lastNodeWidth = lastNode.width || 330;

    const nodeGroup = zoomGroup.select('.nodes');
    const linkGroup = zoomGroup.select('.links');

    if (nodeGroup.empty() || linkGroup.empty()) {
        console.error("[DEBUG] Node or Link group not found in zoomGroup.");
        return;
    }

    const NODE_WIDTH = 320;
    const NODE_HEIGHT = 60;
    // 🔥 可全局调整的垂直补偿值（核心！）
    const VERTICAL_OFFSET = 10; // 调整这个值：0~20之间，直到视觉对齐

    predictedTools.forEach((tool, index) => {
        const newNodeId = `predicted-node-${index}`;
        const gap = 150;
        const newX = lastNodeX + lastNodeWidth + gap;
        const newY = lastNodeY + (index * (NODE_HEIGHT + 40)) - ((predictedTools.length - 1) * (NODE_HEIGHT + 40) / 2);

        console.log(`[DEBUG] Creating predicted node #${index} for tool '${tool.name}' at (x:${newX}, y:${newY})`);

        const isPrimary = index === 0;
        const nodeClass = isPrimary ? 'node predicted-node predicted-node-primary' : 'node predicted-node';

        const newNodeGroup = nodeGroup.append('g')
            .attr('id', newNodeId)
            .attr('class', nodeClass)
            .attr('transform', `translate(${newX}, ${newY})`);

        newNodeGroup.append('rect')
            .attr('class', 'node-shape')
            .attr('width', NODE_WIDTH)
            .attr('height', NODE_HEIGHT)
            .attr('rx', 14)
            .attr('ry', 14);
        
        newNodeGroup.append('text')
            .attr('x', NODE_WIDTH / 2)
            .attr('y', NODE_HEIGHT / 2)
            .attr('text-anchor', 'middle')
            .attr('dominant-baseline', 'middle')
            .style('fill', '#333')
            .style('font-weight', '500')
            .text(tool.name_zh || tool.name);

        if (isPrimary) {
            const badgeFO = newNodeGroup.append('foreignObject')
                .attr('x', -12)
                .attr('y', -12)
                .attr('width', 24)
                .attr('height', 24);

            const badgeDiv = badgeFO.append('xhtml:div')
                .attr('class', 'predicted-node-badge')
                .html('⭐');
        }

        // ====================== 终极修复的点击事件 ======================
        newNodeGroup.on('click', function() {
            console.log(`[DEBUG] Predicted node for '${tool.name}' clicked.`);

            const toolTemplate = tool;
            if (!toolTemplate || !toolTemplate.template) {
                console.error(`[DEBUG] Invalid tool template for: ${tool.name}`, toolTemplate);
                return;
            }

            // 精准对齐：末尾节点Y + 全局补偿值
            const targetRealY = lastNodeY + VERTICAL_OFFSET;
            const targetRealX = lastNodeX + lastNodeWidth + 50;

            // 反向计算传入坐标
            let inputX = targetRealX;
            let inputY = targetRealY;
            if (svg && !svg.empty()) {
                try {
                    const transform = d3.zoomTransform(svg.node());
                    inputX = targetRealX * transform.k + transform.x;
                    inputY = targetRealY * transform.k + transform.y;
                    inputX += NODE_WIDTH / 2;
                    inputY += NODE_HEIGHT / 2;
                } catch (e) {
                    console.warn("[DEBUG] 计算画布坐标失败，使用默认值:", e);
                }
            }
            inputX = !isNaN(inputX) ? inputX : targetRealX;
            inputY = !isNaN(inputY) ? inputY : targetRealY;
            console.log(`[DEBUG] 目标实际坐标: (${targetRealX}, ${targetRealY})，传入坐标: (${inputX}, ${inputY})`);

            // 临时跳过布局计算
            const originalCalculateLayout = window.calculateLayout;
            window.calculateLayout = function() {
                console.log("[DEBUG] 临时跳过calculateLayout，避免节点垂直错位");
            };

            // 创建新节点
            const newActualNode = window.addNewNodeToWorkflow(toolTemplate, inputX, inputY);

            // 恢复原布局方法
            window.calculateLayout = originalCalculateLayout;

            if (!newActualNode || !newActualNode.id) {
                console.error("[DEBUG] Failed to create a new node from the template or node is invalid.");
                return;
            }

            // 锁定新节点位置
            newActualNode.x = targetRealX;
            newActualNode.y = targetRealY;
            newActualNode.manuallyPositioned = true;
            if (workflowData.nodes[newActualNode.id]) {
                workflowData.nodes[newActualNode.id].x = targetRealX;
                workflowData.nodes[newActualNode.id].y = targetRealY;
                workflowData.nodes[newActualNode.id].manuallyPositioned = true;
            }
            console.log(`[DEBUG] New node ${newActualNode.id} locked at (${newActualNode.x}, ${newActualNode.y})`);

            // 关联节点
            if (workflowData.nodes[lastNode.id]) {
                workflowData.nodes[lastNode.id].next = newActualNode.id;
                console.log(`[DEBUG] Connecting leaf node ${lastNode.id} to new node ${newActualNode.id}`);
            } else {
                console.warn(`[DEBUG] Previous leaf node ${lastNode.id} not found in workflowData. Cannot create connection.`);
            }

            // 清除预测节点
            clearPredictedNodes();

            // 仅重建映射+重绘
            if (window.buildNodeMap) window.buildNodeMap();
            if (window.drawWorkflow) window.drawWorkflow();

            console.log("[DEBUG] Workflow updated and redrawn after adding and connecting predicted node.");
        });

        // 绘制预测连线
        const sourceX = lastNodeX + lastNodeWidth;
        const sourceY = lastNodeY + (lastNodeHeight / 2);
        const targetX = newX;
        const targetY = newY + (NODE_HEIGHT / 2);
        
        console.log(`[DEBUG] Drawing predicted link from (${sourceX}, ${sourceY}) to (${targetX}, ${targetY})`);

        const linkPath = d3.path();
        linkPath.moveTo(sourceX, sourceY);
        const midX = sourceX + (targetX - sourceX) / 2;
        linkPath.bezierCurveTo(midX, sourceY, midX, targetY, targetX, targetY);

        const linkClass = isPrimary ? 'link predicted-link predicted-link-primary' : 'link predicted-link';

        linkGroup.insert('path', ':first-child')
            .attr('class', linkClass)
            .attr('d', linkPath.toString());
    });
    console.log(`[DEBUG] Finished rendering ${predictedTools.length} predicted nodes.`);
}

function clearPredictedNodes() {
    console.log("[DEBUG] clearPredictedNodes called.");
    if (!zoomGroup) return;
    const removedNodes = zoomGroup.select('.nodes').selectAll('.predicted-node').remove();
    const removedLinks = zoomGroup.select('.links').selectAll('.predicted-link').remove();
    console.log(`[DEBUG] Removed ${removedNodes.size()} predicted nodes and ${removedLinks.size()} predicted links.`);
}

// 初始化时标记所有节点为手动定位
function markAllNodesAsManuallyPositioned() {
    if (typeof workflowData === 'object' && workflowData.nodes) {
        Object.values(workflowData.nodes).forEach(node => {
            node.manuallyPositioned = true;
        });
    }
    if (typeof nodeMap === 'object') {
        Object.values(nodeMap).forEach(node => {
            node.manuallyPositioned = true;
        });
    }
    console.log("[DEBUG] 所有节点已标记为手动定位");
}
markAllNodesAsManuallyPositioned();

function clearPredictedNodes() {
    console.log("[DEBUG] clearPredictedNodes called.");
    if (!zoomGroup) return;
    const removedNodes = zoomGroup.select('.nodes').selectAll('.predicted-node').remove();
    const removedLinks = zoomGroup.select('.links').selectAll('.predicted-link').remove();
    console.log(`[DEBUG] Removed ${removedNodes.size()} predicted nodes and ${removedLinks.size()} predicted links.`);
}

// 初始化时标记所有节点为手动定位（兜底）
function markAllNodesAsManuallyPositioned() {
    if (typeof workflowData === 'object' && workflowData.nodes) {
        Object.values(workflowData.nodes).forEach(node => {
            node.manuallyPositioned = true;
        });
    }
    if (typeof nodeMap === 'object') {
        Object.values(nodeMap).forEach(node => {
            node.manuallyPositioned = true;
        });
    }
    console.log("[DEBUG] 所有节点已标记为手动定位");
}
markAllNodesAsManuallyPositioned();

function clearPredictedNodes() {
    console.log("[DEBUG] clearPredictedNodes called.");
    if (!zoomGroup) return;
    const removedNodes = zoomGroup.select('.nodes').selectAll('.predicted-node').remove();
    const removedLinks = zoomGroup.select('.links').selectAll('.predicted-link').remove();
    console.log(`[DEBUG] Removed ${removedNodes.size()} predicted nodes and ${removedLinks.size()} predicted links.`);
}

// 可选：初始化时标记所有节点为手动定位
function markAllNodesAsManuallyPositioned() {
    if (typeof workflowData === 'object' && workflowData.nodes) {
        Object.values(workflowData.nodes).forEach(node => {
            node.manuallyPositioned = true;
        });
    }
    if (typeof nodeMap === 'object') {
        Object.values(nodeMap).forEach(node => {
            node.manuallyPositioned = true;
        });
    }
    console.log("[DEBUG] 所有节点已标记为手动定位");
}
// 页面加载后调用
markAllNodesAsManuallyPositioned();

// 确保clearPredictedNodes能正确清除预测元素
function clearPredictedNodes() {
    console.log("[DEBUG] clearPredictedNodes called.");
    if (!zoomGroup) return;
    const removedNodes = zoomGroup.select('.nodes').selectAll('.predicted-node').remove();
    const removedLinks = zoomGroup.select('.links').selectAll('.predicted-link').remove();
    console.log(`[DEBUG] Removed ${removedNodes.size()} predicted nodes and ${removedLinks.size()} predicted links.`);
}

/**
 * 补充：修复clearPredictedNodes可能的漏清问题（确保预测节点被正确移除）
 */
function clearPredictedNodes() {
    console.log("[DEBUG] clearPredictedNodes called.");
    if (!zoomGroup) return;
    // 移除所有预测节点和连线
    const removedNodes = zoomGroup.select('.nodes').selectAll('.predicted-node').remove();
    const removedLinks = zoomGroup.select('.links').selectAll('.predicted-link').remove();
    console.log(`[DEBUG] Removed ${removedNodes.size()} predicted nodes and ${removedLinks.size()} predicted links.`);
}

function clearPredictedNodes() {
    console.log('[DEBUG] clearPredictedNodes called.');
    if (zoomGroup) {
        const selection = zoomGroup.selectAll('.predicted-node, .predicted-link');
        const count = selection.size();
        selection.remove();
        console.log(`[DEBUG] Removed ${count} predicted elements.`);
    } else {
        console.warn('[DEBUG] zoomGroup not available, cannot clear predicted nodes.');
    }
}

// Make sure the renderer object exists and attach the functions
if (!window.workflowRenderer) {
    window.workflowRenderer = {};
}
// Bind the functions to the window scope so `this` is not an issue
window.workflowRenderer.renderPredictedNodes = renderPredictedNodes;
window.workflowRenderer.clearPredictedNodes = clearPredictedNodes;
