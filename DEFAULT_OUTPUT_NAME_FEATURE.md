# default_output_name 功能实现总结

## 🎯 功能说明

当action定义中有`default_output_name`字段时，在UI中显示输出变量时，使用这个友好的名称替代原始的技术变量名。

## 📦 实现位置

### 1. 详情面板输出变量显示
**文件：** `static/js/workflow_new.js` - `showNodeDetails()` 函数

**逻辑：**
```javascript
// 尝试从action定义获取default_output_name
let displayName = varName;  // 默认使用原始变量名
const actionId = node.tool?.name;

if (actionId && window.PropertyRenderer) {
    const actionDef = window.PropertyRenderer.getActionDefinition(actionId);
    if (actionDef && actionDef.default_output_name) {
        let defaultName = actionDef.default_output_name;
        
        // 处理占位符（如 <WFVariableName>）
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
```

### 2. 节点卡片输出徽章显示
**文件：** `static/js/workflow_new.js` - `getBadges()` 函数

**逻辑：** 与详情面板相同，确保节点卡片和详情面板显示一致。

## 📊 效果对比

### 之前（使用技术变量名）
```
节点卡片:
┌────────────────────────┐
│ 📝 文本                │
│ 输出: node_3_output    │  ← 技术名称
└────────────────────────┘

详情面板:
输出: node_3_output         ← 技术名称
```

### 之后（使用友好名称）
```
节点卡片:
┌────────────────────────┐
│ 📝 文本                │
│ 输出: Text             │  ← 友好名称
└────────────────────────┘

详情面板:
输出: Text                  ← 友好名称
```

## 🔍 特殊处理：变量占位符

某些action的`default_output_name`包含占位符，如：

```json
{
  "is.workflow.actions.setvariable": {
    "default_output_name": "<WFVariableName>",
    "paras": {
      "WFVariableName": ["raw_text", "required", "变量名"]
    }
  }
}
```

**处理逻辑：**
1. 检测`<WFVariableName>`占位符
2. 从节点参数中获取`WFVariableName`的值
3. 替换占位符

**示例：**
```javascript
// action定义
default_output_name: "<WFVariableName>"

// 节点参数
WFVariableName: "myData"

// 最终显示
输出: myData  ✅
```

## 📋 action_126.json 中的示例

### 1. 固定名称
```json
{
  "is.workflow.actions.gettext": {
    "default_output_name": "Text"
  }
}
```
显示: `输出: Text`

### 2. 带占位符
```json
{
  "is.workflow.actions.setvariable": {
    "default_output_name": "<WFVariableName>"
  }
}
```
假设`WFVariableName = "userData"`，显示: `输出: userData`

### 3. 空名称（无输出）
```json
{
  "is.workflow.actions.comment": {
    "default_output_name": ""
  }
}
```
不显示输出（空字符串会被跳过）

### 4. 多词友好名称
```json
{
  "is.workflow.actions.downloadurl": {
    "default_output_name": "Contents of URL"
  }
}
```
显示: `输出: Contents of URL`

## 🧪 测试场景

### 场景1：文本action
```
action: is.workflow.actions.gettext
default_output_name: "Text"
原始变量名: node_5_output

预期显示: Text ✅
```

### 场景2：设置变量action
```
action: is.workflow.actions.setvariable
default_output_name: "<WFVariableName>"
WFVariableName参数值: "userInfo"
原始变量名: node_7_output

预期显示: userInfo ✅
```

### 场景3：注释action（无输出）
```
action: is.workflow.actions.comment
default_output_name: ""
原始变量名: node_2_output

预期显示: （不显示输出卡片）✅
```

### 场景4：下载URL action
```
action: is.workflow.actions.downloadurl
default_output_name: "Contents of URL"
原始变量名: node_9_output

预期显示: Contents of URL ✅
```

## 🔄 数据流

```
workflow JSON 中的节点
    ↓
node.tool.output_var (技术变量名，如 "node_3_output")
    ↓
获取 node.tool.name (action标识符)
    ↓
从 action_126.json 查找 default_output_name
    ↓
如果有占位符 → 从节点参数替换
    ↓
如果不为空 → 使用友好名称
    ↓
显示在 UI 中
```

## ✅ 完成状态

- ✅ 详情面板输出变量显示
- ✅ 节点卡片输出徽章显示
- ✅ 处理变量占位符（如`<WFVariableName>`）
- ✅ 处理空字符串（不显示输出）
- ✅ 回退机制（如果没有定义，使用原始变量名）

## 🎊 用户体验提升

**之前：** 用户看到的是技术性的变量名，如`node_3_output`，不够直观。

**之后：** 用户看到的是友好的名称，如`Text`、`Contents of URL`、`Menu Result`等，清晰易懂。

对于动态命名（如设置变量action），用户自己定义的变量名会直接显示，更加直观。

