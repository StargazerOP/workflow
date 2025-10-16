# cite_output 引用输出功能实现

## 🎯 功能说明

实现工作流节点之间的输出引用功能，允许参数引用前序节点的输出作为输入。

---

## ✨ 核心功能

### 1. 自动默认值
- **规则**：如果参数类型支持`cite_output`但未指定值，自动使用上一个节点的输出
- **实现**：在创建编辑器时自动选择并保存

### 2. 可选节点输出
- **选项范围**：
  - 当前节点之前的所有节点输出
  - 按节点顺序显示
  - 显示格式：`输出名称 (节点名称)`
  
### 3. 自动构建引用对象
- **结构**：根据`regular_format.json`中`cite_output`的定义
- **字段**：
  - `OutputName`：选中节点的输出名称（友好名称）
  - `OutputUUID`：选中节点的UUID
  - `Type`：固定为`"ActionOutput"`
  - `WFSerializationType`：固定为`"WFTextTokenAttachment"`

### 4. 动态联动
- **切换输出**：选择不同节点时，UUID和OutputName自动同步更新
- **数据保存**：修改后自动保存到workflow

---

## 🏗️ 实现架构

### 核心函数

#### 1. getAvailableOutputs(currentNodeId)
```javascript
/**
 * 获取当前节点可用的输出列表
 * @returns [{nodeId, nodeName, outputName, uuid, isDefault}, ...]
 */
```

**逻辑：**
1. 遍历`workflowData.nodes`，找到当前节点之前的所有节点
2. 对于每个节点：
   - 获取action定义
   - 读取`default_output_name`（如果有）
   - 处理占位符（如`<WFVariableName>`）
   - 获取节点UUID
   - 标记是否是上一个节点（isDefault）
3. 返回可用输出列表

#### 2. getPreviousNode(currentNodeId)
```javascript
/**
 * 获取上一个节点（默认输出）
 * @returns {nodeId, nodeName, outputName, uuid, isDefault}
 */
```

**逻辑：**
- 从可用输出列表中找到`isDefault = true`的节点
- 如果没有，返回最后一个节点

#### 3. createEditorByType() - cite_output case
```javascript
case 'cite_output': {
    // 1. 获取可用输出列表
    const availableOutputs = getAvailableOutputs(nodeId);
    
    // 2. 创建下拉选择器
    const select = document.createElement('select');
    
    // 3. 填充选项
    availableOutputs.forEach(output => {
        option.textContent = `${output.outputName} (${output.nodeName})`;
        option.value = output.uuid;
        option.dataset.outputName = output.outputName;
    });
    
    // 4. 检测当前值并选中
    if (currentValue?.WFInput?.Value?.OutputUUID) {
        select.value = currentValue.WFInput.Value.OutputUUID;
    }
    
    // 5. 如果没有当前值，自动选择上一个节点
    if (!currentValue) {
        const prevNode = getPreviousNode(nodeId);
        select.value = prevNode.uuid;
        // 触发change事件保存默认值
    }
}
```

#### 4. handleOutputReferenceChange(nodeId, paramName, uuid, outputName, paramPath)
```javascript
/**
 * 构建完整的cite_output对象并保存
 */
```

**构建的对象结构：**
```json
{
  "WFInput": {
    "Value": {
      "OutputUUID": "9F781691-4A74-46B5-9AFD-7B95CE005204",
      "OutputName": "Photos",
      "Type": "ActionOutput"
    },
    "WFSerializationType": "WFTextTokenAttachment"
  }
}
```

---

## 📊 数据流

### 初始化流程
```
打开节点详情
    ↓
renderEnhancedProperties()
    ↓
检测到参数支持cite_output
    ↓
createEditorByType(type='cite_output')
    ↓
getAvailableOutputs() - 获取前序节点列表
    ↓
检测当前值
    ↓
如果无值 → getPreviousNode() → 自动选择
    ↓
显示下拉选择器
```

### 用户修改流程
```
用户选择不同的输出
    ↓
select.change 事件
    ↓
handleOutputReferenceChange(uuid, outputName)
    ↓
构建完整的cite_output对象
    ↓
handleValueChange()
    ↓
updateNodeWithoutRedraw()
    ↓
保存到workflow
```

---

## 🧪 测试场景

### 场景1：新建节点，默认引用
```
节点1: 选择照片 (UUID: xxx-111)
  输出: Photos
  
节点2: 转换图像
  WFInput: [cite_output, cite_var, default]
  当前值: null
  
预期：
  ✅ 类型自动选择 "cite_output"
  ✅ 值自动选择 "Photos (选择照片)"
  ✅ 保存后生成完整的cite_output对象
```

### 场景2：修改引用
```
节点1: 文本 (输出: Text)
节点2: 菜单 (输出: Menu Result)
节点3: 显示结果
  WFInput: 当前引用 Text
  
操作：
  1. 切换到 Menu Result
  
预期：
  ✅ OutputName 更新为 "Menu Result"
  ✅ OutputUUID 更新为节点2的UUID
  ✅ 下拉框显示 "Menu Result (菜单)"
```

### 场景3：多个前序节点
```
节点1: 文本 (输出: Text)
节点2: 列表 (输出: List)
节点3: 字典 (输出: Dictionary)
节点4: 显示结果
  WFInput: [cite_output, ...]
  
预期下拉选项：
  ✅ Text (文本)
  ✅ List (列表)
  ✅ Dictionary (字典)  ← 默认选中（上一个节点）
```

### 场景4：第一个节点
```
节点1: 文本
  WFInput: [cite_output, ...]
  
预期：
  ✅ 下拉框显示 "无可用输出"
  ✅ 下拉框禁用
```

---

## 🔍 关键技术点

### 1. 节点顺序判断
```javascript
const nodeIds = Object.keys(workflowData.nodes);
const currentIndex = nodeIds.indexOf(currentNodeId);

// 遍历当前节点之前的节点
for (let i = 0; i < currentIndex; i++) {
    const nodeId = nodeIds[i];
    // ...
}
```

**原理**：`workflowData.nodes`是一个对象，但在JavaScript中对象的键顺序是插入顺序，因此可以用来判断节点的前后关系。

### 2. 输出名称获取
```javascript
// 优先使用default_output_name
if (actionDef && actionDef.default_output_name) {
    let defaultName = actionDef.default_output_name;
    
    // 处理占位符
    if (defaultName.includes('<WFVariableName>')) {
        defaultName = node.tool.params?.WFVariableName || defaultName;
    }
    
    outputName = defaultName;
} else {
    // 回退到output_var
    outputName = node.tool.output_var || `${nodeId}_output`;
}
```

### 3. 下拉选项显示格式
```javascript
option.textContent = `${output.outputName} (${output.nodeName})`;
```

**示例：**
- `Photos (选择照片)`
- `Text (文本)`
- `Menu Result (从列表中选取)`

### 4. 对象结构构建
```javascript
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
```

**符合** `regular_format.json` 中的定义 ✅

---

## 📋 示例

### 实际workflow示例

```
节点1: is.workflow.actions.selectphoto
  UUID: 9F781691-4A74-46B5-9AFD-7B95CE005204
  输出名称: Photos (基于default_output_name)
  
节点2: is.workflow.actions.image.convert
  UUID: A4EAD689-ADA0-40A4-B85F-5790A68E2D45
  WFInput: [cite_output, cite_var, default]
  
预期行为：
  1. 打开节点2的详情面板
  2. WFInput参数显示：
     - 第一行: WFInput * [i]
     - 第二行: [引用输出 ▼] [Photos (选择照片) ▼]
  3. 下拉选项: Photos (选择照片)
  4. 保存后的数据:
     {
       "WFInput": {
         "Value": {
           "OutputUUID": "9F781691-4A74-46B5-9AFD-7B95CE005204",
           "OutputName": "Photos",
           "Type": "ActionOutput"
         },
         "WFSerializationType": "WFTextTokenAttachment"
       }
     }
```

---

## ✅ 完成清单

- [x] 实现 `getAvailableOutputs()` - 获取可用输出列表
- [x] 实现 `getPreviousNode()` - 获取上一个节点
- [x] 填充cite_output下拉选择器
- [x] 默认选择上一个节点的输出
- [x] 构建完整的cite_output对象结构
- [x] 切换输出时同步更新UUID和OutputName
- [x] 处理第一个节点（无可用输出）的情况
- [x] 使用友好的输出名称（default_output_name）

---

## 🧪 测试步骤

### 1. 基础测试
```
1. 刷新浏览器 (Ctrl + Shift + R)
2. 加载 photo_exif.json
3. 点击 "转换图像" 节点（节点2）
4. 查看 WFInput 参数
```

**预期：**
- ✅ 类型选择器可以选择 "引用输出"
- ✅ 值下拉框显示 "Photos (选择照片)"
- ✅ 这是自动选择的上一个节点

### 2. 切换引用测试
```
1. 创建包含3个节点的workflow
2. 在第3个节点中引用输出
3. 下拉框中应该看到节点1和节点2的输出
4. 切换选择，观察数据变化
```

**预期：**
- ✅ 下拉框显示两个选项
- ✅ 默认选中节点2（上一个）
- ✅ 切换到节点1，UUID和OutputName都更新

### 3. 数据验证测试
```
1. 选择引用输出
2. 保存workflow
3. 查看JSON文件中的WFInput字段
```

**预期JSON结构：**
```json
{
  "WFInput": {
    "Value": {
      "OutputUUID": "上一个节点的UUID",
      "OutputName": "上一个节点的输出名称",
      "Type": "ActionOutput"
    },
    "WFSerializationType": "WFTextTokenAttachment"
  }
}
```

---

## 🔄 与其他功能的集成

### 1. 与类型切换器集成
```
当用户切换参数类型到 "引用输出" 时：
  ✅ 自动填充可用输出列表
  ✅ 自动选择上一个节点
  ✅ 自动保存默认值
```

### 2. 与default_output_name集成
```
下拉选项显示友好名称：
  - Photos (选择照片)     ← 使用default_output_name
  - Text (文本)           ← 使用default_output_name
  - node_3_output (节点3) ← 回退到技术名称
```

### 3. 与数据更新集成
```
选择输出 → handleOutputReferenceChange() → handleValueChange() → updateNodeWithoutRedraw() → workflow保存
```

---

## 📝 代码实现

### 文件：`static/js/property_renderer.js`

#### 新增函数（3个）

1. **`getAvailableOutputs(currentNodeId)`** - 第52-117行
   - 获取前序节点输出列表
   - 使用default_output_name
   - 标记默认节点

2. **`getPreviousNode(currentNodeId)`** - 第122-125行
   - 获取上一个节点
   - 作为默认选择

3. **`handleOutputReferenceChange(nodeId, paramName, uuid, outputName, paramPath)`** - 第1013-1033行
   - 构建完整cite_output对象
   - 调用handleValueChange保存

#### 修改函数（1个）

4. **`createEditorByType()` - cite_output case** - 第843-909行
   - 填充可用输出下拉列表
   - 检测当前值
   - 自动选择上一个节点
   - 处理change事件

#### 导出更新

5. **`window.PropertyRenderer`** - 第1087-1093行
   - 导出新增的函数

---

## 🎨 UI显示

### 下拉选择器格式
```
WFInput *                                    [i]
┌──────────────────┬─────────────────────────┐
│ 引用输出      ▼  │ Photos (选择照片)    ▼  │
└──────────────────┴─────────────────────────┘
```

### 下拉选项列表
```
点击后显示：
┌─────────────────────────────┐
│ 选择输出...                 │ ← 空选项
│ Photos (选择照片)          │ ← 节点1输出（默认）
│ Text (文本)                 │ ← 节点2输出
│ Menu Result (从列表中选取) │ ← 节点3输出
└─────────────────────────────┘
```

### 无可用输出（第一个节点）
```
WFInput *                                    [i]
┌──────────────────┬─────────────────────────┐
│ 引用输出      ▼  │ 无可用输出 (禁用)       │
└──────────────────┴─────────────────────────┘
```

---

## 🔍 技术细节

### 1. 节点顺序判断
使用`Object.keys(workflowData.nodes)`的顺序作为执行顺序。

**原理：**
- JavaScript对象的键顺序是插入顺序（ES2015+）
- workflow中节点按执行顺序存储
- 可以可靠地判断前后关系

### 2. UUID与OutputName关联
```javascript
option.value = output.uuid;                  // UUID作为值
option.dataset.outputName = output.outputName; // OutputName存储在dataset
```

**选择时：**
```javascript
const uuid = selectedOption.value;
const outputName = selectedOption.dataset.outputName;
handleOutputReferenceChange(nodeId, paramName, uuid, outputName, paramPath);
```

### 3. 占位符处理
某些action的`default_output_name`包含占位符：
```json
"default_output_name": "<WFVariableName>"
```

**处理：**
```javascript
if (defaultName.includes('<WFVariableName>')) {
    const paramValue = node.tool.params?.WFVariableName;
    if (paramValue) {
        defaultName = paramValue; // 替换为实际值
    }
}
```

### 4. 自动保存默认值
```javascript
if (!currentValue) {
    const prevNode = getPreviousNode(nodeId);
    if (prevNode) {
        select.value = prevNode.uuid;
        // 延迟触发change事件，避免初始化冲突
        setTimeout(() => {
            select.dispatchEvent(new Event('change'));
        }, 0);
    }
}
```

---

## 🎯 实现效果

### 用户体验
1. **智能默认值**：新建节点时自动引用上一个节点，无需手动选择
2. **友好名称**：显示"Photos"而不是"node_1_output"
3. **清晰标识**：`Photos (选择照片)` 格式，既有输出名又有节点名
4. **即时保存**：选择后立即保存，无需额外操作

### 数据完整性
- ✅ 符合regular_format.json定义
- ✅ UUID和OutputName同步
- ✅ 包含必要的Type和WFSerializationType字段
- ✅ 可被其他节点正确引用

---

## 🚀 系统状态

**✅ cite_output功能已完整实现**

**✅ 所有核心功能已完成**

系统现已支持完整的节点间输出引用功能！🎊

