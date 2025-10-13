// ================= 工作流编辑器 - 工具函数 =================
//
// 本文件包含项目所需的各种实用工具函数，例如：
// - getNodeMenuPath: 获取节点在工具箱中的菜单路径。
// - buildIconMap: 构建操作标识符到图标的映射。
// - buildUuidToNameMap: 构建UUID到输出名称的映射。
// - getAvailableReferences: 获取当前可用的所有引用。
// - isReference: 检查一个值是否为引用类型。
// - findReferenceValue: 查找引用类型的值。
// - generateUUID: 生成一个新的UUID。
// - wrapText: 处理SVG中的文本换行。
//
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

function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16).toUpperCase();
    });
}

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
