# 智能属性渲染器 - 使用指南

## 🎯 核心功能

系统会根据action定义中的参数类型，自动渲染对应的编辑器：

### 1. 枚举值 → 下拉选择框
**示例：** `WFSelectMultiplePhotos`
- **定义：** `[true, false]`
- **渲染为：** 下拉选择框
```
WFSelectMultiplePhotos *  [true ▼]
                            ├─ true
                            └─ false
```

### 2. 多选枚举 → 多选框
**示例：** `WFPhotoPickerTypes`
- **定义：** `["Images", "Live Photos", "Videos", "raw_list"]`
- **渲染为：** 多选框
```
WFPhotoPickerTypes  [多选框 ▼]
                     ├─ ☑ Images
                     ├─ ☑ Live Photos
                     └─ ☐ Videos
```

### 3. 属性类型 → 类型选择器 + 编辑器
**示例：** `WFInput`
- **定义：** `["cite_output", "cite_var", "default"]`
- **渲染为：** 类型下拉 + 对应编辑器
```
WFInput *  [引用输出 ▼]  [node_2 (Photo) ▼]
            ├─ 引用输出  →  选择输出下拉
            ├─ 引用变量  →  选择变量下拉
            └─ 默认值    →  选择默认值下拉
```

## 📋 支持的参数类型

### 类型1: 基础枚举值

**特征：** 定义中的值不是属性格式类型

**示例：**
```json
"WFSelectMultiplePhotos": [
    [true, false],           // 这些是枚举值，不是属性类型
    "optional",
    "是否允许多选"
]
```

**渲染为：** 单选下拉框
```
WFSelectMultiplePhotos  [true ▼]
                         ├─ true
                         └─ false
```

---

### 类型2: 多选枚举值

**特征：** 定义中包含 `raw_list` 和其他枚举值

**示例：**
```json
"WFPhotoPickerTypes": [
    ["Images", "Live Photos", "Videos", "raw_list"],
    "optional",
    "可选的媒体类型"
]
```

**渲染为：** 多选框（可选多个）
```
WFPhotoPickerTypes  [多选框]
                     ☑ Images
                     ☑ Live Photos
                     ☐ Videos
```

**保存值：** `["Images", "Live Photos"]`

---

### 类型3: 纯属性类型

**特征：** 定义中的所有值都是属性格式类型

**示例：**
```json
"WFInput": [
    ["cite_output", "cite_var", "default"],  // 全是属性类型
    "required",
    "输入的图像"
]
```

**渲染为：** 类型选择器 + 值编辑器
```
WFInput *  [引用输出 ▼]  [node_2 (Photo) ▼]
            └─ 类型选择    └─ 值选择器
```

**类型选择改变时：**
- 选择"引用输出" → 显示输出下拉（node_2, node_3...）
- 选择"引用变量" → 显示变量下拉（已定义的变量）
- 选择"默认值" → 显示默认值下拉（询问/剪贴板/外部输入）

---

### 类型4: 混合类型

**特征：** 既有枚举值又有属性类型

**示例：**
```json
"WFImageFormat": [
    ["JPEG", "PNG", "HEIF", "Match Input", "default"],
    "required",
    "目标图像格式"
]
```

**渲染为：** 枚举下拉（忽略属性类型关键字）
```
WFImageFormat *  [Match Input ▼]
                  ├─ JPEG
                  ├─ PNG
                  ├─ HEIF
                  └─ Match Input
```

## 🎨 界面效果

### photo_exif.json 工作流

#### 节点1: 选择照片
```
工具参数                    [2项 ▼]  ← 可点击展开/收起
  ├ WFPhotoPickerTypes     [多选框]
  │                         ☑ Images
  │                         ☑ Live Photos
  │                         ☐ Videos
  └ WFSelectMultiplePhotos * [true ▼]
                              ├─ true
                              └─ false
```

#### 节点2: 转换图像
```
工具参数                    [4项 ▼]
  ├ WFImageFormat *          [Match Input ▼]
  │                           ├─ JPEG
  │                           ├─ PNG
  │                           ├─ HEIF
  │                           └─ Match Input
  ├ WFImageCompressionQuality  [0.64        ]
  ├ WFImagePreserveMetadata    [☐ false     ]
  └ WFInput *                [引用输出 ▼] [node_2 (Photo) ▼]
                              ├─ 引用输出   ├─ 选择输出...
                              ├─ 引用变量   ├─ node_2 (Photo)
                              └─ 默认值     └─ ...
```

#### 节点3: 共享
```
工具参数                    [1项 ▼]
  └ WFInput *                [引用输出 ▼] [node_3 (Converted Image) ▼]
```

## 🔧 实现原理

### 1. 判断参数类型

```javascript
function isPropertyFormatType(type) {
    // 检查是否是属性格式类型
    return ['cite_output', 'cite_var', 'default', 'raw_text', ...].includes(type);
}
```

### 2. 智能渲染

```javascript
// 获取参数定义
const possibleTypes = paramDef[0]; // 如 [true, false] 或 ["cite_output", "cite_var"]

// 判断类型
if (possibleTypes.every(t => isPropertyFormatType(t))) {
    // 全是属性类型 → 类型选择器
    replaceWithTypeSelector(...);
} else {
    // 有枚举值 → 枚举选择器
    replaceWithEnumSelector(...);
}
```

### 3. 类型选择器工作流程

```
用户选择类型 "引用输出"
    ↓
清空值编辑器容器
    ↓
根据类型创建对应编辑器
    ↓
createOutputSelector() - 创建输出下拉
    ↓
用户选择输出
    ↓
生成引用结构：
{
  WFInput: {
    Value: {
      OutputUUID: "...",
      OutputName: "Photo",
      Type: "ActionOutput"
    },
    WFSerializationType: "WFTextTokenAttachment"
  }
}
    ↓
更新节点数据
```

## 💡 使用示例

### 示例1: 编辑布尔参数
```
1. 找到 WFSelectMultiplePhotos
2. 点击下拉框
3. 选择 false
4. 参数值更新为 false
```

### 示例2: 编辑多选参数
```
1. 找到 WFPhotoPickerTypes
2. 按住Ctrl点击多个选项
3. 选择 Images 和 Videos
4. 参数值更新为 ["Images", "Videos"]
```

### 示例3: 设置输出引用
```
1. 找到 WFInput
2. 类型选择器已经是"引用输出"
3. 点击右侧的输出下拉
4. 选择 "node_2 (Photo)"
5. 参数值更新为引用结构
```

### 示例4: 改为运行时询问
```
1. 找到 WFInput
2. 点击类型选择器
3. 选择"默认值"
4. 右侧编辑器自动切换为默认值下拉
5. 选择"询问"
6. 参数值更新为Ask结构
```

## 🎓 属性类型说明

### 属性格式类型
这些类型在 `regular_format.json` 中有定义，代表特殊的JSON结构：

- `cite_output` - 引用动作输出
- `cite_var` - 引用变量
- `cite_output_as_str` - 字符串形式的输出引用
- `cite_var_as_str` - 字符串形式的变量引用
- `default` - 默认值（Ask/Clipboard等）
- `raw_text`, `raw_int`, `raw_float` - 基础类型
- `raw_list` - 列表类型
- `dict_item` - 字典
- `filter_dict` - 筛选条件

### 枚举值
普通的可选值，不是属性类型：

- `true`, `false` - 布尔枚举
- `"JPEG"`, `"PNG"` - 字符串枚举
- `"Images"`, `"Live Photos"` - 字符串枚举
- `0`, `1`, `2` - 数字枚举

## ⚠️ 注意事项

1. **保持层级结构** - 所有渲染都保持原有的层级和展开/收起
2. **保存数据** - 修改后记得点击"保存"按钮
3. **必填参数** - 带 `*` 的参数必须填写
4. **类型切换** - 切换类型会清空当前值，需要重新选择

## 🐛 调试

如果遇到问题，查看控制台日志：
```javascript
[PropertyRenderer] 渲染action: is.workflow.actions.selectphoto
[PropertyRenderer] 添加了 0 个缺失参数
[PropertyRenderer] 值变更: WFSelectMultiplePhotos = false
```

---

**版本:** 2.0.0  
**最后更新:** 2025-10-15  
**状态:** ✅ 智能渲染

