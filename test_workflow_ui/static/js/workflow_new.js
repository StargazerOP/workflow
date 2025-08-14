// 全局变量
let chatHistory = [];
let currentAINodeId = null;

// --- 新增：用于根据Action ID查找图标 ---
let categoriesData = null;
let actionIdentifierToIcon = {};
let apiNameSummary = {}; // 新增：用于存储API名称和描述的映射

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
const NODE_WIDTH = 330; // 增加节点宽度以容纳更多内容
const NODE_HEIGHT = 150; // 增加节点高度以容纳详细信息
const CONDITION_NODE_HEIGHT = 150; // 增加条件节点高度以容纳详细信息
const LEVEL_WIDTH = 450; // 增加水平层级间距以适应更大的节点
const LEVEL_HEIGHT = 350; // 增加垂直层级间距以适应更大的节点
const NODE_MARGIN = 120; // 增加节点间距以适应更大的节点
const GRID_SIZE = 20; // 网格大小，用于拖拽吸附对齐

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
    
    // 再初始化工作流
    initializeEditor();
    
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
        selector.addEventListener('change', (event) => {
            loadWorkflowByName(event.target.value);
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
            console.log("手动触发 resize 事件以修正初始布局...");
            window.dispatchEvent(new Event('resize'));
        }); // 0毫秒的延迟通常足够了
        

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

        nodeMap[nodeId] = {
            ...finalNodeData,
            id: nodeId,
            children: [],
            level: -1,
            x: 0,
            y: 0,
            width: NODE_WIDTH,
            height: Math.max(NODE_HEIGHT, totalHeight) // 统一使用 NODE_HEIGHT
        };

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
        }
        if (node.back && nodeMap[node.back]) {
            nodeMap[node.back].parents = nodeMap[node.back].parents || [];
            nodeMap[node.back].parents.push(node.id);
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
// 计算节点布局
function calculateLayout() {
    // 获取画布尺寸
    const svgHeight = document.getElementById('workflow-canvas').clientHeight || 600;
    const svgCenterY = svgHeight / 2;
    const NODE_MARGIN = 50;
    const LEVEL_HEIGHT = 300;

    // 确定需要计算位置的节点
    let nodesToCalculate;
    if (isInitialLoading) {
        nodesToCalculate = Object.values(nodeMap);
        console.log("初始加载 - 计算所有节点位置");
    } else if (isCreatingConnection || isAddingNode || isDeletingNode || isDeletingConnection) {
        nodesToCalculate = Object.values(nodeMap).filter(node => node.x === 0 && node.y === 0 && !node.manuallyPositioned);
        console.log("特殊操作 - 保持已有和手动定位节点位置，只计算新节点");
    } else {
        nodesToCalculate = Object.values(nodeMap).filter(node => !node.manuallyPositioned);
        console.log("常规操作 - 只保持手动定位过的节点位置");
    }

    if (nodesToCalculate.length === 0) {
        console.log("没有节点需要计算位置");
        preventNodeOverlaps(Object.values(nodeMap));
        return;
    }

    console.log(`需要计算位置的节点数: ${nodesToCalculate.length}`);

    // 初始化层级
    nodesToCalculate.forEach(node => {
        node.level = -1;
    });

    // 1. 基于连接关系计算层级（BFS）
    const assignLevels = () => {
        const queue = [];
        const visited = new Set();
        const startNodes = Object.values(nodeMap).filter(node => 
            !Object.values(nodeMap).some(n => 
                n.next === node.id || 
                (n.type === 'loop' && n.next_in_loop === node.id) || // Check for loop body connection
                (n.type === 'condition' && (n.true_branch === node.id || n.false_branch === node.id)) ||
                (n.type === 'parallel' && n.branches?.includes(node.id))
            )
        );

        startNodes.forEach(node => {
            if (nodesToCalculate.includes(node) && !visited.has(node.id)) {
                node.level = 0;
                queue.push(node);
                visited.add(node.id);
            }
        });

        while (queue.length > 0) {
            const node = queue.shift();
            const nextLevel = node.level + 1;

            // 处理 next 连接
            if (node.next && nodeMap[node.next] && nodesToCalculate.includes(nodeMap[node.next])) {
                const nextNode = nodeMap[node.next];
                if (!visited.has(nextNode.id)) {
                    nextNode.level = nextLevel;
                    queue.push(nextNode);
                    visited.add(nextNode.id);
                }
            }

            // 处理循环体(loop body)连接
            if (node.type === 'loop' && node.next_in_loop && nodeMap[node.next_in_loop] && nodesToCalculate.includes(nodeMap[node.next_in_loop])) {
                const nextNode = nodeMap[node.next_in_loop];
                if (!visited.has(nextNode.id)) {
                    nextNode.level = nextLevel;
                    queue.push(nextNode);
                    visited.add(nextNode.id);
                }
            }

            // 处理条件节点
            if (node.type === 'condition') {
                [node.true_branch, node.false_branch].forEach(branchId => {
                    if (branchId && nodeMap[branchId] && nodesToCalculate.includes(nodeMap[branchId])) {
                        const branchNode = nodeMap[branchId];
                        if (!visited.has(branchNode.id)) {
                            branchNode.level = nextLevel;
                            queue.push(branchNode);
                            visited.add(branchNode.id);
                        }
                    }
                });
            }

            // 处理并行节点
            if (node.type === 'parallel' && node.branches) {
                node.branches.forEach(branchId => {
                    if (branchId && nodeMap[branchId] && nodesToCalculate.includes(nodeMap[branchId])) {
                        const branchNode = nodeMap[branchId];
                        if (!visited.has(branchNode.id)) {
                            branchNode.level = nextLevel;
                            queue.push(branchNode);
                            visited.add(branchNode.id);
                        }
                    }
                });
            }
        }
    };

    assignLevels();

    // 2. 分配初始位置，串行节点保持同一水平线
    const levelMap = {};
    nodesToCalculate.forEach(node => {
        if (node.level === -1) node.level = 0;
        if (!levelMap[node.level]) levelMap[node.level] = [];
        levelMap[node.level].push(node);
    });

    Object.keys(levelMap).sort((a, b) => a - b).forEach(level => {
        const nodes = levelMap[level];
        nodes.forEach((node, index) => {
            node.x = level * LEVEL_WIDTH + 100;
            // 查找前驱节点
            const predecessors = Object.values(nodeMap).filter(n => 
                n.next === node.id || 
                (n.type === 'condition' && (n.true_branch === node.id || n.false_branch === node.id)) ||
                (n.type === 'parallel' && n.branches?.includes(node.id))
            );
            if (predecessors.length > 0) {
                // 对于串行节点（仅通过 next 连接且无分支），使用前驱的 y 坐标
                const serialPredecessor = predecessors.find(p => 
                    p.next === node.id && 
                    p.type !== 'condition' && 
                    p.type !== 'parallel' && 
                    p.type !== 'loop' && 
                    p.type !== 'foreach'
                );
                if (serialPredecessor) {
                    node.y = serialPredecessor.y; // 保持与串行前驱节点相同的 y 坐标
                } else {
                    // 对于非串行节点（如分支或并行后的节点），使用前驱的平均 y 坐标
                    const avgY = predecessors.reduce((sum, p) => sum + (p.y + p.height / 2), 0) / predecessors.length;
                    node.y = avgY - node.height / 2;
                }
            } else {
                // 无前驱节点（如起始节点），使用默认位置
                node.y = svgCenterY - node.height / 2 + index * (node.height + NODE_MARGIN);
            }
        });
    });

    // 3. 调整条件节点分支
    nodesToCalculate.forEach(node => {
        if (node.type === 'condition') {
            const nodeCenterY = node.y + node.height / 2;
            if (node.true_branch && nodeMap[node.true_branch] && nodesToCalculate.includes(nodeMap[node.true_branch])) {
                const trueNode = nodeMap[node.true_branch];
                trueNode.y = nodeCenterY + LEVEL_HEIGHT - trueNode.height / 2;
                trueNode.x = node.x + LEVEL_WIDTH;
            }
            if (node.false_branch && nodeMap[node.false_branch] && nodesToCalculate.includes(nodeMap[node.false_branch])) {
                const falseNode = nodeMap[node.false_branch];
                falseNode.y = nodeCenterY - LEVEL_HEIGHT - falseNode.height / 2;
                falseNode.x = node.x + LEVEL_WIDTH;
            }
        }
    });

    // 4. 调整并行节点分支
    nodesToCalculate.forEach(node => {
        if (node.type === 'parallel' && node.branches?.length > 0) {
            const nodeCenterY = node.y + node.height / 2;
            const branchNodes = node.branches
                .map(branchId => nodeMap[branchId])
                .filter(branchNode => branchNode && nodesToCalculate.includes(branchNode));
            if (branchNodes.length > 0) {
                const parallelBranchMargin = NODE_MARGIN;
                const totalHeight = branchNodes.reduce((sum, n) => sum + n.height, 0) + (branchNodes.length - 1) * parallelBranchMargin;
                let currentY = nodeCenterY - totalHeight / 2;
                branchNodes.forEach(branchNode => {
                    branchNode.y = currentY;
                    branchNode.x = node.x + LEVEL_WIDTH;
                    currentY += branchNode.height + parallelBranchMargin;
                });
            }
        }
    });

    // 5. 调整循环节点
    Object.values(nodeMap).forEach(node => {
        if ((node.type === 'loop' || node.type === 'foreach') && node.next && nodeMap[node.next]) {
            const targetNode = nodeMap[node.next];
            if (nodesToCalculate.includes(targetNode)) {
                targetNode.y = node.y + node.height / 2 - targetNode.height / 2;
                targetNode.x = node.x + LEVEL_WIDTH;
            }
        }
    });

    // 6. 调整结束节点
    Object.values(nodeMap).forEach(node => {
        if (node.type === 'end' && nodesToCalculate.includes(node)) {
            const inputNodes = Object.values(nodeMap).filter(n => 
                n.next === node.id || 
                (n.type === 'condition' && (n.true_branch === node.id || n.false_branch === node.id)) ||
                (n.type === 'parallel' && n.join === node.id)
            );
            if (inputNodes.length > 0) {
                const avgY = inputNodes.reduce((sum, n) => sum + (n.y + n.height / 2), 0) / inputNodes.length;
                node.y = avgY - node.height / 2;
                node.x = Math.max(...inputNodes.map(n => n.x)) + LEVEL_WIDTH;
            }
        }
    });

    // 7. 防止节点重叠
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
  } else if (type === 'true_branch' || type === 'false_branch') {
    // 分支：底部中心到另一节点的顶部中心
    sourcePoint = { x: source.x + source.width / 2, y: source.y + source.height };
    targetPoint = { x: target.x + target.width / 2, y: target.y };
  }

  // -------------------- 2. 定义路径生成策略 --------------------

  const pathGenerators = {
    /**
     * 创建一条平滑的"S"形贝塞尔曲线，用于标准的水平连接。
     * 这能产生现代工作流工具中经典的、流畅的外观。
     */
    getSmoothStepPath: (sp, tp) => {
      const dx = tp.x - sp.x;
      // offset 控制"S"形曲线的弯曲程度。我们使其根据距离动态变化。
      // 更大的 offset 会产生更明显的曲线。
      // 我们使用水平距离的一半，但设置一个最小/最大值以获得合适的弯曲效果。
      const offset = Math.max(50, Math.abs(dx) / 2);

      return [
        sp, // 起点
        { x: sp.x + offset, y: sp.y }, // 控制点1（强制路径从起点水平离开）
        { x: tp.x - offset, y: tp.y }, // 控制点2（强制路径水平进入终点）
        tp  // 终点
      ];
    },

    /**
     * 为分支逻辑创建一条垂直方向的"C"形或"S"形贝塞尔曲线。
     */
    getVerticalBranchPath: (sp, tp, type) => {
        const dy = tp.y - sp.y;
        // 对于可预测的分支布局，一个固定的垂直偏移量通常是最佳选择。
        const offsetY = 60;

        // 对于IF/ELSE分支，您可能希望"真"和"假"分支朝向不同方向弯曲以作区分。
        // 这可以通过调整控制点的 X 坐标来实现。
        // 比如，让 true_branch 向左轻微弯曲，false_branch 向右轻微弯曲。
        const offsetX = type === 'true_branch' ? -20 : 20;

        return [
            sp,
            { x: sp.x + offsetX, y: sp.y + offsetY }, // 控制点1（强制路径垂直向下离开）
            { x: tp.x + offsetX, y: tp.y - offsetY }, // 控制点2（强制路径垂直向上进入）
            tp
        ];
    },


    /**
     * 处理循环回退，此逻辑从您的原始代码中保留。
     */
    getLoopbackPath: (sp, tp, s) => {
      const offsetY = 240; // 循环路径向下延伸的距离
      if (tp.x < sp.x) { // 循环到左侧的节点
        return [
          sp,
          { x: sp.x, y: sp.y + offsetY },
          { x: tp.x, y: sp.y + offsetY },
          tp
        ];
      }
      // 循环到右侧或同一列的节点
      const midX1 = sp.x - (s.width || 0) / 2 - 30; // 向左侧延伸更多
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
    return pathGenerators.getLoopbackPath(sourcePoint, targetPoint, source);
  }

  if (type === 'true_branch' || type === 'false_branch') {
    return pathGenerators.getVerticalBranchPath(sourcePoint, targetPoint, type);
  }

  // 作为 'next'、'parallel' 以及任何其他标准连接的默认处理方式。
  // `getSmoothStepPath` 足够通用，可以优雅地处理所有这些情况。
  return pathGenerators.getSmoothStepPath(sourcePoint, targetPoint);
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
        const stickyNoteGroup = zoomGroup.append('g').attr('class', 'sticky-notes');
        nodeGroup = zoomGroup.append('g').attr('class', 'nodes'); // 后添加节点组，使其位于上层
        const sharedDescGroup = zoomGroup.append('g').attr('class', 'shared-descriptions');
        
        // 绘图函数的调用顺序保持不变，因为 drawLinks 依赖于 drawNodes 计算出的节点位置
        // 先绘制节点（更新高度）
        drawNodes(stickyNoteGroup, sharedDescGroup);
        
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
    } catch (error) {
        console.error("绘制工作流时出错:", error);
    }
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
                if (child.type === 'join') {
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
        .attr('id', d => `link-${d.source.id}-${d.target.id}`)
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

// 收集可用变量的辅助函数
function getAvailableVariables(currentNodeId) {
    const variables = [];
    Object.values(nodeMap).forEach(node => {
        // 不能引用自身
        if (node.id === currentNodeId) {
            return;
        }

        const originalNodeData = workflowData.nodes[node.id];
        if (!originalNodeData) return;

        // 兼容旧的 output 属性
        if (originalNodeData.hasOwnProperty('output')) {
            variables.push({
                label: `${node.id} Output`,
                value: `\${${node.id}.output}`
            });
        }

        if (originalNodeData.tool) {
            // 兼容 tool.output_var (string)
            if (originalNodeData.tool.hasOwnProperty('output_var') && originalNodeData.tool.output_var) {
                variables.push({
                    label: `${node.id} (${originalNodeData.tool.output_var})`,
                    value: `\${${originalNodeData.tool.output_var}}`
                });
            }
            // 兼容 tool.outputs (array)
            if (originalNodeData.tool.hasOwnProperty('outputs') && Array.isArray(originalNodeData.tool.outputs)) {
                originalNodeData.tool.outputs.forEach(outputVar => {
                    variables.push({
                        label: `${node.id} (${outputVar})`,
                        value: `\${${outputVar}}`
                    });
                });
            }
        }
    });
    // 去重
    const uniqueVariables = variables.filter((v, i, a) => a.findIndex(t => (t.value === v.value)) === i);
    return uniqueVariables;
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
        // 绘制节点的基础矩形形状
        const nodeShape = node.append('rect')
            .attr('class', 'node-shape')
            .attr('width', NODE_WIDTH) // 节点宽度，使用全局定义的 NODE_WIDTH
            .attr('rx', d.type === 'condition' ? 10 : (d.type === 'start' || d.type === 'end' ? 20 : 2)) // 圆角 x 半径，根据节点类型调整
            .attr('ry', d.type === 'condition' ? 10 : (d.type === 'start' || d.type === 'end' ? 20 : 2)); // 圆角 y 半径，根据节点类型调整

        // 添加节点 ID 文本标签，位于节点上方
        node.append('text')
            .attr('class', 'node-id-label')
            .attr('x', 30) // 水平位置，距离节点左边缘 30px
            .attr('y', -10) // 垂直位置，位于节点顶部上方 10px
            .style('font-size', '16px') // 字体大小
            .style('fill', '#888') // 字体颜色
            .style('font-family', 'monospace') // 字体类型
            .text(d.id); // 显示节点 ID

        // --- 修改：根据 WFWorkflowActionIdentifier 动态查找并显示图标 ---
        const actionIdentifier = d.tool ? d.tool.name : null;
        const categoryIcon = actionIdentifier ? actionIdentifierToIcon[actionIdentifier] : null;

        // 添加节点图标
        node.append('text')
            .attr('class', 'node-icon')
            .attr('x', 20) // 水平位置，距离节点左边缘 20px
            .attr('y', 25) // 垂直位置，从18px增加到25px，增加与上方的间距
            .style('font-size', '18px') // 图标字体大小
            .text(categoryIcon || d.icon || '⚙️'); // 优先使用分类图标，然后是节点自带图标，最后是默认图标
        // --- 修改结束 ---

        // 添加节点名称文本
        node.append('text')
            .attr('class', 'node-name')
            .attr('x', 36) // 水平位置，距离图标右侧 16px（20+16=36）
            .attr('y', 26) // 垂直位置，从19px增加到26px，与图标对齐
            .style('text-anchor', 'start') // 文本左对齐
            .style('font-size', '18px') // 字体大小
            .text(d.name) // 显示节点名称
            .call(wrapText, NODE_WIDTH - 60, 15); // 自动换行，最大宽度为 NODE_WIDTH-60，行间距 15px

        // --- 新增：使用 foreignObject 添加右上角操作图标 ---
        const foreignObject = node.append('foreignObject')
            .attr('x', NODE_WIDTH - 80) // 图标容器的起始X位置
            .attr('y', 2)              // 图标容器的起始Y位置 (上移3px)
            .attr('width', 100)        // 容器宽度
            .attr('height', 30);       // 容器高度

        const iconWrapper = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        iconWrapper.setAttribute('class', 'node-action-icon-wrapper');

        // 1. 查看详情图标 (更换图标并添加切换逻辑)
        const viewIcon = document.createElementNS('http://www.w3.org/1999/xhtml', 'i');
        viewIcon.setAttribute('class', 'fas fa-search-plus node-action-icon');
        viewIcon.setAttribute('title', '查看详情');
        viewIcon.onclick = (event) => {
            event.stopPropagation();
            const detailPanel = document.getElementById('node-detail-panel');
            // 如果详情面板已为当前节点打开，则关闭它；否则，打开它
            if (!detailPanel.classList.contains('hidden') && detailPanel.dataset.currentNodeId === d.id) {
                detailPanel.classList.add('hidden');
                d3.select(`#node-${d.id}`).classed('highlighted-node', false);
            } else {
                showNodeDetails(d.id);
            }
        };
        iconWrapper.appendChild(viewIcon);

        // 2. AI分析图标 (换回机器人图标并添加切换逻辑)
        const aiIcon = document.createElementNS('http://www.w3.org/1999/xhtml', 'i');
        aiIcon.setAttribute('class', 'fas fa-robot node-action-icon');
        aiIcon.setAttribute('title', 'AI 分析');
        aiIcon.onclick = (event) => {
            event.stopPropagation();
            const aiPanel = document.getElementById('ai-dialog-panel');
            // 如果AI面板已为当前节点打开，则关闭它；否则，打开它
            if (!aiPanel.classList.contains('hidden') && currentAINodeId === d.id) {
                aiPanel.classList.add('hidden');
                currentAINodeId = null;
            } else {
                showAIDialog(d.id);
            }
        };
        iconWrapper.appendChild(aiIcon);

        // 3. 删除节点图标
        const deleteIcon = document.createElementNS('http://www.w3.org/1999/xhtml', 'i');
        deleteIcon.setAttribute('class', 'fas fa-trash-alt node-action-icon');
        deleteIcon.setAttribute('title', '删除节点');
        deleteIcon.onclick = (event) => {
            event.stopPropagation();
            if (confirm(`确定要删除节点 "${d.name || d.id}" 吗？`)) {
                deleteNode(d.id);
            }
        };
        iconWrapper.appendChild(deleteIcon);

        foreignObject.node().appendChild(iconWrapper);
        // --- 操作图标添加结束 ---

        // 初始化参数折叠状态
        if (!d._paramState) d._paramState = {};

        // 创建参数和描述的容器组
        const contentGroup = node.append('g')
            .attr('class', 'node-content-group')
            .attr('transform', 'translate(0, 52)'); // 从45px增加到52px，为新的标题位置留出空间

        // 递归绘制所有内容并获取其高度
        const contentHeight = drawNodeRecursiveContent(contentGroup, d);
        
        // 根据内容计算最终节点高度
        const totalHeight = 52 + contentHeight + 15; // 头部从45px增加到52px + 内容高度 + 底部间距 15px
        d.height = Math.max(NODE_HEIGHT, totalHeight); // 确保高度不小于默认高度
        nodeShape.attr('height', d.height); // 设置节点矩形高度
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
                .style('font-size', '12px')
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
            
            // 过滤掉UUID参数，不在节点默认呈现上显示
            if (key.toLowerCase().includes('uuid') || key.toLowerCase().includes('id')) return;
    
            const currentPath = `${parentPath}.${key}`; // 当前参数路径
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
                    .attr('transform', `translate(0, ${hasDescription ? (depth === 0 ? 30 : 32) : (depth === 0 ? 22 : 24)})`); // 从26/28/18/20增加到30/32/22/24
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

        // =================================================================
        // START: 核心修改逻辑
        // 1. 根据 'depth' 计算参数名称和图标的水平缩进量
        //    - depth=0 (顶层): 基础内边距 15px
        //    - depth>0 (嵌套): 在基础内边距上，每层额外缩进 15px
        const indent = (depth) * 10; 

        // 2. 将计算出的缩进量应用到参数名称的 'div' 上
        nameCol.style.paddingLeft = indent + 'px';
        
        // 3. (重要) 防止缩进后的名称列被压缩，从而保证右侧的值列宽度不变
        nameCol.style.flexShrink = '0';
        // END: 核心修改逻辑
        // =================================================================
            
        container.appendChild(nameCol);

        const valueCol = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
        valueCol.setAttribute('class', 'param-value-column');
        valueCol.style.flexGrow = '1';

        const modeSelector = document.createElementNS('http://www.w3.org/1999/xhtml', 'select');
        modeSelector.setAttribute('class', 'param-type-selector');
        modeSelector.style.marginRight = '5px';
        modeSelector.innerHTML = '<option value="input">输入</option><option value="reference">引用</option>';
        modeSelector.style.pointerEvents = 'auto';
        //设置字体大小
        modeSelector.style.fontSize = '11px';

        const displayValue = (typeof value === 'object' && value !== null) ? JSON.stringify(value) : value;
        const isReference = typeof displayValue === 'string' && displayValue.startsWith('${') && displayValue.endsWith('}');
        
        container.dataset.referenceValue = isReference ? displayValue : '';
        container.dataset.inputValue = isReference ? '' : displayValue;
        modeSelector.value = isReference ? 'reference' : 'input';
        
        const createValueControl = (isRef) => {
            const oldControl = valueCol.querySelector('.param-value-input, .param-value-selector');
            if (oldControl) oldControl.remove();
            let newControl;
            if (isRef) {
                newControl = document.createElementNS('http://www.w3.org/1999/xhtml', 'select');
                newControl.setAttribute('class', 'param-value-selector');
                valueCol.style.display = 'flex';
                valueCol.style.alignItems = 'center';
                valueCol.style.flexGrow = '1';
                const availableVars = getAvailableVariables(d.id);
                const currentRefValue = container.dataset.referenceValue;
                if (currentRefValue && !availableVars.some(v => v.value === currentRefValue)) {
                    availableVars.unshift({ label: `${currentRefValue} (当前)`, value: currentRefValue });
                }
                newControl.innerHTML = '<option value="">选择变量...</option>' + availableVars.map(v => `<option value="${v.value}">${v.label}</option>`).join('');
                newControl.value = currentRefValue || '';
                newControl.addEventListener('change', function() {
                    container.dataset.referenceValue = this.value;
                    updateNodeWithoutRedraw(d.id, paramPath, this.value);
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
            newControl.style.pointerEvents = 'auto';
            newControl.dataset.paramPath = paramPath; // 为节点上的控件添加路径，以便直接更新
            const stopPropagationOnly = (e) => e.stopPropagation();
            ['mousedown', 'click', 'contextmenu', 'dragstart', 'drag', 'dragend'].forEach(event => {
                newControl.addEventListener(event, stopPropagationOnly);
            });
            valueCol.appendChild(newControl);
        };

        modeSelector.addEventListener('change', function() {
            const isNowReference = this.value === 'reference';
            createValueControl(isNowReference);
            let finalValue = isNowReference ? container.dataset.referenceValue : container.dataset.inputValue;
            if (finalValue) updateNodeWithoutRedraw(d.id, paramPath, finalValue);
        });

        valueCol.appendChild(modeSelector);
        createValueControl(isReference);
        container.appendChild(valueCol);
        foreignObject.node().appendChild(container);

        // =================================================================
        // START: 核心修改逻辑
        // 4. 修改信息图标 (ⓘ) 的 'x' 坐标计算方式
        //    - 原来的 `textWidth + 24` 是一个固定的偏移
        //    - x 坐标的计算方式为: `foreignObject`的起始X(10) + 名称的缩进量(indent) + 名称的实际宽度(textWidth) + 图标与文字的间距(8)
        const infoIcon = paramGroup.append('text')
            .attr('class', 'param-info-icon')
            .attr('x', 24 + indent + textWidth) // <-- 此处是关键修改
            .attr('y', yOffset + 9)
            .style('font-size', '12px')
            .style('fill', '#999')
            .style('cursor', 'help')
            .text('ⓘ');
        // END: 核心修改逻辑
        // =================================================================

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
    const nodes = nodeGroup.selectAll('.node')
        .data(Object.values(nodeMap), d => d.id) // 使用 key 函数以便 D3 正确追踪对象
        .enter()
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

    // 动画显示节点
    nodes.transition()
        .duration(800) // 动画持续时间 800ms
        .ease(d3.easeCubic) // 使用立方缓动函数
        .attr('transform', d => `translate(${d.x}, ${d.y})`) // 移动到最终位置
        .style('opacity', 1); // 渐变为完全不透明

    // 双击事件：显示节点详情
    nodes.on('dblclick', function(event, d) {
        event.stopPropagation();
        if (d._isDragging) {
            d._isDragging = false;
            return;
        }
        showNodeDetails(d.id); // 显示节点详情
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
            if (child.nodeId === node.id || sourceNode.id === node.id) {
                const source = sourceNode;
                const target = nodeMap[child.nodeId];
                const linkId = `link-${source.id}-${target.id}`;
                const linkElement = d3.select(`#${linkId}`);
                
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
    if (!node) {
        console.error('Node not found in nodeMap:', nodeId);
        return;
    }
    
    // 获取详情面板元素
    const detailPanel = document.getElementById('node-detail-panel');
    const titleElement = document.getElementById('node-detail-title');
    const typeInfoElement = document.getElementById('node-type-info');
    const descriptionElement = document.getElementById('node-description');
    const paramsElement = document.getElementById('node-params');
    
    // 更新详情面板的标题图标，使其与节点图标一致
    const panelIcon = detailPanel.querySelector('.panel-icon');
    if (panelIcon) {
        // 使用与节点相同的图标逻辑
        const actionIdentifier = node.tool ? node.tool.name : null;
        const categoryIcon = actionIdentifier ? actionIdentifierToIcon[actionIdentifier] : null;
        const iconToShow = categoryIcon || node.icon || '⚙️';
        
        // 移除Font Awesome类，直接使用节点图标
        panelIcon.className = 'panel-icon';
        panelIcon.textContent = iconToShow;
    }
    
    // 设置标题（不可编辑）
    const nodeName = node.name || '未命名节点';
    titleElement.innerHTML = '';
    
    // 创建不可编辑的标题文本
    const titleText = document.createElement('span');
    titleText.className = 'node-title-text';
    titleText.textContent = nodeName;
    
    // 添加ID显示
    const idSpan = document.createElement('span');
    idSpan.className = 'node-id-display';
    idSpan.textContent = ` (${nodeId})`;
    
    titleElement.appendChild(titleText);
    titleElement.appendChild(idSpan);
    
    // 设置描述信息
    descriptionElement.textContent = node.description || '无描述';
    
    // 清空参数区域
    paramsElement.innerHTML = '';
    if (node.tool && node.tool.params) {
        addParamGroup(paramsElement, '工具参数', node.tool.params, nodeId);
    }
    
    // 添加输出变量（如果有）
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
        const outputGroup = document.createElement('div');
        outputGroup.className = 'param-group';
        
        const outputLabel = document.createElement('label');
        outputLabel.className = 'param-label';
        outputLabel.textContent = '输出变量';
        outputGroup.appendChild(outputLabel);

        outputVars.forEach(varName => {
            const outputValue = document.createElement('div');
            outputValue.className = 'param-item';
            outputValue.textContent = varName;
            outputGroup.appendChild(outputValue);
        });
        
        paramsElement.appendChild(outputGroup);
    }
    
    // 显示详情面板
    detailPanel.classList.remove('hidden');
    
    // 突出显示当前节点
    highlightNode(nodeId);
    
    // 存储当前节点ID，便于后续处理
    detailPanel.dataset.currentNodeId = nodeId;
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

// 添加参数组（支持多级嵌套，输入框独占一行）
function addParamGroup(container, title, params, nodeId, depth = 0, parentPath = 'tool.params') {
    // 仅在顶层创建组容器
    let groupDiv;
    if (depth === 0 ) {
        groupDiv = document.createElement('div');
        groupDiv.className = 'param-group';
        container.appendChild(groupDiv);

        // 创建组标题（"工具参数"）
        const titleLabel = document.createElement('label');
        titleLabel.className = 'param-label param-label-group';
        titleLabel.textContent = title;
        groupDiv.appendChild(titleLabel);

        // 检查是否有有效参数（排除 _nodeId）
        const hasParams = Object.keys(params).some(key => key !== '_nodeId' && 
            (typeof params[key] !== 'object' || params[key] === null || Array.isArray(params[key]) || Object.keys(params[key]).length > 0));
        // 为params添加节点ID（仅在顶层）
        params._nodeId = nodeId;
    } else {
        // 非顶层使用父容器
        groupDiv = container;

        // 为嵌套层级创建标签
        const nestedLabel = document.createElement('label');
        nestedLabel.className = 'param-label';
        nestedLabel.style.marginLeft = `${Math.max(0, depth - 1) * 20}px`; // depth <= 1 不缩进
        nestedLabel.textContent = `${title}:`;
        groupDiv.appendChild(nestedLabel);
    }

    // 对参数键进行排序，确保 'description' 始终位于首位
    const orderedParamNames = Object.keys(params).sort((a, b) => {
        if (a === 'description') return -1;
        if (b === 'description') return 1;
        return 0; // 保持其他参数的原始顺序
    });

    // 遍历排序后的参数
    orderedParamNames.forEach(paramName => {
        const paramValue = params[paramName];
        
        // 跳过内部使用的字段
        if (paramName === '_nodeId') {
            return;
        }

        // 处理嵌套对象（非空对象）
        if (typeof paramValue === 'object' && paramValue !== null && !Array.isArray(paramValue) && Object.keys(paramValue).length > 0) {
            // 递归调用，传入相同的容器
            const nestedPath = `${parentPath}.${paramName}`;
            addParamGroup(groupDiv, paramName, paramValue, nodeId, depth + 1, nestedPath);
        } else {
            // 处理基本类型参数或空对象
            const paramDiv = document.createElement('div');
            paramDiv.className = 'param-item';
            paramDiv.style.marginLeft = `${Math.max(0, depth) * 20}px`; // 基本参数使用 depth * 20px

            // 参数标签
            const paramLabel = document.createElement('label');
            paramLabel.className = 'param-label';
            paramLabel.textContent = `${paramName}:`;
            paramDiv.appendChild(paramLabel);

            // 参数输入框（独占一行）
            const paramInput = document.createElement('input');
            paramInput.className = 'param-input';
            paramInput.type = 'text';
            paramInput.name = paramName;
            // 空对象或空数组显示为空字符串
            const displayValue = (typeof paramValue === 'object' && paramValue !== null && Object.keys(paramValue).length === 0)
                ? ''
                : (typeof paramValue === 'object' && paramValue !== null)
                    ? JSON.stringify(paramValue)
                    : paramValue;
            paramInput.value = displayValue;
            paramInput.dataset.nodeId = nodeId;
            paramInput.dataset.paramPath = `${parentPath}.${paramName}`;
            paramInput.style.marginLeft = `${Math.max(0, depth) * 20}px`; // 输入框与标签保持相同缩进
            paramInput.style.width = `calc(100% - ${Math.max(0, depth) * 20}px)`; // 动态调整宽度

            // 检查是否包含变量引用
            if (typeof paramValue === 'string' && paramValue.includes('${')) {
                paramInput.className += ' param-reference';
                paramInput.addEventListener('mouseover', handleReferenceHover);
                paramInput.addEventListener('mouseout', handleReferenceHoverEnd);
            }

            // 添加变更事件
            paramInput.addEventListener('change', handleParameterChange);
            groupDiv.appendChild(paramDiv);
            groupDiv.appendChild(paramInput); // 输入框直接添加到groupDiv，独占一行
        }
    });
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
    //等待0.01秒，以便更新节点数据
    setTimeout(() => {
        saveWorkflow(); // 保存工作流
    }, 100);
}
// 
// 更新节点参数而不重绘
function updateNodeWithoutRedraw(nodeId, propertyPath, value) {
    const node = nodeMap[nodeId];
    if (!node) return;
    
    // 分解属性路径
    const pathParts = propertyPath.split('.');
    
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
    
    // 更新节点属性
    setNestedProperty(node, pathParts, value);
    
    // 同时更新原始数据
    if (workflowData.nodes[nodeId]) {
        setNestedProperty(workflowData.nodes[nodeId], pathParts, value);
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
            icon: template.icon,
            ...cleanedTemplateData
        };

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
    } catch (error) {
        // 重置添加节点标志
        isAddingNode = false;
        console.error('添加节点时出错:', error);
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
        saveDetailsBtn.addEventListener('click', function() {
            const detailPanel = document.getElementById('node-detail-panel');
            const nodeId = detailPanel.dataset.currentNodeId;
            if (nodeId) {
                // 1. 从详情面板收集所有输入的值
                const paramInputs = detailPanel.querySelectorAll('.param-input');
                paramInputs.forEach(input => {
                    const paramPath = input.dataset.paramPath;
                    let newValue = input.value;
                    try {
                        // 尝试解析为JSON，除非它看起来像一个变量引用
                        if (!newValue.startsWith('${')) {
                           newValue = JSON.parse(newValue);
                        }
                    } catch (e) {
                        // Not a JSON string, keep as is
                    }
                    updateNodeWithoutRedraw(nodeId, paramPath, newValue);
                });

                // 2. 直接更新节点上的输入框值，而不是重绘整个节点
                paramInputs.forEach(input => {
                    const paramPath = input.dataset.paramPath;
                    const newValue = input.value; // 使用原始字符串值

                    const nodeControl = d3.select(`#node-${nodeId}`)
                        .select(`.param-value-input[data-param-path="${paramPath}"], .param-value-selector[data-param-path="${paramPath}"]`)
                        .node();

                    if (nodeControl) {
                        // 直接设置值。如果控件是<select>且值无效，它将不会改变，这是一个可接受的折衷。
                        // 底层数据模型已经更新。
                        nodeControl.value = newValue;
                    }
                });

                // 3. 提示用户保存成功
                alert(`节点 ${nodeId} 的设置已保存并更新。`);
            }
        });
    }
    
    // SVG画布点击事件（关闭详情面板）
    svg.on('click', function() {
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

        const input = params.WFInput;
        if (input) {
            let attachment = null;
            if (input.Value?.attachmentsByRange) attachment = Object.values(input.Value.attachmentsByRange)[0];
            else if (input.Value?.Type === 'ActionOutput') attachment = input.Value;
            else if (input.Type === 'Variable' && input.Variable?.Value?.Type === 'ActionOutput') attachment = input.Variable.Value;
            else if (input.Type === 'Variable') attachment = input.Variable;
            else if (input.Value?.VariableName) attachment = input.Value;

            if (attachment) {
                if (attachment.Type === 'ActionOutput' && attachment.OutputUUID) {
                    parentNodeId = uuidToNodeId[attachment.OutputUUID];
                    console.log(`DEBUG: ${nodeId} 的父节点通过 UUID ${attachment.OutputUUID} 找到: ${parentNodeId}`);
                } else if (attachment.Type === 'Variable' && attachment.VariableName) {
                    parentNodeId = varNameToNodeId[attachment.VariableName];
                    console.log(`DEBUG: ${nodeId} 的父节点通过变量名 ${attachment.VariableName} 找到: ${parentNodeId}`);
                }
            }
        }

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

        if (sourceNodeId && nodeIdToUuid[sourceNodeId]) {
            action.WFWorkflowActionParameters.WFInput = {
                "Value": {
                    "string": "￼",
                    "attachmentsByRange": {
                        "{0, 1}": {
                            "OutputUUID": nodeIdToUuid[sourceNodeId],
                            "Type": "ActionOutput",
                            "OutputName": "Action Output" // 简化处理
                        }
                    }
                },
                "WFSerializationType": "WFTextTokenString"
            };
        }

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
    currentAINodeId = nodeId;
    const dialog = d3.select('#ai-dialog-panel');
    dialog.classed('hidden', false);
    d3.select('#ai-dialog-content').html('');
    d3.select('#ai-input').property('value', '');
    
    // 加载聊天记录并显示
    loadChatHistory();
    const node = nodeMap[nodeId];
    appendAIMessage('bot', `您好！我是AI助手，准备分析节点 "${node.name}" (ID: ${node.id})。请告诉我您想了解什么？`);
    
    // 绑定关闭按钮
    d3.select('#close-ai-dialog-btn').on('click', () => {
        dialog.classed('hidden', true);
        currentAINodeId = null;
    });
    
    // 绑定提交按钮
    d3.select('#ai-submit-btn').on('click', () => {
        const input = d3.select('#ai-input').property('value').trim();
        if (input) {
            appendAIMessage('user', input);
            handleAIResponse(input, nodeId);
            d3.select('#ai-input').property('value', '');
            saveChatHistory(); // 保存聊天记录
        }
    });
}

function appendAIMessage(type, text) {
    const content = d3.select('#ai-dialog-content');
    content.append('div')
        .attr('class', `ai-message ${type}`)
        .html(text); // 使用 html 以支持 Markdown
    content.node().scrollTop = content.node().scrollHeight;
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
document.querySelector('.ai-input').addEventListener('input', e => {
    e.target.dataset.value = e.target.value;
});
