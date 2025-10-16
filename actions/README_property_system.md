# 属性封装与渲染系统

## 📋 概述

本系统为工作流编辑器提供了智能的属性展示和编辑功能。当用户在详情面板中查看节点时，系统会：

1. 自动从 `action_126.json` 加载该action的完整定义
2. 根据定义渲染所有可配置的属性
3. 支持多种属性类型的切换和编辑
4. 提供友好的用户界面和清晰的文档说明

## 🎯 核心功能

### 1. 自动加载Action定义
- 当用户打开节点详情面板时，系统自动识别action ID
- 从 `actions/action_126.json` 加载该action的完整定义
- 显示action的文档说明、所有参数及其要求

### 2. 智能属性渲染
- 根据参数定义自动选择合适的UI组件
- 支持多种数据类型：文本、数字、布尔、引用、默认值等
- 显示参数的详细说明和是否必需的标识

### 3. 属性类型切换
- 如果参数支持多种类型，显示类型切换器
- 用户可以在不同类型之间切换（如：固定值 ⇄ 引用变量 ⇄ 运行时询问）
- 切换类型时自动更换对应的编辑器

### 4. 通用设计
- 适用于所有工作流，不限于特定示例
- 基于配置驱动，易于维护和扩展
- 与现有前端代码无缝集成

## 📁 文件结构

```
actions/
├── action_126.json                    # Action定义库（126个actions）
├── regular_format.json                # 属性格式规范
├── property_renderer_config.json      # 渲染器配置
└── README_property_system.md          # 本文档

static/js/
└── property_renderer.js               # 属性渲染器实现
```

## 🔧 使用方法

### 对于用户
1. 在工作流编辑器中双击节点或点击"详情"按钮
2. 详情面板自动显示该节点的所有属性
3. 每个属性显示：
   - 参数名称（必需参数标 *）
   - 参数描述
   - 类型切换器（如果支持多种类型）
   - 值编辑器
4. 修改属性值后，点击"保存"按钮

### 对于开发者

#### 1. 初始化
系统在页面加载时自动初始化：
```javascript
// 在 initializeEditor() 中
await window.PropertyRenderer.init();
```

#### 2. 渲染属性
在 `showNodeDetails()` 函数中自动调用：
```javascript
window.PropertyRenderer.renderEnhancedProperties(nodeId, node, paramsElement);
```

#### 3. 处理值变更
当用户修改属性值时，自动调用：
```javascript
updateNodeWithoutRedraw(nodeId, paramName, newValue);
```

## 📊 支持的属性类型

### 基础类型
- **raw_text** - 文本输入框
- **raw_int** - 整数输入框
- **raw_float** - 小数输入框（支持滑块）
- **raw_bool** - 复选框/开关
- **raw_list** - 列表编辑器

### 引用类型
- **cite_output** - 引用其他action的输出（下拉选择）
- **cite_var** - 引用变量（下拉选择）
- **cite_output_as_str** - 输出引用（字符串形式）
- **cite_var_as_str** - 变量引用（字符串形式）

### 特殊类型
- **cite_var_and_output_in_str** - 混合引用（在字符串中插入多个引用）
- **default** - 默认值选择（Ask/Clipboard/Extension等）

## 🎨 UI示例

```
┌─────────────────────────────────────────┐
│ 参数名称 *                              │
│ WFImageCompressionQuality               │
│ 压缩图像的质量，范围 0~1，默认 0.75     │
│                                         │
│ 类型: [📝 固定数值 ▼]                  │
│ ━━━━━━●━━━━━━━━━                       │
│ 0      0.64       1                    │
└─────────────────────────────────────────┘
```

## 🔍 工作流程

### 1. 加载工作流
```
用户选择工作流
    ↓
loadWorkflowByName()
    ↓
加载 JSON 数据
    ↓
buildNodeMap() - 构建节点映射
    ↓
绘制工作流
```

### 2. 显示详情
```
用户双击节点
    ↓
showNodeDetails(nodeId)
    ↓
尝试使用 PropertyRenderer 渲染
    ↓
成功？
  ├─ 是 → 显示增强属性视图
  └─ 否 → 使用默认渲染
```

### 3. 属性渲染流程
```
PropertyRenderer.renderEnhancedProperties()
    ↓
获取 action ID
    ↓
从 action_126.json 加载定义
    ↓
遍历所有参数
    ↓
为每个参数创建：
  ├─ 标签和描述
  ├─ 类型切换器（如果支持多种类型）
  └─ 值编辑器
    ↓
添加到详情面板
```

### 4. 值变更流程
```
用户修改属性值
    ↓
触发 change 事件
    ↓
handleValueChange()
    ↓
updateNodeWithoutRedraw()
    ↓
更新 nodeMap 中的数据
    ↓
标记为需要保存
```

## 🚀 示例：photo_exif.json

以"移除照片EXIF信息"工作流为例，该工作流包含3个actions：

### 1. is.workflow.actions.selectphoto
**属性：**
- WFPhotoPickerTypes: 媒体类型（可选）
- WFSelectMultiplePhotos: 允许多选（开关）

### 2. is.workflow.actions.image.convert
**属性：**
- WFImageFormat: 图像格式（下拉，支持多种类型）
- WFImageCompressionQuality: 压缩质量（滑块，0-1）
- WFImagePreserveMetadata: 保留元数据（开关）
- WFInput: 输入图像（引用上一步输出）

### 3. is.workflow.actions.share
**属性：**
- WFInput: 分享内容（引用上一步输出）

系统会自动为每个属性：
1. 显示中文名称和描述
2. 提供合适的编辑器
3. 支持类型切换
4. 处理值的保存

## 🛠️ 扩展指南

### 添加新的属性类型

1. 在 `property_renderer_config.json` 中添加映射：
```json
{
  "format_to_widget_mapping": {
    "new_type": {
      "widget_type": "custom-editor",
      "type": "custom"
    }
  }
}
```

2. 在 `property_renderer.js` 中添加编辑器：
```javascript
case 'new_type':
    editor = createCustomEditor(nodeId, paramName, currentValue);
    break;
```

3. 实现 `createCustomEditor()` 函数

### 修改现有组件样式

在 `property_renderer.js` 的对应创建函数中修改 `style.cssText`

## ⚠️ 注意事项

1. **配置文件路径**
   - 确保 `actions/` 文件夹下的JSON文件可被前端访问
   - Flask需要配置静态文件路由

2. **兼容性**
   - 系统设计为向后兼容，如果加载失败会回退到默认渲染
   - 所有增强功能都是可选的

3. **性能**
   - 配置文件在初始化时一次性加载并缓存
   - 不会影响现有工作流的加载和保存性能

4. **数据一致性**
   - 属性值的格式必须与 `regular_format.json` 定义一致
   - 保存时会自动转换为正确的JSON结构

## 📝 待改进

- [ ] 添加更多复杂类型的编辑器（dict_item, filter_dict等）
- [ ] 支持 Aggrandizements（日期格式化、属性选择等）
- [ ] 添加属性验证和错误提示
- [ ] 支持属性搜索和筛选
- [ ] 添加撤销/重做功能

## 🤝 贡献

如需添加新功能或修复bug，请：
1. 修改对应的配置文件或JS文件
2. 测试所有相关工作流
3. 更新本文档

## 📞 技术支持

如遇问题，请检查浏览器控制台的日志信息：
- `[PropertyRenderer]` - 属性渲染器相关日志
- `[WorkflowEditor]` - 工作流编辑器日志

---

**版本:** 1.0.0  
**最后更新:** 2025-10-15

