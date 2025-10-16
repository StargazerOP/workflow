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
    if (value === null || value === undefined) {
        // 返回第一个可能的类型作为默认值
        return possibleTypes && possibleTypes.length > 0 ? possibleTypes[0] : 'raw_text';
    }
    
    if (typeof value === 'string') return 'raw_text';
    if (typeof value === 'number') return Number.isInteger(value) ? 'raw_int' : 'raw_float';
    if (typeof value === 'boolean') return 'raw_bool';
    if (Array.isArray(value)) return 'raw_list';
    
    if (typeof value === 'object') {
        if (value.WFInput?.Value?.Type === 'ActionOutput') return 'cite_output';
        if (value.WFInput?.Value?.Type === 'Variable') return 'cite_var';
        
        if (value.Value?.attachmentsByRange) {
            const attachment = value.Value.attachmentsByRange['{0, 1}'];
            if (attachment?.Type === 'ActionOutput') return 'cite_output_as_str';
            if (attachment?.Type === 'Variable') return 'cite_var_as_str';
            if (['Ask', 'Clipboard', 'ExtensionInput', 'CurrentDate'].includes(attachment?.Type)) {
                return 'default';
            }
        }
    }
    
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
    
    // 过滤UUID
    const filteredParams = {};
    for (const [key, value] of Object.entries(enhancedParams)) {
        if (key !== 'UUID' && key !== '_nodeId') {
            filteredParams[key] = value;
        }
    }
    
    // 使用原有renderParams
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
        
        if (!targetRow) {
            console.warn('[PropertyRenderer] 未找到参数对应的row:', paramName);
            continue;
        }
        
        // 添加增强（必填标记和说明icon）
        addLabelEnhancements(targetRow, paramName, isRequired, description);
        
        // 确定是"全部属性类型"还是"枚举值"
        const allPropertyTypes = possibleTypes.every(t => isPropertyFormatType(t));
        
        if (allPropertyTypes && possibleTypes.length > 1) {
            // "全部属性类型" - 需要类型切换器
            console.log('[PropertyRenderer] 参数支持类型切换:', paramName);
            if (targetInput) {
                convertToStackedLayout(targetRow, targetInput, nodeId, paramName, currentValue, possibleTypes, isRequired, description);
            }
        } else if (!allPropertyTypes && possibleTypes.length > 1) {
            // "枚举值" - 替换为下拉选择或开关或多选
            console.log('[PropertyRenderer] 参数为枚举值:', paramName, possibleTypes);
            if (targetInput) {
                replaceWithEnumSelector(targetInput, nodeId, paramName, currentValue, possibleTypes, isRequired);
            }
        }
    }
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
    
    // 右侧：说明icon
    if (description) {
        const infoIcon = document.createElement('span');
        infoIcon.className = 'param-info-icon';
        infoIcon.textContent = 'i';
        
        const tooltip = document.createElement('div');
        tooltip.className = 'param-tooltip';
        tooltip.textContent = description;
        infoIcon.appendChild(tooltip);
        
        label.appendChild(infoIcon);
    }
}

/**
 * 转换为堆叠布局（类型切换器 + 值编辑器）
 */
function convertToStackedLayout(row, input, nodeId, paramName, currentValue, possibleTypes, isRequired, description) {
    const currentType = detectValueType(currentValue, possibleTypes);
    const paramPath = `工具参数.${paramName}`;
    
    // 已经转换过了
    if (row.classList.contains('param-row-stacked')) return;
    
    // 清空row，重新构建
    row.innerHTML = '';
    row.classList.add('param-row-stacked');
    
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
}

/**
 * 替换为枚举选择器
 */
function replaceWithEnumSelector(input, nodeId, paramName, currentValue, possibleTypes, isRequired) {
    const paramPath = `工具参数.${paramName}`;
    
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
            
            // 获取可用的输出列表
            const availableOutputs = getAvailableOutputs(nodeId);
            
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
                availableOutputs.forEach(output => {
                    const option = document.createElement('option');
                    option.value = output.uuid;
                    option.dataset.outputName = output.outputName;
                    option.dataset.nodeId = output.nodeId;
                    option.textContent = `${output.outputName} (${output.nodeName})`;
                    
                    // 检测当前值
                    if (currentValue && typeof currentValue === 'object' && currentValue.WFInput?.Value) {
                        const currentUUID = currentValue.WFInput.Value.OutputUUID;
                        if (currentUUID === output.uuid) {
                            option.selected = true;
                        }
                    } else if (output.isDefault && !currentValue) {
                        // 如果没有当前值，默认选择上一个节点
                        option.selected = true;
                    }
                    
                    select.appendChild(option);
                });
                
                // 如果没有当前值，自动选择上一个节点的输出
                if (!currentValue || currentValue === null) {
                    const prevNode = getPreviousNode(nodeId);
                    if (prevNode) {
                        select.value = prevNode.uuid;
                        // 立即触发change事件以保存默认值
                        setTimeout(() => {
                            select.dispatchEvent(new Event('change'));
                        }, 0);
                    }
                }
            }
            
            select.addEventListener('change', () => {
                const selectedOption = select.options[select.selectedIndex];
                if (selectedOption && selectedOption.value) {
                    const uuid = selectedOption.value;
                    const outputName = selectedOption.dataset.outputName;
                    handleOutputReferenceChange(nodeId, paramName, uuid, outputName, paramPath);
                }
            });
            
            container.appendChild(select);
            break;
        }
        
        case 'cite_var': {
            const select = document.createElement('select');
            select.className = 'input';
            
            const emptyOption = document.createElement('option');
            emptyOption.value = '';
            emptyOption.textContent = '选择变量...';
            select.appendChild(emptyOption);
            
            // TODO: 填充可用的变量列表
            
            select.addEventListener('change', () => {
                handleVariableReferenceChange(nodeId, paramName, select.value, paramPath);
            });
            container.appendChild(select);
            break;
        }
        
        case 'default': {
            const select = document.createElement('select');
            select.className = 'input';
            
            const defaultOptions = [
                { value: 'curr_date', label: '当前日期' },
                { value: 'clipboard', label: '剪贴板' },
                { value: 'ask', label: '询问' },
                { value: 'device_details', label: '设备详情' },
                { value: 'extension', label: '扩展输入' }
            ];
            
            const emptyOption = document.createElement('option');
            emptyOption.value = '';
            emptyOption.textContent = '选择默认值类型...';
            select.appendChild(emptyOption);
            
            defaultOptions.forEach(opt => {
                const option = document.createElement('option');
                option.value = opt.value;
                option.textContent = opt.label;
                select.appendChild(option);
            });
            
            // 检测当前值
            if (currentValue && typeof currentValue === 'object' && currentValue.Value?.attachmentsByRange) {
                const attachment = currentValue.Value.attachmentsByRange['{0, 1}'];
                if (attachment) {
                    const typeMap = {
                        'CurrentDate': 'curr_date',
                        'Clipboard': 'clipboard',
                        'Ask': 'ask',
                        'DeviceDetails': 'device_details',
                        'ExtensionInput': 'extension'
                    };
                    const detectedType = typeMap[attachment.Type];
                    if (detectedType) {
                        select.value = detectedType;
                    }
                }
            }
            
            select.addEventListener('change', () => {
                handleDefaultValueChange(nodeId, paramName, select.value, paramPath);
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
 * 处理值变化
 */
function handleValueChange(nodeId, paramName, newValue, paramPath) {
    console.log('[PropertyRenderer] 值变化:', paramName, '新值:', newValue);
    
    if (typeof updateNodeWithoutRedraw === 'function') {
        updateNodeWithoutRedraw(nodeId, paramPath, newValue);
    }
}

/**
 * 处理输出引用变化
 */
function handleOutputReferenceChange(nodeId, paramName, outputUUID, outputName, paramPath) {
    if (!outputUUID || !outputName) {
        handleValueChange(nodeId, paramName, null, paramPath);
        return;
    }
    
    // 根据regular_format.json中cite_output的结构构建完整对象
    const outputReference = {
        "WFInput": {
            "Value": {
                "OutputUUID": outputUUID,
                "OutputName": outputName,
                "Type": "ActionOutput"
            },
            "WFSerializationType": "WFTextTokenAttachment"
        }
    };
    
    console.log('[PropertyRenderer] 构建cite_output对象:', outputReference);
    handleValueChange(nodeId, paramName, outputReference, paramPath);
}

/**
 * 处理变量引用变化
 */
function handleVariableReferenceChange(nodeId, paramName, variableName, paramPath) {
    // TODO: 构建完整的变量引用对象
    handleValueChange(nodeId, paramName, variableName, paramPath);
}

/**
 * 处理默认值类型变化
 */
function handleDefaultValueChange(nodeId, paramName, defaultType, paramPath) {
    if (!defaultType) {
        handleValueChange(nodeId, paramName, null, paramPath);
        return;
    }
    
    // 根据regular_format.json中的定义构建对应的对象
    const typeMap = {
        'curr_date': 'CurrentDate',
        'clipboard': 'Clipboard',
        'ask': 'Ask',
        'device_details': 'DeviceDetails',
        'extension': 'ExtensionInput'
    };
    
    const mappedType = typeMap[defaultType];
    if (!mappedType) {
        console.warn('[PropertyRenderer] 未知的default类型:', defaultType);
        return;
    }
    
    // 构建完整的default值对象
    const defaultValue = {
        "Value": {
            "attachmentsByRange": {
                "{0, 1}": {
                    "Type": mappedType
                }
            },
            "string": "￼"
        },
        "WFSerializationType": "WFTextTokenString"
    };
    
    console.log('[PropertyRenderer] 设置default值:', defaultType, defaultValue);
    handleValueChange(nodeId, paramName, defaultValue, paramPath);
}

// 导出
window.PropertyRenderer = {
    init: initPropertyRenderer,
    renderEnhancedProperties,
    getActionDefinition,
    getAvailableOutputs,
    getPreviousNode
};
