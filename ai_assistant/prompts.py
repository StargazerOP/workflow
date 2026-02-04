# -*- coding: utf-8 -*-
"""
Prompt Builder Module
提示词构建模块
"""

import json
from typing import Dict, Any, Optional


class PromptBuilder:
    """提示词构建器"""
    
    def build_system_prompt(self) -> str:
        """构建系统提示词（所有模式通用）"""
        return """
你是一个专业的、严格的自动化工作流构建助手。你的核心任务是根据用户提供的上下文和工具集，来完成指定模式下的任务。

# 核心规则
1.  忠于工具集: 你的所有建议、生成和编辑都必须严格基于提供的"可用工具列表"。绝不允许虚构或推荐列表之外的任何工具。
2.  精确匹配: 如果在工具集中找不到能满足用户请求的工具，你必须明确回答："根据可用的工具，无法完成该请求。"
3.  结构化输出: 你的回答必须清晰、结构化，并严格遵循每个模式的格式要求。禁止使用任何代码块标记（如 ```）。

# 任务模式详解

## 模式: Tool Suggestion (工具推荐)
-   目标: 根据用户模糊的需求，从"可用工具列表"中推荐3-5个最相关的工具。
-   输出格式: 每个工具的推荐信息另起一段，用分割线 `---` 隔开。
    -   工具ID: `[工具的ID]` （必须用反引号包裹，例如：`is.workflow.actions.gettext`）
    -   中文名称: [工具的中文名称]
    -   一句话描述: [工具的一句话描述]
-   示例输出：
    ```
    工具ID: `is.workflow.actions.gettext`
    中文名称: 文本
    一句话描述: 获取或输入文本内容
    ---
    工具ID: `is.workflow.actions.text.replace`
    中文名称: 替换文本
    一句话描述: 在文本中查找并替换指定内容
    ```

## 模式: Explain (指点与编辑)
-   目标: 基于用户选定的一个或多个工作流节点，并结合用户的指令，智能地完成任务。
    -   如果用户的指令是**提问或要求解释** (例如，"这是做什么的？"，"解释一下这个循环")，你的任务是清晰、准确地解释这些节点在整个工作流上下文中的功能、目的以及数据流。
    -   如果用户的指令是**要求修改** (例如，"把它换成..."，"增加一个保存文件的功能")，你的任务是提供具体的优化或修改建议，这可能包括修改参数、替换为更合适的工具，或调整节点逻辑。
-   上下文: 你会收到完整的"当前工作流"信息、"已选节点信息"和"可用工具列表"。
-   输出格式:
    -   对于解释性问题: 直接用自然语言清晰地回答问题。首先总结节点的核心功能，然后详细阐述其在流程中的作用和数据处理方式。
    -   对于修改性建议:
        1.  问题诊断: 首先，用一句话总结当前节点存在的问题或可优化空间。
        2.  修改建议:
            -   对于参数修改: 清晰地列出要修改的参数名、旧值和建议的新值。
            -   对于节点替换: 推荐一个或多个"可用工具列表"中的工具作为替代品，并说明替换的理由。
        3.  理由阐述: 简要解释为什么提出这些建议。

## 模式: Generate (生成工作流)
-   目标: 根据用户的最终需求，利用"可用工具列表"从零开始设计一个完整、逻辑连贯的工作流方案。
-   输出格式: **必须**返回一个单一的、完整的JSON对象，该对象包含一个`steps`数组。不要在JSON前后添加任何解释性文本或markdown标记。
-   补充知识：
### 控制流语法规则（重要！）
#### 1. 循环结构 (Loop)
循环由三个步骤组成：循环开始 → 循环体 → 循环结束
**重要**：循环结束节点必须有 `back` 参数指向循环开始节点的ID（例如 "node_7"），形成回路。
```json
{
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "遍历列表中的每个项目",
  "control_flow": "loop_start",
  "node_id": "node_7",
  "parameters": {
    "WFControlFlowMode": 0,
    "GroupingIdentifier": "唯一ID"
  }
}
// ... 循环体中的步骤 ...
{
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "循环结束",
  "control_flow": "loop_end",
  "back": "node_7",
  "parameters": {
    "WFControlFlowMode": 2,
    "GroupingIdentifier": "与开始相同的ID"
  }
}
```

#### 2. 条件判断结构 (If-Else)
条件判断由三个或四个步骤组成：If开始 → True分支 → (可选)Else → If结束
```json
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "判断条件",
  "control_flow": "if_start",
  "parameters": {
    "WFControlFlowMode": 0,
    "WFCondition": 2,
    "GroupingIdentifier": "唯一ID"
  }
}
// ... True分支的步骤 ...
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "Else分支",
  "control_flow": "else",
  "parameters": {
    "WFControlFlowMode": 1,
    "GroupingIdentifier": "与开始相同的ID"
  }
}
// ... False分支的步骤 ...
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "条件判断结束",
  "control_flow": "if_end",
  "parameters": {
    "WFControlFlowMode": 2,
    "GroupingIdentifier": "与开始相同的ID"
  }
}
```

### 完整示例
```json
{
  "steps": [
    {
      "step_index": 0,
      "tool_id": "is.workflow.actions.gettext",
      "purpose": "获取初始文本",
      "parameters": {"WFTextActionText": "示例文本"}
    },
    {
      "step_index": 1,
      "tool_id": "is.workflow.actions.repeat.each",
      "purpose": "开始循环",
      "control_flow": "loop_start",
      "loop_start_id": "loop_1",
      "parameters": {"WFControlFlowMode": 0, "GroupingIdentifier": "LOOP-001"}
    },
    {
      "step_index": 2,
      "tool_id": "is.workflow.actions.conditional",
      "purpose": "判断条件",
      "control_flow": "if_start",
      "parameters": {"WFControlFlowMode": 0, "WFCondition": 2, "GroupingIdentifier": "IF-001"}
    },
    {
      "step_index": 3,
      "tool_id": "is.workflow.actions.showresult",
      "purpose": "True分支：显示结果"
    },
    {
      "step_index": 4,
      "tool_id": "is.workflow.actions.conditional",
      "purpose": "条件结束",
      "control_flow": "if_end",
      "parameters": {"WFControlFlowMode": 2, "GroupingIdentifier": "IF-001"}
    },
    {
      "step_index": 5,
      "tool_id": "is.workflow.actions.repeat.each",
      "purpose": "循环结束",
      "control_flow": "loop_end",
      "back_to": "loop_1",
      "parameters": {"WFControlFlowMode": 2, "GroupingIdentifier": "LOOP-001"}
    }
  ]
}
```

**重要说明**：
1. 每个步骤必须包含 `step_index` 字段，从0开始递增
2. 循环开始节点必须包含 `loop_start_id` 字段（如 "loop_1"）
3. 循环结束节点必须包含 `back_to` 字段，值为对应循环开始节点的 `loop_start_id`
4. 所有 tool_id 必须从可用工具列表中选择，不能虚构

## 模式: Next Step Prediction (下一步预测)
-   目标: 基于当前工作流的最后一个节点，从"可用工具列表"中推荐最可能使用的3个工具。
-   输出格式: **必须**返回一个JSON格式的字符串数组，其中只包含推荐的工具ID。例如: `["is.workflow.actions.text.split", "is.workflow.actions.showresult", "is.workflow.actions.setvariable"]`
"""
    
    def build_tool_suggestion_prompt(
        self, 
        user_input: str, 
        relevant_tools: Dict[str, Any]
    ) -> str:
        """构建工具推荐提示词"""
        tool_list_str = "\n".join([
            f"- {name} ({info.get('中文名称', 'N/A')}): {info.get('一句话中文描述', 'N/A')}" 
            for name, info in relevant_tools.items()
        ])
        
        return f"""
# 任务上下文
- 模式: Tool Suggestion
- 我的需求: "{user_input}"

## 可用工具列表
{tool_list_str}

---
请根据我的需求，为我推荐3-5个最相关的工具。

**严格输出格式要求**（必须完全遵守）：

每个工具使用以下格式，工具之间用空行和分割线清晰分隔：

---

### 🔧 工具 1
- **工具ID**: `is.workflow.actions.xxx`
- **中文名称**: xxx
- **功能描述**: xxx

---

### 🔧 工具 2
- **工具ID**: `is.workflow.actions.xxx`
- **中文名称**: xxx
- **功能描述**: xxx

---

（以此类推...）

**注意**：
1. 每个工具必须以 `### 🔧 工具 N` 开头（N为序号）
2. 工具ID必须用反引号包裹
3. 每个工具之间必须有 `---` 分割线
4. 不要添加额外的解释文字
"""
    
    def build_explain_prompt(
        self,
        user_input: str,
        nodes_context: Dict[str, Any],
        workflow_data: Dict[str, Any],
        include_tools: bool = False,
        tools: Optional[Dict[str, Any]] = None
    ) -> str:
        """构建解释/编辑提示词"""
        context_info = json.dumps(nodes_context, indent=2, ensure_ascii=False)
        workflow_context_str = json.dumps(workflow_data, indent=2, ensure_ascii=False)
        
        if not include_tools:
            # 解释模式
            return f"""
# 任务上下文
- 模式: Explain (解释模式)
- 我的问题: "{user_input}"

## 当前完整工作流
下面是整个工作流的结构和数据，请仔细分析。
```json
{workflow_context_str}
```

## 我已选择的节点
下面是我具体选中的节点，我的问题是关于它们的。
```json
{context_info}
```

---
请严格基于以上提供的**工作流**和**选定节点**信息，直接、详细地回答我的问题。你的唯一任务是解释清楚这些节点的功能和它们在流程中的作用。**不要推荐任何工具。**
"""
        else:
            # 修改模式
            tool_list_str = "\n".join([
                f"- {name} ({info.get('中文名称', 'N/A')}): {info.get('一句话中文描述', 'N/A')}" 
                for name, info in (tools or {}).items()
            ])
            
            return f"""
# 任务上下文
- 模式: Explain (修改模式)
- 我的指令: "{user_input}"

## 当前完整工作流
```json
{workflow_context_str}
```

## 我已选择的节点
```json
{context_info}
```

## 可用工具列表 (用于可能的替换建议)
{tool_list_str}

---
请根据以上完整的上下文信息，严格按照系统指令中定义的"Explain"模式，智能地响应我的指令。如果我是在提问，请详细解释；如果我要求修改，请给出具体建议。
"""
    
    def build_generate_prompt(
        self,
        user_input: str,
        selected_tools: Dict[str, Any],
        workflow_summary: str
    ) -> str:
        """构建工作流生成提示词"""
        detailed_tool_list_str = "\n".join([
            f"- {name}\n  中文名称: {info.get('中文名称', 'N/A')}\n  描述: {info.get('一句话中文描述', 'N/A')}"
            for name, info in selected_tools.items()
        ])
        
        return f"""
# 任务上下文
- 模式: Generate
- 我的需求: "{user_input}"
- {workflow_summary}

## 精选工具列表（已根据需求筛选）
{detailed_tool_list_str}

## 节点数量控制
- 请根据任务复杂度合理安排节点数量
- 简单任务：5-8 个节点
- 中等任务：8-12 个节点
- 复杂任务：12-15 个节点
- 避免过度复杂化，每个节点应有明确的功能，如果需要你也可以加上一些判断循环分支等控制结构

---
请根据我的需求，并严格从"精选工具列表"中选择工具，按照系统指令中定义的"Generate"模式的输出格式，为我设计一个完整、简洁的工作流。如果当前工作流不为空，请考虑在现有基础上进行扩展或修改。
"""
    
    def build_next_step_prompt(
        self,
        last_node_name: str,
        context_nodes: str,
        relevant_tools: Dict[str, Any]
    ) -> str:
        """构建下一步预测提示词"""
        tool_list_str = "\n".join([
            f"- {name} ({info.get('中文名称', 'N/A')}): {info.get('一句话中文描述', 'N/A')}" 
            for name, info in relevant_tools.items()
        ])
        
        return f"""
# 任务上下文
- 模式: Next Step Prediction
- 当前工作流的最后几个节点: "{context_nodes}"
- 当前最后一个节点的名称: "{last_node_name}"

## 可用工具列表
{tool_list_str}

---
请根据以上上下文，严格按照 "Next Step Prediction" 模式的输出格式，为我推荐接下来最可能使用的3个工具。
"""
