// ================= 工作流编辑器 - 数据处理 =================
//
// 本文件负责所有与工作流数据相关的操作，包括：
// - loadWorkflowByName: 从服务器加载指定的工作流文件。
// - updateNodeIdCounter: 更新节点ID计数器以确保唯一性。
// - buildNodeMap: 构建节点映射，方便节点之间的查找和关系建立。
// - saveWorkflow: 将当前工作流数据保存到服务器。
// - handleWorkflowFileUpload: 处理用户上传的工作流文件。
// - processRawNodeData: 处理从工具箱拖拽的原始节点数据。
//
// ========================================================

/**
 * 根据文件名加载并绘制工作流（核心功能函数）
 * @param {string} filename - 要加载的工作流文件名
 */
async function loadWorkflowByName(filename) {
    try {
        console.log(`开始加载工作流: ${filename}`);
        isInitialLoading = true; // 标记开始加载
        
        // 根据文件名从后端获取工作流数据
        const response = await fetch(`/load_workflow?filename=${encodeURIComponent(filename)}`);
        if (!response.ok) {
            throw new Error(`加载文件 ${filename} 失败`);
        }
        workflowData = await response.json();
        currentWorkflowFilename = filename; // **关键：更新当前正在编辑的文件名**
        
        console.log("工作流数据加载成功:", workflowData);

        if (!workflowData || !workflowData.nodes) {
            workflowData = { nodes: {} }; // 如果数据有问题，则视为空白工作流
        }

        // 修复：如果 `nodes` 是一个数组（通常在空白或旧格式的工作流中），将其转换为空对象
        // 以确保新节点可以作为属性正确添加。
        if (Array.isArray(workflowData.nodes)) {
            console.warn("工作流 'nodes' 属性是一个数组，将转换为空对象以支持编辑。");
            // 保留其他可能的顶级属性，如 'metadata'
            workflowData.nodes = {};
        }

        // --- 调用原有的核心绘图逻辑 ---
        updateNodeIdCounter();
        buildNodeMap();
        calculateLayout();
        drawWorkflow();
        bindEvents(); // 确保每次加载都绑定事件
        
        isInitialLoading = false; // 标记加载完成
        console.log(`工作流 ${filename} 初始化完成`);
        
        // 手动触发一次 resize 事件，强制浏览器使用"画布改变重新加载"的逻辑
        setTimeout(() => {
            console.log("手1动触发 resize 事件以修正初始布局...");
            window.dispatchEvent(new Event('resize'));
        }); // 0毫秒的延迟通常足够了
        
        // 初始化撤销/重做历史管理
        if (window.HistoryManager) {
            const getCurrentStateForHistory = () => {
                const positions = {};
                Object.values(nodeMap || {}).forEach(n => {
                    positions[n.id] = { x: n.x, y: n.y, manuallyPositioned: !!n.manuallyPositioned };
                });
                return { data: workflowData, positions };
            };

            const applyPositionsFromSnapshot = (positions) => {
                if (!positions) return;
                Object.entries(positions).forEach(([id, pos]) => {
                    if (nodeMap[id]) {
                        nodeMap[id].x = pos.x;
                        nodeMap[id].y = pos.y;
                        nodeMap[id].manuallyPositioned = (pos.manuallyPositioned !== undefined) ? pos.manuallyPositioned : true;
                    }
                });
            };

            window.HistoryManager.init({
                getState: () => getCurrentStateForHistory(),
                setState: (snapshot) => {
                    const state = snapshot && snapshot.data ? snapshot : { data: snapshot, positions: null };
                    workflowData = state.data;
                    // 在还原期间避免用旧 nodeMap 覆盖位置
                    const prevInitial = isInitialLoading;
                    isInitialLoading = true;
                    updateNodeIdCounter();
                    buildNodeMap();
                    // 应用历史中的坐标
                    applyPositionsFromSnapshot(state.positions);
                    // 现在允许布局，但尊重 manuallyPositioned
                    isInitialLoading = prevInitial;
                    calculateLayout();
                    drawWorkflow();
                    bindEvents();
                },
                onChange: () => {},
                max: 10
            });
        }
        
    } catch (error) {
        console.error(`加载工作流 ${filename} 出错:`, error);
        alert(`加载工作流失败: ${error.message}`);
    }
}

// 更新节点ID计数器
function updateNodeIdCounter() {
    let maxId = 0;
    
    // 遍历所有节点找出最大ID
    Object.keys(workflowData.nodes).forEach(nodeId => {
        // 提取数字部分
        const match = nodeId.match(/node_(\d+)/);
        if (match && match[1]) {
            const id = parseInt(match[1]);
            maxId = Math.max(maxId, id);
        }
    });
    
    // 设置计数器为最大ID + 1
    nodeIdCounter = maxId + 1;
    console.log(`节点ID计数器设置为: ${nodeIdCounter}`);
}

// 构建节点映射，方便查找
function buildNodeMap() {
    if (typeof buildUuidToNameMap === 'function') {
        buildUuidToNameMap(); // Scan for all UUID->OutputName relationships first
    }
    const nodePositions = {};
    if (!isInitialLoading && window.nodeMap) {
        Object.values(window.nodeMap).forEach(node => {
            if (node.x !== undefined && node.y !== undefined) {
                nodePositions[node.id] = {
                    x: node.x,
                    y: node.y,
                    level: node.level,
                    manuallyPositioned: node.manuallyPositioned
                };
            }
        });
    }

    window.nodeMap = {};
    const nodeMap = window.nodeMap;

    Object.entries(workflowData.nodes).forEach(([nodeId, nodeData]) => {
        // --- 修改：如果节点包含 tool.name，则尝试从 apiNameSummary 获取中文名称和描述 ---
        const finalNodeData = { ...nodeData }; // 创建副本以避免修改原始数据
        const actionIdentifier = finalNodeData.tool ? finalNodeData.tool.name : null;
        
        // 检查是否存在工具名称，并且在我们的摘要数据中有对应的条目
        if (actionIdentifier && apiNameSummary && apiNameSummary[actionIdentifier]) {
            const summary = apiNameSummary[actionIdentifier];
            // 使用摘要中的中文名称和描述（如果存在），并使用正确的键名
            finalNodeData.name = summary["中文名称"] || finalNodeData.name;
            finalNodeData.description = summary["一句话中文描述"] || finalNodeData.description;
        }
        // --- 修改结束 ---

        // 估算描述框高度
        let descHeight = 0;
        if (finalNodeData.description) {
            const charCount = finalNodeData.description.length;
            const lines = Math.ceil(charCount / 30); // 每行约30字符
            descHeight = Math.max(30, lines * 18 + 10); // 行高18px + 边距
        }
        const paramHeight = finalNodeData.tool && finalNodeData.tool.params 
            ? Object.keys(finalNodeData.tool.params).length * 24 
            : 0;
        const totalHeight = finalNodeData.description 
            ? 35 + paramHeight + descHeight + 10 
            : 35 + paramHeight + 15;

        const node = {
            ...finalNodeData,
            id: nodeId,
            children: [],
            level: -1,
            x: 0,
            y: 0,
            width: NODE_WIDTH,
            height: Math.max(NODE_HEIGHT, totalHeight) // 统一使用 NODE_HEIGHT
        };

        // 提升关键控制流属性到顶层，方便连接器访问
        if (node.tool && node.tool.params) {
            if (node.tool.params.WFControlFlowMode !== undefined) {
                node.WFControlFlowMode = node.tool.params.WFControlFlowMode;
            }
            if (node.tool.params.GroupingIdentifier) {
                node.GroupingIdentifier = node.tool.params.GroupingIdentifier;
            }
        }
        
        nodeMap[nodeId] = node;

        if (!isInitialLoading && nodePositions[nodeId]) {
            nodeMap[nodeId].x = nodePositions[nodeId].x;
            nodeMap[nodeId].y = nodePositions[nodeId].y;
            nodeMap[nodeId].level = nodePositions[nodeId].level;
            nodeMap[nodeId].manuallyPositioned = nodePositions[nodeId].manuallyPositioned;
        }
    });

    // 建立父子节点关系
    Object.values(nodeMap).forEach(node => {
        if (node.next && nodeMap[node.next]) {
            nodeMap[node.next].parents = nodeMap[node.next].parents || [];
            nodeMap[node.next].parents.push(node.id);
            node.children.push({nodeId: node.next, type: 'next'});
        }
        if (node.type === 'condition') {
            if (node.true_branch && nodeMap[node.true_branch]) {
                nodeMap[node.true_branch].parents = nodeMap[node.true_branch].parents || [];
                nodeMap[node.true_branch].parents.push(node.id);
                node.children.push({nodeId: node.true_branch, type: 'true'});
            }
            if (node.false_branch && nodeMap[node.false_branch]) {
                nodeMap[node.false_branch].parents = nodeMap[node.false_branch].parents || [];
                nodeMap[node.false_branch].parents.push(node.id);
                node.children.push({nodeId: node.false_branch, type: 'false'});
            }
        } else if (node.type === 'parallel') {
            if (node.branches && Array.isArray(node.branches)) {
                node.branches.forEach(branchId => {
                    if (nodeMap[branchId]) {
                        nodeMap[branchId].parents = nodeMap[branchId].parents || [];
                        nodeMap[branchId].parents.push(node.id);
                        node.children.push({nodeId: branchId, type: 'parallel'});
                    }
                });
            }
            if (node.join && nodeMap[node.join]) {
                nodeMap[node.join].parents = nodeMap[node.join].parents || [];
                nodeMap[node.join].parents.push(node.id);
                node.children.push({nodeId: node.join, type: 'join'});
            }
        } else if (node.type === 'loop') {
            if (node.next_in_loop && nodeMap[node.next_in_loop]) {
                nodeMap[node.next_in_loop].parents = nodeMap[node.next_in_loop].parents || [];
                nodeMap[node.next_in_loop].parents.push(node.id);
                node.children.push({nodeId: node.next_in_loop, type: 'next'});
            }
            if (node.next_after_loop && nodeMap[node.next_after_loop]) {
                nodeMap[node.next_after_loop].parents = nodeMap[node.next_after_loop].parents || [];
                nodeMap[node.next_after_loop].parents.push(node.id);
                node.children.push({nodeId: node.next_after_loop, type: 'next_after_loop'});
            }
        }
        if (node.back && nodeMap[node.back]) {
            // A 'back' edge is for drawing, not for layout hierarchy.
            // Do NOT add it to the parents array.
            node.children.push({nodeId: node.back, type: 'back'});
            node.hasLoopBack = true;
            nodeMap[node.back].isLoopHead = true;
        }
    });

    Object.values(nodeMap).forEach(node => {
        if (node.hasLoopBack) {
            const loopHead = nodeMap[node.back];
            if (loopHead) {
                node.isLoopBody = true;
                loopHead.loopBodyId = node.id;
            }
        }
    });

    console.log("节点映射构建完成，节点总数:", Object.keys(nodeMap).length);
}

// 保存工作流
async function saveWorkflow() {
    try {
        // 检查是否有当前文件名，没有则无法保存
        if (!currentWorkflowFilename) {
            alert("错误：没有当前工作流，无法保存。");
            return;
        }

        const response = await fetch('/save_workflow', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            // **关键：将文件名和数据一起打包发送**
            body: JSON.stringify({
                filename: currentWorkflowFilename,
                data: workflowData
            })
        });
        
        if (!response.ok) {
            throw new Error('保存失败，服务器返回错误');
        }
        
        const result = await response.json();
        
        if (result.success) {
            // 提示信息也使用动态文件名
            alert(`工作流 "${currentWorkflowFilename}" 保存成功!`);
        } else {
            throw new Error(result.error || '未知错误');
        }
    } catch (error) {
        console.error('保存工作流失败:', error);
        alert('保存工作流失败: ' + error.message);
    }
}

// 新增：导出为快捷指令格式（支持自动下载）
async function exportWorkflow() {
    try {
        if (!currentWorkflowFilename) {
            alert("错误：没有当前工作流，无法导出。");
            return;
        }

        // 1. 生成带时间戳的默认文件名
        const originalName = currentWorkflowFilename.replace(/\.json$/, '');
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[-T:]/g, ''); // 格式: YYYYMMDDHHMMSS
        const defaultFilename = `${originalName}-${timestamp}.shortcut`;

        // 2. 提示用户确认或修改文件名 (不含.json后缀)
        const finalName = prompt("请确认导出的快捷指令文件名:", defaultFilename);

        if (!finalName) {
            alert("导出已取消。");
            return;
        }

        // 3. 向新的后端端点发送请求
        const response = await fetch('/export_for_download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                data: workflowData // 只需发送工作流数据
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '导出失败，服务器返回错误');
        }

        // 4. 处理返回的Blob数据并触发下载
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        // 最终下载的文件名需要包含 .json 后缀，以便浏览器正确处理
        a.download = `${finalName}.json`; 
        document.body.appendChild(a);
        a.click();
        
        // 清理
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        // 5. 提示用户
        alert(`快捷指令已开始下载！

重要提示：下载完成后，请手动将文件名末尾的 ".json" 去掉，即可得到可导入的快捷指令文件。`);

    } catch (error) {
        console.error('导出工作流失败:', error);
        alert('导出工作流失败: ' + error.message);
    }
}

// 处理工作流文件上传
async function handleWorkflowFileUpload(event) {
    const file = event.target.files[0];
    if (!file) {
        return;
    }

    if (!file.name.endsWith('.json') && !file.name.endsWith('.shortcut')) {
        alert('请选择一个有效的 JSON 或 shortcut 文件。');
        return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const fileContent = e.target.result;
            let workflowToUpload = JSON.parse(fileContent);
            let originalFilename = file.name;

            if (workflowToUpload.hasOwnProperty('WFWorkflowActions')) {
                console.log("DEBUG: 检测到 Apple Shortcuts 格式，准备转换...");
                try {
                    workflowToUpload = convertExternalToInternal(workflowToUpload);
                    console.log("DEBUG: 转换成功! 内部格式如下:", JSON.stringify(workflowToUpload, null, 2));
                    originalFilename = originalFilename.replace(/\.[^/.]+$/, "") + ".json";
                } catch (conversionError) {
                    console.error("DEBUG: 转换快捷指令文件时发生严重错误:", conversionError);
                    alert(`无法转换此快捷指令文件: ${conversionError.message}\n\n请按 F12 查看开发者控制台中的详细错误信息。`);
                    return;
                }
            }

            // 直接加载到当前视图，而不是上传
            console.log("DEBUG: 准备将转换后的工作流加载到编辑器...");
            workflowData = workflowToUpload;
            currentWorkflowFilename = originalFilename;
            
            console.log("DEBUG: 工作流数据已更新，准备重新绘制...");
            updateNodeIdCounter();
            buildNodeMap();
            calculateLayout();
            drawWorkflow();
            bindEvents();
            
            console.log("DEBUG: 绘制完成。");
            alert(`文件 "${originalFilename}" 已在本地加载并显示。请检查画布，如果正确，请手动点击"保存工作流"。`);

        } catch (error) {
            console.error('DEBUG: 处理上传的工作流文件时出错:', error);
            alert('处理文件时出错: ' + error.message + '\n\n请按 F12 查看开发者控制台中的详细错误信息。');
        } finally {
            event.target.value = '';
        }
    };
    reader.readAsText(file);
}

/**
 * 将原始节点模板数据处理为工作流所需的简洁格式。
 * 此函数通过递归简化参数定义，同时保留参数组的结构和描述，
 * 并将参数定义替换为其第一个示例值。
 * @param {object} rawNodeData - 来自模板的原始节点数据，通常包含一个 tool 对象。
 * @returns {object} 清理后的节点数据。
 */
function processRawNodeData(rawNodeData) {
    // 深拷贝以避免修改可能被缓存的原始模板对象。
    const cleanNodeData = JSON.parse(JSON.stringify(rawNodeData));
    
    if (!cleanNodeData.tool || !cleanNodeData.tool.params) {
        return cleanNodeData;
    }

    /**
     * 递归地简化参数对象。
     * @param {object} params - 要简化的参数对象。
     * @returns {object} 简化后的参数对象。
     */
    function simplifyParamsRecursive(params) {
        const simplified = {};
        for (const key in params) {
            if (!params.hasOwnProperty(key)) continue;

            const rawParam = params[key];

            // 检查这是否是一个包含 'examples' 的参数定义对象
            if (typeof rawParam === 'object' && rawParam !== null && rawParam.hasOwnProperty('examples')) {
                
                const example = (Array.isArray(rawParam.examples) && rawParam.examples.length > 0)
                    ? rawParam.examples[0]
                    : null;

                // 如果示例是一个对象，则将其视为一个参数组，并合并属性
                if (example && typeof example === 'object' && !Array.isArray(example)) {
                    const newParamObject = { ...example }; // 从示例的结构开始

                    // 从定义中添加/覆盖 description 和 format
                    if (rawParam.hasOwnProperty('description')) {
                        newParamObject.description = rawParam.description;
                    }
                    if (rawParam.hasOwnProperty('format')) {
                        newParamObject.format = rawParam.format;
                    }
                    simplified[key] = newParamObject;
                } else {
                    // 如果示例不是对象（例如，字符串、数字或null），则只使用示例值
                    simplified[key] = example;
                }
            }
            // 如果它是一个没有 'examples' 的嵌套对象（纯粹的分组）
            else if (typeof rawParam === 'object' && rawParam !== null && !Array.isArray(rawParam)) {
                simplified[key] = simplifyParamsRecursive(rawParam);
            }
            // 如果它是一个原始值
            else {
                simplified[key] = rawParam;
            }
        }
        return simplified;
    }

    // 启动递归简化过程
    cleanNodeData.tool.params = simplifyParamsRecursive(cleanNodeData.tool.params);

    return cleanNodeData;
}

// ================= 暴露给全局的函数 =================
/**
 * 获取当前工作流的完整数据。
 * @returns {object} 当前的 workflowData 对象。
 */
function getWorkflowData() {
    console.log("[DEBUG] getWorkflowData() called, returning:", workflowData);
    return workflowData;
}

// 将需要全局访问的函数附加到 window 对象
window.getWorkflowData = getWorkflowData;
