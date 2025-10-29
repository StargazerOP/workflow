// 绑定所有事件
function bindEvents() {
    // 绑定保存按钮事件
    const saveButton = document.getElementById('save-button');
    if (saveButton) {
        saveButton.onclick = saveWorkflow;
    }

    // 绑定文件上传事件
    const fileInput = document.getElementById('workflow-file-input');
    if (fileInput) {
        fileInput.onchange = handleWorkflowFileUpload;
    }

    // 绑定撤销/重做按钮事件
    const undoButton = document.getElementById('undo-button');
    if (undoButton && window.HistoryManager) {
        undoButton.onclick = () => window.HistoryManager.undo();
    }
    const redoButton = document.getElementById('redo-button');
    if (redoButton && window.HistoryManager) {
        redoButton.onclick = () => window.HistoryManager.redo();
    }

    // 绑定全局点击事件，用于隐藏上下文菜单
    document.addEventListener('click', hideContextMenu);

    // 绑定窗口大小调整事件
    window.onresize = debounce(() => {
        console.log("窗口大小改变，重新绘制工作流...");
        let savedTransform = null;
        if (svg && !svg.empty()) {
            try {
                savedTransform = d3.zoomTransform(svg.node());
            } catch (e) {
                console.warn("获取缩放变换时出错:", e);
            }
        }
        
        drawWorkflow();
        
        if (savedTransform && svg && !svg.empty()) {
            try {
                const zoom = d3.zoom()
                    .scaleExtent([0.1, 3])
                    .on('zoom', function(event) {
                        zoomGroup.attr('transform', event.transform);
                    })
                    .filter(event => !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown'));
                
                svg.call(zoom);
                svg.call(zoom.transform, savedTransform);
            } catch (e) {
                console.error("应用缩放变换时出错:", e);
            }
        }
    }, 250);
}

// 创建节点拖拽行为
function createDragBehavior() {
    let startX, startY;
    return d3.drag()
        .on('start', function(event, d) {
            d3.select(this).raise().classed('node-dragging', true);
            startX = d.x;
            startY = d.y;
            d._isDragging = false;
        })
        .on('drag', function(event, d) {
            const dx = event.x - startX;
            const dy = event.y - startY;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                d._isDragging = true;
            }
            d.x += event.dx;
            d.y += event.dy;
            d.manuallyPositioned = true;
            d3.select(this).attr('transform', `translate(${d.x}, ${d.y})`);
            updateConnectedLinks(d);
        })
        .on('end', function(event, d) {
            d3.select(this).classed('node-dragging', false);
            if (d._isDragging) {
                if (window.HistoryManager) {
                    window.HistoryManager.push();
                }
            }
            setTimeout(() => { d._isDragging = false; }, 0);
        });
}

// 显示节点详情
function showNodeDetails(nodeId) {
    const node = nodeMap[nodeId];
    if (!node) return;

    const panel = document.getElementById('node-detail-panel');
    const content = document.getElementById('node-detail-content');
    
    d3.selectAll('.node').classed('highlighted-node', false);
    d3.select(`#node-${nodeId}`).classed('highlighted-node', true);

    panel.classList.remove('hidden');
    panel.dataset.currentNodeId = nodeId;
    content.innerHTML = '';

    const title = document.createElement('h3');
    title.textContent = node.name || '节点详情';
    content.appendChild(title);

    const idPara = document.createElement('p');
    idPara.innerHTML = `<strong>ID:</strong> ${node.id}`;
    content.appendChild(idPara);

    const typePara = document.createElement('p');
    typePara.innerHTML = `<strong>Type:</strong> ${node.type}`;
    content.appendChild(typePara);

    if (node.tool && node.tool.name) {
        const toolNamePara = document.createElement('p');
        toolNamePara.innerHTML = `<strong>Tool:</strong> ${node.tool.name}`;
        content.appendChild(toolNamePara);
    }

    if (node.tool && node.tool.params) {
        const paramsTitle = document.createElement('h4');
        paramsTitle.textContent = '参数';
        content.appendChild(paramsTitle);
        const paramsContainer = document.createElement('div');
        paramsContainer.className = 'params-container';
        content.appendChild(paramsContainer);
        updateNodeDetails(nodeId, paramsContainer);
    }
}

// 更新节点详情面板
function updateNodeDetails(nodeId, container) {
    const node = nodeMap[nodeId];
    if (!node || !node.tool || !node.tool.params) return;

    container.innerHTML = '';

    function buildParamsUI(params, parentElement, pathPrefix) {
        Object.entries(params).forEach(([key, value]) => {
            const paramPath = pathPrefix ? `${pathPrefix}.${key}` : key;
            const paramDiv = document.createElement('div');
            paramDiv.className = 'param-item';

            if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                const details = document.createElement('details');
                details.open = true;
                const summary = document.createElement('summary');
                summary.textContent = key;
                details.appendChild(summary);
                const nestedContainer = document.createElement('div');
                nestedContainer.className = 'nested-params';
                details.appendChild(nestedContainer);
                paramDiv.appendChild(details);
                buildParamsUI(value, nestedContainer, paramPath);
            } else {
                const label = document.createElement('label');
                label.textContent = key;
                paramDiv.appendChild(label);

                const valueContainer = document.createElement('div');
                valueContainer.className = 'param-value-container';

                const modeSelector = document.createElement('select');
                modeSelector.innerHTML = '<option value="input">输入</option><option value="reference">引用</option>';
                modeSelector.className = 'param-mode-selector';
                const isRef = isReference(value);
                modeSelector.value = isRef ? 'reference' : 'input';
                valueContainer.appendChild(modeSelector);

                const createValueControl = (isReferenceMode) => {
                    const oldControl = valueContainer.querySelector('.param-input, .param-selector');
                    if (oldControl) oldControl.remove();
                    let newControl;

                    if (isReferenceMode) {
                        newControl = document.createElement('select');
                        newControl.className = 'param-selector';
                        const availableRefs = getAvailableReferences();
                        newControl.innerHTML = '<option value="">选择引用...</option>' + availableRefs.map(r => `<option value="${r.value}" data-type="${r.type}" data-output-name="${r.outputName || ''}">${r.label}</option>`).join('');
                        const currentRefValue = findReferenceValue(value);
                        if (currentRefValue) {
                            newControl.value = currentRefValue;
                        }
                        newControl.onchange = function() {
                            const selectedOption = this.options[this.selectedIndex];
                            if (!selectedOption || !this.value) return;
                            const type = selectedOption.dataset.type;
                            const selectedValue = this.value;
                            let newValueObject;
                            if (type === 'uuid') {
                                const outputName = selectedOption.dataset.outputName;
                                newValueObject = {
                                    "Value": {
                                        "OutputUUID": selectedValue,
                                        "Type": "ActionOutput",
                                        "OutputName": outputName
                                    },
                                    "WFSerializationType": "WFTextTokenAttachment"
                                };
                            } else {
                                newValueObject = selectedValue;
                            }
                            updateNodeWithoutRedraw(nodeId, `tool.params.${paramPath}`, newValueObject);
                        };
                    } else {
                        newControl = document.createElement('input');
                        newControl.type = 'text';
                        newControl.className = 'param-input';
                        newControl.value = (typeof value === 'object' && value !== null) ? JSON.stringify(value) : value;
                        newControl.onchange = function() {
                            let newValue = this.value;
                            try {
                                newValue = JSON.parse(newValue);
                            } catch (e) {}
                            updateNodeWithoutRedraw(nodeId, `tool.params.${paramPath}`, newValue);
                        };
                    }
                    valueContainer.appendChild(newControl);
                };

                modeSelector.onchange = function() {
                    createValueControl(this.value === 'reference');
                };

                createValueControl(isRef);
                paramDiv.appendChild(valueContainer);
            }
            parentElement.appendChild(paramDiv);
        });
    }

    buildParamsUI(node.tool.params, container, '');
}

// 显示节点上下文菜单
function showNodeContextMenu(x, y, nodeId, nodeName) {
    hideContextMenu();
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;

    const items = [
        { label: '在节点后插入', action: 'insert_after' },
        { label: '替换此节点', action: 'replace' },
        { label: '删除此节点', action: 'delete' }
    ];

    items.forEach(item => {
        const menuItem = document.createElement('div');
        menuItem.className = 'context-menu-item';
        menuItem.textContent = item.label;
        menuItem.onclick = (e) => {
            e.stopPropagation();
            hideContextMenu();
            switch (item.action) {
                case 'insert_after':
                    // 可以在这里打开一个工具选择器
                    alert(`在此处插入新节点（功能待实现）`);
                    break;
                case 'replace':
                    alert(`替换节点 ${nodeName}（功能待实现）`);
                    break;
                case 'delete':
                    if (confirm(`确定要删除节点 "${nodeName || nodeId}" 吗？`)) {
                        deleteNode(nodeId);
                    }
                    break;
            }
        };
        menu.appendChild(menuItem);
    });

    document.body.appendChild(menu);
}

// 隐藏上下文菜单
function hideContextMenu() {
    const menu = document.querySelector('.context-menu');
    if (menu) {
        menu.remove();
    }
}

// 删除节点
function deleteNode(nodeId) {
    if (!workflowData.nodes[nodeId]) return;

    const nodeToDelete = nodeMap[nodeId];
    const parents = nodeToDelete.parents || [];
    const children = nodeToDelete.children.map(c => c.nodeId);

    delete workflowData.nodes[nodeId];

    parents.forEach(parentId => {
        const parentNode = workflowData.nodes[parentId];
        if (parentNode) {
            if (parentNode.next === nodeId) parentNode.next = children[0] || null;
            if (parentNode.true_branch === nodeId) parentNode.true_branch = children[0] || null;
            if (parentNode.false_branch === nodeId) parentNode.false_branch = children[0] || null;
        }
    });

    if (window.HistoryManager) {
        window.HistoryManager.push();
    }

    buildNodeMap();
    calculateLayout();
    drawWorkflow();
}

// 添加新节点
function addNode(nodeData) {
    const newNodeId = `node_${nodeIdCounter++}`;
    workflowData.nodes[newNodeId] = nodeData;

    if (window.HistoryManager) {
        window.HistoryManager.push();
    }

    buildNodeMap();
    calculateLayout();
    drawWorkflow();
    return newNodeId;
}

// 在指定节点后插入新节点
function insertNodeAfter(targetNodeId, newNodeData) {
    const targetNode = workflowData.nodes[targetNodeId];
    if (!targetNode) return;

    const originalNext = targetNode.next;
    const newNodeId = `node_${nodeIdCounter++}`;

    targetNode.next = newNodeId;
    newNodeData.next = originalNext;
    workflowData.nodes[newNodeId] = newNodeData;

    if (window.HistoryManager) {
        window.HistoryManager.push();
    }

    buildNodeMap();
    calculateLayout();
    drawWorkflow();
}

// 替换节点
function replaceNode(nodeId, newNodeData) {
    const oldNode = nodeMap[nodeId];
    if (!oldNode) return;

    newNodeData.next = oldNode.next;
    workflowData.nodes[nodeId] = newNodeData;

    if (window.HistoryManager) {
        window.HistoryManager.push();
    }

    buildNodeMap();
    calculateLayout();
    drawWorkflow();
}

// 设置侧边栏
function setupSidebar() {
    const sidebar = document.getElementById('sidebar-content');
    if (!sidebar) return;

    Object.entries(toolboxItems).forEach(([category, items]) => {
        const categoryDiv = document.createElement('div');
        categoryDiv.className = 'sidebar-category';
        const categoryTitle = document.createElement('h3');
        categoryTitle.textContent = category;
        categoryDiv.appendChild(categoryTitle);

        items.forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'sidebar-item';
            itemDiv.textContent = item.name;
            itemDiv.draggable = true;
            itemDiv.ondragstart = (event) => {
                event.dataTransfer.setData('application/json', JSON.stringify(item));
            };
            categoryDiv.appendChild(itemDiv);
        });
        sidebar.appendChild(categoryDiv);
    });

    const container = document.getElementById('workflow-container');
    container.ondragover = (event) => {
        event.preventDefault();
    };
    container.ondrop = (event) => {
        event.preventDefault();
        const nodeData = JSON.parse(event.dataTransfer.getData('application/json'));
        const cleanNodeData = processRawNodeData(nodeData);
        addNode(cleanNodeData);
    };
}

// 更新节点数据而不重绘整个工作流
function updateNodeWithoutRedraw(nodeId, paramPath, value) {
    const node = workflowData.nodes[nodeId];
    if (!node) return;

    try {
        const pathParts = paramPath.split('.');
        let current = node;
        for (let i = 0; i < pathParts.length - 1; i++) {
            current = current[pathParts[i]];
        }
        current[pathParts[pathParts.length - 1]] = value;

        if (window.HistoryManager) {
            window.HistoryManager.push();
        }
        
        buildNodeMap();
        updateNodeDetails(nodeId, document.getElementById('node-detail-content').querySelector('.params-container'));
        redrawNode(nodeId);

    } catch (error) {
        console.error(`更新节点参数失败: ${error}`);
    }
}

// 获取可用的引用
function getAvailableReferences() {
    const references = [];
    Object.values(nodeMap).forEach(node => {
        if (node.tool && node.tool.params && node.tool.params.UUID) {
            references.push({
                label: `${node.name || node.id} (ActionOutput)`,
                value: node.tool.params.UUID,
                type: 'uuid',
                outputName: node.tool.params.WFInput?.Value?.OutputName || node.name
            });
        }
        if (node.tool && node.tool.output_var) {
            references.push({
                label: `${node.tool.output_var} (Variable)`,
                value: `\${${node.tool.output_var}}`,
                type: 'variable',
                outputName: node.tool.output_var
            });
        }
    });
    return references;
}

// 检查值是否为引用
function isReference(value) {
    if (typeof value === 'string' && value.startsWith('${') && value.endsWith('}')) {
        return true;
    }
    if (typeof value === 'object' && value !== null) {
        return findReferenceValue(value) !== null;
    }
    return false;
}

// 查找引用值
function findReferenceValue(obj) {
    if (typeof obj !== 'object' || obj === null) return null;
    for (const key in obj) {
        if (key === 'OutputUUID' && typeof obj[key] === 'string') {
            return obj[key];
        }
        if (typeof obj[key] === 'object') {
            const result = findReferenceValue(obj[key]);
            if (result) return result;
        }
    }
    return null;
}

// 获取节点菜单路径
function getNodeMenuPath(nodeData) {
    const actionIdentifier = nodeData.tool ? nodeData.tool.name : null;
    if (!actionIdentifier || !toolboxItems) return null;

    for (const category in toolboxItems) {
        const foundItem = toolboxItems[category].find(item => item.tool && item.tool.name === actionIdentifier);
        if (foundItem) {
            return `${category} > ${foundItem.name}`;
        }
    }
    return null;
}
