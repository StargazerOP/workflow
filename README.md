# 工作流可视化编辑器

一个基于 Web 的智能工作流可视化编辑平台，集成了 AI 助手、语义搜索、属性渲染等功能，支持 Apple Shortcuts（快捷指令）格式的导入/导出与编辑。

---

## 📖 项目简介

工作流可视化编辑器是一个使用 Flask + D3.js 开发的 Web 应用程序，旨在帮助用户以可视化方式设计、编辑和管理复杂的工作流程。项目已从最初的简单可视化编辑器，演进为一个集成了 **AI 驱动工作流生成**、**语义模板匹配**、**智能属性渲染**、**双格式互转** 等高级功能的综合平台。

### 核心能力

| 能力 | 说明 |
|------|------|
| **可视化编辑** | D3.js 图形渲染，支持拖拽、缩放、平移，节点类型丰富 |
| **双格式支持** | Apple Shortcuts (.shortcut) ↔ 内部图格式 双向自动转换 |
| **属性渲染** | 127 个 Action 完整定义，15+ 种参数类型的智能编辑器 |
| **AI 助手** | 工具推荐、工作流解释、自动生成工作流（四步生成法） |
| **语义搜索** | BGE-M3 向量模型驱动，支持模板语义匹配 |
| **功能块分组** | AI 自动将节点分组为逻辑功能块 |
| **Debug Console** | 基于 `shortcut_runtime` 的节点级执行、代码映射、错误定位与执行结果查看 |

---

## ✨ 功能特点

### 1. 可视化编辑

- **丰富的节点类型**：开始/结束节点、任务节点、条件判断、循环、并行处理
- **直观的可视化界面**：节点和连接线采用不同颜色和样式，易于区分
- **交互式编辑**：拖拽定位、编辑名称和参数、添加/删除节点和连接
- **画布操作**：鼠标滚轮缩放、按住拖拽平移
- **工具箱**：左侧工具箱提供常用组件，可拖拽到画布创建新节点
- **自动布局**：智能排列节点位置，避免重叠
- **连接编辑器**：支持编辑节点之间的连接关系和条件
- **历史管理**：支持撤销/重做操作
- **功能块视图**：AI 自动将节点分组为逻辑功能块，可折叠展开

### 2. 智能属性渲染系统

当选中节点时，详情面板根据 Action 定义自动渲染对应的编辑器：

| 参数类型 | UI 组件 | 说明 |
|---------|---------|------|
| `raw_text` / `raw_int` / `raw_float` | 文本/数字输入框 | 直接输入 |
| `raw_bool` / `[true, false]` | Toggle 开关 | 点击切换 |
| 枚举值（固定值列表） | 下拉选择框 | 单选 |
| `raw_list` | ElementPlus 风格多选框 | 多选标签 |
| `cite_output` | 输出引用选择器 | 选择前序节点输出 |
| `cite_var` | 变量引用选择器 | 选择工作流变量 |
| `default` | 默认值选择器 | 当前日期、剪贴板、询问等 |
| 多类型参数 | 类型切换器 + 对应编辑器 | 动态切换编辑器 |

**UI 特性**：
- 两行垂直布局（参数名 + 值）
- 层级缩进和竖线显示
- 必填标记 `*`
- 说明图标 `[i]`（hover 显示 tooltip）
- 输出变量友好名称显示（`default_output_name` 支持）

### 3. AI 助手模块

集成三大核心功能和一个附加功能：

#### 3.1 工具推荐（Tool Suggestion）
根据用户需求描述，从 127 个工具库中推荐最相关的 3-5 个工具。

```
输入：用户需求描述（如"我想保存图片"）
输出：推荐的工具列表，包含工具ID、中文名称、功能描述
```

#### 3.2 解释说明（Explain）
基于用户选中的节点，智能回答解释性问题或提供修改建议。

- **解释模式**：解释节点在工作流中的功能、目的和数据流
- **修改模式**：诊断问题、给出修改建议、推荐替代工具

#### 3.3 工作流生成（Generate）
四步生成法，从零构建完整工作流：

1. **Step 1 - 模板检测**：语义搜索匹配已有模板，有则直接复用
2. **Step 2 - 工具筛选**：筛选相关工具供 LLM 选择
3. **Step 3 - LLM 规划**：生成工作流步骤计划（含控制流语法）
4. **Step 4 - 元数据补齐**：自动填充 Shortcuts 格式元数据

#### 3.4 下一步预测（Next Step Prediction）
基于当前工作流最后一个节点，预测最可能使用的 3 个下一步工具。

### 4. 语义搜索与模板匹配

基于 BGE-M3 模型的语义搜索引擎：

- 预计算 2474 条 Shortcut 的 name/desc 向量
- 加权融合相似度（name 60% + desc 40%）
- 自动匹配最相似的工作流模板
- 回退方案：文件名关键词匹配

### 5. AI 功能块分组

AI 自动将工作流节点分组成逻辑功能块：
- 严格保证每个节点只出现一次
- 自动覆盖所有节点
- 按执行顺序分组，不交叉不跳跃
- 控制流节点与其内部节点归入同一功能块
- 生成短标题（≤15字）和详细说明

### 6. Mock Execution Debug Console

面向 Apple Shortcuts 的可视化调试闭环：

- **三种运行模式**：`Run Node`（仅当前节点）、`Run To Here`（从开始到当前节点）、`Run All`（完整运行）。
- **显式执行**：点击“工作流节点”只负责选中、高亮和代码跳转；只有点击右上角运行按钮才会执行。
- **执行结果面板**：运行后自动展开“执行结果”，展示节点状态、输入、输出、变量表、phone state change 和错误。
- **错误前置**：失败节点会在执行结果顶部显示 `Run Error`、错误原因和修正建议。
- **Shortcut 输入提示**：运行范围包含 `ExtensionInput` 时，会推断输入类型（URL、图片路径、文件路径、JSON、列表、日期、联系人、位置或文本）并提示用户填写 mock 输入。
- **真实代码映射**：中间代码区优先使用 `shortcuts2python` 生成的 Python-like 代码，并通过 source map 保持“一节点一代码块”高亮和滚动定位。
- **变量名对齐**：代码展示和执行 trace 尽量使用 `shortcuts2python` 的可读变量名，如 `contents_of_url`，而不是 `step_x_output`。

---

## 🏗️ 架构设计

### 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                    前端 (Browser)                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐  │
│  │ D3.js    │ │ Property │ │ AI Chat  │ │ Function  │  │
│  │ 图形渲染  │ │ Renderer │ │ 交互面板  │ │ Blocks    │  │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┘  │
│                         │                                │
│              HTTP / SSE (流式响应)                        │
└─────────────────────────┼──────────────────────────────┘
                          │
┌─────────────────────────┼──────────────────────────────┐
│                后端 (Flask + Python)                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐  │
│  │ 格式转换  │ │ AI 助手  │ │ 语义搜索  │ │ API 路由  │  │
│  │ shortcut │ │ 核心模块  │ │ BGE-M3   │ │ 端点      │  │
│  │ ↔ graph  │ │          │ │          │ │           │  │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┘  │
│                         │                                │
│              OpenAI 兼容 API (DashScope)                 │
│              BGE-M3 向量模型 (本地)                       │
└─────────────────────────────────────────────────────────┘
```

### 文件结构

```
workflow/
├── app.py                          # Flask 应用入口（路由、格式转换、Debug API）
│   ├── 格式转换逻辑                  # shortcut ↔ 内部图格式双向转换
│   ├── 语义搜索器 LiteSearcher      # BGE-M3 向量搜索
│   ├── AI 分析路由                  # /ai_analysis, /ai_group_workflow 等
│   ├── 工作流 CRUD                  # 加载、保存、上传、导出
│   └── Debug API                    # /api/debug/run, /api/debug/code
│
├── shortcut_runtime/                # Shortcuts 模拟执行与转译运行时
│   ├── execution.py                 # Debug trace、三种运行模式、输入/引用解析
│   ├── action_registry.py           # action handler 加载、参数适配、结果归一化
│   ├── shortcuts2func/              # 单个 Shortcut action 的 Python handler
│   ├── shortcuts2python/            # 完整 Shortcut -> Python-like code 转译
│   ├── grounding/                   # 控制流 / 数据流 grounding 检查与修复工具
│   └── metadata/action_127.json     # runtime 使用的本地 action schema
│
├── ai_assistant/                   # AI 助手模块
│   ├── __init__.py                 # 模块入口，导出 AIAssistant + AIConfig
│   ├── __main__.py                 # 命令行独立运行入口
│   ├── config.py                   # 配置类（API key、模型、阈值等）
│   ├── core.py                     # 核心功能（四步生成法）
│   ├── prompts.py                  # 提示词构建器
│   ├── tool_filter.py              # 工具过滤器
│   └── README.md
│
├── actions/                        # Action 定义与配置
│   ├── action_127.json             # 127 个 Action 完整定义（参数、类型、说明）
│   ├── regular_format.json         # 属性格式规范（引用/默认值结构）
│   ├── property_renderer_config.json # 渲染器配置
│   ├── 5_shortcuts_*.json          # 2474 条 Shortcut 历史数据（语义搜索语料）
│   ├── SMART_RENDERER_GUIDE.md     # 智能渲染策略文档
│   ├── QUICK_REFERENCE.md          # 快速参考
│   ├── UI_DESIGN_GUIDE.md          # UI 设计指南
│   └── STYLE_COMPARISON.md         # 样式对比
│
├── static/                         # 前端静态资源
│   ├── js/
│   │   ├── workflow_new.js         # 主工作流逻辑（D3.js 渲染、交互）
│   │   ├── workflow_renderer.js    # 图形渲染器
│   │   ├── workflow_layout.js      # 自动布局算法
│   │   ├── workflow_events.js      # 事件处理（拖拽、点击、连接）
│   │   ├── workflow_data.js        # 数据管理（节点、连接 CRUD）
│   │   ├── workflow_utils.js       # 工具函数
│   │   ├── connection_editor.js    # 连接编辑器
│   │   ├── toolbox.js              # 左侧工具箱
│   │   ├── property_renderer.js    # 智能属性渲染器
│   │   ├── function_blocks.js      # 功能块视图
│   │   ├── ai_chat.js              # AI 对话面板
│   │   ├── ai_agent.js             # AI 代理集成
│   │   ├── debug_panel.js           # Mock Execution Debug Console
│   │   ├── sidebar_chat.js         # 侧边栏聊天
│   │   ├── history_manager.js      # 撤销/重做管理
│   │   └── font-optimization-patch.js # 字体优化
│   ├── css/
│   │   ├── style.css               # 主样式
│   │   ├── sidebar_chat.css        # 侧边栏样式
│   │   └── font-optimization.css   # 字体优化
│   └── favicon.svg
│
├── templates/
│   └── index.html                  # 主页面模板
│
├── api_desc/                       # API 文档生成工具
│   ├── 1_generate_unified_api_doc.py
│   ├── 2_classify_apis.py
│   ├── 3_create_api_search_tool.py
│   └── README.md
│
├── workflows/                      # 工作流模板
│   └── default_workflow.json
│
├── demo/
│   └── examples_for_demo.json     # 演示示例
│
├── results/                        # 生成结果输出目录
│
├── descs/                          # 描述数据目录
│
├── name_vecs_2474.pkl              # 名称向量缓存（BGE-M3）
├── desc_vecs_2474.pkl              # 描述向量缓存（BGE-M3）
├── last_workflow.txt               # 记录最后保存的工作流文件
│
├── 工作流数据文件（根目录）:
│   ├── workflow_custom.json        # 用户自定义工作流
│   ├── workflow_exp.json           # 示例工作流
│   ├── workflow_default.json       # 默认工作流
│   ├── blank_workflow.json         # 空白工作流模板
│   └── *.json                      # 其他工作流/模板数据文件
│
└── 文档:
    ├── README.md                   # 本文档（项目总览）
    ├── PROPERTY_SYSTEM_README.md   # 属性系统说明
    ├── PROPERTY_SYSTEM_COMPLETE.md # 属性系统完成总结
    ├── CITE_OUTPUT_IMPLEMENTATION.md # 引用输出功能实现
    ├── MULTISELECT_IMPLEMENTATION.md # 多选框实现详解
    └── DEFAULT_OUTPUT_NAME_FEATURE.md # 输出名称功能说明
```

---

## 🔄 数据流与格式转换

### 双格式支持

系统支持两种工作流数据格式，并在加载/保存时自动检测和转换：

#### Apple Shortcuts 格式（.shortcut）
```json
{
  "WFWorkflowActions": [
    {
      "WFWorkflowActionIdentifier": "is.workflow.actions.gettext",
      "WFWorkflowActionParameters": { "UUID": "xxx", "WFText": "hello" }
    }
  ],
  "WFWorkflowTypes": ["Watch"],
  "WFWorkflowInputContentItemClasses": ["WFStringContentItem"]
}
```

#### 内部图格式（Graph）
```json
{
  "metadata": { "name": "示例工作流" },
  "nodes": {
    "node_1": { "type": "start", "name": "开始", "next": "node_2" },
    "node_2": {
      "type": "task",
      "name": "获取文本",
      "tool": { "name": "is.workflow.actions.gettext", "params": {...} },
      "next": "node_3"
    }
  },
  "variables": {}
}
```

### 转换流程

```
加载: 检测格式 → shortcut? → convert_shortcut_to_workflow() → 内部图格式 → 前端渲染
保存: 内部图格式 → 检查原始格式 → shortcut? → convert_workflow_to_shortcut() → 写入文件
导出: 内部图格式 → convert_workflow_to_shortcut() → .shortcut.json 文件下载
```

### 控制流处理

转换器完整支持以下控制流结构：

| 控制流 | 内部表示 | Shortcut 表示 |
|--------|---------|---------------|
| 条件判断 (If/Else) | `type: "condition"` + `true_branch` / `false_branch` | `WFControlFlowMode: 0/1/2` + `GroupingIdentifier` |
| 循环 (Repeat) | `type: "loop"` + `next_in_loop` / `next_after_loop` / `back` | `WFControlFlowMode: 0/2` + `GroupingIdentifier` |

---

## 🤖 AI 助手详解

### 配置

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `api_key` | DashScope 内置密钥 | OpenAI 兼容 API 密钥 |
| `base_url` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | API 基础 URL |
| `model` | `qwen-max` | 模型名称 |
| `temperature` | `0.3` | 生成温度 |
| `tools_data_path` | `actions/action_127.json` | 工具数据文件 |
| `template_semantic_threshold` | `0.45` | 语义搜索匹配阈值 |
| `template_search_alpha` | `0.6` | 名称 vs 描述权重 |

### 四步生成法详解

**Step 1 - 模板检测**
1. 语义搜索查找相似模板（相似度 > 0.45）
2. 文件名关键词匹配（回退方案）
3. 找到模板 → 直接复用，跳过 Step 2-3

**Step 2 - 工具筛选**
- 语义搜索（BGE-M3）从 2474 条历史数据中查找相关 Shortcut
- 提取其中使用的工具 ID
- 与所有工具做关键词匹配
- 取 Top 30 工具供 LLM 选择

**Step 3 - LLM 规划**
- 构建包含工具列表和控制流语法的 Prompt
- LLM 返回 JSON 格式的工作流步骤计划
- 支持循环（`loop_start` / `loop_end` + `back`）和条件（`true_branch` / `false_branch`）

**Step 4 - 元数据补齐**
- 自动填充 6 个必需元数据字段：
  - `WFWorkflowInputContentItemClasses`
  - `WFWorkflowNoInputBehavior`
  - `WFWorkflowTypes`
  - `WFWorkflowOutputContentItemClasses`
  - `WFWorkflowHasOutputFallback`
  - `WFWorkflowHasShortcutInputVariables`
- 填充通用基础元数据（版本号、图标等）

### 命令行独立使用

```bash
# 交互模式
python -m ai_assistant

# 工具推荐
python -m ai_assistant --mode suggest --input "我想保存图片到相册"

# 解释工作流
python -m ai_assistant --mode explain --input "这个循环是做什么的" --workflow workflow.json

# 生成工作流
python -m ai_assistant --mode generate --input "帮我生成一个下载网页图片的工作流"

# 自定义配置
python -m ai_assistant --base-url "https://api.openai.com/v1" --api-key "sk-xxx" --model "gpt-4"
```

---

## 🔍 语义搜索

### 技术栈

- **模型**：BGE-M3（BAAI General Embedding），本地运行
- **数据**：2474 条 Apple Shortcuts 历史数据
- **向量**：预计算并缓存为 `.pkl` 文件
- **融合策略**：name 向量 × 0.6 + desc 向量 × 0.4

### 使用场景

1. **模板匹配**：根据用户输入查找最相似的工作流模板
2. **工具筛选**：在生成工作流时筛选相关工具
3. **回退方案**：文件名关键词匹配（当语义搜索不可用时）

---

## 🌐 API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/` | GET | 主页面 |
| `/load_workflow` | GET | 加载工作流（自动检测并转换格式） |
| `/save_workflow` | POST | 保存工作流（根据原始格式决定是否转换） |
| `/upload_workflow` | POST | 上传 JSON 工作流文件 |
| `/list_workflows` | GET | 列出所有工作流文件 |
| `/ai_analysis` | POST | AI 分析（suggest / explain / generate） |
| `/ai_group_workflow` | POST | AI 自动分组节点为功能块 |
| `/predict_next_step` | POST | 预测下一个步骤的工具 |
| `/find_similar_template` | POST | 查找语义相似的工作流模板 |
| `/save_recommended_tools` | POST | 保存推荐的工具列表 |
| `/export_for_download` | POST | 导出为 Shortcut 格式并下载 |
| `/api/debug/code` | POST | 返回 `shortcuts2python` 生成的代码行和节点映射 |
| `/api/debug/run` | POST | 按 `node` / `to-current` / `all` 三种模式执行 Debug runtime |
| `/convert_and_save` | GET | 转换并保存（测试用） |
| `/actions/<filename>` | GET | 提供 actions 目录下的 JSON 配置文件 |

---

## 🚀 安装与运行

### 环境要求

- Python 3.10+
- Web 浏览器（推荐 Chrome 或 Firefox）
- （可选）BGE-M3 模型用于语义搜索
- （可选）`shortcut_runtime` 的 action handlers 用于 Debug Console 节点级模拟执行

### 安装步骤

1. 克隆项目：
   ```bash
   git clone <repository-url>
   cd workflow
   ```

2. 安装 Python 依赖：
   ```bash
   pip install flask openai FlagEmbedding modelscope requests
   ```

3. （可选）准备语义搜索数据：
   - 将 BGE-M3 模型放到指定路径（或修改 `ai_assistant/config.py` 中的路径）
   - 确保 `.pkl` 向量文件和 Shortcut 数据 JSON 存在

4. 运行应用：
   ```bash
   python app.py
   ```

5. 在浏览器中访问：
   ```
   http://127.0.0.1:5000
   ```

---

## 📋 使用说明

### 基本操作

| 操作 | 方式 |
|------|------|
| **查看工作流** | 打开应用后自动加载上次保存的工作流 |
| **缩放画布** | 鼠标滚轮 |
| **平移画布** | 按住鼠标左键拖动画布空白区域 |
| **选择节点** | 点击节点 |
| **移动节点** | 拖拽节点 |
| **查看/编辑详情** | 点击节点，在右侧详情面板修改参数 |
| **删除节点** | 在详情面板中点击"删除节点" |
| **创建连接** | 从一个节点拖拽到另一个节点 |
| **编辑连接** | 点击连接线打开连接编辑器 |
| **添加节点** | 从左侧工具箱拖拽组件到画布 |
| **保存工作流** | 点击右上角"保存工作流"按钮 |

### 节点类型

| 类型 | 图标颜色 | 说明 |
|------|---------|------|
| 开始节点 | 绿色 | 工作流的入口 |
| 结束节点 | 红色 | 工作流的出口 |
| 任务节点 | 蓝色 | 执行单个 Action |
| 条件节点 | 橙色 | If/Else 条件判断 |
| 循环节点 | 紫色 | Repeat/Loop 循环 |
| 条件结束 | 灰色 | 条件块结束标记 |
| 循环结束 | 灰色 | 循环块结束标记 |

### AI 功能使用

1. **工具推荐**：在 AI 面板输入需求描述，选择"工具推荐"模式
2. **解释节点**：选中节点后，在 AI 面板输入问题，选择"解释"模式
3. **生成工作流**：在 AI 面板输入需求描述，选择"生成"模式
4. **功能块分组**：点击"AI 分组"按钮自动将节点分组
5. **下一步预测**：选中最后一个节点，系统自动推荐可能的下一步工具

---

## 🛠️ 开发与扩展

### 添加新 Action 定义

1. 在 `actions/action_127.json` 中添加 Action 定义：
   ```json
   {
     "is.workflow.actions.newaction": {
       "doc": "新Action的描述",
       "paras": {
         "参数名": [["类型"], "required/optional", "参数说明"]
       },
       "default_output_name": "友好的输出名称"
     }
   }
   ```
2. 系统会自动识别并渲染对应的属性编辑器

### 添加新的参数类型

1. 在 `actions/regular_format.json` 中定义格式
2. 在 `static/js/property_renderer.js` 的 `createEditorByType()` 中添加编辑器
3. 更新 `isPropertyFormatType()` 函数
4. 在 `static/css/style.css` 中添加样式

### 添加新节点类型

1. 在 `static/js/toolbox.js` 的 `toolboxItems` 数组中添加模板
2. 在 `static/js/workflow_new.js` 中添加类型描述和渲染逻辑
3. 在 `static/css/style.css` 中添加样式

### 修改布局算法

- 编辑 `static/js/workflow_layout.js` 中的 `calculateLayout` 函数

### 自定义 AI 模型

支持任何 OpenAI 兼容 API：
```bash
# 环境变量方式
export OPENAI_API_KEY="sk-xxx"
export OPENAI_BASE_URL="https://api.openai.com/v1"
export LLM_MODEL="gpt-4"

# 或命令行参数
python -m ai_assistant --base-url "https://your-service.com/v1" --api-key "your-key" --model "your-model"
```

---

## 📊 技术栈

| 层级 | 技术 | 用途 |
|------|------|------|
| **后端** | Flask (Python) | HTTP 服务、路由、格式转换 |
| **AI** | OpenAI 兼容 API (DashScope) | LLM 调用（工具推荐、解释、生成） |
| **向量搜索** | BGE-M3 / FlagEmbedding | 语义搜索与模板匹配 |
| **前端渲染** | D3.js | 工作流图形可视化 |
| **前端交互** | 原生 JavaScript | 交互逻辑、事件处理 |
| **样式** | HTML5 + CSS3 | 界面样式 |
| **数据格式** | JSON | 工作流数据持久化 |
| **Debug Runtime** | `shortcut_runtime` / `shortcuts2func` / `shortcuts2python` | 节点级执行、Python-like 代码展示、错误定位 |
| **流式通信** | Server-Sent Events (SSE) | AI 响应流式输出 |

---

## ⚠️ 注意事项

- 该应用为开发环境版本，不适合直接用于生产环境
- 建议在 Chrome 或 Firefox 浏览器中使用
- 语义搜索功能需要本地 BGE-M3 模型或可用的向量缓存；当前也支持通过 ModelScope 下载模型到独立目录后配置路径
- 大型工作流（100+ 节点）可能需要调整性能优化
- 所有数据值在内部以字符串格式存储，保存时自动恢复类型
- Debug Console 是 mock execution，不等同于真实 iOS Shortcuts 环境；未覆盖 action 会以 warning/fallback mock output 呈现

---

## 📝 更新日志

- 2026-06-07 `a66d4da` Restructure README changelog from commit history
- 2026-06-07 `9d7161f` Update README for debug runtime workflow
- 2026-06-06 `5ae84cf` Infer shortcut input hints for debug runs
- 2026-06-06 `a6374ef` Prompt for shortcut input during debug runs
- 2026-06-06 `50ba290` Expand debug results on explicit run
- 2026-06-06 `78270eb` Require explicit debug run button clicks
- 2026-06-06 `77a216b` Promote debug run errors in trace view
- 2026-06-06 `1b74c09` Resolve Shortcut text tokens in debug runtime
- 2026-06-06 `63fe15f` Harden debug runtime parameter adaptation
- 2026-06-06 `0976a42` Align debug code output variable names
- 2026-06-06 `f820800` Add node headers to debug code view
- 2026-06-06 `1df13d8` Load shortcuts2python code before debug execution
- 2026-06-06 `8512bd4` Polish debug trace resizing and code readability
- 2026-06-06 `35b0d04` Refine debug trace layout and code wrapping
- 2026-06-06 `dff28b0` Add collapsible debug trace pane
- 2026-06-06 `875b06d` Harden shortcuts2python debug code rendering
- 2026-06-06 `77bd037` Map shortcuts2python code to debug nodes
- 2026-06-06 `751578f` Connect debug panel to mock runtime
- 2026-06-05 `bc5e3b0` Integrate PrepStation runtime assets
- 2026-06-03 `710a4b5` Reveal selected debug code block
- 2026-06-03 `3c76f13` Enable dragging function blocks as groups
- 2026-06-03 `44be835` Scale collapsed branch blocks by layout span
- 2026-06-02 `cadd1d0` Auto fit collapsed block text
- 2026-06-02 `6d2a271` Refine collapsed function block overlay
- 2026-06-02 `4aafe76` Increase collapsed function block readability
- 2026-06-02 `be39173` Improve workflow debug UI and project structure
- 2026-04-21 `34ad378` “4.21”
- 2026-02-05 `3fa16d7` 整合generate
- 2026-02-04 `b7d6df1` 模块化三大输出模式
- 2026-02-01 `c266e01` 添加语义搜索器（路径要改）
- 2026-01-22 `68a8ce9` 1
- 2026-01-22 `64fa2a1` generate工作流、流式回答
- 2025-12-13 `dc18769` 新增一句话描述
- 2025-12-12 `a26266c` Merge branch 'master' of https://gitee.com/test123_17_0/workflow good
- 2025-12-05 `229b5f9` 节点预测-优化
- 2025-12-04 `8799022` 解决冲突
- 2025-12-04 `f15ad2b` 功能块细节优化
- 2025-12-02 `418c62f` 合并预测和功能块模式
- 2025-11-24 `aefb812` 冲突修复
- 2025-11-24 `2395fa7` 功能块功能
- 2025-11-13 `1aa2ed1` 导出快捷指令
- 2025-11-10 `186319e` ai智能推荐action(1)
- 2025-11-10 `f8844be` 修改explain部分的ai逻辑
- 2025-10-30 `a40cc25` Merge branch 'master' of https://gitee.com/test123_17_0/workflow
- 2025-10-30 `0589d13` WFControlFlowMode和repeat内部显示
- 2025-10-29 `dbeb75e` 处理冲突
- 2025-10-29 `4d4d3c1` 实现工作流demo2和引用关联
- 2025-10-25 `7ca5ba7` 优化了条件节点的显示（不显示else if节点）
- 2025-10-16 `743902b` 实现属性封装与工作流demo1
- 2025-10-13 `01c5fea` workflow_new.js 的拆分
- 2025-10-13 `63e9429` WFControlFlowMode为1的修改
- 2025-09-24 `e960a4a` 修改了循环action的创建逻辑
- 2025-09-22 `c0e1792` 解决新工作流中不同节点的变量引用问题
- 2025-09-22 `010a859` 修复了新建空白工作流编辑后无法保存的bug
- 2025-09-22 `cbf7a71` Merge branch 'master' of https://gitee.com/test123_17_0/workflow
- 2025-09-20 `83a0834` 新增推荐工具功能
- 2025-09-17 `07d3473` 详情面板INPUT可下拉修改
- 2025-09-15 `86b5880` 增加control-z功能
- 2025-09-14 `877bc62` 连接到大语言模型
- 2025-09-10 `c960305` 合入ui_tmp的样式修改
- 2025-09-03 `de4a755` 修改节点卡片样式，但呈现字段暂未调试好
- 2025-09-01 `d2a3850` 菜单和标题栏样式修改合入
- 2025-09-01 `189aaf2` 删除第二层目录
- 2025-08-28 `ad48b10` 王凌云上传
- 2025-08-14 `8026079` 更新到最新版本
- 2025-08-14 `10c9805` Initial commit

---

## 📄 许可证

本项目采用 MIT 许可证。
