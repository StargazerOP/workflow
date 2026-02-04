# AI Assistant 模块

工作流智能助手模块，提供三大核心功能：工具推荐、解释说明、工作流生成。

## 📁 模块结构

```
ai_assistant/
├── __init__.py      # 模块入口，导出 AIAssistant 和 AIConfig
├── __main__.py      # 独立运行入口，支持命令行调用
├── config.py        # 配置类定义
├── core.py          # 核心功能实现
├── prompts.py       # 提示词构建器
├── tool_filter.py   # 工具过滤器
└── README.md        # 本文档
```

## 🚀 使用方式

### 方式一：作为模块被调用（集成到 Flask 项目）

```python
from ai_assistant import AIAssistant, AIConfig

# 使用默认配置
assistant = AIAssistant()

# 或自定义配置
config = AIConfig(
    api_key="your-api-key",
    base_url="https://api.openai.com/v1",
    model="gpt-4",
    tools_data_path="path/to/tools.json"
)
assistant = AIAssistant(config)

# 工具推荐
result = assistant.suggest_tools("我想保存图片", stream=False)

# 流式工具推荐
for token in assistant.suggest_tools("我想保存图片", stream=True):
    print(token, end="")

# 解释工作流
result = assistant.explain_workflow(
    user_input="这个节点是做什么的",
    selected_node_ids=["node_2", "node_3"],
    workflow_data=workflow_data,
    stream=False
)

# 生成工作流
result = assistant.generate_workflow(
    user_input="帮我生成一个下载图片的工作流",
    workflow_data=None,
    stream=False
)
```

### 方式二：独立运行（命令行模式）

```bash
# 在项目根目录下运行

# 交互模式（推荐新手使用）
python -m ai_assistant

# 工具推荐
python -m ai_assistant --mode suggest --input "我想保存图片到相册"

# 解释工作流
python -m ai_assistant --mode explain --input "这个循环是做什么的" --workflow workflow.json

# 生成工作流
python -m ai_assistant --mode generate --input "帮我生成一个下载网页图片的工作流"

# 查看当前配置
python -m ai_assistant --show-config

# 使用自定义工具数据文件
python -m ai_assistant --mode suggest --input "保存图片" --tools-path ./my_tools.json
```

## ⚙️ 配置说明

### 必需配置

| 配置项 | 说明 | 默认值 | 如何修改 |
|--------|------|--------|----------|
| `api_key` | OpenAI 兼容 API 的密钥 | 内置阿里云 DashScope 密钥 | 环境变量 `OPENAI_API_KEY` 或命令行 `--api-key` |
| `tools_data_path` | 工具数据 JSON 文件路径 | `static/js/data/3_all_api2info_name_summary.json` | 命令行 `--tools-path` |

### 可选配置

| 配置项 | 说明 | 默认值 | 如何修改 |
|--------|------|--------|----------|
| `base_url` | API 基础 URL | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 环境变量 `OPENAI_BASE_URL` 或命令行 `--base-url` |
| `model` | 模型名称 | `qwen-max` | 环境变量 `LLM_MODEL` 或命令行 `--model` |
| `temperature` | 生成温度 | `0.3` | 环境变量 `LLM_TEMPERATURE` |

### 工具数据文件格式

工具数据文件是一个 JSON 文件，格式如下：

```json
{
  "is.workflow.actions.gettext": {
    "中文名称": "文本",
    "一句话中文描述": "获取或输入文本内容"
  },
  "is.workflow.actions.savetocameraroll": {
    "中文名称": "保存到相册",
    "一句话中文描述": "将照片或视频保存到相册"
  }
  // ... 更多工具
}
```

## 🔧 环境变量配置

可以通过设置环境变量来配置 AI 助手：

```bash
# Windows (PowerShell)
$env:OPENAI_API_KEY = "your-api-key"
$env:OPENAI_BASE_URL = "https://api.openai.com/v1"
$env:LLM_MODEL = "gpt-4"

# Windows (CMD)
set OPENAI_API_KEY=your-api-key
set OPENAI_BASE_URL=https://api.openai.com/v1
set LLM_MODEL=gpt-4

# Linux/macOS
export OPENAI_API_KEY="your-api-key"
export OPENAI_BASE_URL="https://api.openai.com/v1"
export LLM_MODEL="gpt-4"
```

## 📦 依赖要求

```
openai>=1.0.0
```

安装依赖：
```bash
pip install openai
```

## 🎯 功能说明

### 1. 工具推荐 (suggest_tools)

根据用户的需求描述，从工具库中推荐最相关的 3-5 个工具。

**输入**：用户需求描述（如"我想保存图片"）
**输出**：推荐的工具列表，包含工具ID、中文名称、功能描述

### 2. 解释说明 (explain_workflow)

解释工作流中选定节点的功能，或提供修改建议。

**输入**：
- 用户问题或修改指令
- 选中的节点ID列表
- 完整的工作流数据

**输出**：对节点功能的解释，或修改建议

### 3. 工作流生成 (generate_workflow)

根据用户需求，生成完整的工作流方案。

**输入**：用户需求描述（如"帮我生成一个下载图片的工作流"）
**输出**：JSON 格式的工作流步骤

## ❓ 常见问题

### Q: 运行时提示"工具数据文件未找到"

**A**: 请确保在项目根目录下运行命令，或使用 `--tools-path` 参数指定正确的工具数据文件路径。

```bash
# 方法1：在项目根目录下运行
cd /path/to/workflow-ui/workflow
python -m ai_assistant

# 方法2：指定工具数据文件路径
python -m ai_assistant --tools-path /absolute/path/to/tools.json --mode suggest --input "保存图片"
```

### Q: 如何使用其他 LLM 服务？

**A**: 只要是 OpenAI 兼容的 API，都可以使用。设置 `base_url` 和 `api_key` 即可：

```bash
# 使用 OpenAI
python -m ai_assistant --base-url "https://api.openai.com/v1" --api-key "sk-xxx" --model "gpt-4"

# 使用其他兼容服务
python -m ai_assistant --base-url "https://your-service.com/v1" --api-key "your-key" --model "your-model"
```

### Q: 如何禁用流式输出？

**A**: 使用 `--no-stream` 参数：

```bash
python -m ai_assistant --mode suggest --input "保存图片" --no-stream
```

## 📝 更新日志

### v1.0.0
- 初始版本
- 支持工具推荐、解释说明、工作流生成三大功能
- 支持流式和非流式输出
- 支持命令行独立运行和交互模式
- 支持作为模块被其他项目调用
