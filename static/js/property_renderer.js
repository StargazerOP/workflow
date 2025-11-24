/**
 * 属性渲染器 - 智能渲染器，根据action定义和属性类型渲染对应的UI
 */

// 全局缓存
let actionDefinitions = null;
let regularFormat = null;
let rendererConfig = null;

/**
 * 初始化属性渲染器
 */
async function initPropertyRenderer() {
    try {
        console.log('[PropertyRenderer] 开始初始化...');
        
        const [actionsResp, formatResp, configResp] = await Promise.all([
            fetch('/actions/action_126.json'),
            fetch('/actions/regular_format.json'),
            fetch('/actions/property_renderer_config.json')
        ]);
        
        if (!actionsResp.ok || !formatResp.ok || !configResp.ok) {
            throw new Error('无法加载配置文件');
        }
        
        actionDefinitions = await actionsResp.json();
        regularFormat = await formatResp.json();
        rendererConfig = await configResp.json();
        
        console.log('[PropertyRenderer] 初始化完成，已加载', Object.keys(actionDefinitions).length, '个action定义');
        
        return true;
    } catch (error) {
        console.error('[PropertyRenderer] 初始化失败:', error);
        return false;
    }
}

/**
 * 获取action的完整定义
 */
function getActionDefinition(actionId) {
    return actionDefinitions?.[actionId] || null;
}

/**
 * 动态创建参数的 DOM row
 * @param {HTMLElement} container - 容器元素
 * @param {string} paramName - 参数名
 * @param {*} currentValue - 当前值
 * @param {boolean} isRequired - 是否必填
 * @param {string} description - 参数描述
 * @returns {HTMLElement|null} - 创建的 row 元素
 */
function createParamRow(container, paramName, currentValue, isRequired, description) {
    console.log('[PropertyRenderer] 创建新的参数row:', paramName);
    
    // 创建 row 元素
    const row = document.createElement('div');
    row.className = 'row';
    
    // 创建 label
    const label = document.createElement('div');
    label.className = 'row__label';
    label.textContent = paramName;
    if (isRequired) {
        const requiredMark = document.createElement('span');
        requiredMark.className = 'required-mark';
        requiredMark.textContent = ' *';
        requiredMark.style.color = 'red';
        label.appendChild(requiredMark);
    }
    
    // 创建 field
    const field = document.createElement('div');
    field.className = 'row__field';
    
    // 创建一个占位的 input（会被 enhanceEditors 增强）
    const input = document.createElement('input');
    input.className = 'input';
    input.type = 'text';
    input.value = typeof currentValue === 'object' ? JSON.stringify(currentValue) : (currentValue || '');
    input.placeholder = '(等待增强...)';
    input.readOnly = true;
    
    field.appendChild(input);
    row.appendChild(label);
    row.appendChild(field);
    
    // 插入到容器中（在所有现有 row 的末尾）
    const existingRows = container.querySelectorAll('.row');
    if (existingRows.length > 0) {
        const lastRow = existingRows[existingRows.length - 1];
        lastRow.parentNode.insertBefore(row, lastRow.nextSibling);
    } else {
        container.appendChild(row);
    }
    
    console.log('[PropertyRenderer] 新row已创建并插入');
    return row;
}

/**
 * 检测是否是引用类型参数
 */
function isReferenceParam(value) {
    if (!value || typeof value !== 'object') return false;
    
    // 检测是否有WFSerializationType字段
    if (value.WFSerializationType) return true;
    
    // 检测是否有Value对象且包含引用特征
    if (value.Value && typeof value.Value === 'object') {
        if (value.Value.Type === 'ActionOutput' && value.Value.OutputUUID) return true;
        if (value.Value.Type === 'Variable' && value.Value.VariableName) return true;
        if (value.Value.attachmentsByRange) return true;
        if (value.Value.string === "￼" && value.Value.attachmentsByRange) return true;
    }
    
    return false;
}

/**
 * 获取参数的可能类型
 */
function getPossibleTypes(paramName, paramDef) {
    if (!paramDef) return ['raw_text'];
    
    // 从参数定义中获取可能类型
    if (paramDef.possibleTypes && Array.isArray(paramDef.possibleTypes)) {
        return paramDef.possibleTypes;
    }
    
    // 根据参数名推断类型
    if (paramName === 'WFInput') {
        return ['cite_output', 'cite_var', 'default'];
    }
    
    return ['raw_text'];
}

/**
 * 获取当前节点可用的输出列表（前序节点的输出）
 * @param {string} currentNodeId - 当前节点ID
 * @returns {Array} - 可用输出列表 [{nodeId, nodeName, outputName, uuid, isDefault}, ...]
 */
function getAvailableOutputs(currentNodeId) {
    const availableOutputs = [];
    
    // 获取全局nodeMap和workflowData
    const nodeMap = window.nodeMap || {};
    const workflowData = window.workflowData || {};
    
    console.log('[PropertyRenderer] getAvailableOutputs调用:', {
        currentNodeId,
        hasNodeMap: !!window.nodeMap,
        nodeMapKeys: Object.keys(nodeMap).length,
        hasWorkflowData: !!window.workflowData,
        hasNodes: !!workflowData.nodes,
        nodesCount: workflowData.nodes ? Object.keys(workflowData.nodes).length : 0
    });
    
    if (!workflowData.nodes) {
        console.warn('[PropertyRenderer] workflowData.nodes不存在');
        return availableOutputs;
    }
    
    // 获取当前节点的索引
    const nodeIds = Object.keys(workflowData.nodes);
    const currentIndex = nodeIds.indexOf(currentNodeId);
    
    console.log('[PropertyRenderer] 节点顺序:', {
        nodeIds,
        currentNodeId,
        currentIndex
    });
    
    if (currentIndex === -1) {
        console.warn('[PropertyRenderer] 未找到当前节点:', currentNodeId);
        return availableOutputs;
    }
    
    // 遍历当前节点之前的所有节点
    for (let i = 0; i < currentIndex; i++) {
        const nodeId = nodeIds[i];
        const node = nodeMap[nodeId];
        
        if (!node || !node.tool) continue;
        
        const actionId = node.tool.name;
        const actionDef = getActionDefinition(actionId);
        
        // 获取输出变量名
        let outputName = node.tool.output_var || `${nodeId}_output`;
        
        // 尝试使用default_output_name
        if (actionDef && actionDef.default_output_name) {
            let defaultName = actionDef.default_output_name;
            
            // 处理占位符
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
            
            if (defaultName && defaultName.trim() !== '') {
                outputName = defaultName;
            }
        }
        
        // 获取UUID
        const uuid = node.tool.params?.UUID || '';
        
        // 判断是否是前一个节点（默认选项）
        const isDefault = (i === currentIndex - 1);
        
        availableOutputs.push({
            nodeId: nodeId,
            nodeName: node.name || actionId,
            outputName: outputName,
            uuid: uuid,
            isDefault: isDefault
        });
    }
    
    return availableOutputs;
}

/**
 * 获取上一个节点（前一个节点）
 */
function getPreviousNode(currentNodeId) {
    const outputs = getAvailableOutputs(currentNodeId);
    return outputs.find(o => o.isDefault) || outputs[outputs.length - 1] || null;
}

/**
 * 判断类型数组是否全部为属性格式类型（支持类型切换）
 */
function isPropertyFormatType(type) {
    const formatTypes = [
        'raw_text', 'raw_int', 'raw_float', 'raw_bool', 'raw_list',
        'cite_output', 'cite_var', 'cite_output_as_str', 'cite_var_as_str',
        'cite_var_and_output_in_str', 'cite_var_for_multi_input',
        'default', 'dict_item', 'filter_dict', 'description'
    ];
    return formatTypes.includes(type);
}

/**
 * 检测当前值的类型
 */
function detectValueType(value, possibleTypes) {
    console.log('[detectValueType] 输入值:', value, '可能类型:', possibleTypes);
    
    if (value === null || value === undefined) {
        // 返回第一个可能的类型作为默认值
        return possibleTypes && possibleTypes.length > 0 ? possibleTypes[0] : 'raw_text';
    }
    
    if (typeof value === 'string') return 'raw_text';
    if (typeof value === 'number') return Number.isInteger(value) ? 'raw_int' : 'raw_float';
    if (typeof value === 'boolean') return 'raw_bool';
    if (Array.isArray(value)) return 'raw_list';
    
    if (typeof value === 'object') {
        // 优先检测WFSerializationType字段
        if (value.WFSerializationType) {
            // 有WFSerializationType，继续检测具体类型
            if (value.Value) {
                // 检测ActionOutput或Variable直接引用
                if (value.Value.Type === 'ActionOutput' && value.Value.OutputUUID) {
                    console.log('[detectValueType] 检测到 cite_output (带WFSerializationType)');
                    return 'cite_output';
                }
                if (value.Value.Type === 'Variable' && value.Value.VariableName) {
                    console.log('[detectValueType] 检测到 cite_var (带WFSerializationType)');
                    return 'cite_var';
                }
                // 检测attachmentsByRange
                if (value.Value.attachmentsByRange) {
                    const attachment = value.Value.attachmentsByRange['{0, 1}'];
                    if (attachment?.Type === 'ActionOutput') {
                        console.log('[detectValueType] 检测到 cite_output_as_str');
                        return 'cite_output_as_str';
                    }
                    if (attachment?.Type === 'Variable') {
                        console.log('[detectValueType] 检测到 cite_var_as_str');
                        return 'cite_var_as_str';
                    }
                    if (['Ask', 'Clipboard', 'ExtensionInput', 'CurrentDate', 'DeviceDetails', 'CurrentAPP'].includes(attachment?.Type)) {
                        console.log('[detectValueType] 检测到 default -', attachment.Type);
                        return 'default';
                    }
                }
            }
        }
        
        // 没有WFSerializationType的情况（旧格式或其他变体）
        if (value.Value?.Type === 'ActionOutput' && value.Value?.OutputUUID) {
            console.log('[detectValueType] 检测到 cite_output (无WFSerializationType)');
            return 'cite_output';
        }
        if (value.Value?.Type === 'Variable' && value.Value?.VariableName) {
            console.log('[detectValueType] 检测到 cite_var (无WFSerializationType)');
            return 'cite_var';
        }
        
        // 检测WFInput嵌套的情况
        if (value.WFInput?.Value?.Type === 'ActionOutput') {
            console.log('[detectValueType] 检测到 cite_output (WFInput嵌套)');
            return 'cite_output';
        }
        if (value.WFInput?.Value?.Type === 'Variable') {
            console.log('[detectValueType] 检测到 cite_var (WFInput嵌套)');
            return 'cite_var';
        }
        if (value.WFInput?.Value?.attachmentsByRange) {
            const attachment = value.WFInput.Value.attachmentsByRange['{0, 1}'];
            if (attachment?.Type === 'ActionOutput') {
                console.log('[detectValueType] 检测到 cite_output_as_str (WFInput嵌套)');
                return 'cite_output_as_str';
            }
            if (attachment?.Type === 'Variable') {
                console.log('[detectValueType] 检测到 cite_var_as_str (WFInput嵌套)');
                return 'cite_var_as_str';
            }
            if (['Ask', 'Clipboard', 'ExtensionInput', 'CurrentDate', 'DeviceDetails', 'CurrentAPP'].includes(attachment?.Type)) {
                console.log('[detectValueType] 检测到 default (WFInput嵌套) -', attachment.Type);
                return 'default';
            }
        }
        
        // 检测attachmentsByRange但没有其他标记的情况
        if (value.Value?.attachmentsByRange) {
            const attachment = value.Value.attachmentsByRange['{0, 1}'];
            if (attachment?.Type) {
                if (attachment.Type === 'ActionOutput') return 'cite_output_as_str';
                if (attachment.Type === 'Variable') return 'cite_var_as_str';
                if (['Ask', 'Clipboard', 'ExtensionInput', 'CurrentDate', 'DeviceDetails', 'CurrentAPP'].includes(attachment.Type)) {
                return 'default';
                }
            }
        }
    }
    
    console.log('[detectValueType] 未识别类型，默认为 raw_text');
    return 'raw_text';
}

/**
 * 渲染增强的属性列表
 */
function renderEnhancedProperties(nodeId, node, paramsContainer) {
    if (!actionDefinitions) {
        console.warn('[PropertyRenderer] 配置尚未加载');
        return false;
    }
    
    const actionId = node.tool?.name;
    if (!actionId) return false;
    
    const actionDef = getActionDefinition(actionId);
    if (!actionDef) {
        console.warn('[PropertyRenderer] 未找到action定义:', actionId);
        return false;
    }
    
    console.log('[PropertyRenderer] 渲染action:', actionId);
    
    const currentParams = node.tool?.params || {};
    const enhancedParams = {};
    const paras = actionDef.paras || {};
    
    // 合并现有参数和定义中的参数
    Object.assign(enhancedParams, currentParams);
    
    let addedCount = 0;
    for (const [paramName, paramDef] of Object.entries(paras)) {
        if (paramName === 'UUID' || paramName === '_nodeId') continue;
        
        if (!(paramName in enhancedParams)) {
            enhancedParams[paramName] = null;
            addedCount++;
        }
    }
    
    console.log('[PropertyRenderer] 添加了', addedCount, '个缺失参数');
    
    // 过滤UUID 和 不在action定义中的参数
    const filteredParams = {};
    for (const [key, value] of Object.entries(enhancedParams)) {
        if (key !== 'UUID' && key !== '_nodeId') {
            // 只包含在action定义中定义的参数
            if (paras.hasOwnProperty(key)) {
                filteredParams[key] = value;
            } else {
                console.log('[PropertyRenderer] 跳过未在定义中的参数:', key);
            }
        }
    }
    
    // 使用原有renderParams处理所有参数
    if (typeof renderParams === 'function') {
        renderParams(paramsContainer, { '工具参数': filteredParams }, nodeId);
    } else {
        return false;
    }
    
    // 渲染后增强编辑器
    setTimeout(() => {
        enhanceEditors(paramsContainer, nodeId, paras, filteredParams);
    }, 50);
    
    return true;
}

/**
 * 增强编辑器
 */
function enhanceEditors(container, nodeId, parasDefinition, currentParams) {
    console.log('[PropertyRenderer] 开始增强编辑器...');
    
    // 第一步：收集所有数组参数及其展开的子行和group
    const arrayParams = new Map(); // paramName -> [values]
    const arrayRows = new Map(); // paramName -> [row elements]
    const arrayGroups = new Map(); // paramName -> group element
    
    // 1.1 检查所有.group，看是否是数组展开的group
    const allGroups = container.querySelectorAll('.group');
    allGroups.forEach(group => {
        const titleButton = group.querySelector('.group-title');
        if (!titleButton) return;
        
        // 提取group标题中的参数名（通常在.chip中）
        const chips = titleButton.querySelectorAll('.chip');
        if (chips.length > 0) {
            const paramName = chips[chips.length - 1].textContent.trim();
            
            // 检查这个group内部是否都是数字索引（0, 1, 2...）
            const rows = group.querySelectorAll('.row');
            let isArrayGroup = true;
            const values = [];
            
            rows.forEach(row => {
                const label = row.querySelector('.row__label');
                if (label) {
                    const labelText = label.textContent.trim();
                    const index = parseInt(labelText);
                    
                    if (!isNaN(index) && labelText === String(index)) {
                        // 这是一个数字索引
                        const field = row.querySelector('.row__field');
                        const input = field?.querySelector('input, select, textarea');
                        const value = input?.value || '';
                        values[index] = value;
                    } else {
                        isArrayGroup = false;
                    }
                }
            });
            
            if (isArrayGroup && values.length > 0) {
                console.log('[PropertyRenderer] 发现数组group:', paramName, values);
                arrayParams.set(paramName, values.filter(v => v != null));
                arrayGroups.set(paramName, group);
                
                // 隐藏整个group
                group.style.display = 'none';
            }
        }
    });
    
    // 1.2 检查所有.row，看是否是数组子项（WFPhotoPickerTypes[0]格式）
    const allRows = container.querySelectorAll('.row');
    allRows.forEach(row => {
        const label = row.querySelector('.row__label');
        if (!label) return;
        
        const labelText = label.textContent.trim();
        // 匹配 "WFPhotoPickerTypes[0]" 这样的格式
        const arrayMatch = labelText.match(/^(.+?)\[(\d+)\]$/);
        if (arrayMatch) {
            const paramName = arrayMatch[1];
            const index = parseInt(arrayMatch[2]);
            
            if (!arrayParams.has(paramName)) {
                arrayParams.set(paramName, []);
                arrayRows.set(paramName, []);
            }
            
            // 获取值
            const field = row.querySelector('.row__field');
            const input = field?.querySelector('input, select, textarea');
            const value = input?.value || '';
            
            arrayParams.get(paramName)[index] = value;
            arrayRows.get(paramName).push(row);
            
            // 隐藏数组子行
            row.style.display = 'none';
            
            console.log('[PropertyRenderer] 发现数组子项:', paramName, index, value);
        }
    });
    
    // 第二步：处理每个参数
    for (const [paramName, paramDef] of Object.entries(parasDefinition)) {
        if (paramName === 'UUID' || paramName === '_nodeId') continue;
        
        const possibleTypes = Array.isArray(paramDef[0]) ? paramDef[0] : [paramDef[0]];
        const isRequired = paramDef[1] === 'required';
        const description = paramDef[2] || '';
        let currentValue = currentParams[paramName];
        
        // 如果这是一个数组参数，使用收集到的值
        if (arrayParams.has(paramName)) {
            currentValue = arrayParams.get(paramName).filter(v => v != null);
            console.log('[PropertyRenderer] 数组参数值:', paramName, currentValue);
        }
        
        console.log('[PropertyRenderer] 处理参数:', paramName, {possibleTypes, currentValue});
        
        // 查找对应的.row元素（精确匹配参数名，不匹配数组子项）
        let targetRow = null;
        let targetInput = null;
        
        for (const row of allRows) {
            // 跳过隐藏的row
            if (row.style.display === 'none') continue;
            
            const label = row.querySelector('.row__label');
            if (label) {
                const labelText = label.textContent.trim();
                // 精确匹配，不匹配 [0], [1] 这样的子项
                if (labelText === paramName && !labelText.includes('[')) {
                    targetRow = row;
                    const field = row.querySelector('.row__field');
                    if (field) {
                        targetInput = field.querySelector('input, select, textarea');
                    }
                    break;
                }
            }
        }
        
        // 如果还是没找到，尝试更宽松的匹配（处理可能的DOM结构变化）
        if (!targetRow) {
            console.log('[PropertyRenderer] 尝试宽松匹配参数:', paramName);
            for (const row of allRows) {
                if (row.style.display === 'none') continue;
                
                const label = row.querySelector('.row__label');
                if (label) {
                    const labelText = label.textContent.trim();
                    // 宽松匹配：包含参数名即可
                    if (labelText.includes(paramName) && !labelText.includes('[')) {
                        targetRow = row;
                        const field = row.querySelector('.row__field');
                        if (field) {
                            targetInput = field.querySelector('input, select, textarea');
                        }
                        console.log('[PropertyRenderer] 宽松匹配成功:', paramName, '->', labelText);
                        break;
                    }
                }
            }
        }
        
        // 如果没找到row，但有数组group或数组子行，则创建新row
        if (!targetRow && (arrayGroups.has(paramName) || arrayRows.has(paramName))) {
            let referenceElement = arrayGroups.get(paramName) || arrayRows.get(paramName)?.[0];
            
            if (referenceElement) {
                targetRow = createNewParamRow(container, paramName, referenceElement);
                const field = targetRow.querySelector('.row__field');
                if (field) {
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.className = 'input';
                    field.appendChild(input);
                    targetInput = input;
                }
            }
        }
        
        // 确定是"全部属性类型"还是"枚举值"
        const allPropertyTypes = possibleTypes.every(t => isPropertyFormatType(t));
        
        if (!targetRow) {
            console.warn('[PropertyRenderer] 未找到参数对应的row:', paramName);
            console.log('[PropertyRenderer] 可用的row标签:', Array.from(allRows).map(row => {
                const label = row.querySelector('.row__label');
                return label ? label.textContent.trim() : '无标签';
            }));
            
            // 对于关键参数（如WFInput），动态创建 row
            if (paramName === 'WFInput' || allPropertyTypes) {
                console.log('[PropertyRenderer] 动态创建参数row:', paramName);
                targetRow = createParamRow(container, paramName, currentValue, isRequired, description);
                if (targetRow) {
                    const field = targetRow.querySelector('.row__field');
                    if (field) {
                        targetInput = field.querySelector('input, select, textarea');
                    }
                } else {
            continue;
                }
            } else {
                continue;
            }
        }
        
        // 清理任何遗留的下方说明块
        if (targetRow && targetRow.nextElementSibling && targetRow.nextElementSibling.classList && targetRow.nextElementSibling.classList.contains('param-desc')) {
            targetRow.nextElementSibling.remove();
        }

        // 添加增强（必填标记和说明icon）
        addLabelEnhancements(targetRow, paramName, isRequired, description);
        
        console.log('[PropertyRenderer] 参数类型分析:', {
            paramName,
            possibleTypes,
            allPropertyTypes,
            possibleTypesLength: possibleTypes.length,
            hasTargetInput: !!targetInput
        });
        
        if (allPropertyTypes && possibleTypes.length > 1) {
            // "全部属性类型" - 需要类型切换器
            console.log('[PropertyRenderer] ✓ 参数支持类型切换，开始转换为堆叠布局:', paramName);
            if (targetInput) {
                convertToStackedLayout(targetRow, targetInput, nodeId, paramName, currentValue, possibleTypes, isRequired, description);
            }
        } else if (allPropertyTypes && possibleTypes.length === 1) {
            // 只有一个属性类型 - 直接创建对应的编辑器
            console.log('[PropertyRenderer] 参数为单一属性类型:', paramName, possibleTypes[0]);
            if (targetInput) {
                const singleType = possibleTypes[0];
                const paramPath = `工具参数.${paramName}`;
                const editor = createEditorByType(nodeId, paramName, currentValue, singleType, paramPath);
                
                // 替换原有input
                const field = targetInput.parentNode;
                field.innerHTML = '';
                field.appendChild(editor);
                
                // 添加增强（必填标记和说明icon）
                addLabelEnhancements(targetRow, paramName, isRequired, description);
                
                // 确保row保持边框样式（所有单一属性类型参数都需要边框）
                // 检查是否是最后一个参数row
                // 需要在整个详情面板的参数容器中查找所有row，而不是只在当前父元素中查找
                let paramsContainer = targetRow;
                while (paramsContainer && paramsContainer.id !== 'node-params' && !paramsContainer.classList.contains('node-params')) {
                    paramsContainer = paramsContainer.parentElement;
                }
                // 如果没找到node-params，则尝试查找包含.group-body的容器
                if (!paramsContainer || (!paramsContainer.id && !paramsContainer.classList.contains('node-params'))) {
                    paramsContainer = targetRow.closest('.group-body')?.parentElement || targetRow.closest('[id="node-params"]') || document.getElementById('node-params');
                }
                
                // 在容器中查找所有.sibling-rail中的.row和.param-row-stacked元素（只查找直接参数行，不包括嵌套结构中的row）
                const allSiblingRails = paramsContainer ? Array.from(paramsContainer.querySelectorAll('.sibling-rail')) : [];
                const allRows = [];
                allSiblingRails.forEach(rail => {
                    Array.from(rail.querySelectorAll(':scope > .row, :scope > .param-row-stacked')).forEach(r => {
                        allRows.push(r);
                    });
                });
                const currentIndex = allRows.indexOf(targetRow);
                const isLastRow = currentIndex === allRows.length - 1;
                
                // 如果不是最后一个且没有边框，则添加边框
                if (!isLastRow && !targetRow.style.borderBottom) {
                    targetRow.style.borderBottom = '1px solid #e5e7eb';
                } else if (isLastRow) {
                    // 如果是最后一个，确保没有边框
                    targetRow.style.borderBottom = 'none';
                }
            }
        } else if (!allPropertyTypes && possibleTypes.length > 1) {
            // "枚举值" - 替换为下拉选择或开关或多选
            console.log('[PropertyRenderer] 参数为枚举值:', paramName, possibleTypes);
            if (targetInput) {
                replaceWithEnumSelector(targetInput, nodeId, paramName, currentValue, possibleTypes, isRequired, targetRow, description);
            }
        }
    }
}


/**
 * 获取类型的显示名称
 */
function getTypeDisplayName(type) {
    const typeNames = {
        'raw_text': '文本',
        'raw_int': '整数',
        'raw_float': '小数',
        'raw_bool': '布尔值',
        'raw_list': '列表',
        'cite_output': '引用输出',
        'cite_var': '引用变量',
        'cite_output_as_str': '引用输出（字符串）',
        'cite_var_as_str': '引用变量（字符串）',
        'default': '默认值'
    };
    return typeNames[type] || type;
}

/**
 * 添加标签增强（必填标记和说明icon）
 */
function addLabelEnhancements(row, paramName, isRequired, description) {
    const label = row.querySelector('.row__label');
    if (!label || label.dataset.enhanced) return;
    
    label.dataset.enhanced = 'true';
    
    // 保存原始文本
    const originalText = label.textContent.trim();
    label.innerHTML = '';
    
    // 左侧：参数名 + *
    const leftSide = document.createElement('div');
    leftSide.style.cssText = 'display: flex; align-items: center; gap: 4px;';
    
    const nameSpan = document.createElement('span');
    nameSpan.textContent = originalText;
    leftSide.appendChild(nameSpan);
    
    if (isRequired) {
        const marker = document.createElement('span');
        marker.className = 'required-marker';
        marker.textContent = '*';
        leftSide.appendChild(marker);
    }
    
    label.appendChild(leftSide);
    
    // 右侧：说明icon（使用CSS样式与hover显示）
    if (description) {
        const infoIcon = document.createElement('span');
        infoIcon.className = 'param-info-icon';
        infoIcon.textContent = 'i';

        const tooltip = document.createElement('div');
        tooltip.className = 'param-tooltip';
        tooltip.textContent = description;

        // 让定位交给CSS（.param-info-icon:hover + .param-tooltip）
        // tooltip 必须是 infoIcon 的紧邻兄弟元素
        label.style.position = 'relative';
        label.appendChild(infoIcon);
        label.appendChild(tooltip);
    }
}

/**
 * 在参数 row 下方插入或更新说明文本
 */
function ensureParamDescription(row, description) {
    if (!description) return;
    let descEl = row.nextElementSibling;
    const isDesc = descEl && descEl.classList && descEl.classList.contains('param-desc');
    if (!isDesc) {
        descEl = document.createElement('div');
        descEl.className = 'param-desc';
        row.parentNode.insertBefore(descEl, row.nextSibling);
    }
    descEl.textContent = description;
    descEl.style.fontSize = '12px';
    descEl.style.color = '#6b7280';
    descEl.style.marginTop = '4px';
}

/**
 * 转换为堆叠布局（类型切换器 + 值编辑器）
 */
function convertToStackedLayout(row, input, nodeId, paramName, currentValue, possibleTypes, isRequired, description) {
    const currentType = detectValueType(currentValue, possibleTypes);
    const paramPath = `工具参数.${paramName}`;
    
    console.log('[PropertyRenderer] convertToStackedLayout 被调用');
    console.log('  参数名:', paramName);
    console.log('  currentValue:', JSON.stringify(currentValue));
    console.log('  检测到的类型:', currentType);
    console.log('  可能的类型:', possibleTypes);
    console.log('  参数描述:', description);
    
    // 如果已经转换过了，需要重新创建（因为currentValue可能已变化）
    if (row.classList.contains('param-row-stacked')) {
        console.log('  已转换过，但需要更新值编辑器和描述');
        
        // 更新 i 标签（如果描述发生变化）
        const header = row.querySelector('.param-row-header');
        if (header && description) {
            let infoIcon = header.querySelector('.param-info-icon');
            if (!infoIcon) {
                // 创建新的 i 标签
                infoIcon = document.createElement('span');
                infoIcon.className = 'param-info-icon';
                infoIcon.textContent = 'i';
                header.appendChild(infoIcon);
            }
            // 更新或创建 tooltip
            let tooltip = infoIcon.querySelector('.param-tooltip');
            if (!tooltip) {
                tooltip = document.createElement('div');
                tooltip.className = 'param-tooltip';
                infoIcon.appendChild(tooltip);
            }
            tooltip.textContent = description;
        } else if (header && !description) {
            // 如果没有描述，移除 i 标签
            const infoIcon = header.querySelector('.param-info-icon');
            if (infoIcon) {
                infoIcon.remove();
            }
        }
        
        // 找到值编辑器容器并更新
        const editorContainer = row.querySelector('.param-row-controls > div:nth-child(2)');
        const typeSelector = row.querySelector('.type-selector');
        
        if (editorContainer && typeSelector) {
            // 更新类型选择器的选中值
            typeSelector.value = currentType;
            
            // 重新创建值编辑器
            editorContainer.innerHTML = '';
            const editor = createEditorByType(nodeId, paramName, currentValue, currentType, paramPath);
            editorContainer.appendChild(editor);
            console.log('  值编辑器和描述已更新');
            return;
        }
    }
    
    // 清空row，重新构建
    row.innerHTML = '';
    // 同时保留row和param-row-stacked类，这样所有样式都会生效
    row.classList.add('param-row-stacked');
    row.classList.add('row');
    // 检查是否是最后一个参数row
    // 需要在整个详情面板的参数容器中查找所有row，而不是只在当前父元素中查找
    // 从row向上查找，找到node-params容器（详情面板的参数容器）
    let paramsContainer = row;
    while (paramsContainer && paramsContainer.id !== 'node-params' && !paramsContainer.classList.contains('node-params')) {
        paramsContainer = paramsContainer.parentElement;
    }
    // 如果没找到node-params，则尝试查找包含.group-body的容器
    if (!paramsContainer || (!paramsContainer.id && !paramsContainer.classList.contains('node-params'))) {
        paramsContainer = row.closest('.group-body')?.parentElement || row.closest('[id="node-params"]') || document.getElementById('node-params');
    }
    
    // 在容器中查找所有.sibling-rail中的.row和.param-row-stacked元素（只查找直接参数行，不包括嵌套结构中的row）
    const allSiblingRails = paramsContainer ? Array.from(paramsContainer.querySelectorAll('.sibling-rail')) : [];
    const allRows = [];
    allSiblingRails.forEach(rail => {
        Array.from(rail.querySelectorAll(':scope > .row, :scope > .param-row-stacked')).forEach(r => {
            allRows.push(r);
        });
    });
    const currentIndex = allRows.indexOf(row);
    const isLastRow = currentIndex === allRows.length - 1;
    
    // 如果不是最后一个，才设置边框
    if (!isLastRow) {
        row.style.borderBottom = '1px solid #e5e7eb';
    } else {
        row.style.borderBottom = 'none';
    }
    row.style.display = 'flex';
    row.style.flexDirection = 'column';
    row.style.gap = '8px';
    // padding由CSS控制，不在这里设置
    row.style.position = 'relative';
    row.style.overflow = 'visible';
    
    // 第一行：参数名 * [i]
    const header = document.createElement('div');
    header.className = 'param-row-header';
    
    const leftSide = document.createElement('div');
    leftSide.style.cssText = 'display: flex; align-items: center; gap: 4px;';
    
    const nameSpan = document.createElement('span');
    nameSpan.textContent = paramName;
    nameSpan.style.fontSize = '13px';
    nameSpan.style.color = '#374151';
    leftSide.appendChild(nameSpan);
    
    if (isRequired) {
        const marker = document.createElement('span');
        marker.className = 'required-marker';
        marker.textContent = '*';
        leftSide.appendChild(marker);
    }
    
    header.appendChild(leftSide);
    
    if (description) {
        const infoIcon = document.createElement('span');
        infoIcon.className = 'param-info-icon';
        infoIcon.textContent = 'i';
        
        const tooltip = document.createElement('div');
        tooltip.className = 'param-tooltip';
        tooltip.textContent = description;
        infoIcon.appendChild(tooltip);
        
        header.appendChild(infoIcon);
    }
    
    row.appendChild(header);
    
    // 第二行：类型选择器 + 值编辑器
    const controls = document.createElement('div');
    controls.className = 'param-row-controls';
    
    // 类型选择器
    const typeSelector = document.createElement('select');
    typeSelector.className = 'type-selector';
    
    const typeLabels = {
        'raw_text': '文本',
        'raw_int': '整数',
        'raw_float': '浮点数',
        'raw_bool': '布尔',
        'raw_list': '列表',
        'cite_output': '引用输出',
        'cite_var': '引用变量',
        'cite_output_as_str': '输出(字符串)',
        'cite_var_as_str': '变量(字符串)',
        'default': '默认值'
    };
    
    possibleTypes.forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = typeLabels[type] || type;
        if (type === currentType) {
            option.selected = true;
        }
        typeSelector.appendChild(option);
    });
    
    controls.appendChild(typeSelector);
    
    // 值编辑器容器
    const editorContainer = document.createElement('div');
    editorContainer.style.flex = '1';
    
    // 创建初始编辑器
    const editor = createEditorByType(nodeId, paramName, currentValue, currentType, paramPath);
    editorContainer.appendChild(editor);
    
    controls.appendChild(editorContainer);
    row.appendChild(controls);
    
    // 类型切换事件
    typeSelector.addEventListener('change', () => {
        const newType = typeSelector.value;
        editorContainer.innerHTML = '';
        
        // 对于cite_output类型，如果没有值，创建编辑器时会自动选择上一个节点
        const newEditor = createEditorByType(nodeId, paramName, null, newType, paramPath);
        editorContainer.appendChild(newEditor);
    });
    // 清理任何遗留的下方说明块
    if (row && row.nextElementSibling && row.nextElementSibling.classList && row.nextElementSibling.classList.contains('param-desc')) {
        row.nextElementSibling.remove();
    }
}

/**
 * 替换为枚举选择器
 */
function replaceWithEnumSelector(input, nodeId, paramName, currentValue, possibleTypes, isRequired, targetRow, description) {
    const paramPath = `工具参数.${paramName}`;
    
    // 添加增强（必填标记和说明icon）
    if (targetRow) {
        addLabelEnhancements(targetRow, paramName, isRequired, description);
    }
    
    // 检查是否是最后一个参数row
    if (targetRow) {
        let paramsContainer = targetRow;
        while (paramsContainer && paramsContainer.id !== 'node-params' && !paramsContainer.classList.contains('node-params')) {
            paramsContainer = paramsContainer.parentElement;
        }
        if (!paramsContainer || (!paramsContainer.id && !paramsContainer.classList.contains('node-params'))) {
            paramsContainer = targetRow.closest('.group-body')?.parentElement || targetRow.closest('[id="node-params"]') || document.getElementById('node-params');
        }
        
        const allSiblingRails = paramsContainer ? Array.from(paramsContainer.querySelectorAll('.sibling-rail')) : [];
        const allRows = [];
        allSiblingRails.forEach(rail => {
            Array.from(rail.querySelectorAll(':scope > .row, :scope > .param-row-stacked')).forEach(r => {
                allRows.push(r);
            });
        });
        const currentIndex = allRows.indexOf(targetRow);
        const isLastRow = currentIndex === allRows.length - 1;
        
        // 如果不是最后一个且没有边框，则添加边框
        if (!isLastRow && !targetRow.style.borderBottom) {
            targetRow.style.borderBottom = '1px solid #e5e7eb';
        } else if (isLastRow) {
            // 如果是最后一个，确保没有边框
            targetRow.style.borderBottom = 'none';
        }
    }
    
    // 特殊情况1：[true, false] -> 布尔开关
    if (possibleTypes.length === 2 && 
        possibleTypes.includes(true) && possibleTypes.includes(false)) {
        
        const toggleContainer = document.createElement('label');
        toggleContainer.className = 'toggle';
        toggleContainer.style.cursor = 'pointer';
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = currentValue === true;
        checkbox.style.display = 'none';
        
        const slider = document.createElement('span');
        slider.className = 'slider';
        
        const statusText = document.createElement('span');
        statusText.style.marginLeft = '8px';
        statusText.style.fontSize = '12px';
        statusText.style.color = '#6b7280';
        statusText.textContent = checkbox.checked ? '开' : '关';
        
        checkbox.addEventListener('change', () => {
            handleValueChange(nodeId, paramName, checkbox.checked, paramPath);
            statusText.textContent = checkbox.checked ? '开' : '关';
        });
        
        toggleContainer.appendChild(checkbox);
        toggleContainer.appendChild(slider);
        toggleContainer.appendChild(statusText);
        
        input.parentNode.replaceChild(toggleContainer, input);
        return;
    }
    
    // 特殊情况2：包含"raw_list" -> 多选框
    if (possibleTypes.includes('raw_list')) {
        // 过滤掉"raw_list"，其余的就是可选项
        const options = possibleTypes.filter(t => t !== 'raw_list');
        const selectedValues = Array.isArray(currentValue) ? currentValue : [];
        
        const multiSelect = createMultiSelect(nodeId, paramName, selectedValues, options, paramPath);
        input.parentNode.replaceChild(multiSelect, input);
        return;
    }
    
    // 其他情况：单选下拉
    const select = document.createElement('select');
    select.className = 'input';
    select.style.width = '100%';
    
    possibleTypes.forEach(value => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        if (value === currentValue) {
            option.selected = true;
        }
        select.appendChild(option);
    });
    
    select.addEventListener('change', () => {
        let selectedValue = select.value;
        // 尝试转换类型
        if (selectedValue === 'true') selectedValue = true;
        else if (selectedValue === 'false') selectedValue = false;
        else if (!isNaN(selectedValue)) selectedValue = Number(selectedValue);
        
        handleValueChange(nodeId, paramName, selectedValue, paramPath);
    });
    
    input.parentNode.replaceChild(select, input);
}

/**
 * 创建ElementPlus风格的多选框
 */
function createMultiSelect(nodeId, paramName, currentValues, options, paramPath) {
    const container = document.createElement('div');
    container.className = 'multi-select-container';
    container.style.position = 'relative';
    container.style.width = '100%';
    
    // 选中的值
    let selectedValues = [...currentValues];
    
    // 显示区域（标签 + 下拉箭头）
    const display = document.createElement('div');
    display.className = 'multi-select-display';
    // 确保样式正确应用，防止重新渲染时样式丢失
    display.style.minHeight = '32px';
    display.style.padding = '6px 32px 6px 10px';
    display.style.boxSizing = 'border-box';
    container.appendChild(display);
    
    // 下拉选项区域
    const dropdown = document.createElement('div');
    dropdown.className = 'multi-select-dropdown';
    dropdown.style.display = 'none';
    container.appendChild(dropdown);
    
    // 渲染标签
    function renderTags() {
        display.innerHTML = '';
        
        if (selectedValues.length === 0) {
            const placeholder = document.createElement('span');
            placeholder.style.color = '#9ca3af';
            placeholder.style.fontSize = '13px';
            placeholder.style.lineHeight = '1.5';
            placeholder.style.padding = '0';
            placeholder.textContent = '请选择...';
            display.appendChild(placeholder);
        } else {
            selectedValues.forEach(value => {
                const tag = document.createElement('span');
                tag.className = 'multi-select-tag';
                tag.textContent = value;
                
                const closeBtn = document.createElement('span');
                closeBtn.textContent = '×';
                closeBtn.style.marginLeft = '4px';
                closeBtn.style.cursor = 'pointer';
                closeBtn.style.fontWeight = 'bold';
                closeBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    removeValue(value);
                });
                
                tag.appendChild(closeBtn);
                display.appendChild(tag);
            });
        }
        
        // 添加下拉箭头
        const arrow = document.createElement('span');
        arrow.className = 'multi-select-arrow';
        arrow.innerHTML = '▼';
        display.appendChild(arrow);
    }
    
    // 渲染下拉选项
    function renderOptions() {
        dropdown.innerHTML = '';
        
        options.forEach(option => {
            const optionDiv = document.createElement('div');
            optionDiv.className = 'multi-select-option';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = selectedValues.includes(option);
            checkbox.style.marginRight = '8px';
            
            const label = document.createElement('span');
            label.textContent = option;
            
            optionDiv.appendChild(checkbox);
            optionDiv.appendChild(label);
            
            optionDiv.addEventListener('click', () => {
                if (selectedValues.includes(option)) {
                    removeValue(option);
                } else {
                    addValue(option);
                }
            });
            
            dropdown.appendChild(optionDiv);
        });
    }
    
    // 添加值
    function addValue(value) {
        if (!selectedValues.includes(value)) {
            selectedValues.push(value);
            renderTags();
            renderOptions();
            handleValueChange(nodeId, paramName, selectedValues, paramPath);
        }
    }
    
    // 移除值
    function removeValue(value) {
        selectedValues = selectedValues.filter(v => v !== value);
        renderTags();
        renderOptions();
        handleValueChange(nodeId, paramName, selectedValues, paramPath);
    }
    
    // 切换下拉显示
    display.addEventListener('click', () => {
        const isVisible = dropdown.style.display !== 'none';
        dropdown.style.display = isVisible ? 'none' : 'block';
    });
    
    // 点击外部关闭下拉
    document.addEventListener('click', (e) => {
        if (!container.contains(e.target)) {
            dropdown.style.display = 'none';
        }
    });
    
    // 初始渲染
    renderTags();
    renderOptions();
    
    return container;
}

/**
 * 创建新的参数行
 */
function createNewParamRow(container, paramName, referenceRow) {
    const row = document.createElement('div');
    row.className = 'row';
    
    const label = document.createElement('div');
    label.className = 'row__label';
    label.textContent = paramName;
    
    const field = document.createElement('div');
    field.className = 'row__field';
    
    row.appendChild(label);
    row.appendChild(field);
    
    // 插入到参考行之前
    if (referenceRow && referenceRow.parentNode) {
        referenceRow.parentNode.insertBefore(row, referenceRow);
    } else {
        // 如果没有参考行，追加到container末尾
        const rail = container.querySelector('.sibling-rail');
        if (rail) {
            rail.appendChild(row);
        } else {
            container.appendChild(row);
        }
    }
    
    return row;
}

/**
 * 根据类型创建编辑器
 */
function createEditorByType(nodeId, paramName, currentValue, type, paramPath) {
    const container = document.createElement('div');
    container.style.width = '100%';
    
    switch (type) {
        case 'raw_text':
        case 'raw_int':
        case 'raw_float': {
            const input = document.createElement('input');
            input.className = 'input';
            input.type = type === 'raw_text' ? 'text' : 'number';
            input.value = currentValue !== null && currentValue !== undefined ? currentValue : '';
            input.addEventListener('change', () => {
                let value = input.value;
                if (type === 'raw_int') value = parseInt(value) || 0;
                else if (type === 'raw_float') value = parseFloat(value) || 0;
                handleValueChange(nodeId, paramName, value, paramPath);
            });
            container.appendChild(input);
            break;
        }
        
        case 'raw_bool': {
            const select = document.createElement('select');
            select.className = 'input';
            ['true', 'false'].forEach(v => {
                const option = document.createElement('option');
                option.value = v;
                option.textContent = v === 'true' ? '是' : '否';
                if ((currentValue === true && v === 'true') || 
                    (currentValue === false && v === 'false')) {
                    option.selected = true;
                }
                select.appendChild(option);
            });
            select.addEventListener('change', () => {
                handleValueChange(nodeId, paramName, select.value === 'true', paramPath);
            });
            container.appendChild(select);
            break;
        }
        
        case 'cite_output': {
            const select = document.createElement('select');
            select.className = 'input';
            select.style.width = '100%';
            // 添加dataset以便保存按钮收集
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = paramPath;
            
            // 获取可用的输出列表
            const availableOutputs = getAvailableOutputs(nodeId);
            
            // 从currentValue中提取已选中的UUID
            let selectedUUID = null;
            if (currentValue && typeof currentValue === 'object') {
                // 尝试多种可能的结构
                selectedUUID = currentValue.WFInput?.Value?.OutputUUID || 
                              currentValue.Value?.OutputUUID ||
                              currentValue.OutputUUID;
            }
            
            console.log('[PropertyRenderer] cite_output编辑器创建');
            console.log('  参数名:', paramName);
            console.log('  原始currentValue:', JSON.stringify(currentValue));
            console.log('  提取的UUID:', selectedUUID);
            console.log('  可用输出数:', availableOutputs.length);
            
            if (availableOutputs.length === 0) {
                const emptyOption = document.createElement('option');
                emptyOption.value = '';
                emptyOption.textContent = '无可用输出';
                select.appendChild(emptyOption);
                select.disabled = true;
            } else {
                // 添加空选项
                const emptyOption = document.createElement('option');
                emptyOption.value = '';
                emptyOption.textContent = '选择输出...';
                select.appendChild(emptyOption);
                
                // 添加可用输出
                let hasSelected = false;
                availableOutputs.forEach(output => {
                    const option = document.createElement('option');
                    // 将完整的引用对象作为value，序列化为JSON字符串
                    const referenceObject = {
                        "Value": {
                            "OutputUUID": output.uuid,
                            "OutputName": output.outputName,
                            "Type": "ActionOutput"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    };
                    option.value = JSON.stringify(referenceObject);
                    option.textContent = `${output.outputName} (${output.nodeName})`;
                    
                    // 检查是否应该被选中
                    if (selectedUUID && selectedUUID === output.uuid) {
                            option.selected = true;
                        hasSelected = true;
                        console.log('  ✓ 找到匹配并预选:', output.outputName, 'UUID:', output.uuid);
                    }
                    
                    select.appendChild(option);
                });
                
                // 如果没有找到匹配的UUID，且没有currentValue，则自动选择上一个节点
                if (!hasSelected && !currentValue) {
                    const prevNode = getPreviousNode(nodeId);
                    if (prevNode && prevNode.uuid) {
                        // 找到对应的option并选中
                        for (let i = 0; i < select.options.length; i++) {
                            try {
                                const optionData = JSON.parse(select.options[i].value);
                                if (optionData.Value?.OutputUUID === prevNode.uuid) {
                                    select.selectedIndex = i;
                                    console.log('  ✓ 自动选择上一个节点:', prevNode.outputName);
                                    break;
                                }
                            } catch (e) {}
                        }
                    }
                }
                
                if (!hasSelected && currentValue) {
                    console.log('  ⚠ 警告：有currentValue但未找到匹配的输出');
                    console.log('  可用的UUIDs:', availableOutputs.map(o => o.uuid));
                }
            }
            
            // 不需要change事件，保存按钮会自动收集select.value并解析JSON
            
            container.appendChild(select);
            break;
        }
        
        case 'cite_output_as_str': {
            // 与cite_output类似，但保存的数据结构不同
            const select = document.createElement('select');
            select.className = 'input';
            select.style.width = '100%';
            // 添加dataset以便保存按钮收集
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = paramPath;
            
            // 获取可用的输出列表
            const availableOutputs = getAvailableOutputs(nodeId);
            
            // 从currentValue中提取已选中的UUID
            let selectedUUID = null;
            if (currentValue && typeof currentValue === 'object') {
                // 对于cite_output_as_str，结构是 Value.attachmentsByRange['{0, 1}'].OutputUUID
                const attachment = currentValue.Value?.attachmentsByRange?.['{0, 1}'];
                selectedUUID = attachment?.OutputUUID;
            }
            
            console.log('[PropertyRenderer] cite_output_as_str - 参数:', paramName, '提取的UUID:', selectedUUID);
            
            if (availableOutputs.length === 0) {
                const emptyOption = document.createElement('option');
                emptyOption.value = '';
                emptyOption.textContent = '无可用输出';
                select.appendChild(emptyOption);
                select.disabled = true;
            } else {
                const emptyOption = document.createElement('option');
                emptyOption.value = '';
                emptyOption.textContent = '选择输出...';
                select.appendChild(emptyOption);
                
                let hasSelected = false;
                availableOutputs.forEach(output => {
                    const option = document.createElement('option');
                    // 将完整的引用对象作为value，序列化为JSON字符串
                    const referenceObject = {
                        "Value": {
                            "string": "￼",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "Type": "ActionOutput",
                                    "OutputUUID": output.uuid,
                                    "OutputName": output.outputName
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    };
                    option.value = JSON.stringify(referenceObject);
                    option.textContent = `${output.outputName} (${output.nodeName})`;
                    
                    if (selectedUUID && selectedUUID === output.uuid) {
                        option.selected = true;
                        hasSelected = true;
                    }
                    
                    select.appendChild(option);
                });
                
                if (!hasSelected && !currentValue) {
                    const prevNode = getPreviousNode(nodeId);
                    if (prevNode && prevNode.uuid) {
                        // 找到对应的option并选中
                        for (let i = 0; i < select.options.length; i++) {
                            try {
                                const optionData = JSON.parse(select.options[i].value);
                                const attachment = optionData.Value?.attachmentsByRange?.['{0, 1}'];
                                if (attachment?.OutputUUID === prevNode.uuid) {
                                    select.selectedIndex = i;
                                    break;
                                }
                            } catch (e) {}
                        }
                    }
                }
            }
            
            container.appendChild(select);
            break;
        }
        
        case 'cite_var': {
            const select = document.createElement('select');
            select.className = 'input';
            select.style.width = '100%';
            // 添加dataset以便保存按钮收集
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = paramPath;
            
            const emptyOption = document.createElement('option');
            emptyOption.value = '';
            emptyOption.textContent = '选择变量...';
            select.appendChild(emptyOption);
            
            // TODO: 填充可用的变量列表
            
            container.appendChild(select);
            break;
        }
        
        case 'cite_var_as_str': {
            // 类似cite_var，但保存为字符串形式
            const select = document.createElement('select');
            select.className = 'input';
            select.style.width = '100%';
            // 添加dataset以便保存按钮收集
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = paramPath;
            
            const emptyOption = document.createElement('option');
            emptyOption.value = '';
            emptyOption.textContent = '选择变量...';
            select.appendChild(emptyOption);
            
            // TODO: 填充可用的变量列表
            
            container.appendChild(select);
            break;
        }
        
        case 'default': {
            const select = document.createElement('select');
            select.className = 'input';
            select.style.width = '100%';
            // 添加dataset以便保存按钮收集
            select.dataset.nodeId = nodeId;
            select.dataset.paramPath = paramPath;
            
            const defaultOptions = [
                { type: 'CurrentDate', label: '📅 当前日期' },
                { type: 'Clipboard', label: '📋 剪贴板' },
                { type: 'Ask', label: '❓ 询问输入' },
                { type: 'DeviceDetails', label: '📱 设备详情' },
                { type: 'ExtensionInput', label: '🔌 扩展输入' }
            ];
            
            const emptyOption = document.createElement('option');
            emptyOption.value = '';
            emptyOption.textContent = '选择默认值类型...';
            select.appendChild(emptyOption);
            
            // 检测当前值的类型
            let selectedType = null;
            if (currentValue && typeof currentValue === 'object' && currentValue.Value?.attachmentsByRange) {
                const attachment = currentValue.Value.attachmentsByRange['{0, 1}'];
                selectedType = attachment?.Type;
            }
            
            defaultOptions.forEach(opt => {
                const option = document.createElement('option');
                // 将完整的default对象作为value，序列化为JSON字符串
                const defaultObject = {
                    "Value": {
                        "attachmentsByRange": {
                            "{0, 1}": {
                                "Type": opt.type
                            }
                        },
                        "string": "￼"
                    },
                    "WFSerializationType": "WFTextTokenString"
                };
                option.value = JSON.stringify(defaultObject);
                option.textContent = opt.label;
                
                // 检查是否应该被选中
                if (selectedType && selectedType === opt.type) {
                    option.selected = true;
                }
                
                select.appendChild(option);
            });
            
            container.appendChild(select);
            break;
        }
        
        default: {
            const input = document.createElement('input');
            input.className = 'input';
            input.type = 'text';
            input.value = JSON.stringify(currentValue);
            input.addEventListener('change', () => {
                try {
                    const value = JSON.parse(input.value);
                    handleValueChange(nodeId, paramName, value, paramPath);
                } catch (e) {
                    handleValueChange(nodeId, paramName, input.value, paramPath);
                }
            });
            container.appendChild(input);
            break;
        }
    }
    
    return container;
}

/**
 * 处理值变化（仅用于raw类型，不用于引用类型）
 */
function handleValueChange(nodeId, paramName, newValue, paramPath) {
    console.log('[PropertyRenderer] 值变化:', paramName, '新值:', newValue);
    
    if (typeof updateNodeWithoutRedraw === 'function') {
        updateNodeWithoutRedraw(nodeId, paramPath, newValue);
    }
}

// 导出
window.PropertyRenderer = {
    init: initPropertyRenderer,
    renderEnhancedProperties,
    getActionDefinition,
    getAvailableOutputs,
    getPreviousNode
};
