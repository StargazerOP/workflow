# 属性渲染系统 - 快速参考

## 🎯 新增功能

### 1. 自动展示所有参数
现在打开节点详情时，会自动显示action定义中的**所有参数**，包括：
- 当前工作流中已有的参数
- action定义中支持但未使用的参数

### 2. 参数必填标识
- 必填参数显示红色 `*` 号
- 可选参数无标记

### 3. 类型切换器
如果参数支持多种类型，在参数名后会显示小型下拉菜单：
```
WFImageFormat [文本 ▼]
```

可选类型包括：
- 文本 - 固定文本值
- 整数/小数 - 数值
- 开关 - 布尔值
- 输出 - 引用其他action的输出
- 变量 - 引用变量
- 默认 - Ask/Clipboard等

### 4. 智能编辑器
根据参数类型自动显示合适的编辑器：
- **文本** → 文本输入框
- **数字** → 数字输入框
- **布尔** → 复选框
- **引用输出** → 下拉选择器（显示可用的输出）
- **引用变量** → 下拉选择器（显示可用的变量）
- **默认值** → 下拉选择器（询问/剪贴板等）

## 📋 样式说明

### 保持原有样式
- ✅ 使用 `row__field` 类名
- ✅ key-value 简洁布局
- ✅ 与现有CSS样式一致
- ✅ 不添加冗长的描述文本

### 增强部分
- ✨ 参数名后添加 `*` 标识必填
- ✨ 支持多种类型的小型下拉切换器
- ✨ 智能的值编辑器（下拉/输入框/复选框）

## 💡 使用示例

### photo_exif.json 工作流

**节点2: is.workflow.actions.image.convert (转换图像)**

详情面板显示：
```
WFImageFormat *              [文本 ▼]  [Match Input    ]
WFImageCompressionQuality    [小数 ▼]  [0.64          ]
WFImagePreserveMetadata      [开关 ▼]  [☑ 是          ]
WFInput *                    [输出 ▼]  [选择输出...    ]
```

### 参数操作

1. **编辑固定值**
   - 直接在输入框中输入新值

2. **切换为引用输出**
   - 点击类型切换器选择"输出"
   - 从下拉菜单选择要引用的输出

3. **切换为运行时询问**
   - 点击类型切换器选择"默认"
   - 从下拉菜单选择"询问"

## 🔧 技术细节

### 文件职责

| 文件 | 职责 |
|------|------|
| `action_126.json` | 存储126个action的完整定义 |
| `regular_format.json` | 定义属性的JSON格式规范 |
| `property_renderer_config.json` | 配置类型到UI组件的映射 |
| `property_renderer.js` | 实现属性渲染和编辑逻辑 |

### 数据流

```
加载工作流
  ↓
用户双击节点
  ↓
showNodeDetails()
  ↓
PropertyRenderer.renderEnhancedProperties()
  ↓
从 action_126.json 获取定义
  ↓
为每个参数创建 row__field
  ↓
显示在详情面板
  ↓
用户编辑值
  ↓
handleValueChange()
  ↓
更新 nodeMap 和 workflowData
```

### 关键函数

- `initPropertyRenderer()` - 初始化，加载配置文件
- `renderEnhancedProperties()` - 渲染属性列表
- `createSimplePropertyRow()` - 创建单个属性行
- `createCompactValueEditor()` - 创建值编辑器
- `handleValueChange()` - 处理值变更
- `handleTypeSwitch()` - 处理类型切换

## 📝 常见问题

### Q: 为什么有些参数没有显示？
A: UUID和_nodeId参数被自动过滤掉了，它们在元数据区域显示。

### Q: 如何知道哪些参数是必填的？
A: 必填参数在参数名后有红色 `*` 标记。

### Q: 类型切换器什么时候显示？
A: 只有当参数支持多种类型时才显示（如支持固定值、引用、默认值）。

### Q: 修改的值会立即保存吗？
A: 不会，需要点击"保存"按钮才会保存到文件。

### Q: 如果action定义不存在会怎样？
A: 会回退到原有的默认渲染方式，不影响使用。

## 🎨 界面示例

### 选择照片 (is.workflow.actions.selectphoto)
```
WFPhotoPickerTypes           [列表 ▼]  [                    ]
WFSelectMultiplePhotos *     [开关 ▼]  [☑ 是                ]
```

### 转换图像 (is.workflow.actions.image.convert)
```
WFImageFormat *              [文本 ▼]  [Match Input         ]
WFImageCompressionQuality    [小数 ▼]  [0.64               ]
WFImagePreserveMetadata      [开关 ▼]  [☐ 否                ]
WFInput *                    [输出 ▼]  [node_2 (Photo)     ]
```

### 共享 (is.workflow.actions.share)
```
WFInput *                    [输出 ▼]  [node_3 (Converted Image)]
```

---

**版本:** 1.0.0  
**最后更新:** 2025-10-15  
**状态:** ✅ 可用

