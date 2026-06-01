// 全局变量
let chatHistory = [];
let currentAINodeId = null;

// --- 新增：用于根据Action ID查找图标 ---
let categoriesData = null;
let actionIdentifierToIcon = {};
let apiNameSummary = {}; // 新增：用于存储API名称和描述的映射

// ==========================================================================
// 全局工具函数
// ==========================================================================

/**
 * 获取节点的菜单路径（一级 · 二级）
 * @param {Object} d - 节点数据
 * @returns {string} 菜单路径
 */
function getNodeMenuPath(d) {
    // 开始和结束节点也按正常逻辑处理
    if (!d.tool) return '';
    
    const identifier = d.tool.name;
    if (!identifier) return '';

    // 查找分类数据
    if (typeof categories !== 'undefined' && categories) {
        for (const category of categories) {
            for (const subcategory of category.subcategories || []) {
                if (subcategory.tools && subcategory.tools.includes(identifier)) {
                    // 移除括号内容，清理名称
                    const categoryName = category.name.replace(/\([^)]*\)/g, '').trim();
                    const subcategoryName = subcategory.name.replace(/\([^)]*\)/g, '').trim();
                    return `${categoryName} · ${subcategoryName}`;
                }
            }
        }
    }

    // 如果在categories中没找到，查找内置数据
    if (typeof toolboxItems !== 'undefined' && toolboxItems) {
        for (const item of toolboxItems) {
            if (item.template && item.template.tool && item.template.tool.name === identifier) {
                if (item.category && item.subcategory) {
                    // 根据category和subcategory查找显示名称
                    return getReadableCategoryPath(item.category, item.subcategory);
                }
            }
        }
    }

    // 最后根据identifier特征推断分类
    return inferCategoryFromIdentifier(identifier);
}

/**
 * 根据category和subcategory ID获取可读的路径
 */
function getReadableCategoryPath(categoryId, subcategoryId) {
    const categoryMap = {
        'control': '控制流组件',
        'task': '任务处理',
        'media': '媒体处理',
        'text': '文本处理',
        'web': '网络服务',
        'file': '文件操作',
        'system': '系统功能'
    };

    const subcategoryMap = {
        'flow': '流程控制',
        'endpoint': '端点',
        'basic': '基础操作',
        'advanced': '高级功能',
        'image': '图像处理',
        'video': '视频处理',
        'processing': '处理功能',
        'networking': '网络连接'
    };

    const categoryName = categoryMap[categoryId] || categoryId;
    const subcategoryName = subcategoryMap[subcategoryId] || subcategoryId;
    
    return `${categoryName} · ${subcategoryName}`;
}

/**
 * 根据identifier推断分类
 */
function inferCategoryFromIdentifier(identifier) {
    if (identifier.includes('text') || identifier.includes('string')) return '文本处理 · 基础操作';
    if (identifier.includes('image') || identifier.includes('photo')) return '媒体处理 · 图像处理';
    if (identifier.includes('video') || identifier.includes('movie')) return '媒体处理 · 视频处理';
    if (identifier.includes('web') || identifier.includes('url') || identifier.includes('http')) return '网络服务 · 网络连接';
    if (identifier.includes('file') || identifier.includes('document')) return '文件操作 · 基础操作';
    if (identifier.includes('contact') || identifier.includes('calendar')) return '系统功能 · 数据访问';
    if (identifier.includes('location') || identifier.includes('maps')) return '位置服务 · 地理信息';
    if (identifier.includes('music') || identifier.includes('audio')) return '媒体处理 · 音频处理';
    if (identifier.includes('notification') || identifier.includes('alert')) return '系统功能 · 通知提醒';
    
    return '其他功能 · 通用操作';
}

/**
 * 根据加载的分类数据，构建一个从 Action Identifier 到图标的快速查找映射。
 * @param {Array} categories - 从 categories.json 加载的分类数组。
 */
function buildIconMap(categories) {
    actionIdentifierToIcon = {}; // 重置映射
    if (!categories) return;
    
    categories.forEach(category => {
        if (category.subcategories) {
            category.subcategories.forEach(subcategory => {
                if (subcategory.tools) {
                    subcategory.tools.forEach(tool => {
                        actionIdentifierToIcon[tool] = subcategory.icon;
                    });
                }
            });
        }
    });
    console.log("图标查找映射构建完成。");
}
// --- 新增结束 ---

let workflowData = null;
let nodeMap = {};
let uuidOutputNameMap = {}; // Map from node UUID to its used OutputName
let svg = null;
let nodeGroup = null;
let linkGroup = null;
let zoomGroup = null;
let currentExpandedNode = null;
let draggedNode = null;
let nodeIdCounter = 100; // 初始值，实际将在初始化时基于现有节点动态设置
let isInitialLoading = true; // 标记是否为初始加载
let isCreatingConnection = false; // 标记是否正在创建连接线
let isAddingNode = false; // 标记是否正在添加节点
let isDeletingNode = false; // 标记是否正在删除节点
let isDeletingConnection = false; // 标记是否正在删除连接线
let currentWorkflowFilename = null;


 // 获取节点与连接的尺寸参数
const NODE_WIDTH = 320;
const NODE_HEIGHT = 100;
const CONDITION_NODE_HEIGHT = 120;
const LEVEL_WIDTH = 400;
const LEVEL_HEIGHT = 200;
const NODE_MARGIN = 100; //节点之间的间距
const GRID_SIZE = 20;

// 页面加载后初始化
document.addEventListener('DOMContentLoaded', function() 
{
    // 先初始化工具栏
    if (typeof window.initToolbox === 'function') {
        window.initToolbox();
        console.log('工具栏初始化完成');
    } else {
        console.warn('未找到toolbox.js，工具栏未初始化');
    }
    
    // 初始化功能块系统
    if (typeof window.FunctionBlocks !== 'undefined' && window.FunctionBlocks.init) {
        window.FunctionBlocks.init();
        console.log('功能块系统初始化完成');
    } else {
        console.warn('未找到function_blocks.js，功能块系统未初始化');
    }
    
    // 再初始化工作流
    initializeEditor();
    initCanvasControls();
    
    // 添加节点选中状态的CSS样式
    addNodeSelectedStyle();
});

// 添加节点选中状态样式
function addNodeSelectedStyle() {
    const style = document.createElement('style');
    style.textContent = `
        .node-selected .node-shape {
            stroke: #3498db;
            stroke-width: 3px;
            filter: drop-shadow(0 0 5px rgba(52, 152, 219, 0.7));
        }
        
        .menu-view {
            color: #3498db;
        }
        
        .menu-view:hover {
            background: #e3f2fd;
        }
    `;
    document.head.appendChild(style);
}

/**
 * 初始化函数
 * 负责获取列表、填充下拉框并触发首次加载
 */
async function initializeEditor() {
    try {
        console.log("开始初始化编辑器");
        // 从后端获取工作流列表和最后保存的文件名
        const response = await fetch('/list_workflows');
        if (!response.ok) throw new Error('无法获取工作流列表');

        const { workflows, last_saved } = await response.json();

        // --- 新增：加载并处理图标分类数据 ---
        try {
            const categoriesResponse = await fetch('/static/js/data/categories.json');
            if (categoriesResponse.ok) {
                const categoryJson = await categoriesResponse.json();
                categoriesData = categoryJson.categories;
                buildIconMap(categoriesData);
            } else {
                console.error('无法加载分类数据');
            }
        } catch (error) {
            console.error('加载图标分类数据时出错:', error);
        }
        // --- 新增结束 ---

        // --- 新增：加载API名称和描述数据 ---
        try {
            const summaryResponse = await fetch('/static/js/data/3_all_api2info_name_summary.json');
            if (summaryResponse.ok) {
                apiNameSummary = await summaryResponse.json();
                console.log("API 名称和描述数据加载成功。");
            } else {
                console.error('无法加载 API 名称概要数据');
                apiNameSummary = {}; // 确保在失败时为空对象
            }
        } catch (error) {
            console.error('加载 API 名称概要数据时出错:', error);
            apiNameSummary = {}; // 确保在失败时为空对象
        }
        // --- 新增结束 ---

        // --- 初始化属性渲染器 ---
        try {
            if (window.PropertyRenderer) {
                console.log("开始初始化属性渲染器...");
                await window.PropertyRenderer.init();
                console.log("属性渲染器初始化完成");
            } else {
                console.warn('PropertyRenderer未加载');
            }
        } catch (error) {
            console.error('初始化属性渲染器时出错:', error);
        }
        // --- 初始化属性渲染器结束 ---

        // 获取下拉框元素
        const selector = document.getElementById('workflow-selector');
        selector.innerHTML = ''; // 清空旧选项

        // 根据获取的列表，动态创建下拉选项
        workflows.forEach(filename => {
            const option = document.createElement('option');
            option.value = filename;
            option.textContent = filename.replace('.json', ''); // 显示时去掉.json后缀
            selector.appendChild(option);
        });

        // 设置下拉框的默认选中项
        selector.value = last_saved;

        // 为下拉框添加"改变"事件监听，当用户选择新文件时加载它
        selector.addEventListener('change', async (event) => {
            const filename = event.target.value;
            // 1. 加载选中的工作流
            await loadWorkflowByName(filename);

            // 2. 如果功能块模式处于开启状态，则在新工作流上重新调用分块接口
            try {
                if (window.FunctionBlocks && typeof window.FunctionBlocks.isEnabled === 'function' && window.FunctionBlocks.isEnabled()) {
                    console.log('[FunctionBlocks] Workflow changed, re-running AI grouping for new workflow:', filename);
                    // 再次传入 true，不会改变开关状态，但会触发重新分块
                    await window.FunctionBlocks.toggle(true);
                }
            } catch (e) {
                console.error('[FunctionBlocks] 重新分块失败:', e);
            }
        });

        // 初始加载最后保存的工作流
        await loadWorkflowByName(last_saved);
        if (typeof window.setupDropZone === 'function') {
            window.setupDropZone();
            console.log('工作流编辑器已初始化拖放功能');
        } else {
            console.warn('未找到toolbox.js，拖放功能未启用');
        }
    } catch (error) {
        console.error('编辑器初始化失败:', error);
        alert('编辑器初始化失败: ' + error.message);
    }
}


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

        window.dispatchEvent(new CustomEvent('workflow-loaded', {
            detail: { filename: currentWorkflowFilename }
        }));
        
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
    buildUuidToNameMap(); // Scan for all UUID->OutputName relationships first
    const nodePositions = {};
    if (!isInitialLoading) {
        Object.values(nodeMap).forEach(node => {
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

    nodeMap = {};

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

    // 同步到全局，供PropertyRenderer使用
    window.nodeMap = nodeMap;
    window.workflowData = workflowData;

    console.log("节点映射构建完成，节点总数:", Object.keys(nodeMap).length);
}

/**
 * Scans the entire workflow to build a map from a node's UUID to the OutputName
 * used by other nodes to refer to it. This allows us to display the correct,
 * context-aware name in the reference dropdown.
 */
function buildUuidToNameMap() {
    uuidOutputNameMap = {}; // Reset the map
    if (!workflowData || !workflowData.nodes) return;

    const findReferencesRecursive = (obj) => {
        if (typeof obj !== 'object' || obj === null) return;

        // The key pattern is an object that has both OutputUUID and OutputName
        if (obj.OutputUUID && obj.OutputName && obj.Type === 'ActionOutput') {
            // We found a reference. Map the UUID to its name.
            // We don't overwrite if it already exists; the first one found wins.
            if (!uuidOutputNameMap[obj.OutputUUID]) {
                uuidOutputNameMap[obj.OutputUUID] = obj.OutputName;
            }
        }

        // Recursively search in all properties of the current object
        for (const key in obj) {
            if (obj.hasOwnProperty(key)) {
                findReferencesRecursive(obj[key]);
            }
        }
    };

    // Start the search from the root of the nodes object
    findReferencesRecursive(workflowData.nodes);
    console.log("UUID to OutputName map built:", uuidOutputNameMap);
}
// 计算节点布局
function calculateLayout() {
    const svgHeight = document.getElementById('workflow-canvas').clientHeight || 600;
    const svgCenterY = svgHeight / 2;

    // 1. 获取拓扑排序，确保我们按正确顺序处理节点
    const getSortedIds = () => {
        const inDegree = {};
        const queue = [];
        const sorted = [];
        const allIds = Object.keys(nodeMap);

        allIds.forEach(id => { inDegree[id] = 0; });

        allIds.forEach(id => {
            const node = nodeMap[id];
            // 使用在 buildNodeMap 中创建的 children 数组，它已经排除了 back 边
            node.children.forEach(child => {
                if (child.type !== 'back' && inDegree[child.nodeId] !== undefined) {
                    inDegree[child.nodeId]++;
                }
            });
        });

        allIds.forEach(id => {
            if (inDegree[id] === 0) queue.push(id);
        });

        while (queue.length > 0) {
            const nodeId = queue.shift();
            sorted.push(nodeId);
            const node = nodeMap[nodeId];
            node.children.forEach(child => {
                if (child.type !== 'back' && inDegree[child.nodeId] !== undefined) {
                    inDegree[child.nodeId]--;
                    if (inDegree[child.nodeId] === 0) queue.push(child.nodeId);
                }
            });
        }
        return sorted;
    };

    const sortedIds = getSortedIds();
    const nodesToPosition = sortedIds.map(id => nodeMap[id]).filter(n => !n.manuallyPositioned);

    // 2. 迭代排序后的节点并计算位置
    nodesToPosition.forEach(node => {
        const predecessors = (node.parents || []).map(pId => nodeMap[pId]).filter(Boolean);

        if (predecessors.length === 0) {
            // 起始节点
            node.x = 100;
            node.y = svgCenterY - node.height / 2;
        } else {
            // --- X 坐标计算 ---
            const maxX = Math.max(...predecessors.map(p => p.x + p.width));
            node.x = maxX + NODE_MARGIN;

            // --- Y 坐标计算 ---
            const conditionParent = predecessors.find(p => p.type === 'condition' && (p.true_branch === node.id || p.false_branch === node.id));

            if (conditionParent) {
                const parentCenterY = conditionParent.y + conditionParent.height / 2;
                const trueBranchNode = nodeMap[conditionParent.true_branch];
                const falseBranchNode = nodeMap[conditionParent.false_branch];

                if (trueBranchNode && falseBranchNode) {
                    if (node.id === trueBranchNode.id) {
                        // 真分支放下面
                        node.y = parentCenterY + NODE_MARGIN / 2;
                    } else {
                        // 假分支放上面
                        node.y = parentCenterY - falseBranchNode.height - NODE_MARGIN / 2;
                    }
                } else {
                    node.y = parentCenterY - node.height / 2;
                }
            } else if (predecessors.length === 1) {
                // 标准串行节点
                const predecessor = predecessors[0];
                node.y = predecessor.y + (predecessor.height / 2) - (node.height / 2);
            } else {
                // 汇合节点
                const avgY = predecessors.reduce((sum, p) => sum + (p.y + p.height / 2), 0) / predecessors.length;
                node.y = avgY - node.height / 2;
            }
        }
    });

    // 3. 防止节点重叠
    preventNodeOverlaps(Object.values(nodeMap));
}


// 防止节点重叠 (修改为基于节点中心和高度)
function preventNodeOverlaps(nodesToCheck = null) {
    const MIN_VERTICAL_SPACING = NODE_MARGIN; // 最小垂直间距
    
    const nodes = nodesToCheck || Object.values(nodeMap);
    let moved = true;
    let iterations = 0;
    const MAX_ITERATIONS = 30; // 增加迭代次数以获得更好效果
    
    while (moved && iterations < MAX_ITERATIONS) {
        moved = false;
        iterations++;
        
        nodes.sort((a, b) => (a.y + a.height / 2) - (b.y + b.height / 2)); // 按中心 Y 排序

        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const nodeA = nodes[i];
                const nodeB = nodes[j];
                
                // 仅当节点在同一水平层级或 x 位置相近时检查垂直重叠（避免不必要的跨层级调整）
                if (Math.abs(nodeA.x - nodeB.x) < NODE_WIDTH / 2) { 
                    const centerA = nodeA.y + nodeA.height / 2;
                    const centerB = nodeB.y + nodeB.height / 2;
                    const verticalDistanceBetweenCenters = Math.abs(centerA - centerB);
                    const requiredDistance = (nodeA.height / 2) + (nodeB.height / 2) + MIN_VERTICAL_SPACING;
                    
                    if (verticalDistanceBetweenCenters < requiredDistance) {
                        const overlap = requiredDistance - verticalDistanceBetweenCenters;
                        const moveDirection = centerA < centerB ? -1 : 1;
                        
                        // 移动较轻的节点或平均移动
                        // 为了简单，这里平均移动，但可以引入权重
                        nodeA.y += moveDirection * overlap / 2;
                        nodeB.y -= moveDirection * overlap / 2;
                        
                        moved = true;
                    }
                }
            }
        }
    }
    if (iterations >= MAX_ITERATIONS) {
        console.warn("防止节点重叠达到最大迭代次数");
    }
}

/**
 * 计算用于在两个节点之间创建美观连接线的点位。
 * 灵感来源于 Coze、Dify 等现代工作流 UI。
 * @param {object} source - 源节点对象，包含 x, y, width, height 属性。
 * @param {object} target - 目标节点对象，包含 x, y, width, height 属性。
 * @param {string} type - 连线类型 ('next', 'back', 'true_branch', 'false_branch')。
 * @returns {Array<object>} 一个用于渲染连接线的点位数组。
 */
function calculateLinkPoints(source, target, type) {
  // -------------------- 1. 计算起点和终点 --------------------
  
  // 默认锚点
  let sourcePoint = { x: source.x + source.width, y: source.y + source.height / 2 }; // 右侧中心
  let targetPoint = { x: target.x, y: target.y + target.height / 2 };               // 左侧中心

  // 根据连线类型调整锚点
  if (type === 'back') {
    // 循环回退：底部中心到另一节点的底部中心（根据您的原始逻辑）
    sourcePoint = { x: source.x + source.width / 2, y: source.y + source.height };
    targetPoint = { x: target.x + target.width / 2, y: target.y + target.height };
  }
  // 'true_branch' 和 'false_branch' 现在使用默认锚点（右中心到左中心）

  // -------------------- 2. 定义路径生成策略 --------------------

  const pathGenerators = {
    /**
     * 创建一条平滑的"S"形贝塞尔曲线，用于标准的水平连接。
     */
    getSmoothStepPath: (sp, tp) => {
      const dx = tp.x - sp.x;
      const offset = Math.max(50, Math.abs(dx) / 2);
      const points = [
        sp,
        { x: sp.x + offset, y: sp.y },
        { x: tp.x - offset, y: tp.y },
        tp
      ];
      return nudgePathAwayFromNodes(points, sp, tp, source, target);
    },

    /**
     * 为分支逻辑创建一条垂直方向的"C"形或"S"形贝塞尔曲线。
     */
    getVerticalBranchPath: (sp, tp, type) => {
        const dy = tp.y - sp.y;
        const offsetY = 60;
        const offsetX = type === 'true_branch' ? -20 : 20;
        return [
            sp,
            { x: sp.x + offsetX, y: sp.y + offsetY },
            { x: tp.x + offsetX, y: tp.y - offsetY },
            tp
        ];
    },

    /**
     * 处理循环回退，使用动态弧度。
     */
    getLoopbackPath: (sp, tp, s, offsetY = 240) => { // 接受动态 offsetY
      if (tp.x < sp.x) {
        return [
          sp,
          { x: sp.x, y: sp.y + offsetY },
          { x: tp.x, y: sp.y + offsetY },
          tp
        ];
      }
      const midX1 = sp.x - (s.width || 0) / 2 - 30;
      const midX2 = tp.x - (s.width || 0) / 2 - 30;
      return [
        sp,
        { x: midX1, y: sp.y + offsetY / 2 },
        { x: midX2, y: tp.y + offsetY },
        tp
      ];
    }
  };

  // -------------------- 3. 选择并执行策略 --------------------

  if (type === 'back') {
    // --- 动态计算回退弧度 ---
    let loopNodeCount = 1; // 从循环尾节点开始计数
    let currentNode = nodeMap[target.next]; // 从循环头节点的下一个节点开始遍历
    const visited = new Set([target.id]); // 避免重复进入循环头

    // 遍历循环体以估算其大小
    while (currentNode && currentNode.id !== source.id && !visited.has(currentNode.id)) {
        visited.add(currentNode.id);
        loopNodeCount++;
        // 简单遍历，跟随 next 或 true_branch
        let nextNodeId = currentNode.next || currentNode.true_branch; 
        currentNode = nodeMap[nextNodeId];
    }
    
    // 根据循环体内的节点数量动态计算弧度
    const dynamicOffsetY = 100 + loopNodeCount * 40; 
    return pathGenerators.getLoopbackPath(sourcePoint, targetPoint, source, dynamicOffsetY);
  }

  // 作为 'next'、'parallel' 以及任何其他标准连接的默认处理方式。
  return pathGenerators.getSmoothStepPath(sourcePoint, targetPoint);
}

function nudgePathAwayFromNodes(points, start, end, source, target) {
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const minY = Math.min(start.y, end.y);
    const maxY = Math.max(start.y, end.y);
    const hits = Object.values(nodeMap).filter(node => {
        if (node.id === source.id || node.id === target.id) return false;
        return node.x + node.width + 16 > minX &&
            node.x - 16 < maxX &&
            node.y + node.height + 16 > minY &&
            node.y - 16 < maxY;
    });
    if (hits.length === 0) {
        return points;
    }
    const direction = start.y <= end.y ? -1 : 1;
    const nudge = Math.min(72, 24 + hits.length * 10);
    points[1].y += direction * nudge;
    points[2].y += direction * nudge;
    return points;
}


// 从点集创建路径
function createPathFromPoints(points) {
    // 检查是否是循环返回连接的路径（6个点）
    if (points.length === 6) {
        // 对于循环返回连接，使用三次贝塞尔曲线创建平滑的弧线
        return `M ${points[0].x},${points[0].y} 
                C ${points[1].x},${points[1].y} ${points[2].x},${points[2].y} ${points[3].x},${points[3].y}
                S ${points[4].x},${points[4].y} ${points[5].x},${points[5].y}`;
    }
    
    // 检查是否是简单直线连接（只有两个点的情况）
    if (points.length === 2) {
        // 对于简单连接，直接使用直线
        return `M ${points[0].x},${points[0].y} L ${points[1].x},${points[1].y}`;
    }
    
    // 对于其他连接，使用常规的曲线
    const lineGenerator = d3.line()
        .x(d => d.x)
        .y(d => d.y)
        .curve(d3.curveBasis);
    
    return lineGenerator(points);
}

// 将 drawWorkflow 导出到全局作用域
window.drawWorkflow = // 将 drawWorkflow 导出到全局作用域
window.drawWorkflow = function drawWorkflow() {
    try {
        console.log("开始绘制工作流");
        
        // 检查d3是否已加载
        if (typeof d3 === 'undefined') {
            console.error("d3未加载，请刷新页面");
            return;
        }
        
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
        const stickyNoteGroup = zoomGroup.append('g').attr('class', 'sticky-notes');
        const functionBlockGroup = zoomGroup.append('g').attr('class', 'function-blocks'); // 功能块组，在节点下方
        nodeGroup = zoomGroup.append('g').attr('class', 'nodes'); // 后添加节点组，使其位于上层
        const sharedDescGroup = zoomGroup.append('g').attr('class', 'shared-descriptions');
        
        // 绘图函数的调用顺序保持不变，因为 drawLinks 依赖于 drawNodes 计算出的节点位置
        // 先绘制功能块（在节点下方）
        if (typeof window.drawFunctionBlocks === 'function') {
            window.drawFunctionBlocks(functionBlockGroup);
        } else if (window.FunctionBlocks && typeof window.FunctionBlocks.draw === 'function') {
            // 备用：如果 drawFunctionBlocks 不在全局作用域，尝试从 FunctionBlocks 模块调用
            window.FunctionBlocks.draw(functionBlockGroup);
        }
        
        // 再绘制节点（更新高度）
        drawNodes(stickyNoteGroup, sharedDescGroup);
        
        // 最后绘制连接线（使用更新后的高度）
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
        
        window.workflowZoomBehavior = zoom;
        svg.call(zoom);
        svg.call(zoom.transform, d3.zoomIdentity.translate(translateX, translateY).scale(scale));
    } catch (error) {
        console.error("绘制工作流时出错:", error);
    }
}

function initCanvasControls() {
    const controls = document.getElementById('canvas-controls');
    if (!controls || controls.dataset.bound === 'true') {
        return;
    }
    controls.dataset.bound = 'true';
    controls.addEventListener('click', event => {
        const button = event.target.closest('[data-canvas-action]');
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        const action = button.dataset.canvasAction;
        if (action === 'fit') {
            fitWorkflowToView();
        } else if (action === 'zoom-in') {
            zoomCanvasBy(1.18);
        } else if (action === 'zoom-out') {
            zoomCanvasBy(0.85);
        } else if (action === 'reset-layout') {
            resetWorkflowLayout();
        }
    });
}

function getCanvasZoomContext() {
    if (!svg || !zoomGroup || svg.empty()) {
        return null;
    }
    const zoom = window.workflowZoomBehavior || d3.zoom()
        .scaleExtent([0.1, 3])
        .on('zoom', function(event) {
            zoomGroup.attr('transform', event.transform);
        })
        .filter(event => !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown'));
    window.workflowZoomBehavior = zoom;
    svg.call(zoom);
    return { svg, zoom };
}

function zoomCanvasBy(factor) {
    const context = getCanvasZoomContext();
    if (!context) return;
    const current = d3.zoomTransform(context.svg.node());
    const nextScale = Math.max(0.1, Math.min(3, current.k * factor));
    const container = document.getElementById('workflow-container');
    const cx = (container?.clientWidth || 800) / 2;
    const cy = (container?.clientHeight || 600) / 2;
    const next = d3.zoomIdentity
        .translate(cx, cy)
        .scale(nextScale)
        .translate((current.x - cx) / current.k, (current.y - cy) / current.k);
    context.svg.transition().duration(180).call(context.zoom.transform, next);
}

function fitWorkflowToView() {
    const context = getCanvasZoomContext();
    const container = document.getElementById('workflow-container');
    const nodes = Object.values(nodeMap || {});
    if (!context || !container || nodes.length === 0) return;

    const padding = document.body.classList.contains('actions-collapsed') ? 44 : 56;
    const minX = Math.min(...nodes.map(node => node.x));
    const minY = Math.min(...nodes.map(node => node.y));
    const maxX = Math.max(...nodes.map(node => node.x + node.width));
    const maxY = Math.max(...nodes.map(node => node.y + node.height));
    const contentWidth = Math.max(1, maxX - minX);
    const contentHeight = Math.max(1, maxY - minY);
    const scale = Math.max(0.15, Math.min(
        document.body.classList.contains('actions-collapsed') ? 1.18 : 1.1,
        (container.clientWidth - padding * 2) / contentWidth,
        (container.clientHeight - padding * 2) / contentHeight
    ));
    const tx = (container.clientWidth - contentWidth * scale) / 2 - minX * scale;
    const ty = (container.clientHeight - contentHeight * scale) / 2 - minY * scale;
    context.svg.transition().duration(220).call(
        context.zoom.transform,
        d3.zoomIdentity.translate(tx, ty).scale(scale)
    );
}

function resetWorkflowLayout() {
    Object.values(nodeMap || {}).forEach(node => {
        node.manuallyPositioned = false;
    });
    calculateLayout();
    drawWorkflow();
    setTimeout(fitWorkflowToView, 80);
}

function getLinkDomId(sourceId, targetId, type) {
    const safeType = String(type || 'next').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `link-${sourceId}-${targetId}-${safeType}`;
}

function highlightConnectedLinks(nodeId) {
    d3.selectAll('.link').classed('link-related', false);
    Object.values(nodeMap || {}).forEach(sourceNode => {
        (sourceNode.children || []).forEach(child => {
            if (child.type === 'join' || child.type === 'next_after_loop') {
                return;
            }
            if (sourceNode.id === nodeId || child.nodeId === nodeId) {
                const linkId = getLinkDomId(sourceNode.id, child.nodeId, child.type);
                d3.select(document.getElementById(linkId)).classed('link-related', true);
            }
        });
    });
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
                    
                    // 检查连线是否应该隐藏（如果两个节点都在同一个折叠的功能块内）
                    let shouldHideLink = false;
                    if (window.FunctionBlocks && window.FunctionBlocks.isEnabled()) {
                        const sourceBlock = window.FunctionBlocks.getBlockForNode(node.id);
                        const targetBlock = window.FunctionBlocks.getBlockForNode(targetNode.id);
                        
                        // 如果源节点和目标节点都在同一个功能块内，且该功能块是折叠的
                        if (sourceBlock && targetBlock && sourceBlock.id === targetBlock.id && !sourceBlock.isExpanded) {
                            shouldHideLink = true;
                        }
                    }
                    
                    if (!shouldHideLink) {
                        links.push({
                            source: node,
                            target: targetNode,
                            type: child.type
                        });
                    }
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

// --- 核心修改：统一的引用收集和判断逻辑 ---

/**
 * 收集所有可用的引用源，包括基于UUID和基于变量名的。
 * @param {string} [excludeNodeId] - 可选参数，要从结果中排除的节点ID。
 * @returns {Array<Object>} 可用引用列表
 */
function getAvailableReferences(excludeNodeId = null) {
    const references = [];
    const seen = new Set(); // 用于防止重复添加

    Object.values(nodeMap).forEach(node => {
        // 如果当前节点ID需要被排除，则跳过
        if (node.id === excludeNodeId) {
            return;
        }

        // --- 优先处理基于 output_var 的引用 (我们的新系统) ---
        if (node.tool?.output_var) {
            const ref = {
                label: `${node.id} (${node.tool.output_var})`,
                type: 'variable', // 类型设置为 'variable'
                value: node.tool.output_var, // 值就是变量名本身
                outputName: node.tool.output_var
            };

            if (!seen.has(ref.label)) {
                references.push(ref);
                seen.add(ref.label);
            }
        }
        // --- 否则，再处理基于 UUID 的旧引用 (兼容旧的快捷指令) ---
        else if (node.tool?.params?.UUID) {
            const nodeUuid = node.tool.params.UUID;
            let outputName = uuidOutputNameMap[nodeUuid]; // 动态映射优先
            if (!outputName) {
                outputName = node.tool?.params?.CustomOutputName || node.name; // 回退
            }
            
            const ref = {
                label: `${node.id} (${outputName})`,
                type: 'uuid',
                value: nodeUuid,
                outputName: outputName
            };

            if (!seen.has(ref.label)) {
                references.push(ref);
                seen.add(ref.label);
            }
        }
    });
    return references;
}

/**
 * 判断一个参数值是否为引用（兼容多种格式）。
 * @param {*} value - 要检查的参数值
 * @returns {boolean} - 如果是引用则返回 true
 */
function isReference(value) {
    // 严格遵守规则：引用必须是包含特定标记的对象。
    // 移除了对简单字符串引用的检查。

    // 对于对象，最可靠的方法是检查其结构中是否存在 "OutputUUID" 或 "VariableName" 键。
    // 这是快捷指令格式引用的明确标记。
    if (typeof value === 'object' && value !== null) {
        try {
            // 我们将对象序列化为字符串并搜索键。
            // 这比复杂的递归更简单、更健壮。
            const jsonString = JSON.stringify(value);
            
            // 使用 `includes('"key":')` 是一种检查键本身的特定方法，
            // 减少了因值恰好包含字符串而产生的假阳性。
            if (jsonString.includes('"OutputUUID":') || jsonString.includes('"VariableName":')) {
                return true;
            }
        } catch (e) {
            // 这可能发生在循环结构中，尽管在这里不应该出现。
            console.error("检查引用时出错:", e);
            return false;
        }
    }

    // 如果它不是一个包含引用的对象，那么它就是直接输入。
    return false;
}

/**
 * Recursively searches an object to find the core value of a reference,
 * which is either an OutputUUID or a VariableName.
 * @param {any} obj - The object or value to search within.
 * @returns {string|null} The found UUID or variable name, or null.
 */
function findReferenceValue(obj) {
    // 此函数为给定的参数值查找规范的引用值（被引用节点的UUID）。
    // 它现在只处理复杂的对象引用（快捷指令格式）。

    let rawIdentifier = null;

    // 步骤 1: 递归地提取最内层的引用标识符（一个 UUID 或一个 VariableName 字符串）。
    function extract(current) {
        if (typeof current !== 'object' || current === null) return null;
        if (current.OutputUUID) return current.OutputUUID;
        if (current.VariableName) return current.VariableName;
        
        for (const key in current) {
            if (current.hasOwnProperty(key)) {
                if (key === 'attachmentsByRange' && typeof current[key] === 'object') {
                    for (const rangeKey in current[key]) {
                         const result = extract(current[key][rangeKey]);
                         if (result) return result;
                    }
                } else {
                    const result = extract(current[key]);
                    if (result) return result;
                }
            }
        }
        return null;
    }
    rawIdentifier = extract(obj);

    if (!rawIdentifier) {
        return null; // 它不是一个引用。
    }

    // 步骤 2: 我们有一个标识符。找到 nodeMap 中哪个节点拥有它。
    // 它可以是节点的 UUID，也可以是节点定义的变量名。

    let ownerNode = null;

    // 首先，尝试将标识符作为 UUID 查找所有者。
    ownerNode = Object.values(nodeMap).find(node => node.tool?.params?.UUID === rawIdentifier);

    // 如果找不到，尝试将其作为变量名查找所有者。
    if (!ownerNode) {
        ownerNode = Object.values(nodeMap).find(node => 
            node.tool?.name === 'is.workflow.actions.setvariable' && 
            node.tool?.params?.WFVariableName === rawIdentifier
        );
    }

    if (!ownerNode) {
        return null; // 这是一个悬空引用。
    }

    // 步骤 3: 返回下拉框的规范值。这始终是所有者节点的 UUID (如果存在)。
    // 这会将变量名引用正确地"翻译"回其所有者节点的 UUID。
    return ownerNode.tool?.params?.UUID || null; // 如果所有者没有UUID，则返回null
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
    }
}


// 绘制节点到 SVG 画布上，包括节点形状、图标、名称、参数框和描述框
/**
 * @param {Object} stickyNoteGroup - 用于存储粘贴便签的 SVG 组
 * @param {Object} sharedDescGroup - 用于存储共享描述的 SVG 组
 */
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

        // 主标题
        const titleDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        titleDiv.setAttribute('class', 'node-title');
        titleDiv.textContent = d.name || '未命名节点';
        titleWrap.appendChild(titleDiv);

        // 副标题（菜单路径）
        const subtitle = getNodeMenuPath(d);
        if (subtitle) {
            const subtitleDiv = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
            subtitleDiv.setAttribute('class', 'node-subtitle');
            subtitleDiv.textContent = subtitle;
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
            const priorityParams = getPriorityParams(d).slice(0, 2);
            if (priorityParams.length > 0) {
                // 检查INPUT是否有内容
                const wfInputParam = priorityParams.find(p => p.key === 'WFInput');
                const wfInputInfo = wfInputParam ? extractParamInfo(wfInputParam.value) : null;
                const hasWFInputContent = wfInputInfo && wfInputInfo.type && wfInputInfo.value;
                
                // 获取其他动态参数
                const otherParams = priorityParams.filter(p => p.key !== 'WFInput');
                
                // INPUT行显示逻辑：只要存在WFInput就显示
                const shouldShowInputRow = !!wfInputParam;
                
                priorityParams.forEach((param, index) => {
                    // 如果是WFInput且不应该显示，则跳过（但现在只要有WFInput就显示）
                    if (param.key === 'WFInput' && !shouldShowInputRow) return;
                    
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
                    .attr('height', 56); // 底部区域高度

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
            const allParams = getPriorityParams(d).slice(0, 2);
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
            
            const paramRowHeight = 30; // 每行参数的高度
            const baseContentHeight = 14; // 基础内容高度
            const contentHeight = baseContentHeight + (actualParamRows * paramRowHeight);
            
            let totalHeight;
            if (d.type === 'start' || d.type === 'end') {
                // 开始和结束节点：头部 + 内容区域 + 说明（如果有）
                totalHeight = headerHeight + contentHeight;
                if (hasFooterContent) {
                    totalHeight += 56; // 添加底部区域高度
                }
            } else {
                // 普通节点：头部 + 内容 + 底部
                totalHeight = headerHeight + contentHeight + 56; // 头部 + 动态内容 + 底部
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

        // 只有当WFInput存在时才显示INPUT框
        if (params.WFInput) {
            result.push({
                key: 'WFInput',
                value: params.WFInput,
                type: 'wfinput'
            });
        }

        // 查找其他优先级参数（支持更多键，且可嵌套）
        const otherPriorityKeys = [
            'WFControlFlowMode', 'WFCondition', 'url', 'WFURL', 'condition', 'max_threads', 'format',
            'WFMatchTextPattern', 'WFVariableName', 'process_type', 'description', 'data'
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
     * 检测 WFInput 参数的类型
     * @param {any} paramValue - 参数值
     * @returns {string} 参数类型
     */
    function detectWFInputType(paramValue) {
        console.log('[detectWFInputType] 输入值:', paramValue);
        
        if (!paramValue || typeof paramValue !== 'object') {
            console.log('[detectWFInputType] 返回: default (非对象)');
            return 'default';
        }
        
        // 检测是否有Value对象且包含引用特征
        if (paramValue.Value && typeof paramValue.Value === 'object') {
            console.log('[detectWFInputType] 检查Value对象:', paramValue.Value);
            // ActionOutput引用
            if (paramValue.Value.Type === 'ActionOutput' && paramValue.Value.OutputUUID) {
                console.log('[detectWFInputType] 返回: cite_output (ActionOutput)');
                return 'cite_output';
            }
            // Variable引用
            if (paramValue.Value.Type === 'Variable' && paramValue.Value.VariableName) {
                console.log('[detectWFInputType] 返回: cite_var (Variable)');
                return 'cite_var';
            }
            // 如果Value对象存在但不包含引用特征，说明是default类型
            console.log('[detectWFInputType] 返回: default (Value对象无引用特征)');
            return 'default';
        }
        
        // 检测是否有WFSerializationType字段（只有在没有Value对象时才检查）
        if (paramValue.WFSerializationType) {
            console.log('[detectWFInputType] 检查WFSerializationType:', paramValue.WFSerializationType);
            if (paramValue.WFSerializationType === 'WFTextTokenAttachment') {
                console.log('[detectWFInputType] 返回: cite_output (WFTextTokenAttachment)');
                return 'cite_output';
            }
            console.log('[detectWFInputType] 返回: cite_var (其他WFSerializationType)');
            return 'cite_var';
        }
        
        console.log('[detectWFInputType] 返回: default (默认)');
        return 'default';
    }

    /**
     * 获取 WFInput 卡片显示的值（保持原始格式）
     * @param {any} paramValue - 参数值
     * @param {string} type - 参数类型
     * @returns {string} 显示的值
     */
    function getWFInputCardValue(paramValue, type) {
        console.log('[getWFInputCardValue] 输入:', {paramValue, type});
        
        if (type === 'cite_output') {
            // 输出引用：只显示 OutputName，不显示节点名称
            if (paramValue && paramValue.Value && paramValue.Value.OutputName) {
                console.log('[getWFInputCardValue] cite_output 返回:', paramValue.Value.OutputName);
                return paramValue.Value.OutputName;
            }
            console.log('[getWFInputCardValue] cite_output 返回: select output...');
            return 'select output...';
        } else if (type === 'cite_var') {
            // 变量引用：显示 VariableName
            if (paramValue && paramValue.Value && paramValue.Value.VariableName) {
                console.log('[getWFInputCardValue] cite_var 返回:', paramValue.Value.VariableName);
                return paramValue.Value.VariableName;
            }
            console.log('[getWFInputCardValue] cite_var 返回: variable name');
            return 'variable name';
        } else {
            // 默认值：显示原始值
            console.log('[getWFInputCardValue] 处理 default 类型');
            if (typeof paramValue === 'string' || typeof paramValue === 'number') {
                console.log('[getWFInputCardValue] default 返回 (原始值):', String(paramValue));
                return String(paramValue);
            }
            // 处理对象类型的默认值
            if (paramValue && typeof paramValue === 'object') {
                console.log('[getWFInputCardValue] 检查 Value 对象:', paramValue.Value);
                // 尝试从常见字段提取值
                if (paramValue.Value && typeof paramValue.Value === 'string') {
                    console.log('[getWFInputCardValue] default 返回 (Value.string):', paramValue.Value);
                    return paramValue.Value;
                }
                // 检查 Value 对象中的其他字段
                if (paramValue.Value && typeof paramValue.Value === 'object') {
                    console.log('[getWFInputCardValue] 检查 Value 对象的所有字段:', Object.keys(paramValue.Value));
                    
                    // 优先检查是否有 attachmentsByRange 字段（剪切板类型）
                    if (paramValue.Value.attachmentsByRange) {
                        console.log('[getWFInputCardValue] 检测到 attachmentsByRange:', paramValue.Value.attachmentsByRange);
                        // 尝试从 attachmentsByRange 中提取 Type
                        const attachments = paramValue.Value.attachmentsByRange;
                        for (const key in attachments) {
                            console.log('[getWFInputCardValue] 检查 attachmentsByRange[' + key + ']:', attachments[key]);
                            if (attachments[key] && attachments[key].Type) {
                                console.log('[getWFInputCardValue] 剪切板类型:', attachments[key].Type);
                                return attachments[key].Type;
                            }
                        }
                        return '剪切板';
                    }
                    
                    // 检查其他可能的字段（排除特殊字符）
                    for (const key in paramValue.Value) {
                        if (typeof paramValue.Value[key] === 'string' && paramValue.Value[key].length > 0 && paramValue.Value[key] !== '￼') {
                            console.log('[getWFInputCardValue] default 返回 (Value.' + key + '):', paramValue.Value[key]);
                            return paramValue.Value[key];
                        }
                    }
                }
                
                // 检查其他常见字段
                if (paramValue.string && typeof paramValue.string === 'string') {
                    console.log('[getWFInputCardValue] default 返回 (string):', paramValue.string);
                    return paramValue.string;
                }
                if (paramValue.text && typeof paramValue.text === 'string') {
                    console.log('[getWFInputCardValue] default 返回 (text):', paramValue.text);
                    return paramValue.text;
                }
                if (paramValue.WFURLString && typeof paramValue.WFURLString === 'string') {
                    console.log('[getWFInputCardValue] default 返回 (WFURLString):', paramValue.WFURLString);
                    return paramValue.WFURLString;
                }
            }
            console.log('[getWFInputCardValue] default 返回: default value');
            return 'default value';
        }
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
        
        // 对于 WFInput 参数，总是显示，不管 paramInfo 是否为空
        if (param.key === 'WFInput') {
            // 获取与详情面板一致的类型和值
            const cardType = detectWFInputType(param.value);
            const cardValue = getWFInputCardValue(param.value, cardType);
            
            // 显示类型徽章（保持原有的蓝色圆角背景样式）
            const typeBadge = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            typeBadge.setAttribute('class', 'node-param-type-badge');
            typeBadge.textContent = cardType; // 直接显示原始类型，如 cite_output
            pill.appendChild(typeBadge);
            
            // 显示值
            const valueDisplay = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            valueDisplay.setAttribute('class', 'node-param-value-display');
            valueDisplay.textContent = cardValue;
            pill.appendChild(valueDisplay);
        } else if (paramInfo.type && paramInfo.value) {
            // 其他参数保持原有显示方式
            // 显示类型徽章
            const typeBadge = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            typeBadge.setAttribute('class', 'node-param-type-badge');
            typeBadge.textContent = paramInfo.type;
            pill.appendChild(typeBadge);

            const valueDisplay = document.createElementNS('http://www.w3.org/1999/xhtml', 'span');
            valueDisplay.setAttribute('class', 'node-param-value-display');
            valueDisplay.textContent = paramInfo.value;
            pill.appendChild(valueDisplay);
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
                // 尝试从action定义获取default_output_name
                let displayName = outputVar;
                const actionId = d.tool?.name;
                if (actionId && window.PropertyRenderer) {
                    const actionDef = window.PropertyRenderer.getActionDefinition(actionId);
                    if (actionDef && actionDef.default_output_name) {
                        let defaultName = actionDef.default_output_name;
                        
                        // 如果包含变量占位符（如 <WFVariableName>），替换为实际参数值
                        if (defaultName.includes('<') && defaultName.includes('>')) {
                            const placeholderMatch = defaultName.match(/<(.+?)>/);
                            if (placeholderMatch) {
                                const paramName = placeholderMatch[1];
                                const paramValue = d.tool.params?.[paramName];
                                if (paramValue) {
                                    defaultName = paramValue;
                                }
                            }
                        }
                        
                        // 只有当default_output_name不为空时才替换
                        if (defaultName && defaultName.trim() !== '') {
                            displayName = defaultName;
                        }
                    }
                }
                
                badges.push('输出: ' + displayName);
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
            console.log(`[drawNodes] 节点 ${d.id} 显示状态: ${shouldShow ? '显示' : '隐藏'}`);
        } else {
            nodeElement.style('display', null);
        }
    });
    
    // 移除不再需要的节点
    nodesSelection.exit().remove();

    // 动画显示节点
    nodes.transition()
        .duration(800) // 动画持续时间 800ms
        .ease(d3.easeCubic) // 使用立方缓动函数
        .attr('transform', d => `translate(${d.x}, ${d.y})`) // 移动到最终位置
        .style('opacity', 1); // 渐变为完全不透明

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
        highlightConnectedLinks(d.id);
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
            highlightConnectedLinks(d.id);
            if (window.DebugPanel && window.DebugPanel.isEnabled && window.DebugPanel.isEnabled()) {
                window.DebugPanel.selectNode(d.id);
            }
        }
    });
}


// Removed function for creating description component

// 确保文本不溢出并支持居中，特别处理中文文本
function wrapText(text, width, height, startY) {
    text.each(function() {
        const text = d3.select(this);
        const textContent = text.text();
        const characters = textContent.split('');
        let line = [];
        let lineNumber = 0;
        const lineHeight = 18; // 行高
        const x = text.attr('x');
        const y = startY !== undefined ? startY : parseFloat(text.attr('y'));
        
        let tspan = text.text(null)
            .append('tspan')
            .attr('x', x)
            .attr('y', y);
        
        for (let char of characters) {
            line.push(char);
            tspan.text(line.join(''));
            if (tspan.node().getComputedTextLength() > width) {
                line.pop();
                if (line.length > 0) {
                    tspan.text(line.join(''));
                } else {
                    tspan.text('');
                }
                lineNumber++;
                tspan = text.append('tspan')
                    .attr('x', x)
                    .attr('y', y + lineNumber * lineHeight)
                    .text(char);
                line = [char];
            }
        }
        
        // 确保最后一行被添加
        if (line.length > 0) {
            tspan.text(line.join(''));
        }
    });
}

// 创建拖拽行为
function createDragBehavior() {
    return d3.drag()
        .on('start', dragStarted)
        .on('drag', dragged)
        .on('end', dragEnded)
        .filter(event => {
            // 当事件目标是输入框、选择框或参数切换图标时，不启动拖拽
            const target = event.target;
            const tagName = target.tagName.toLowerCase();
            const isInteractive = tagName === 'input' || tagName === 'select' || d3.select(target).classed('param-toggle-icon');
            
            // 只有当目标不是交互式元素时才允许拖拽
            return !isInteractive && !event.button; // !event.button 确保只有左键可以拖拽
        });
}

// 拖拽开始
function dragStarted(event, d) {
    d3.select(this).classed('dragging', true);
    // 标记节点正在拖动
    d._isDragging = true;
    draggedNode = d;
}

// 拖拽中
function dragged(event, d) {
    // 更新节点位置
    d.x += event.dx;
    d.y += event.dy;
    
    // 更新节点显示位置
    d3.select(this).attr('transform', `translate(${d.x}, ${d.y})`);
    
    // 更新与该节点相连的连接线
    updateConnectedLinks(d);
    
}

// 拖拽结束
function dragEnded(event, d) {
    d3.select(this).classed('dragging', false);
    // 拖拽结束后，需要延迟清除标记，以便点击事件可以检测到
    setTimeout(() => {
        d._isDragging = false;
        draggedNode = null;
    }, 100);
    
    // 吸附到网格
    d.x = Math.round(d.x / GRID_SIZE) * GRID_SIZE;
    d.y = Math.round(d.y / GRID_SIZE) * GRID_SIZE;
    d3.select(this).attr('transform', `translate(${d.x}, ${d.y})`);
    updateConnectedLinks(d);
    
    // 标记节点已被手动定位
    d.manuallyPositioned = true;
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


// 显示节点详情
function showNodeDetails(nodeId) {
    const node = nodeMap[nodeId];
    if (!node) return;
    
    // 获取详情面板元素
    const detailPanel = document.getElementById('node-detail-panel');
    const titleElement = document.getElementById('node-detail-title');
    const subtitleElement = document.getElementById('node-detail-subtitle');
    const descriptionElement = document.getElementById('node-description');
    const descriptionCard = document.getElementById('node-description-card');
    const paramsElement = document.getElementById('node-params');
    const outputVarsElement = document.getElementById('node-output-vars');
    const outputCard = document.getElementById('node-output-card');
    
    // 更新头像图标 - 使用与节点卡片相同的逻辑
    const avatarIcon = detailPanel.querySelector('.detail-avatar-icon');
    if (avatarIcon) {
        const actionIdentifier = node.tool ? node.tool.name : null;
        const categoryIcon = actionIdentifier ? actionIdentifierToIcon[actionIdentifier] : null;
        avatarIcon.textContent = categoryIcon || node.icon || '🧩';
    }
    
    // 设置节点标题
    let nodeName = node.name || '未命名节点';
    let subTitleText = getNodeMenuPath(node);
    const actionIdentifier = node.tool ? node.tool.name : null;
    const wfControlFlowMode = node.WFControlFlowMode; // Access hoisted property

    if (actionIdentifier === 'is.workflow.actions.conditional') {
        const originalName = node.name;
        switch (wfControlFlowMode) {
            case 0:
                nodeName = "If (如果)";
                if (originalName && originalName !== 'Conditional') subTitleText = originalName;
                break;
            case 1:
                nodeName = "Otherwise (否则)";
                subTitleText = 'If...End If';
                break;
            case 2:
                nodeName = "End If (结束如果)";
                subTitleText = node.tool?.params?.CustomOutputName || 'If...End If';
                break;
        }
    } else if (actionIdentifier === 'is.workflow.actions.repeat.each' || actionIdentifier === 'is.workflow.actions.repeat.count') {
        const originalName = node.name;
        switch (wfControlFlowMode) {
            case 0:
                nodeName = (actionIdentifier === 'is.workflow.actions.repeat.count') ? "Repeat Count (循环n次)" : "Repeat with Each (循环处理)";
                if (originalName && originalName !== 'Repeat with Each' && originalName !== 'Repeat') subTitleText = originalName;
                break;
            case 2:
                nodeName = "End Repeat (结束循环)";
                subTitleText = node.tool?.params?.CustomOutputName || 'Repeat...End Repeat';
                break;
        }
    }
    
    // 创建可编辑的标题
    titleElement.innerHTML = '';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = nodeName;
    nameInput.dataset.nodeId = nodeId;
    nameInput.style.cssText = `
        border: none;
        background: transparent;
        font: inherit;
        color: inherit;
        padding: 0;
        width: 100%;
        outline: none;
    `;
    
    nameInput.addEventListener('change', function() {
        updateNodeName(nodeId, this.value);
    });
    
    titleElement.appendChild(nameInput);
    
    // 设置副标题（菜单路径）- 使用与节点卡片相同的逻辑
    if (subtitleElement) {
        if (subTitleText) {
            subtitleElement.textContent = subTitleText;
        } else {
            subtitleElement.textContent = '';
        }
    }
    
    // 设置描述信息
    if (node.description && node.description.trim()) {
        descriptionElement.textContent = node.description;
        descriptionCard.hidden = false;
    } else {
        descriptionCard.hidden = true;
    }
    
    // 清空并设置参数区域
    paramsElement.innerHTML = '';
    if (node.tool && node.tool.params) {
        // 过滤掉UUID参数，单独处理
        const filteredParams = { ...node.tool.params };
        let uuidValue = '';
        
        // 查找并提取UUID值
        if (filteredParams.UUID) {
            uuidValue = filteredParams.UUID;
            delete filteredParams.UUID;
        }
        
        // 设置Node Num到元数据区域
        const nodeNumElement = document.getElementById('node-num');
        if (nodeNumElement) {
            nodeNumElement.textContent = nodeId;
        }
        
        // 设置UUID到元数据区域
        const uuidElement = document.getElementById('node-uuid');
        if (uuidElement) {
            uuidElement.textContent = uuidValue || node.uuid || node.id || nodeId;
        }
        
        // --- 尝试使用PropertyRenderer渲染增强的属性视图 ---
        let useEnhancedView = false;
        if (window.PropertyRenderer && typeof window.PropertyRenderer.renderEnhancedProperties === 'function') {
            try {
                console.log('[WorkflowEditor] 尝试使用增强属性渲染器...');
                useEnhancedView = window.PropertyRenderer.renderEnhancedProperties(nodeId, node, paramsElement);
                if (useEnhancedView) {
                    console.log('[WorkflowEditor] 使用增强属性渲染成功');
                }
            } catch (error) {
                console.error('[WorkflowEditor] 增强属性渲染失败，回退到默认渲染:', error);
                useEnhancedView = false;
            }
        }
        
        // --- 如果增强渲染失败或未启用，使用原来的渲染方式 ---
        if (!useEnhancedView && Object.keys(filteredParams).length > 0) {
            console.log('[WorkflowEditor] 使用默认属性渲染');
            addParamGroup(paramsElement, '工具参数', filteredParams, nodeId);
        }
    }
    
    // 设置输出变量
    outputVarsElement.innerHTML = '';
    const outputVars = [];
    if (node.tool) {
        if (node.tool.output_var) {
            outputVars.push(node.tool.output_var);
        }
        if (Array.isArray(node.tool.outputs)) {
            node.tool.outputs.forEach(out => {
                if (!outputVars.includes(out)) {
                    outputVars.push(out);
                }
            });
        }
    }

    if (outputVars.length > 0) {
        outputVars.forEach((varName, index) => {
            const outputItem = document.createElement('div');
            outputItem.className = 'detail-output-item';
            
            const label = document.createElement('div');
            label.className = 'detail-output-label';
            label.textContent = '输出';
            
            const value = document.createElement('div');
            value.className = 'detail-output-value';
            
            // 尝试从action定义获取default_output_name
            let displayName = varName;
            const actionId = node.tool?.name;
            if (actionId && window.PropertyRenderer) {
                const actionDef = window.PropertyRenderer.getActionDefinition(actionId);
                if (actionDef && actionDef.default_output_name) {
                    let defaultName = actionDef.default_output_name;
                    
                    // 如果包含变量占位符（如 <WFVariableName>），替换为实际参数值
                    if (defaultName.includes('<') && defaultName.includes('>')) {
                        const placeholderMatch = defaultName.match(/<(.+?)>/);
                        if (placeholderMatch) {
                            const paramName = placeholderMatch[1];
                            const paramValue = node.tool.params?.[paramName];
                            if (paramValue) {
                                defaultName = paramValue;
                            }
                        }
                    }
                    
                    // 只有当default_output_name不为空时才替换
                    if (defaultName && defaultName.trim() !== '') {
                        displayName = defaultName;
                    }
                }
            }
            
            value.textContent = displayName;
            
            outputItem.appendChild(label);
            outputItem.appendChild(value);
            outputVarsElement.appendChild(outputItem);
        });
        outputCard.hidden = false;
    } else {
        outputCard.hidden = true;
    }
    
    
    // 显示详情面板
    detailPanel.classList.remove('hidden');
    
    // 滚动到顶部
    const detailScroll = detailPanel.querySelector('.detail-scroll');
    if (detailScroll) {
        detailScroll.scrollTop = 0;
    }
    
    // 突出显示当前节点
    highlightNode(nodeId);
    
    // 存储当前节点ID，便于后续处理
    detailPanel.dataset.currentNodeId = nodeId;
    
    // 添加遮罩层点击关闭事件（如果还没有添加）
    const overlay = detailPanel.querySelector('.detail-overlay');
    if (overlay && !overlay.hasAttribute('data-click-handler')) {
        overlay.addEventListener('click', function() {
            detailPanel.classList.add('hidden');
        });
        overlay.setAttribute('data-click-handler', 'true');
    }
}

// 更新节点名称
function updateNodeName(nodeId, newName) {
    try {
        const node = nodeMap[nodeId];
        if (!node) {
            console.error(`无法找到节点 ${nodeId}`);
            return;
        }
        
        // 更新内存中的节点名称
        node.name = newName;
        
        // 更新原始数据中的节点名称
        if (workflowData.nodes[nodeId]) {
            workflowData.nodes[nodeId].name = newName;
        }
        
        // 更新节点显示
        const nodeTextElement = d3.select(`#node-${nodeId} .node-name`);
        if (!nodeTextElement.empty()) {
            nodeTextElement.text(newName);
        }
        
        console.log(`节点 ${nodeId} 名称已更新为: "${newName}"`);
    } catch (error) {
        console.error(`更新节点 ${nodeId} 名称时出错:`, error);
    }
}

// 获取节点类型描述
function getNodeTypeDescription(type) {
    const typeMap = {
        'start': '开始节点',
        'end': '结束节点',
        'task': '任务节点',
        'condition': '条件判断',
        'loop': '循环节点',
        'parallel': '并行节点',
        'foreach': '遍历节点',
    };
    
    return typeMap[type] || type;
}

// 参数渲染函数 - 按照参考示例实现
function renderParams(containerEl, paramsObj, nodeId) {
    console.log('[renderParams] 被调用，paramsObj:', paramsObj, 'nodeId:', nodeId);
    const PLAIN_TOKENS_DEFAULT = ['WFInput', 'Value'];
    const plainTokens = new Set(PLAIN_TOKENS_DEFAULT);
    const topBlocks = new Set(Object.keys(paramsObj || {}));
    
    containerEl.innerHTML = '';

    // 小工具函数
    const isPrim = v => v === null || ['string', 'number', 'boolean'].includes(typeof v);
    
    // 检测是否是引用对象（不应展开的对象）
    const isReferenceObject = (v) => {
        if (!v || typeof v !== 'object') return false;
        
        console.log('[isReferenceObject] 检查对象:', v);
        
        // 检测是否有WFSerializationType字段（最明确的标志）
        if (v.WFSerializationType) {
            console.log('[isReferenceObject] 检测到WFSerializationType:', v.WFSerializationType);
            return true;
        }
        
        // 检测是否有Value对象且包含引用特征
        if (v.Value && typeof v.Value === 'object') {
            // ActionOutput引用
            if (v.Value.Type === 'ActionOutput' && v.Value.OutputUUID) return true;
            // Variable引用
            if (v.Value.Type === 'Variable' && v.Value.VariableName) return true;
            // attachmentsByRange引用（字符串引用）
            if (v.Value.attachmentsByRange) return true;
            // 默认值类型引用
            if (v.Value.string === "￼" && v.Value.attachmentsByRange) return true;
        }
        
        // 检测直接的ActionOutput或Variable引用（没有Value包装）
        if (v.Type === 'ActionOutput' && v.OutputUUID) return true;
        if (v.Type === 'Variable' && v.VariableName) return true;
        
        // 检测WFInput引用（特殊处理）
        if (v.WFInput && typeof v.WFInput === 'object') {
            console.log('[isReferenceObject] 检测到WFInput参数:', v.WFInput);
            // 如果WFInput有WFSerializationType，说明这是一个引用对象
            if (v.WFInput.WFSerializationType) {
                console.log('[isReferenceObject] WFInput有WFSerializationType:', v.WFInput.WFSerializationType);
                return true;
            }
            // 如果WFInput有Value且Value有Type，说明这是一个引用对象
            if (v.WFInput.Value && v.WFInput.Value.Type) {
                console.log('[isReferenceObject] WFInput有Value.Type:', v.WFInput.Value.Type);
                return true;
            }
        }
        
        // 检测其他引用类型（WFURL, text等）
        if (v.WFURL && typeof v.WFURL === 'object' && v.WFURL.WFSerializationType) return true;
        if (v.text && typeof v.text === 'object' && v.text.WFSerializationType) return true;
        if (v.WFVariable && typeof v.WFVariable === 'object' && v.WFVariable.WFSerializationType) return true;
        
        // 检测完整的WFInput对象（包含WFSerializationType和Value）
        if (v.WFSerializationType && v.Value && typeof v.Value === 'object') {
            console.log('[isReferenceObject] 检测到完整WFInput对象:', v);
            return true;
        }
        
        return false;
    };
    
    const parsePath = (path) => {
        const t = [];
        let i = 0, b = '';
        const push = () => { if (b) t.push(b), b = '' };
        while (i < path.length) {
            const c = path[i];
            if (c === '.') { push(); i++; continue; }
            if (c === '[') {
                push(); i++;
                let n = '';
                while (i < path.length && path[i] !== ']') { n += path[i++]; }
                if (path[i] === ']') i++;
                if (n) t.push(Number(n));
                continue;
            }
            b += c; i++;
        }
        push();
        return t;
    };
    
    const getByPath = (o, p) => parsePath(p).reduce((c, k) => c?.[k], o);
    const setByPath = (o, p, v) => {
        const tk = parsePath(p);
        let c = o;
        for (let i = 0; i < tk.length - 1; i++) {
            const k = tk[i], n = tk[i + 1];
            if (c[k] == null) c[k] = typeof n === 'number' ? [] : {};
            c = c[k];
        }
        c[tk[tk.length - 1]] = v;
    };
    
    const flatten = (val, base) => {
        const rows = [];
        
        const walk = (v, p) => {
            if (isPrim(v)) {
                const ps = p.split('.').filter(Boolean);
                rows.push({ path: p, parent: ps.slice(0, -1).join('.'), name: ps.at(-1) || p });
                return;
            }
            if (Array.isArray(v)) {
                for (let i = 0; i < v.length; i++) walk(v[i], p ? `${p}[${i}]` : `[${i}]`);
                return;
            }
            if (v && typeof v === 'object') {
                console.log('[renderParams] walk检查对象:', p, v);
                // 如果是引用对象，作为整体处理，不展开
                if (isReferenceObject(v)) {
                    const ps = p.split('.').filter(Boolean);
                    rows.push({ path: p, parent: ps.slice(0, -1).join('.'), name: ps.at(-1) || p });
                    console.log('[renderParams] 检测到引用对象，不展开:', p, v);
                    return;
                }
                
                // 特殊处理：如果路径是WFInput或路径以.WFInput结尾，直接不展开
                if (p === 'WFInput' || p.endsWith('.WFInput')) {
                    const ps = p.split('.').filter(Boolean);
                    rows.push({ path: p, parent: ps.slice(0, -1).join('.'), name: ps.at(-1) || p });
                    console.log('[renderParams] 特殊处理WFInput，不展开:', p, v);
                    return;
                }
                
                // 普通对象，继续展开
                for (const k in v) walk(v[k], p ? `${p}.${k}` : k);
            }
        };
        console.log('[flatten] 调用walk，val:', val, 'base:', base);
        
        // 测试 isReferenceObject 函数
        if (base && base.includes('WFInput')) {
            console.log('[flatten] 测试WFInput对象:', val);
            console.log('[flatten] isReferenceObject结果:', isReferenceObject(val));
        }
        
        walk(val, base || '');
        console.log('[flatten] walk完成，rows:', rows);
        return rows;
    };

    // 去掉顶层 block（例如"工具参数"）后显示的标签
    const pretty = (path, topBlocks) => {
        const tokens = path.split('.');
        if (tokens.length > 1 && topBlocks.has(tokens[0])) return tokens.slice(1).join('.');
        return path;
    };

    // 行渲染
    function row(root, r, opts, topBlocks) {
        const v = getByPath(root, r.path);
        if (r.name === 'WFControlFlowMode') {
            const wrap = document.createElement('div');
            wrap.className = 'row';
            const lab = document.createElement('div');
            lab.className = 'row__label';
            lab.textContent = 'Control Flow Mode';
            lab.title = r.path;
            const fld = document.createElement('div');
            fld.className = 'row__field';

            const select = document.createElement('select');
            select.className = 'input';
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = r.path;

            const actionIdentifier = nodeMap[nodeId]?.tool?.name || '';
            let options = {};

            if (actionIdentifier === 'is.workflow.actions.conditional') {
                options = {
                    '0': 'If (条件开始)',
                    '1': 'Otherwise (否则)',
                    '2': 'End If (结束条件)'
                };
            } else if (actionIdentifier === 'is.workflow.actions.repeat.each' || actionIdentifier === 'is.workflow.actions.repeat.count') {
                options = {
                    '0': 'Start Repeat (循环开始)',
                    '2': 'End Repeat (结束循环)'
                };
            }

            for (const val in options) {
                const option = document.createElement('option');
                option.value = val;
                option.textContent = options[val];
                if (String(v) === val) {
                    option.selected = true;
                }
                select.appendChild(option);
            }

            select.onchange = () => {
                const numericValue = parseInt(select.value, 10);
                setByPath(root, r.path, numericValue);
                const event = new Event('change');
                event.target = select;
                handleParameterChange(event);
                showNodeDetails(nodeId); 
            };

            fld.appendChild(select);
            wrap.append(lab, fld);
            return wrap;
        }
        const wrap = document.createElement('div');
        wrap.className = 'row';
        const lab = document.createElement('div');
        lab.className = 'row__label';
        lab.textContent = opts?.nameOnly ? r.name : pretty(r.path, topBlocks);
        lab.title = r.path;
        const fld = document.createElement('div');
        fld.className = 'row__field';
        const t = typeof v;

        // 识别数值型字符串，例如 "123", "-4.5", "1e3"
        const isNumericString = (val) => typeof val === 'string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(val.trim());
        const isNumeric = (t === 'number') || (t === 'string' && isNumericString(v));

        // Reverted: always render standard input here; specialized WFInput dropdown handled elsewhere

        // 特殊：详情面板中将 WFInput 下任意层级的 OutputName 渲染为下拉，并联动对应的 OutputUUID
        const isWFInputOutputName = /(^|\.)WFInput(\.|$).*\.OutputName$/i.test(r.path);
        if (!isNumeric && isWFInputOutputName) {
            const select = document.createElement('select');
            select.className = 'input';
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = r.path;

            // --- 核心修复：直接使用 getAvailableReferences 作为数据源，并排除当前节点 ---
            const availableRefs = getAvailableReferences(nodeId);
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = '选择来源...';
            placeholder.disabled = true;
            select.appendChild(placeholder);

            availableRefs.forEach(ref => {
                const o = document.createElement('option');
                o.value = ref.value; // value 可以是 UUID 或 variable name
                o.textContent = ref.label; // label 是 'node_id (output_name)'
                o.setAttribute('data-type', ref.type);
                o.setAttribute('data-output-name', ref.outputName);
                select.appendChild(o);
            });
            // --- 修复结束 ---

            // 当前值匹配逻辑
            const uuidPath = r.path.replace(/\.OutputName$/i, '.OutputUUID');
            let currentRefValue = getByPath(root, uuidPath); // 优先尝试获取UUID
            
            if (!currentRefValue) {
                const currentName = getByPath(root, r.path);
                if (typeof currentName === 'string') {
                    const match = availableRefs.find(ref => ref.outputName === currentName);
                    if (match) {
                        currentRefValue = match.value;
                    }
                }
            }
            
            if (currentRefValue) {
                select.value = currentRefValue;
            } else {
                placeholder.selected = true;
            }

            select.onchange = () => {
                const opt = select.options[select.selectedIndex];
                if (!opt || !select.value) return;

                const selectedValue = opt.value;
                const selectedType = opt.getAttribute('data-type');
                const outputName = opt.getAttribute('data-output-name') || '';

                if (selectedType === 'uuid') {
                    updateNodeWithoutRedraw(nodeId, uuidPath, selectedValue);
                    updateNodeWithoutRedraw(nodeId, r.path, outputName);
                } else { // 'variable'
                    updateNodeWithoutRedraw(nodeId, uuidPath, ''); // 清空UUID
                    updateNodeWithoutRedraw(nodeId, r.path, outputName); // 设置OutputName
                }
                
                // 同步UI
                try { redrawNode(nodeId); } catch (e) {
                    let savedTransform = null;
                    if (svg && !svg.empty()) { try { savedTransform = d3.zoomTransform(svg.node()); } catch {} }
                    calculateLayout();
                    drawWorkflow();
                    if (savedTransform && svg && !svg.empty()) {
                        try {
                            const zoom = d3.zoom()
                                .scaleExtent([0.1, 3])
                                .on('zoom', function(event) { zoomGroup.attr('transform', event.transform); })
                                .filter(event => !event.dblclick && (event.type === 'wheel' || event.type === 'mousedown'));
                            svg.call(zoom);
                            svg.call(zoom.transform, savedTransform);
                        } catch {}
                    }
                }
            };
            // 交互保护
            select.style.pointerEvents = 'auto';
            const stopPropagationOnly = (e) => e.stopPropagation();
            ['mousedown','click','contextmenu','dragstart','drag','dragend','wheel'].forEach(ev => select.addEventListener(ev, stopPropagationOnly));
            fld.appendChild(select);
            wrap.append(lab, fld);
            return wrap;
        }

        if (t === 'boolean') {
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.className = 'toggle';
            input.checked = !!v;
            // 持久保存数据路径，便于保存按钮统一收集
            input.dataset.nodeId = nodeId;
            input.dataset.paramPath = r.path;
            input.title = r.path;
            input.onchange = () => {
                setByPath(root, r.path, input.checked);
                // 触发参数变更事件
                const event = new Event('change');
                event.target = input;
                event.target.dataset.nodeId = nodeId;
                event.target.dataset.paramPath = r.path;
                handleParameterChange(event);
            };
            fld.appendChild(input);
        } else {
            const input = document.createElement('input');
            input.type = isNumeric ? 'number' : 'text';
            input.className = 'input';
            
            // 如果值是对象，显示友好的占位符，等待property_renderer替换
            if (v != null && typeof v === 'object') {
                input.value = '';
                input.placeholder = '(引用类型参数，等待增强...)';
                input.readOnly = true;
                input.style.cursor = 'wait';
            } else {
                input.value = (v == null ? '' : (isNumeric ? String(v) : v));
            }
            
            // 持久保存数据路径，便于保存按钮统一收集
            input.dataset.nodeId = nodeId;
            input.dataset.paramPath = r.path;
            input.oninput = () => {
                const raw = input.value;
                setByPath(root, r.path, isNumeric ? (raw === '' ? '' : Number(raw)) : raw);
                // 触发参数变更事件
                const event = new Event('change');
                event.target = input;
                event.target.dataset.nodeId = nodeId;
                event.target.dataset.paramPath = r.path;
                handleParameterChange(event);
            };
            input.title = r.path;
            fld.appendChild(input);
        }

        wrap.append(lab, fld);
        return wrap;
    }

    // 组头
    function groupHeader(tokens, count, plainTokens) {
        const box = document.createElement('div');
        box.className = 'group';
        const hd = document.createElement('button');
        hd.type = 'button';
        hd.className = 'group-title';
        const chev = '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--detail-blue-600)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';
        const chips = tokens.map(t => `<span class="chip ${plainTokens.has(t) ? 'chip--plain' : ''}">${t}</span>`).join('');
        hd.innerHTML = chev + `<div class="chips">${chips}</div><span class="count">${count} 项</span>`;
        const body = document.createElement('div');
        body.className = 'group-body';
        const rail = document.createElement('div');
        rail.className = 'sibling-rail';
        body.appendChild(rail);
        box.append(hd, body);
        hd.onclick = () => box.classList.toggle('collapsed');
        return { box, rail };
    }

    // 构建第一跳父组（例如 WFInput）
    function buildParentGroup(rootObj, parentKey, parentVal, parentPath, topBlocks, plainTokens) {
        // 首先检查整个parentVal是否是引用对象
        if (isReferenceObject(parentVal)) {
            console.log('[buildParentGroup] 整个对象是引用对象，不展开:', parentKey, parentVal);
            // 为引用对象创建与其他参数相同的容器结构
            const body = document.createElement('div');
            body.className = 'group-body';
            const rail = document.createElement('div');
            rail.className = 'sibling-rail';
            body.appendChild(rail);
            // 直接附加标准行，由row()负责类名与样式
            rail.appendChild(row(rootObj, { path: parentPath, parent: '', name: parentKey }, { nameOnly: false }, topBlocks));
            return body;
        }
        
        const keys = Object.keys(parentVal || {});
        const { box, rail } = groupHeader([parentKey], keys.length, plainTokens);
        let total = 0;

        // 直接原始值：WFInput.string、WFInput.WFSerializationType …
        keys.forEach(k => {
            const v = parentVal[k];
            if (isPrim(v)) {
                rail.appendChild(row(rootObj, { path: `${parentPath}.${k}`, parent: parentPath, name: k }, { nameOnly: true }, topBlocks));
                total++;
            }
        });

        // 子对象/数组：WFInput.Value …
        keys.forEach(k => {
            const v = parentVal[k];
            if (!isPrim(v)) {
                const base = `${parentPath}.${k}`;
                console.log('[buildParentGroup] 处理对象:', k, v, 'base:', base);
                
                // 检查是否是引用对象，如果是则不展开
                if (isReferenceObject(v)) {
                    console.log('[buildParentGroup] 检测到引用对象，不展开:', k, v);
                    rail.appendChild(row(rootObj, { path: base, parent: parentPath, name: k }, { nameOnly: false }, topBlocks));
                    total++;
                    return;
                }
                
                const rows = flatten(v, base);
                console.log('[buildParentGroup] flatten返回rows:', rows);
                if (rows.length >= 2) {
                    const { box: sub, rail: subRail } = groupHeader([k], rows.length, plainTokens);
                    // 移除双列显示，始终使用单列
                    // if (rows.length >= 6) subRail.classList.add('cols-2');
                    rows.forEach(r => subRail.appendChild(row(rootObj, r, { nameOnly: true }, topBlocks)));
                    rail.appendChild(sub);
                } else if (rows.length === 1) {
                    rail.appendChild(row(rootObj, rows[0], { nameOnly: false }, topBlocks));
                }
                total += Math.max(1, rows.length);
            }
        });

        // 移除双列显示，始终使用单列
        // if (total >= 6) rail.classList.add('cols-2');
        return box;
    }

    // 主渲染逻辑
    Object.entries(paramsObj || {}).forEach(([blockKey, blockVal]) => {
        if (blockVal && typeof blockVal === 'object') {
            // 顶层无嵌套原始值：用与分组一致的导轨行，保持"一体化"
            const prims = [], objs = [];
            Object.entries(blockVal).forEach(([k, v]) => (isPrim(v) ? prims : objs).push([k, v]));
            if (prims.length) {
                const body = document.createElement('div');
                body.className = 'group-body';
                const rail = document.createElement('div');
                rail.className = 'sibling-rail';
                // 移除双列显示，始终使用单列
                // if (prims.length >= 6) rail.classList.add('cols-2');
                body.appendChild(rail);
                prims.forEach(([k]) => rail.appendChild(row(paramsObj, { path: `${blockKey}.${k}`, parent: blockKey, name: k }, { nameOnly: false }, topBlocks)));
                containerEl.appendChild(body);
            }
            // 对象/数组父组
            objs.forEach(([parentKey, parentVal]) => {
                const parentPath = `${blockKey}.${parentKey}`;
                containerEl.appendChild(buildParentGroup(paramsObj, parentKey, parentVal, parentPath, topBlocks, plainTokens));
            });
        } else if (isPrim(blockVal)) {
            // 极端：顶层就是原始值
            const body = document.createElement('div');
            body.className = 'group-body';
            const rail = document.createElement('div');
            rail.className = 'sibling-rail';
            body.appendChild(rail);
            rail.appendChild(row(paramsObj, { path: blockKey, parent: '', name: blockKey }, { nameOnly: false }, topBlocks));
            containerEl.appendChild(body);
        }
    });
}

// 添加参数组（兼容性函数）
function addParamGroup(container, title, params, nodeId, depth = 0, parentPath = 'tool.params') {
    // 过滤掉UUID和_nodeId参数
    const filteredParams = { ...params };
    if (filteredParams.UUID) {
        delete filteredParams.UUID;
    }
    if (filteredParams._nodeId) {
        delete filteredParams._nodeId;
    }
    
    // 使用新的渲染函数
    renderParams(container, { [title]: filteredParams }, nodeId);
}

// 处理参数变更
function handleParameterChange(event) {
    const input = event.target;
    const nodeId = input.dataset.nodeId;
    const paramPath = input.dataset.paramPath;
    let newValue = input.value;
    
    try {
        // 尝试将值解析为JSON。如果成功，则使用解析后的对象。
        // 这允许将复杂参数作为JSON字符串进行编辑。
        newValue = JSON.parse(newValue);
    } catch (e) {
        // 如果解析失败，则它只是一个常规字符串。
        // 不执行任何操作，newValue已经是输入中的字符串。
    }
    
    // 更新节点数据
    updateNodeWithoutRedraw(nodeId, paramPath, newValue);
    // 移除自动保存逻辑
}
// 
// 更新节点参数而不重绘
function updateNodeWithoutRedraw(nodeId, propertyPath, value) {
    const node = nodeMap[nodeId];
    if (!node) return;
    
    // 分解属性路径
    let pathParts = propertyPath.split('.');
    
    // 将来源于详情面板（如"工具参数.*"）的路径映射到实际数据结构 node.tool.params
    let targetRoot = node;
    if (node.tool && node.tool.params) {
        const first = pathParts[0];
        // 常见顶层分组标题映射（中文"工具参数"或其他分组标题）
        if (first === '工具参数' || first === '参数' || first === 'Parameters') {
            targetRoot = node.tool.params;
            pathParts = pathParts.slice(1);
        } else {
            // 如果看起来就是参数键（如以 WF 开头，或在 params 下存在），也映射到 params
            if (first && (first.startsWith('WF') || Object.prototype.hasOwnProperty.call(node.tool.params, first))) {
                targetRoot = node.tool.params;
            }
        }
    }
    
    // 递归更新对象属性
    function setNestedProperty(obj, parts, val) {
        const key = parts[0];
        if (parts.length === 1) {
            obj[key] = val;
        } else {
            if (!obj[key]) obj[key] = {};
            setNestedProperty(obj[key], parts.slice(1), val);
        }
    }
    
    // 更新节点属性至映射后的根对象
    setNestedProperty(targetRoot, pathParts, value);
    
    // 同时更新原始数据
    if (workflowData.nodes[nodeId]) {
        setNestedProperty(workflowData.nodes[nodeId], pathParts, value);
    }

    // 记录历史
    if (window.HistoryManager) {
        window.HistoryManager.push();
    }
}

// 高亮节点
function highlightNode(nodeId) {
    // 移除之前的高亮
    d3.selectAll('.node').classed('highlighted-node', false);
    
    // 添加高亮到当前节点
    d3.select(`#node-${nodeId}`).classed('highlighted-node', true);
    
    // 记录当前展开的节点
    currentExpandedNode = nodeId;
}

// 处理变量引用悬停
function handleReferenceHover(event) {
    const input = event.target;
    const value = input.value;
    
    // 提取变量名
    const varNameMatch = value.match(/\${([^}]+)}/);
    if (varNameMatch) {
        const varName = varNameMatch[1];
        
        // 查找产生此变量的节点
        const sourceNode = findNodeByOutputVar(varName);
        if (sourceNode) {
            // 高亮相关节点
            d3.select(`#node-${sourceNode.id}`).classed('reference-highlight', true);
        }
    }
}

// 处理变量引用悬停结束
function handleReferenceHoverEnd() {
    // 移除所有引用高亮
    d3.selectAll('.node').classed('reference-highlight', false);
}

// 根据输出变量查找节点
function findNodeByOutputVar(varName) {
    return Object.values(nodeMap).find(node => 
        node.tool && node.tool.output_var === varName
    );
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

// 添加新节点到工作流
function addNewNodeToWorkflow(template, x, y) {
    try {
        console.log('添加新节点到工作流:', template);
        
        // 设置添加节点标志
        isAddingNode = true;
        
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
        
        // 转换画布坐标到实际坐标
        const transform = d3.zoomTransform(svg.node());
        const realX = (x - transform.x) / transform.k;
        const realY = (y - transform.y) / transform.k;
        
        // 每次添加节点时重新计算最大节点ID
        updateNodeIdCounter();
        
        // 生成唯一的节点ID
        const nodeId = `node_${nodeIdCounter++}`;
        
        // 1. 创建要保存的节点数据对象
        // 从模板获取原始数据并进行清理和格式化
        const cleanedTemplateData = processRawNodeData(template.template || {});

        // 合并元数据 (name, type, desc) 和清理后的核心模板数据
        const nodeData = {
            name: template.name_zh || template.name,
            description: template.description_zh || template.description,
            type: template.type,
            icon: actionIdentifierToIcon[template.name] || template.icon || '⚙️', // 优先使用映射的图标
            ...cleanedTemplateData
        };

        // 确保新节点有UUID，以便被引用
        if (nodeData.tool && nodeData.tool.params) {
            if (!nodeData.tool.params.UUID) {
                nodeData.tool.params.UUID = generateUUID();
            }
        } else if (nodeData.tool) {
            nodeData.tool.params = { UUID: generateUUID() };
        }

        // 如果工具的输出是Apple快捷指令特有的数组格式，则将其转换为基于节点ID的单个输出变量
        if (nodeData.tool && Array.isArray(nodeData.tool.outputs) && nodeData.tool.outputs.length > 0) {
            // 例如: 对于节点 "node_3", 输出变量将是 "node_3_output"
            const outputVarName = `${nodeId}_output`;
            
            // 使用 'output_var' 存储单个变量，并删除原有的 'outputs' 数组
            nodeData.tool.output_var = outputVarName;
            delete nodeData.tool.outputs;
        }

        // 2. 将新节点数据添加到主工作流数据中
        workflowData.nodes[nodeId] = nodeData;

        // 3. 创建用于UI渲染的节点对象
        const newNode = {
            ...nodeData,
            id: nodeId,
            x: realX - NODE_WIDTH / 2, // 使拖放位置位于节点中心
            y: realY - NODE_HEIGHT / 2,
            manuallyPositioned: true // 标记为手动定位，防止布局算法移动它
        };
        
        // 4. 更新节点映射以供UI立即使用
        nodeMap[nodeId] = newNode;
        
        // 工作流已修改，自动关闭功能块
        if (window.FunctionBlocks && window.FunctionBlocks.onWorkflowModified) {
            window.FunctionBlocks.onWorkflowModified();
        }
        
        // 重建节点关系
        buildNodeMap();
        
        // 重新计算布局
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
        
        // 重置添加节点标志
        isAddingNode = false;
        
        console.log(`节点 ${nodeId} 已添加到工作流`);

        // 记录历史
        if (window.HistoryManager) {
            window.HistoryManager.push();
        }

        // 返回新创建的节点对象，以便调用者可以立即使用它
        return newNode;

    } catch (error) {
        // 重置添加节点标志
        isAddingNode = false;
        console.error('添加节点时出错:', error);
        return null; // 在出错时返回 null
    }
}

// 删除节点
function deleteNode(nodeId) {
    try {
        console.log(`准备删除节点: ${nodeId}`);
        
        // 设置删除节点标志
        isDeletingNode = true;
        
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
        
        if (!nodeMap[nodeId]) {
            console.error(`节点 ${nodeId} 不存在`);
            isDeletingNode = false;
            return;
        }
        
        // 工作流已修改，自动关闭功能块
        if (window.FunctionBlocks && window.FunctionBlocks.onWorkflowModified) {
            window.FunctionBlocks.onWorkflowModified();
        }
        
        // 从引用该节点的其他节点中移除引用
        Object.values(nodeMap).forEach(node => {
            // 检查next引用
            if (node.next === nodeId) {
                delete node.next;
                if (workflowData.nodes[node.id]) {
                    delete workflowData.nodes[node.id].next;
                }
            }
            
            // 检查true_branch引用
            if (node.true_branch === nodeId) {
                delete node.true_branch;
                if (workflowData.nodes[node.id]) {
                    delete workflowData.nodes[node.id].true_branch;
                }
            }
            
            // 检查false_branch引用
            if (node.false_branch === nodeId) {
                delete node.false_branch;
                if (workflowData.nodes[node.id]) {
                    delete workflowData.nodes[node.id].false_branch;
                }
            }
            
            // 检查branches数组中的引用
            if (node.branches && Array.isArray(node.branches)) {
                const index = node.branches.indexOf(nodeId);
                if (index !== -1) {
                    node.branches.splice(index, 1);
                    if (workflowData.nodes[node.id] && workflowData.nodes[node.id].branches) {
                        workflowData.nodes[node.id].branches.splice(index, 1);
                    }
                }
            }
            
            // 检查join引用
            if (node.join === nodeId) {
                delete node.join;
                if (workflowData.nodes[node.id]) {
                    delete workflowData.nodes[node.id].join;
                }
            }
            
            // 检查back引用（循环返回）
            if (node.back === nodeId) {
                delete node.back;
                if (workflowData.nodes[node.id]) {
                    delete workflowData.nodes[node.id].back;
                }
            }
        });
        
        // 从节点映射和数据中删除节点
        delete nodeMap[nodeId];
        delete workflowData.nodes[nodeId];
        
        // 关闭节点详情面板
        const detailPanel = document.getElementById('node-detail-panel');
        detailPanel.classList.add('hidden');
        // 清除当前节点ID
        delete detailPanel.dataset.currentNodeId;
        
        // 重建节点关系
        buildNodeMap();
        
        // 重新计算布局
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
        
        // 重置删除节点标志
        isDeletingNode = false;
        
        console.log(`节点 ${nodeId} 已删除`);

        // 记录历史
        if (window.HistoryManager) {
            window.HistoryManager.push();
        }
    } catch (error) {
        // 重置删除节点标志
        isDeletingNode = false;
        console.error(`删除节点 ${nodeId} 时出错:`, error);
    }
}

// 将创建节点和删除节点函数暴露为全局函数
window.addNewNodeToWorkflow = addNewNodeToWorkflow;
window.deleteNode = deleteNode;

// 初始化连接线右键菜单
function setupLinkContextMenu() {
    if (!linkGroup) return;
    
    // 给连接线添加样式以便更容易选中
    linkGroup.selectAll('.link')
        .style('stroke-width', '3px')
        .style('cursor', 'pointer');
    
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

// 绑定事件
function bindEvents() {
    // 检查d3和svg是否已加载
    if (typeof d3 === 'undefined') {
        console.error("d3未加载，请刷新页面");
        return;
    }
    
    if (!svg || svg.empty()) {
        console.error("svg未初始化");
        return;
    }
    
    // 保存按钮点击事件
    const saveBtn = document.getElementById('save-btn');
    if (saveBtn) {
        saveBtn.addEventListener('click', saveWorkflow);
    }

    // 加载工作流按钮事件
    const loadBtn = document.getElementById('load-btn');
    const loadWorkflowInput = document.getElementById('load-workflow-input');
    if (loadBtn && loadWorkflowInput) {
        loadBtn.addEventListener('click', () => {
            loadWorkflowInput.click();
        });

        loadWorkflowInput.addEventListener('change', handleWorkflowFileUpload);
    }
    
    // 关闭详情面板按钮点击事件
    const closeDetailBtn = document.getElementById('close-detail-btn');
    if (closeDetailBtn) {
        closeDetailBtn.addEventListener('click', function() {
            document.getElementById('node-detail-panel').classList.add('hidden');
            d3.selectAll('.node').classed('highlighted-node', false);
            currentExpandedNode = null;
        });
    }

    // 保存节点详情按钮点击事件
    const saveDetailsBtn = document.getElementById('save-node-details-btn');
    if (saveDetailsBtn) {
        // 防止重复绑定导致多次触发：使用 onclick 单一处理器
        saveDetailsBtn.onclick = null;
        saveDetailsBtn.onclick = function(event) {
            if (event && typeof event.preventDefault === 'function') {
                event.preventDefault();
            }
            if (event && typeof event.stopPropagation === 'function') {
                event.stopPropagation();
            }
            const detailPanel = document.getElementById('node-detail-panel');
            const nodeId = detailPanel.dataset.currentNodeId;
            if (nodeId) {
                // 1. 从详情面板收集所有输入的值（适配新渲染的 input/toggle）
                const paramInputs = detailPanel.querySelectorAll('[data-param-path]');
                paramInputs.forEach(input => {
                    const paramPath = input.dataset.paramPath;
                    let newValue = (input.type === 'checkbox') ? input.checked : input.value;
                    try {
                        // 尝试解析为JSON，除非它看起来像一个变量引用
                        if (typeof newValue === 'string' && !newValue.startsWith('${')) {
                            newValue = JSON.parse(newValue);
                        }
                    } catch (e) {
                        // Not a JSON string, keep as is
                    }
                    updateNodeWithoutRedraw(nodeId, paramPath, newValue);
                });

                // 2. 仅重绘当前节点，使卡片内容与详情同步（若节点组存在，安全重绘）
                try {
                    redrawNode(nodeId);
                } catch (e) {
                    console.warn('重绘节点失败，回退到全量重绘:', e);
                    // 回退方案：保持缩放，重绘全局，避免节点丢失
                    let savedTransform = null;
                    if (svg && !svg.empty()) {
                        try { savedTransform = d3.zoomTransform(svg.node()); } catch {}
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

                // 3. 提示用户保存成功
                alert(`节点 ${nodeId} 的设置已保存并更新。`);
                // 保持详情面板处于打开状态
                detailPanel.classList.remove('hidden');
            }
        };
    }
    
    // SVG画布点击事件（关闭详情面板、取消节点选择）
    svg.on('click', function(event) {
        // If clicking on the background during a selection from the chat panel, cancel it.
        if (window.isSelectingForChatPanel && !event.target.closest('.node')) {
            console.log("Canvas: Node selection for chat panel cancelled by clicking background.");
            window.dispatchEvent(new CustomEvent('cancel-node-selection'));
            // The chat panel is responsible for resetting the flag and cursor
        }

        document.getElementById('node-detail-panel').classList.add('hidden');
        d3.selectAll('.node').classed('highlighted-node', false);
        currentExpandedNode = null;
    });
    
    // 画布右键点击事件（隐藏所有上下文菜单）
    svg.on('contextmenu', function(event) {
        // 如果点击的不是节点或连接线，则隐藏所有菜单
        if (!event.target.closest('.node') && !event.target.classList.contains('link')) {
            hideContextMenu();
            event.preventDefault(); // 阻止默认菜单
        }
    });
    
    // 窗口调整大小事件
    window.addEventListener('resize', function() {
        // 保存当前的缩放状态
        let savedTransform = null;
        if (svg && !svg.empty()) {
            try {
                savedTransform = d3.zoomTransform(svg.node());
            } catch (e) {
                console.warn("保存缩放状态失败:", e);
            }
        }
        
        // 重新计算布局并绘制
        calculateLayout();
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
            } catch (e) {
                console.warn("恢复缩放状态失败:", e);
            }
        }
    });

    // 初始化连接编辑器
    if (typeof window.initNodeConnectionEditor === 'function') {
        window.initNodeConnectionEditor();
        console.log('连接编辑器已初始化');
    } else {
        console.warn('未找到connection_editor.js，连接编辑功能未启用');
    }

    eventsBound = true;    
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
 * =================================================================
 *  数据格式转换模块
 * =================================================================
 */

/**
 * 将 Apple Shortcuts 格式 (外部) 转换为内部工作流格式。
 * @param {object} externalData - 从快捷指令 .json 文件解析的对象。
 * @returns {object} 内部格式的工作流对象。
 */
function convertExternalToInternal(externalData) {
    console.log("DEBUG: --- 开始转换 ---");
    const internalNodes = {};
    const actions = externalData.WFWorkflowActions;

    if (!actions || !Array.isArray(actions)) {
        throw new Error("无效的快捷指令格式: 未找到 WFWorkflowActions 数组。");
    }

    const uuidToNodeId = {};
    const varNameToNodeId = {};
    const groupToEndNodeId = {};
    const actionIndexToNodeId = [];

    console.log("DEBUG: Pass 1: 创建节点和映射...");
    actions.forEach((action, index) => {
        const nodeId = `node_${index + 1}`;
        actionIndexToNodeId[index] = nodeId;
        const params = action.WFWorkflowActionParameters || {};

        const node = {
            id: nodeId,
            name: params.WFComment || action.WFWorkflowActionIdentifier.split('.').pop(),
            description: `Action: ${action.WFWorkflowActionIdentifier}`,
            type: 'task',
            icon: '⚙️',
            tool: {
                name: action.WFWorkflowActionIdentifier,
                params: { ...params }
            }
        };
        
        delete node.tool.params.UUID;
        delete node.tool.params.WFInput;

        if (params.UUID) {
            uuidToNodeId[params.UUID] = nodeId;
        }
        if (action.WFWorkflowActionIdentifier === 'is.workflow.actions.setvariable' && params.WFVariableName) {
            varNameToNodeId[params.WFVariableName] = nodeId;
        }

        if (params.GroupingIdentifier) {
            if (params.WFControlFlowMode === 2) {
                groupToEndNodeId[params.GroupingIdentifier] = nodeId;
                node.type = 'control_flow_end';
                node.name = `End ${node.name}`;
            } else if (params.WFControlFlowMode === 1) {
                node.type = 'control_flow_else';
                node.name = `Else`;
            }
        }
        
        if (action.WFWorkflowActionIdentifier.includes('conditional')) node.type = 'condition';
        if (action.WFWorkflowActionIdentifier.includes('repeat.each')) node.type = 'loop';

        internalNodes[nodeId] = node;
    });
    console.log("DEBUG: Pass 1 完成. uuidToNodeId:", uuidToNodeId, "varNameToNodeId:", varNameToNodeId);

    console.log("DEBUG: Pass 2: 连接节点...");
    const controlFlowStack = [];
    let lastLinearNodeId = null;

    actions.forEach((action, index) => {
        const nodeId = actionIndexToNodeId[index];
        const node = internalNodes[nodeId];
        const params = action.WFWorkflowActionParameters || {};
        console.log(`DEBUG: Pass 2, 正在处理节点 ${nodeId} (${node.name})`);

        let parentNodeId = null;

        // 移除隐式引用转换逻辑

        if (!parentNodeId) {
            if (controlFlowStack.length > 0) {
                const context = controlFlowStack[controlFlowStack.length - 1];
                if (node.type === 'control_flow_else' && context.type === 'condition') {
                     parentNodeId = context.nodeId;
                     console.log(`DEBUG: ${nodeId} (Else) 的父节点是控制流上下文: ${parentNodeId}`);
                } else {
                    parentNodeId = context.lastNodeId;
                    console.log(`DEBUG: ${nodeId} 的父节点是控制流最后一个节点: ${parentNodeId}`);
                }
            } else {
                parentNodeId = lastLinearNodeId;
                console.log(`DEBUG: ${nodeId} 的父节点是线性流最后一个节点: ${parentNodeId}`);
            }
        }
        
        if (parentNodeId && internalNodes[parentNodeId]) {
            const parentNode = internalNodes[parentNodeId];
            console.log(`DEBUG: 正在连接 ${parentNode.id} -> ${nodeId}`);
            if (node.type === 'control_flow_else' && parentNode.type === 'condition') {
                parentNode.false_branch = nodeId;
                console.log(`DEBUG:   设置为 false_branch`);
            } else if (parentNode.type === 'condition') {
                if (!parentNode.true_branch) {
                    parentNode.true_branch = nodeId;
                    console.log(`DEBUG:   设置为 true_branch`);
                } else {
                     parentNode.false_branch = nodeId;
                     console.log(`DEBUG:   设置为 false_branch (因为 true_branch 已存在)`);
                }
            } else {
                parentNode.next = nodeId;
                console.log(`DEBUG:   设置为 next`);
            }
        } else {
            console.log(`DEBUG: 节点 ${nodeId} 没有找到父节点或父节点无效。`);
        }

        if (params.GroupingIdentifier) {
            if (params.WFControlFlowMode === 0) {
                console.log(`DEBUG: Pushing to control flow stack: ${nodeId}`);
                controlFlowStack.push({ nodeId: nodeId, type: node.type, groupId: params.GroupingIdentifier, lastNodeId: nodeId });
            } else if (params.WFControlFlowMode === 2) {
                console.log(`DEBUG: Popping from control flow stack.`);
                controlFlowStack.pop();
            }
        }
        
        if (controlFlowStack.length > 0) {
            controlFlowStack[controlFlowStack.length - 1].lastNodeId = nodeId;
        } else {
            lastLinearNodeId = nodeId;
        }
    });
    console.log("DEBUG: Pass 2 完成.");

    console.log("DEBUG: Pass 3: 连接控制流块的末端...");
    Object.entries(groupToEndNodeId).forEach(([groupId, endNodeId]) => {
        const endNodeIndex = actionIndexToNodeId.indexOf(endNodeId);
        const nextNodeId = actionIndexToNodeId[endNodeIndex + 1];
        console.log(`DEBUG: Pass 3, 处理 Group ${groupId}, EndNode: ${endNodeId}, NextNode: ${nextNodeId}`);
        if (nextNodeId) {
            const startNodeIndex = actions.findIndex(a => a.WFWorkflowActionParameters?.GroupingIdentifier === groupId && a.WFWorkflowActionParameters?.WFControlFlowMode === 0);
            const startNodeId = actionIndexToNodeId[startNodeIndex];
            
            function findAndConnectLeaves(currentId) {
                const current = internalNodes[currentId];
                let isLeaf = true;
                ['next', 'true_branch', 'false_branch'].forEach(branch => {
                    if (current[branch]) {
                        isLeaf = false;
                        const childIndex = actionIndexToNodeId.indexOf(current[branch]);
                        if(childIndex < endNodeIndex) {
                           findAndConnectLeaves(current[branch]);
                        }
                    }
                });
                if(isLeaf && current.type !== 'control_flow_end') {
                    console.log(`DEBUG:   找到叶子节点 ${current.id}, 连接到 ${nextNodeId}`);
                    current.next = nextNodeId;
                }
            }
            if(startNodeId) findAndConnectLeaves(startNodeId);
            if (internalNodes[endNodeId]) {
                internalNodes[endNodeId].next = nextNodeId;
                console.log(`DEBUG:   将结束标记 ${endNodeId} 连接到 ${nextNodeId}`);
            }
        }
    });
    console.log("DEBUG: Pass 3 完成.");

    console.log("DEBUG: --- 转换完成 ---");
    return {
        metadata: {
            name: externalData.WFWorkflowName || "Converted Workflow",
            description: "Imported from Shortcuts",
            version: "1.0"
        },
        nodes: internalNodes,
        variables: {}
    };
}


/**
 * 将内部工作流格式转换为 Apple Shortcuts 格式 (外部)。
 * @param {object} internalData - 内部格式的工作流对象。
 * @returns {object} 快捷指令格式的对象。
 */
function convertInternalToExternal(internalData) {
    const externalData = {
        "WFWorkflowMinimumClientVersionString": "1113",
        "WFWorkflowMinimumClientVersion": 1113,
        "WFWorkflowIcon": { "WFWorkflowIconStartColor": 4282601983, "WFWorkflowIconGlyphNumber": 59784 },
        "WFWorkflowClientVersion": "1505.3.0.2",
        "WFWorkflowOutputContentItemClasses": [],
        "WFWorkflowNoInputBehavior": { "Name": "WFWorkflowNoInputBehaviorGetClipboard", "Parameters": {} },
        "WFWorkflowActions": [],
        "WFWorkflowHasOutputFallback": false,
        "WFWorkflowInputContentItemClasses": ["WFURLContentItem", "WFSafariWebPageContentItem", "WFStringContentItem"],
        "WFWorkflowImportQuestions": [],
        "WFQuickActionSurfaces": [],
        "WFWorkflowTypes": ["Watch", "ActionExtension"],
        "WFWorkflowHasShortcutInputVariables": true
    };

    const nodes = internalData.nodes;
    const nodeIdToUuid = {};

    // 简单的拓扑排序
    const sortedNodeIds = [];
    const visited = new Set();
    const startNodeId = Object.keys(nodes).find(id => nodes[id].type === 'start') || Object.keys(nodes)[0];

    function visit(nodeId) {
        if (!nodeId || visited.has(nodeId)) return;
        visited.add(nodeId);
        sortedNodeIds.push(nodeId);
        const node = nodes[nodeId];
        if (node.next) visit(node.next);
        if (node.true_branch) visit(node.true_branch);
        if (node.false_branch) visit(node.false_branch);
    }
    visit(startNodeId);

    sortedNodeIds.forEach(nodeId => {
        const node = nodes[nodeId];
        if (!node || !node.tool) return;

        const newUuid = generateUUID();
        nodeIdToUuid[nodeId] = newUuid;

        const action = {
            WFWorkflowActionIdentifier: node.tool.name,
            WFWorkflowActionParameters: {
                ...node.tool.params,
                UUID: newUuid,
                WFComment: node.name
            }
        };

        // 查找输入来源
        let sourceNodeId = null;
        for (const id of Object.keys(nodes)) {
            const potentialSource = nodes[id];
            if (potentialSource.next === nodeId || potentialSource.true_branch === nodeId || potentialSource.false_branch === nodeId) {
                sourceNodeId = id;
                break;
            }
        }

        // 移除自动WFInput生成逻辑

        externalData.WFWorkflowActions.push(action);
    });

    return externalData;
}

function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16).toUpperCase();
    });
}

// 显示节点上下文菜单
function showNodeContextMenu(x, y, nodeId, nodeName) {
    // 移除现有菜单
    hideContextMenu();
    
    console.log(`显示节点菜单：位置(${x}, ${y})，节点: ${nodeId}, 名称: ${nodeName}`);
    
    // 创建上下文菜单
    const menu = d3.select('body').append('div')
        .attr('id', 'node-context-menu')
        .attr('class', 'context-menu')
        .style('left', `${x}px`)
        .style('top', `${y}px`);
    
    // 添加菜单项
    menu.append('div')
        .attr('class', 'menu-item menu-title')
        .text(`节点: ${nodeName || nodeId}`)
        .style('font-weight', 'bold')
        .style('pointer-events', 'none');
    
    // 查看详情选项
    menu.append('div')
        .attr('class', 'menu-item menu-view')
        .text('查看详情')
        .on('click', function() {
            showNodeDetails(nodeId);
            hideContextMenu();
        });
    
    // 删除节点选项
    menu.append('div')
        .attr('class', 'menu-item menu-delete')
        .text('删除节点')
        .on('click', function() {
            if (confirm(`确定要删除节点 "${nodeName || nodeId}" 吗？`)) {
                deleteNode(nodeId);
            }
            hideContextMenu();
        });
        
    // 添加全局一次性点击监听器来关闭菜单 (使用 window.addEventListener 和 setTimeout)
    setTimeout(() => {
        window.addEventListener('click', closeNodeMenuOnClickOutside);
    }, 100);

    function closeNodeMenuOnClickOutside(e) {
        // 检查点击是否在 #node-context-menu 外部
        const nodeMenu = document.getElementById('node-context-menu');
        if (nodeMenu && !e.target.closest('#node-context-menu')) {
            hideContextMenu(); // 调用全局 hideContextMenu
        }
        // 无论如何，一旦菜单意图关闭（无论是由此监听器还是其他方式），都应移除此监听器
        // 但为了精确，仅当此监听器导致关闭时移除，或当菜单不存在时移除
        if (!nodeMenu || (nodeMenu && !e.target.closest('#node-context-menu'))) {
             window.removeEventListener('click', closeNodeMenuOnClickOutside);
        }
    }
}

// 隐藏上下文菜单
function hideContextMenu() {
    // 移除节点和连接线上下文菜单
    const nodeMenu = document.getElementById('node-context-menu');
    if (nodeMenu) nodeMenu.remove();
    
    const linkMenu = document.getElementById('link-context-menu');
    if (linkMenu) linkMenu.remove();
    
    // 移除选中状态
    d3.selectAll('.node-selected').classed('node-selected', false);
    d3.selectAll('.link-selected').classed('link-selected', false);
    d3.selectAll('.link-related').classed('link-related', false);
}

// 导出用于连接编辑器的函数
window.setCreatingConnectionFlag = function(value) {
    isCreatingConnection = value;
    console.log(`设置创建连接标志为: ${value}`);
};


// 导出删除连接线的标志设置函数
window.setDeletingConnectionFlag = function(value) {
    isDeletingConnection = value;
    console.log(`设置删除连接标志为: ${value}`);
};



function showNodeContextMenu(x, y, nodeId, nodeName) {
    d3.selectAll('.context-menu').remove();

    const menu = d3.select('body')
        .append('div')
        .attr('class', 'context-menu')
        .style('visibility', 'hidden'); // 先隐藏以便计算尺寸

    menu.append('div')
        .attr('class', 'menu-title')
        .text(`节点: ${nodeName}`);
    menu.append('div')
        .attr('class', 'menu-item menu-view')
        .text('查看详情')
        .on('click', () => {
            showNodeDetails(nodeId);
            d3.selectAll('.context-menu').remove();
        });
    menu.append('div')
        .attr('class', 'menu-item menu-ai')
        .text('AI 分析')
        .on('click', () => {
            showAIDialog(nodeId);
            d3.selectAll('.context-menu').remove();
        });
    menu.append('div')
        .attr('class', 'menu-item menu-delete')
        .text('删除节点')
        .on('click', () => {
            deleteNode(nodeId);
            d3.selectAll('.context-menu').remove();
        });

    // --- 智能定位逻辑 ---
    const menuNode = menu.node();
    const menuWidth = menuNode.offsetWidth;
    const menuHeight = menuNode.offsetHeight;

    const detailPanel = document.getElementById('node-detail-panel');
    const aiPanel = document.getElementById('ai-dialog-panel');

    const detailRect = detailPanel.classList.contains('hidden') ? null : detailPanel.getBoundingClientRect();
    const aiRect = aiPanel.classList.contains('hidden') ? null : aiPanel.getBoundingClientRect();

    const positions = [
        { top: y + 5, left: x + 5 },   // 右下
        { top: y - menuHeight - 5, left: x + 5 }, // 右上
        { top: y + 5, left: x - menuWidth - 5 },   // 左下
        { top: y - menuHeight - 5, left: x - menuWidth - 5 }  // 左上
    ];

    let bestPosition = positions[0];
    for (const pos of positions) {
        const menuRect = { top: pos.top, left: pos.left, right: pos.left + menuWidth, bottom: pos.top + menuHeight };
        
        const overlapsWithDetail = detailRect && !(menuRect.right < detailRect.left || menuRect.left > detailRect.right || menuRect.bottom < detailRect.top || menuRect.top > detailRect.bottom);
        const overlapsWithAI = aiRect && !(menuRect.right < aiRect.left || menuRect.left > aiRect.right || menuRect.bottom < aiRect.top || menuRect.top > aiRect.bottom);

        if (!overlapsWithDetail && !overlapsWithAI) {
            bestPosition = pos;
            break;
        }
    }

    menu.style('left', `${bestPosition.left}px`)
        .style('top', `${bestPosition.top}px`)
        .style('visibility', 'visible'); // 计算完位置后显示

    d3.select('body').on('click.context-menu', (event) => {
        if (!menuNode.contains(event.target)) {
            d3.selectAll('.context-menu').remove();
            d3.select('body').on('click.context-menu', null);
        }
    }, true);
}



function showAIDialog(nodeId) {
    console.log('=== showAIDialog 函数开始执行 ===');
    console.log('传入的节点ID:', nodeId);
    
    currentAINodeId = nodeId;
    console.log('设置当前AI节点ID:', currentAINodeId);
    
    const dialog = d3.select('#ai-chat-panel-container');
    console.log('AI对话框D3选择器结果:', dialog.size(), '个元素');
    
    if (dialog.empty()) {
        console.error('AI面板元素不存在，ID: ai-chat-panel-container');
        return;
    }
    
    dialog.classed('hidden', false);
    dialog.classed('open', true);  // 添加 open 类以正确显示面板
    console.log('AI面板显示状态设置完成');
    
    const messagesContainer = d3.select('.ai-chat-messages');
    console.log('消息容器选择结果:', messagesContainer.size(), '个元素');
    messagesContainer.html('');
    
    const inputElement = d3.select('#ai-input');
    console.log('输入框选择结果:', inputElement.size(), '个元素');
    inputElement.property('value', '');
    
    // 加载聊天记录并显示
    console.log('开始加载聊天记录...');
    loadChatHistory();
    
    const node = nodeMap[nodeId];
    console.log('节点映射查找结果:', node);
    
    if (node) {
        const welcomeMsg = `您好！我是AI助手，准备分析节点 "${node.name}" (ID: ${node.id})。请告诉我您想了解什么？`;
        console.log('准备添加欢迎消息:', welcomeMsg);
        appendAIMessage('bot', welcomeMsg);
    } else {
        console.warn('未找到节点数据，使用默认欢迎消息');
        appendAIMessage('bot', `您好！我是AI助手，准备分析节点 (ID: ${nodeId})。请告诉我您想了解什么？`);
    }
    
    // 绑定关闭按钮（查找实际的关闭按钮）
    const closeBtn = d3.select('#ai-chat-panel-container .control-btn[title="关闭"]');
    console.log('关闭按钮查找结果:', closeBtn.size(), '个元素');
    if (!closeBtn.empty()) {
                closeBtn.on('click', () => {
            console.log('关闭按钮被点击');
            dialog.classed('open', false);  // 移除 open 类
            dialog.classed('hidden', true);  // 添加 hidden 类
        currentAINodeId = null;
    });
    }
    
    // 绑定提交按钮
    const submitBtn = d3.select('#ai-submit-btn');
    console.log('提交按钮查找结果:', submitBtn.size(), '个元素');
    submitBtn.on('click', () => {
        console.log('AI提交按钮被点击');
        const input = d3.select('#ai-input').property('value').trim();
        if (input) {
            appendAIMessage('user', input);
            handleAIResponse(input, nodeId);
            d3.select('#ai-input').property('value', '');
            saveChatHistory(); // 保存聊天记录
        }
    });
    
    console.log('=== showAIDialog 函数执行完成 ===');
}

function appendAIMessage(type, text) {
    console.log('=== appendAIMessage 函数调用 ===');
    console.log('消息类型:', type);
    console.log('消息内容:', text);
    
    const content = d3.select('.ai-chat-messages');
    console.log('消息容器查找结果:', content.size(), '个元素');
    
    if (content.empty()) {
        console.error('消息容器不存在，选择器: .ai-chat-messages');
        return;
    }
    
    const messageDiv = content.append('div')
        .attr('class', `ai-message ${type}`)
        .html(text); // 使用 html 以支持 Markdown
    
    console.log('消息已添加，类名:', `ai-message ${type}`);
    
    const contentNode = content.node();
    if (contentNode) {
        contentNode.scrollTop = contentNode.scrollHeight;
        console.log('滚动到底部完成');
    } else {
        console.warn('无法获取消息容器的DOM节点进行滚动');
    }
    
    console.log('=== appendAIMessage 函数执行完成 ===');
}

function handleAIResponse(input, nodeId) {
    const node = nodeMap[nodeId];
    const simplifiedWorkflow = {
        nodes: Object.fromEntries(
            Object.entries(workflowData.nodes).map(([id, node]) => [
                id,
                {
                    id: node.id,
                    name: node.name,
                    type: node.type,
                    description: node.description || '无描述',
                    next: node.next || null,
                    true_branch: node.true_branch || null,
                    false_branch: node.false_branch || null,
                    branches: node.branches || null,
                    join: node.join || null,
                    back: node.back || null
                }
            ])
        )
    };
    
    // 显示加载状态
    appendAIMessage('bot', '<div class="loading">正在加载回答...</div>');
    fetch('/ai_analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            input: input,
            node_data: {
                id: node.id,
                name: node.name,
                type: node.type,
                description: node.description || '无描述',
                params: node.tool && node.tool.params ? node.tool.params : {}
            },
            workflow_data: simplifiedWorkflow
        })
    })
    .then(response => {
        if (!response.ok) throw new Error('AI分析请求失败');
        return response.json();
    })
    .then(data => {
        // 移除加载状态，添加实际响应
        d3.select('.loading').remove();
        appendAIMessage('bot', data.analysis);
        chatHistory.push({ role: 'user', content: input });
        chatHistory.push({ role: 'bot', content: data.analysis });
        saveChatHistory();
    })
    .catch(error => {
        console.error('AI分析错误:', error);
        d3.select('.loading').remove();
        appendAIMessage('bot', '错误：无法获取AI分析结果，请重试。');
    });
}

function saveChatHistory() {
    const chatFile = `chat_history_${currentAINodeId || 'default'}.json`;
    localStorage.setItem(chatFile, JSON.stringify(chatHistory));
}

function loadChatHistory() {
    const chatFile = `chat_history_${currentAINodeId || 'default'}.json`;
    const savedHistory = localStorage.getItem(chatFile);
    if (savedHistory) {
        chatHistory = JSON.parse(savedHistory);
        chatHistory.forEach(msg => {
            appendAIMessage(msg.role === 'user' ? 'user' : 'bot', msg.content);
        });
    }
}

// 监听输入事件，更新 data-value 属性
document.addEventListener('DOMContentLoaded', () => {
    const aiInput = document.getElementById('ai-input');
    if (aiInput) {
        aiInput.addEventListener('input', e => {
            e.target.dataset.value = e.target.value;
        });
    }

    // --- AI Agent ---
    const agentContainer = document.getElementById('agent-container');
    if (agentContainer) {
        const state = {
            currentMode: 'Generate',
            input: '',
            isFocused: false,
            selectedNodes: [],
            chatMessages: [],
            collapsed: false,
        };

        const agentInputBox = document.getElementById('agent-input-box');
        const aiModeSelector = document.getElementById('ai-mode-selector');
        const aiInput = document.getElementById('ai-input');
        const charCounter = document.getElementById('char-counter');
        const aiSubmitBtn = document.getElementById('ai-submit-btn');
        const aiSuggestions = document.getElementById('ai-suggestions');
        const selectedNodesContainer = document.getElementById('selected-nodes-container');
        const selectedNodesList = document.getElementById('selected-nodes-list');
        const historyBtn = document.getElementById('history-btn');
        const agentToggleBtn = document.getElementById('agent-toggle-btn');
        const chatHistoryPanel = document.getElementById('chat-history-panel');

        const modes = {
            'Tool Suggestion': {
                placeholder: '描述您需要的功能，AI将为您推荐合适的工具...',
                suggestions: ['我需要处理PDF文档', '自动发送邮件通知', '数据格式转换'],
                color: 'tool-suggestion'
            },
            'Explain': {
                placeholder: '先选择节点，然后询问如何配置或使用...',
                suggestions: ['如何配置这个节点？', '参数应该怎么填？', '连接到哪个节点？'],
                color: 'point-edit'
            },
            'Generate': {
                placeholder: '描述您想要创建的工作流...',
                suggestions: ['创建一个文件处理流程', '设置通知提醒', '批量处理图片'],
                color: 'generate'
            }
        };

        function updateUI() {
            agentContainer.classList.toggle('agent-collapsed', state.collapsed);
            if (agentToggleBtn) {
                agentToggleBtn.innerHTML = state.collapsed
                    ? '<i class="fas fa-chevron-up"></i>'
                    : '<i class="fas fa-chevron-down"></i>';
                agentToggleBtn.title = state.collapsed ? '展开 AI Agent' : '收起 AI Agent';
                agentToggleBtn.setAttribute('aria-label', agentToggleBtn.title);
            }

            // 更新模式按钮
            aiModeSelector.querySelectorAll('button').forEach(btn => {
                const mode = btn.dataset.mode;
                btn.classList.remove('active', 'tool-suggestion', 'point-edit', 'generate');
                if (mode === state.currentMode) {
                    btn.classList.add('active', modes[mode].color);
                }
            });

            // 更新输入框
            aiInput.placeholder = modes[state.currentMode].placeholder;
            if (state.currentMode === 'Explain' && state.selectedNodes.length === 0) {
                aiInput.placeholder = '请先在画布中双击选择若干个节点，然后进行提问。';
            }

            // 更新建议
            aiSuggestions.innerHTML = '';
            if (!state.input) {
                modes[state.currentMode].suggestions.slice(0, 2).forEach(suggestion => {
                    const btn = document.createElement('button');
                    btn.textContent = suggestion;
                    btn.onclick = () => {
                        aiInput.value = suggestion;
                        aiInput.dispatchEvent(new Event('input'));
                    };
                    aiSuggestions.appendChild(btn);
                });
            }

            // 更新提交按钮
            const isSubmitDisabled = !state.input.trim() || (state.currentMode === 'Explain' && state.selectedNodes.length === 0);
            aiSubmitBtn.disabled = isSubmitDisabled;

            // 更新字符计数器
            charCounter.textContent = `${state.input.length}/2000`;

            // 更新已选节点
            if (state.currentMode === 'Explain' && state.selectedNodes.length > 0) {
                selectedNodesContainer.classList.remove('hidden');
                selectedNodesList.innerHTML = '';
                state.selectedNodes.forEach(node => {
                    const tag = document.createElement('div');
                    tag.className = 'node-tag';
                    tag.innerHTML = `
                        <span class="truncate max-w-20">${node.name}</span>
                        <button data-id="${node.id}"><i class="fas fa-times h-3 w-3"></i></button>
                    `;
                    tag.querySelector('button').onclick = () => {
                        state.selectedNodes = state.selectedNodes.filter(n => n.id !== node.id);
                        updateUI();
                    };
                    selectedNodesList.appendChild(tag);
                });
            } else {
                selectedNodesContainer.classList.add('hidden');
            }
        }

        function handleModeChange(newMode) {
            state.currentMode = newMode;
            updateUI();
        }

        aiModeSelector.querySelectorAll('button').forEach(btn => {
            btn.onclick = () => handleModeChange(btn.dataset.mode);
        });

        aiInput.addEventListener('input', () => {
            state.input = aiInput.value;
            // Auto-resize textarea
            aiInput.style.height = 'auto';
            aiInput.style.height = `${Math.min(aiInput.scrollHeight, 120)}px`;
            updateUI();
        });

        if (agentToggleBtn) {
            agentToggleBtn.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                state.collapsed = !state.collapsed;
                updateUI();
            });
        }

        agentInputBox.addEventListener('click', (event) => {
            if (!state.collapsed) return;
            event.preventDefault();
            event.stopPropagation();
            state.collapsed = false;
            updateUI();
        });

        aiInput.addEventListener('focus', () => {
            agentInputBox.classList.add('focused');
        });

        aiInput.addEventListener('blur', () => {
            agentInputBox.classList.remove('focused');
        });

        aiInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                aiSubmitBtn.click();
            }
        });

        // --- Chat History Logic ---
        const chatContent = document.getElementById('chat-content');
        const closeChatBtn = document.getElementById('close-chat-btn');

        function renderChatHistory() {
            if (!chatContent) return;
            chatContent.innerHTML = '';
            state.chatMessages.forEach(msg => {
                const messageEl = document.createElement('div');
                messageEl.className = `chat-message ${msg.role}`;
                // NOTE: Using a simple text approach for now.
                // For full markdown support, a library like 'marked' would be needed.
                messageEl.innerHTML = msg.content; // Use innerHTML to render markdown/HTML
                chatContent.appendChild(messageEl);
            });
            // Scroll to bottom
            chatContent.scrollTop = chatContent.scrollHeight;
        }

        historyBtn.onclick = () => {
            chatHistoryPanel.classList.toggle('hidden');
            if (!chatHistoryPanel.classList.contains('hidden')) {
                renderChatHistory();
            }
        };

        if(closeChatBtn) {
            closeChatBtn.onclick = () => {
                chatHistoryPanel.classList.add('hidden');
            };
        }


        aiSubmitBtn.onclick = async () => {
            if (aiSubmitBtn.disabled) return;

            const userInput = state.input;
            const currentMode = state.currentMode;
            const selectedNodeIds = state.selectedNodes.map(n => n.id);

            // Add user message to state and UI
            state.chatMessages.push({ role: 'user', content: userInput });
            
            // Ensure panel is visible before rendering
            chatHistoryPanel.classList.remove('hidden');
            renderChatHistory();

            const originalInput = aiInput.value;
            aiInput.value = '';
            aiInput.dispatchEvent(new Event('input'));

            // Add loading message
            state.chatMessages.push({ role: 'bot', content: '思考中...' });
            renderChatHistory();

            try {
                const response = await fetch('/ai_analysis', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        input: userInput,
                        mode: currentMode,
                        selected_node_ids: selectedNodeIds,
                        workflow_data: workflowData // Use the global workflowData
                    })
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || `服务器返回错误 ${response.status}`);
                }

                const data = await response.json();

                // Replace loading message with actual response
                state.chatMessages.pop(); // Remove "Thinking..."
                
                if (data && data.response) {
                    state.chatMessages.push({ role: 'bot', content: data.response });
                } else {
                    state.chatMessages.push({ role: 'bot', content: '抱歉，收到了无法解析的回复。' });
                }
                
                renderChatHistory();

            } catch (error) {
                console.error('AI 分析请求失败:', error);
                state.chatMessages.pop(); // Remove "Thinking..."
                state.chatMessages.push({ role: 'bot', content: `抱歉，出错了: ${error.message}` });
                renderChatHistory();
            }
        };

        // --- Expose state and UI update function for canvas interaction ---
        agentContainer._state = state;
        agentContainer._updateUI = function() {
            // First, call the original updateUI to handle the input box itself
            updateUI();

            // Then, add the logic to update the visual state of nodes on the canvas
            d3.selectAll('.node').each(function(d) {
                const isSelectedForPointEdit = state.currentMode === 'Explain' && state.selectedNodes.some(n => n.id === d.id);
                d3.select(this).classed('point-edit-selected', isSelectedForPointEdit);
                
                // Ensure standard selection is not active if point-edit selection is
                if (isSelectedForPointEdit) {
                    d3.select(this).classed('node-selected', false);
                }
            });
        };


        // 初始化
        updateUI();
    }
});

// 详情面板关闭按钮事件
document.addEventListener('DOMContentLoaded', function() {
    const closeBtn = document.getElementById('close-detail-btn');
    if (closeBtn) {
        closeBtn.addEventListener('click', function() {
            const detailPanel = document.getElementById('node-detail-panel');
            if (detailPanel) {
                detailPanel.classList.add('hidden');
            }
        });
    }
});

// ==========================================================================
// AI Workflow Generation
// ==========================================================================

const workflowManager = {
    /**
     * Loads an existing workflow as a template into a new tab/file.
     * It creates a new file by copying the template and then loads it.
     * @param {string} templateFilename - The filename of the workflow to use as a template.
     */
    async loadWorkflowInNewTab(templateFilename) {
        try {
            console.log(`Loading template ${templateFilename} in a new tab...`);
            
            // 1. Load the template data
            const response = await fetch(`/load_workflow?filename=${encodeURIComponent(templateFilename)}`);
            if (!response.ok) {
                throw new Error(`Failed to load template file ${templateFilename}`);
            }
            const templateData = await response.json();

            // 2. Create a new filename
            const newFilename = `Copy of ${templateFilename.replace('.json', '')} - ${Date.now()}.json`;

            // 3. Save the template data to the new file
            const saveResponse = await fetch('/save_workflow', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    filename: newFilename,
                    data: templateData,
                    export_as_shortcut: false // Save in internal format
                })
            });

            if (!saveResponse.ok) {
                throw new Error('Failed to save the new workflow file.');
            }

            // 4. Reload the editor to show the new file in the dropdown and load it
            await initializeEditor(); // This re-fetches the list and loads the last saved
            
            // 5. Explicitly load the new file
            await loadWorkflowByName(newFilename);

            alert(`Template "${templateFilename}" loaded into a new workflow "${newFilename}".`);

        } catch (error) {
            console.error('Error loading workflow in new tab:', error);
            alert(`Error: ${error.message}`);
        }
    },

    /**
     * Generates a new workflow from AI-provided steps.
     * @param {Array<Object>} steps - An array of step objects from the AI.
     */
    async generateWorkflowFromAI(steps) {
        try {
            console.log("🤖 [前端-Generate] 开始从AI步骤生成工作流:", steps);

            // 1. Create a new workflow structure
            let newNodeIdCounter = 2; // Start after node_1
            const newWorkflow = {
                metadata: { name: "AI Generated Workflow" },
                nodes: {
                    "node_1": { name: "开始", type: "start" }
                },
                variables: {}
            };
            const nodeOrder = ["node_1"];
            const loopStartMap = {}; // 映射 loop_start_id 到实际的 nodeId
            const stepIndexToNodeId = {}; // 映射 step_index 到 nodeId

            // 2. Create nodes from AI steps
            console.log("📦 [前端-Generate] 第一遍：创建节点...");
            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                const toolId = step.tool_id;
                const stepIndex = step.step_index !== undefined ? step.step_index : i;
                
                console.log(`  - 处理步骤 ${stepIndex}: ${toolId} (${step.purpose})`);
                
                const toolTemplateItem = window.toolboxItems.find(item => item.template.tool.name === toolId);

                if (!toolTemplateItem) {
                    console.warn(`⚠️ 工具 "${toolId}" 未在工具箱中找到，跳过`);
                    continue;
                }

                const nodeId = `node_${newNodeIdCounter++}`;
                nodeOrder.push(nodeId);
                stepIndexToNodeId[stepIndex] = nodeId;

                // Create a clean node from the template
                const newNodeData = processRawNodeData(toolTemplateItem.template);
                
                // Merge AI-provided parameters
                if (step.parameters && typeof step.parameters === 'object') {
                    Object.assign(newNodeData.tool.params, step.parameters);
                }
                
                // Add other AI info
                newNodeData.name = step.purpose || newNodeData.name;
                
                // Ensure UUID
                if (!newNodeData.tool.params.UUID) {
                    newNodeData.tool.params.UUID = generateUUID();
                }

                // 处理控制流标记
                if (step.control_flow) {
                    if (step.control_flow === 'loop_start') {
                        newNodeData.type = 'loop';
                        // 记录循环开始节点的ID，用于后续的back连接
                        if (step.loop_start_id) {
                            loopStartMap[step.loop_start_id] = nodeId;
                            console.log(`  ✓ 记录循环开始: ${step.loop_start_id} -> ${nodeId}`);
                        }
                    } else if (step.control_flow === 'loop_end') {
                        newNodeData.type = 'loop_end';
                        // 如果有 back_to 参数，设置 back 连接
                        if (step.back_to && loopStartMap[step.back_to]) {
                            newNodeData.back = loopStartMap[step.back_to];
                            console.log(`  ✓ 设置循环回路: ${nodeId} -> ${loopStartMap[step.back_to]}`);
                        } else if (step.back_to) {
                            console.warn(`  ⚠️ 循环结束节点引用了未知的循环开始ID: ${step.back_to}`);
                        }
                    } else if (step.control_flow === 'if_start') {
                        newNodeData.type = 'condition';
                    } else if (step.control_flow === 'else') {
                        newNodeData.type = 'condition_else';
                    } else if (step.control_flow === 'if_end') {
                        newNodeData.type = 'condition_end';
                    }
                }

                newWorkflow.nodes[nodeId] = newNodeData;
            }

            // 3. Connect the nodes (处理普通连接和控制流)
            console.log("🔗 [前端-Generate] 第二遍：连接节点...");
            for (let i = 0; i < nodeOrder.length - 1; i++) {
                const currentNodeId = nodeOrder[i];
                const nextNodeId = nodeOrder[i + 1];
                const currentNode = newWorkflow.nodes[currentNodeId];
                const nextNode = newWorkflow.nodes[nextNodeId];
                
                if (!currentNode) continue;

                // 根据节点类型决定连接方式
                if (currentNode.type === 'loop') {
                    // 循环开始节点：设置循环体入口
                    currentNode.next_in_loop = nextNodeId;
                    console.log(`  - 循环开始 ${currentNodeId}: next_in_loop -> ${nextNodeId}`);
                    
                    // 查找循环结束节点，设置循环后继续的节点
                    for (let j = i + 1; j < nodeOrder.length; j++) {
                        const futureNode = newWorkflow.nodes[nodeOrder[j]];
                        if (futureNode && futureNode.type === 'loop_end' && futureNode.back === currentNodeId) {
                            // 找到对应的循环结束节点
                            if (j + 1 < nodeOrder.length) {
                                currentNode.next_after_loop = nodeOrder[j + 1];
                                console.log(`  - 循环开始 ${currentNodeId}: next_after_loop -> ${nodeOrder[j + 1]}`);
                            }
                            break;
                        }
                    }
                } else if (currentNode.type === 'condition') {
                    // 条件判断节点：设置true分支
                    currentNode.true_branch = nextNodeId;
                    console.log(`  - 条件判断 ${currentNodeId}: true_branch -> ${nextNodeId}`);
                    
                    // 查找else或end节点设置false分支
                    for (let j = i + 1; j < nodeOrder.length; j++) {
                        const futureNode = newWorkflow.nodes[nodeOrder[j]];
                        if (futureNode && (futureNode.type === 'condition_else' || futureNode.type === 'condition_end')) {
                            if (futureNode.type === 'condition_else') {
                                currentNode.false_branch = nodeOrder[j];
                                console.log(`  - 条件判断 ${currentNodeId}: false_branch -> ${nodeOrder[j]} (else)`);
                            } else {
                                currentNode.false_branch = nodeOrder[j];
                                console.log(`  - 条件判断 ${currentNodeId}: false_branch -> ${nodeOrder[j]} (end)`);
                            }
                            break;
                        }
                    }
                } else if (currentNode.type === 'loop_end') {
                    // 循环结束节点：next指向循环后的节点
                    if (!currentNode.next && i + 1 < nodeOrder.length) {
                        currentNode.next = nextNodeId;
                        console.log(`  - 循环结束 ${currentNodeId}: next -> ${nextNodeId}`);
                    }
                } else if (currentNode.type === 'condition_end') {
                    // 条件结束节点
                    currentNode.next = nextNodeId;
                    console.log(`  - 条件结束 ${currentNodeId}: next -> ${nextNodeId}`);
                } else if (currentNode.type !== 'condition_else') {
                    // 普通节点：简单的next连接（跳过condition_else，它不需要next）
                    currentNode.next = nextNodeId;
                    console.log(`  - 普通节点 ${currentNodeId}: next -> ${nextNodeId}`);
                }
            }

            // 4. Save the new workflow to a file
            const newFilename = `AI Workflow - ${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
            const saveResponse = await fetch('/save_workflow', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    filename: newFilename,
                    data: newWorkflow,
                    export_as_shortcut: false
                })
            });

            if (!saveResponse.ok) {
                throw new Error('Failed to save the AI-generated workflow file.');
            }

            // 5. Reload the editor to show the new file and load it
            await initializeEditor();
            await loadWorkflowByName(newFilename);

            alert(`AI-generated workflow has been created and loaded as "${newFilename}".`);

        } catch (error) {
            console.error('Error generating workflow from AI:', error);
            alert(`Error: ${error.message}`);
        }
    }
};

// Expose the manager to the global scope
window.workflowManager = workflowManager;
