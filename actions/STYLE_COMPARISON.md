# 样式对比 - 新旧详情面板

## 🎨 样式设计原则

### ✅ 保持不变
- row__field 类名
- key-value 简洁布局  
- flex布局，左侧标签，右侧值
- 原有的CSS样式
- 无冗长描述

### ✨ 新增功能
- 必填参数的 `*` 标识
- 类型切换器（小型下拉）
- 智能编辑器（下拉选择等）
- 自动显示所有定义的参数

## 📊 界面对比

### 旧版样式（仅显示已有参数）

```
┌─────────────────────────────────────────┐
│ 参数                                     │
├─────────────────────────────────────────┤
│ WFSelectMultiplePhotos    true          │
│ WFImageCompressionQuality 0.64          │
│ WFImageFormat             Match Input   │
│ WFImagePreserveMetadata   false         │
└─────────────────────────────────────────┘
```

### 新版样式（显示所有定义参数+增强编辑）

```
┌─────────────────────────────────────────────────────────┐
│ 参数                                                     │
├─────────────────────────────────────────────────────────┤
│ WFImageFormat * [文本▼]         [Match Input        ▼] │
│ WFImageCompressionQuality [小数▼]  [0.64            ] │
│ WFImagePreserveMetadata [开关▼]    [☐ 否            ] │
│ WFInput * [输出▼]                  [node_2 (Photo)  ▼] │
└─────────────────────────────────────────────────────────┘
```

## 🔍 详细对比

### 参数行结构

**旧版：**
```html
<div class="row__field">
    <span>WFImageFormat</span>
    <input type="text" value="Match Input">
</div>
```

**新版：**
```html
<div class="row__field" data-param-name="WFImageFormat">
    <span style="min-width: 140px;">
        WFImageFormat <span style="color: #e74c3c;">*</span>
        <select style="font-size: 11px; margin-left: 8px;">
            <option>文本</option>
            <option>输出</option>
            <option>默认</option>
        </select>
    </span>
    <div class="value-editor-container" style="flex: 1;">
        <input class="input" type="text" value="Match Input">
    </div>
</div>
```

## 📋 参数示例

### 示例1: 文本参数 (WFImageFormat)

**当前值:** "Match Input"  
**类型:** raw_text  
**必填:** ✅  

**渲染为：**
```
WFImageFormat * [文本▼]  [Match Input        ]
                ↑类型切换  ↑文本输入框
```

**支持的类型：**
- 文本 → 输入框
- 默认 → 下拉选择（Ask等）

---

### 示例2: 数字参数 (WFImageCompressionQuality)

**当前值:** 0.64  
**类型:** raw_float  
**必填:** ❌  

**渲染为：**
```
WFImageCompressionQuality [小数▼]  [0.64    ]
                          ↑类型切换  ↑数字输入框
```

**支持的类型：**
- 小数 → 数字输入框
- 整数 → 数字输入框
- 输出 → 下拉选择（引用其他action的输出）
- 变量 → 下拉选择（引用变量）
- 默认 → 下拉选择（Ask等）

---

### 示例3: 布尔参数 (WFSelectMultiplePhotos)

**当前值:** true  
**类型:** raw_bool  
**必填:** ✅  

**渲染为：**
```
WFSelectMultiplePhotos * [开关▼]  [☑ 是]
                         ↑类型切换  ↑复选框
```

---

### 示例4: 引用参数 (WFInput)

**当前值:** 引用node_2的输出  
**类型:** cite_output  
**必填:** ✅  

**渲染为：**
```
WFInput * [输出▼]  [node_2 (Photo) ▼]
          ↑类型切换  ↑下拉选择器
```

**下拉选项：**
- 选择输出...
- node_2 (Photo)
- node_3 (Converted Image)
- ...

## 🎯 关键改进

### 1. 自动发现参数
**旧版：** 只显示工作流JSON中已有的参数  
**新版：** 显示action定义中的**所有参数**（包括未使用的）

### 2. 必填标识
**旧版：** 无标识  
**新版：** 必填参数显示红色 `*`

### 3. 智能编辑器
**旧版：** 所有参数都用文本框  
**新版：** 
- 引用 → 下拉选择器
- 布尔 → 复选框
- 数字 → 数字输入框

### 4. 类型切换
**旧版：** 不支持  
**新版：** 小型下拉菜单，支持类型切换

## 💡 使用技巧

### 快速填写必填参数
1. 查看带 `*` 的参数
2. 确保它们都有值
3. 点击保存

### 引用其他输出
1. 找到要引用输出的参数（如WFInput）
2. 如果当前不是"输出"类型，点击类型切换器选择"输出"
3. 从下拉菜单选择要引用的action

### 设置运行时询问
1. 点击类型切换器
2. 选择"默认"
3. 从下拉菜单选择"询问"

---

**设计理念:** 在保持原有简洁样式的基础上，通过小型控件（如类型切换器、下拉选择器）增强编辑能力，而不增加视觉负担。

