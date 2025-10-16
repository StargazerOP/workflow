# UI设计指南 - 详情面板属性渲染

## 🎨 设计原则

参考React代码的现代化设计，适配440px窄面板，保持层级结构和展开/收起功能。

### 核心理念
1. **简洁优雅** - 圆角、阴影、卡片式设计
2. **信息密度** - 紧凑但不拥挤
3. **交互友好** - 悬浮提示、视觉反馈
4. **响应式布局** - 适配窄面板

## 📐 布局规则

### 规则1: Key-Value 类型（一行布局）

**适用于：** 枚举值、简单类型

**布局：**
```
┌─────────────────────────────────────────────┐
│ WFSelectMultiplePhotos * [i]    [true ▼]   │
│ └─参数名 + 必填* + 说明i        └─下拉选择   │
└─────────────────────────────────────────────┘
```

**CSS类：** `.row`

**特点：**
- 两列grid布局：`grid-template-columns: 1fr 1.3fr`
- 参数名在左，值编辑器在右
- 说明icon在参数名后
- 整行有边框、圆角、阴影

---

### 规则2: Key-类型-Value 类型（堆叠布局）

**适用于：** 全是属性类型（cite_output, cite_var, default等）

**布局：**
```
┌──────────────────────────────────────────────┐
│ WFInput * [i]                                │ ← 第1行：参数名
├──────────────────────────────────────────────┤
│ [引用输出 ▼]  [node_2 (Photo) ▼]           │ ← 第2行：类型+值
│ └─类型选择     └─值编辑器                    │
└──────────────────────────────────────────────┘
```

**CSS类：** `.param-row-stacked`

**特点：**
- 垂直布局：`flex-direction: column`
- 参数名单独占一行
- 类型选择器和值编辑器在第二行，flex布局
- 说明icon在参数名右侧

## 🎯 样式详细说明

### 参数行卡片样式

**一行布局 (.row):**
```css
.row {
    padding: 8px 12px;
    border-radius: 12px;
    border: 1px solid #e5e7eb;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    margin-bottom: 8px;
    transition: all 0.15s ease;
}

.row:hover {
    border-color: #d1d5db;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06);
}
```

**堆叠布局 (.param-row-stacked):**
```css
.param-row-stacked {
    padding: 10px 12px;
    border-radius: 12px;
    border: 1px solid #e5e7eb;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
```

### 参数标签样式

```css
.row__label {
    font-size: 13px;
    font-weight: 500;
    color: #374151;
    display: flex;
    align-items: center;
    gap: 6px;
}
```

### 必填标记

```css
.required-marker {
    color: #ef4444;  /* 红色 */
    font-weight: bold;
}
```

**渲染为：** `WFInput *`

### 说明图标

```css
.param-info-icon {
    width: 16px;
    height: 16px;
    border-radius: 50%;  /* 圆形 */
    background: #e5e7eb;
    color: #6b7280;
    font-size: 10px;
    cursor: help;
}

.param-info-icon:hover {
    background: #3b82f6;  /* 蓝色 */
    color: white;
}
```

**效果：** 悬浮时从灰色变蓝色，显示tooltip

### 输入框样式

```css
.input {
    height: 32px;
    padding: 4px 10px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 13px;
}

.input:hover {
    border-color: #9ca3af;
}

.input:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}
```

**特点：**
- 圆角8px
- 悬浮时边框变深
- 聚焦时蓝色边框+光晕

### 类型选择器样式

```css
.type-selector {
    padding: 4px 10px;
    font-size: 12px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    background: #f9fafb;  /* 浅灰背景 */
    min-width: 100px;
}

.type-selector:hover {
    border-color: #3b82f6;
    background: #eff6ff;  /* 浅蓝背景 */
}
```

## 📋 实际效果

### 示例1: 枚举参数（一行布局）

**WFSelectMultiplePhotos**

```
┌────────────────────────────────────────────────┐
│ WFSelectMultiplePhotos * [i]     [true ▼]    │
│                                                │
│ 悬浮[i]显示：                                  │
│ "是否允许多选，布尔值，默认 false"              │
└────────────────────────────────────────────────┘
```

---

### 示例2: 属性类型参数（堆叠布局）

**WFInput**

```
┌────────────────────────────────────────────────┐
│ WFInput * [i]                                  │
├────────────────────────────────────────────────┤
│ [引用输出 ▼]  [node_2 (Photo) ▼]             │
│                                                │
│ 悬浮[i]显示：                                  │
│ "输入的图像，可以来自前一步输出、变量或..."    │
└────────────────────────────────────────────────┘
```

当用户切换类型为"默认值"时：
```
┌────────────────────────────────────────────────┐
│ WFInput * [i]                                  │
├────────────────────────────────────────────────┤
│ [默认值 ▼]     [询问 ▼]                       │
│                 ├─ 询问                        │
│                 ├─ 剪贴板                      │
│                 └─ 外部输入                    │
└────────────────────────────────────────────────┘
```

---

### 示例3: 多选枚举（一行布局 + 多选框）

**WFPhotoPickerTypes**

```
┌────────────────────────────────────────────────┐
│ WFPhotoPickerTypes [i]      [多选框 ▼]        │
│                              ☑ Images          │
│                              ☑ Live Photos     │
│                              ☐ Videos          │
└────────────────────────────────────────────────┘
```

## 🎨 颜色方案

### 主色调
- **蓝色：** #3b82f6 - 聚焦、悬浮、强调
- **红色：** #ef4444 - 必填标记、错误
- **灰色：** #374151, #6b7280, #9ca3af - 文本层级

### 背景色
- **卡片背景：** #ffffff
- **输入框背景：** #ffffff
- **类型选择器背景：** #f9fafb
- **悬浮背景：** #eff6ff

### 边框色
- **默认：** #e5e7eb
- **悬浮：** #d1d5db
- **聚焦：** #3b82f6

## 💡 交互效果

### 1. 参数行悬浮
```
默认：
  border: 1px solid #e5e7eb;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);

悬浮：
  border: 1px solid #d1d5db;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.06);
```

### 2. 说明icon悬浮
```
默认：
  background: #e5e7eb (灰色)
  
悬浮：
  background: #3b82f6 (蓝色)
  color: white
  显示tooltip
```

### 3. 输入框聚焦
```
默认：
  border: 1px solid #d1d5db;
  
聚焦：
  border: 1px solid #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);  ← 蓝色光晕
```

### 4. 类型选择器悬浮
```
默认：
  background: #f9fafb;
  
悬浮：
  background: #eff6ff (浅蓝)
  border-color: #3b82f6;
```

## 🔧 实现细节

### 层级结构保持
```html
<div class="group">                           ← 可展开/收起的组
  <button class="group-title">工具参数 [4项 ▼]</button>
  <div class="group-body">
    <div class="sibling-rail">              ← 左侧连接线
      
      <!-- 一行布局的参数 -->
      <div class="row">
        <div class="row__label">
          WFImageFormat
          <span class="required-marker">*</span>
          <span class="param-info-icon">i</span>
        </div>
        <div class="row__field">
          <select class="input">...</select>
        </div>
      </div>
      
      <!-- 堆叠布局的参数 -->
      <div class="param-row-stacked">
        <div class="param-row-header">
          <span>WFInput<span class="required-marker">*</span></span>
          <span class="param-info-icon">i</span>
        </div>
        <div class="param-row-controls">
          <select class="type-selector">引用输出</select>
          <select class="input">node_2 (Photo)</select>
        </div>
      </div>
      
    </div>
  </div>
</div>
```

### 参数说明tooltip
```html
<span class="param-info-icon" title="参数说明">
  i
  <div class="param-tooltip">
    压缩图像的质量，仅在 JPEG 格式时有效，范围 0~1，默认 0.75
  </div>
</span>
```

## 📊 完整示例

### photo_exif.json 节点2（转换图像）

```
工具参数 [4项 ▼]                           ← 可点击展开/收起
├─────────────────────────────────────────────
│
│ ┌───────────────────────────────────────────┐
│ │ WFImageFormat * [i]    [Match Input ▼]  │ ← 一行布局
│ └───────────────────────────────────────────┘
│
│ ┌───────────────────────────────────────────┐
│ │ WFImageCompressionQuality [i]  [0.64   ] │ ← 一行布局
│ └───────────────────────────────────────────┘
│
│ ┌───────────────────────────────────────────┐
│ │ WFImagePreserveMetadata [i]    [☐ false] │ ← 一行布局
│ └───────────────────────────────────────────┘
│
│ ┌───────────────────────────────────────────┐
│ │ WFInput * [i]                            │ ← 堆叠布局
│ ├───────────────────────────────────────────┤   第1行：参数名
│ │ [引用输出 ▼]  [node_2 (Photo) ▼]       │ ← 第2行：类型+值
│ └───────────────────────────────────────────┘
│
└─────────────────────────────────────────────
```

## 🎨 视觉特征

### 卡片化设计
每个参数行都是一个独立的卡片：
- ✅ 12px圆角
- ✅ 1px浅灰边框
- ✅ 轻微阴影
- ✅ 悬浮时阴影加深

### 说明图标
- ✅ 圆形小图标（16x16px）
- ✅ 默认灰色背景
- ✅ 悬浮时变蓝色
- ✅ 显示tooltip提示

### 输入控件
- ✅ 8px圆角
- ✅ 聚焦时蓝色边框+光晕
- ✅ 悬浮时边框变深
- ✅ 统一的32px高度

### 类型选择器
- ✅ 浅灰背景
- ✅ 悬浮时变浅蓝
- ✅ 最小宽度100px
- ✅ 8px圆角

## 🔍 对比

### 旧版样式
```
工具参数
  WFImageFormat              Match Input
  WFImageCompressionQuality  0.64
  WFImagePreserveMetadata    false
```
- 简单文本
- 无视觉层次
- 无说明提示

### 新版样式
```
工具参数 [4项 ▼]
  ┌─────────────────────────────────┐
  │ WFImageFormat * [i]  [Match ▼] │  ← 卡片式
  └─────────────────────────────────┘
  ┌─────────────────────────────────┐
  │ WFImageCompressionQuality [i]   │
  │ [0.64                        ]  │
  └─────────────────────────────────┘
  ┌─────────────────────────────────┐
  │ WFInput * [i]                   │  ← 堆叠布局
  ├─────────────────────────────────┤
  │ [引用输出▼] [node_2 (Photo)▼]  │
  └─────────────────────────────────┘
```
- 卡片设计
- 清晰层次
- 交互提示

## 📝 使用说明

### 查看参数说明
1. 找到参数名后的 `[i]` 图标
2. 鼠标悬浮在图标上
3. 自动显示详细说明

### 识别必填参数
- 参数名后有红色 `*` 的都是必填参数

### 编辑枚举值
- 点击下拉框直接选择
- 支持单选和多选（按住Ctrl多选）

### 编辑属性类型参数
1. 先选择类型（引用输出/引用变量/默认值）
2. 根据类型选择具体的值
3. 类型切换时右侧编辑器自动更新

## 🎯 关键改进

| 特性 | 旧版 | 新版 |
|------|------|------|
| 样式 | 简单文本 | 卡片式设计 |
| 说明 | 无 | 悬浮icon显示 |
| 必填标识 | 无 | 红色 * |
| 边框 | 无 | 圆角边框 |
| 阴影 | 无 | 轻微阴影 |
| 悬浮反馈 | 无 | 边框+阴影加深 |
| 类型切换 | 不支持 | 支持 |
| 布局 | 单一布局 | 智能布局 |

## 🚀 测试

刷新浏览器后观察：
1. ✅ 每个参数有卡片边框和阴影
2. ✅ 参数名后有 [i] 图标（悬浮显示说明）
3. ✅ 必填参数有红色 *
4. ✅ 有类型选择的参数使用堆叠布局
5. ✅ 保持原有的层级展开/收起

---

**设计灵感：** React shadcn/ui  
**实现方式：** 原生CSS + JavaScript  
**兼容性：** 完全向后兼容

