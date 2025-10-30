# 多选框实现总结

## 🎯 核心问题与解决方案

### 问题
`renderParams`函数会自动将数组值展开为多个子行：
```
WFPhotoPickerTypes: ["Images", "Live Photos", "Videos"]
↓
WFPhotoPickerTypes[0]: "Images"
WFPhotoPickerTypes[1]: "Live Photos"  
WFPhotoPickerTypes[2]: "Videos"
```

这导致：
1. 找不到`WFPhotoPickerTypes`对应的row
2. 只能看到`WFPhotoPickerTypes[0]`等子行
3. 关闭再打开详情面板后，多选框消失

### 解决方案

#### 1. 收集数组参数（`enhanceEditors`）
```javascript
// 第一步：扫描所有row，找到数组子项
const arrayParams = new Map(); // paramName -> [values]
const arrayRows = new Map();   // paramName -> [row elements]

allRows.forEach(row => {
    const labelText = label.textContent.trim();
    // 匹配 "WFPhotoPickerTypes[0]" 格式
    const arrayMatch = labelText.match(/^(.+?)\[(\d+)\]$/);
    if (arrayMatch) {
        const paramName = arrayMatch[1];
        const index = parseInt(arrayMatch[2]);
        
        // 收集值
        arrayParams.get(paramName)[index] = value;
        arrayRows.get(paramName).push(row);
        
        // 隐藏子行
        row.style.display = 'none';
    }
});
```

#### 2. 创建新row（如果需要）
```javascript
// 如果没找到原始row，但有数组子行，创建新row
if (!targetRow && arrayRows.has(paramName)) {
    const firstArrayRow = arrayRows.get(paramName)[0];
    targetRow = createNewParamRow(container, paramName, firstArrayRow);
    // 添加input作为占位符
}
```

#### 3. 识别多选参数
```javascript
// 在action_126.json中，多选参数定义为：
// ["Images", "Live Photos", "Videos", "raw_list"]
// 其中"raw_list"表示这是一个列表类型

if (possibleTypes.includes('raw_list')) {
    const options = possibleTypes.filter(t => t !== 'raw_list');
    const selectedValues = Array.isArray(currentValue) ? currentValue : [];
    
    const multiSelect = createMultiSelect(nodeId, paramName, selectedValues, options, paramPath);
    input.parentNode.replaceChild(multiSelect, input);
}
```

## 📦 多选框组件（ElementPlus风格）

### 结构
```
multi-select-container
├── multi-select-display (显示区域)
│   ├── multi-select-tag (已选标签)
│   │   └── × (删除按钮)
│   └── multi-select-arrow (▼箭头)
└── multi-select-dropdown (下拉选项)
    └── multi-select-option (选项 + checkbox)
```

### 功能
- ✅ 显示已选项为标签（tags）
- ✅ 点击标签上的 ×  删除选项
- ✅ 点击显示区域展开/收起下拉
- ✅ 下拉选项带checkbox
- ✅ 点击选项切换选中状态
- ✅ 点击外部自动关闭下拉
- ✅ 数据变化自动更新workflow

### 样式特点
```css
.multi-select-display {
    min-height: 32px;              /* 与input同高 */
    padding: 4px 28px 4px 8px;     /* 右侧留空给箭头 */
    border: 1px solid #cbd5e1;     /* 与input同边框 */
    display: flex;
    flex-wrap: wrap;                /* 标签自动换行 */
    gap: 4px;
}

.multi-select-tag {
    padding: 2px 8px;
    background: #e0e7ff;            /* 蓝紫色背景 */
    color: #3730a3;
    border-radius: 4px;
}

.multi-select-dropdown {
    position: absolute;
    top: calc(100% + 4px);          /* 紧贴下方 */
    z-index: 1000;                  /* 确保在最上层 */
    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}
```

## 🔄 数据流

### 读取流程
```
workflow JSON
    ↓
renderParams 展开为数组子行
    ↓
enhanceEditors 收集子行值
    ↓
createMultiSelect 显示多选框
```

### 更新流程
```
用户选择/取消选项
    ↓
handleValueChange
    ↓
updateNodeWithoutRedraw
    ↓
workflow JSON 更新为数组
```

## 🧪 测试用例

### 测试参数：`WFPhotoPickerTypes`
**action_126.json定义：**
```json
{
  "WFPhotoPickerTypes": [
    ["Images", "Live Photos", "Videos", "raw_list"],
    "optional",
    "选择照片类型"
  ]
}
```

**workflow JSON：**
```json
{
  "WFPhotoPickerTypes": ["Images", "Live Photos"]
}
```

**预期效果：**
1. ✅ 显示多选框，而非数组子项
2. ✅ 显示两个蓝色标签：`Images` 和 `Live Photos`
3. ✅ 点击可展开下拉，看到3个选项（带checkbox）
4. ✅ `Images` 和 `Live Photos` 已勾选
5. ✅ 点击 `Videos` 添加选项
6. ✅ 点击标签上的 × 删除选项
7. ✅ 关闭详情面板再打开，多选框仍正常显示

## 📝 关键函数

### 1. `enhanceEditors`
- 收集数组参数
- 隐藏数组子行
- 创建新row（如需要）
- 调用对应的编辑器创建函数

### 2. `createMultiSelect`
- 创建ElementPlus风格的多选组件
- 管理选中状态
- 处理用户交互
- 更新数据

### 3. `createNewParamRow`
- 在数组子行之前创建新row
- 设置正确的DOM结构
- 返回新创建的row元素

### 4. `replaceWithEnumSelector`
- 识别参数类型
- 布尔 → toggle开关
- 包含raw_list → 多选框
- 其他 → 单选下拉

## 🎊 完成状态

- ✅ 实现ElementPlus风格多选框
- ✅ 正确处理数组参数展开问题
- ✅ 支持关闭再打开详情面板
- ✅ 标签样式美观
- ✅ 下拉交互流畅
- ✅ 数据正确更新

## 🔜 后续优化（可选）

1. 添加搜索功能（选项多时）
2. 支持全选/清空按钮
3. 限制最多选择数量
4. 支持自定义标签颜色
5. 添加键盘导航（上下键）

