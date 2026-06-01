// ================= 工作流编辑器 - 布局计算 =================
//
// 本文件负责计算工作流中所有节点的布局位置。
// 主要功能包括：
// - calculateLayout: 核心函数，通过拓扑排序和启发式规则计算所有节点的x, y坐标。
// - preventNodeOverlaps: 防止节点在垂直方向上重叠。
// - calculateLinkPoints: 计算节点之间连接线的路径点。
// - createPathFromPoints: 根据路径点生成SVG路径字符串。
//
// ========================================================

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
