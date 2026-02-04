#!/user/bin/env python3
# -*- coding: utf-8 -*-
# 0) imports & config
import json
import re
from typing import Dict, Any, List, Optional

DEVELOP_MODE = True  # True: 不调用API，把prompt复制到剪贴板；False: 走OpenAI兼容API
if DEVELOP_MODE:
    import pyperclip

# OpenAI-compatible endpoint (你说的代理)
BASE_URL = "https://api.qingyuntop.top/v1"
MODEL = "gpt-4o-mini"  # 你后面自己改
API_KEY = "sk-Kuihh2KYcNeeuKpLcJLapy9MUq2GGe5vbJOaCVuC0aU3vtHa"  # 这里别放真key：你本地替换

# 数据集路径

ACTION_127_PATH = r"actions/action_126.json"
REGULAR_FORMAT_PATH = r"actions/regular_format.json"
SHORTCUT_LIBRARY_PATH = r"5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json"  # 可选

def load_json(path: str) -> Any:
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def copy_to_clipboard(text: str):
    pyperclip.copy(text)
    print("[ok] prompt已复制到剪贴板。")

def read_multiline_from_stdin() -> str:
    """
    develop_mode 下用：把 LLM 输出一行行粘贴/输入进来。
    遇到空行（直接回车）结束。
    """
    print("请粘贴LLM输出，直接回车（空行）结束：")

    lines = []
    while True:
        try:
            line = input()
        except EOFError:
            break
        if line == "":
            break
        lines.append(line)

    return "\n".join(lines)

def call_openai_compat(messages: List[Dict[str, str]], temperature: float = 0.2) -> str:
    """
    最简单的OpenAI兼容chat/completions调用：用requests，不搞环境变量。
    """
    import requests
    url = f"{BASE_URL}/chat/completions"
    headers = {"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"}
    payload = {
        "model": MODEL,
        "messages": messages,
        "temperature": temperature,
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=120)
    resp.raise_for_status()
    data = resp.json()
    return data["choices"][0]["message"]["content"]


def run_llm(system_prompt: str, user_prompt: str, temperature: float = 0.2) -> str:
    messages = [
        {"role": "system", "content": system_prompt.strip()},
        {"role": "user", "content": user_prompt.strip()},
    ]
    if DEVELOP_MODE:
        full = f"SYSTEM:\n{system_prompt.strip()}\n\nUSER:\n{user_prompt.strip()}\n"
        copy_to_clipboard(full)
        return read_multiline_from_stdin()
    else:
        return call_openai_compat(messages, temperature=temperature)


# %% 1) load rules & prepare a "tool catalog" from your 127 actions

action_127 = load_json(ACTION_127_PATH)          # dict: action_name -> {doc, paras, default_output_name}
regular_format = load_json(REGULAR_FORMAT_PATH)  # dict: format_name -> template dict

# 这里你可以决定：tool catalog 用什么字段喂给LLM 1
def build_tool_catalog(action_127: Dict[str, Any]) -> List[Dict[str, Any]]:
    catalog = []
    for tool_name, spec in action_127.items():
        catalog.append({
            "tool_name": tool_name,
            "doc": spec.get("doc", "")
        })
    return catalog

tool_catalog = build_tool_catalog(action_127)
print(f"[ok] loaded tools: {len(tool_catalog)}")

system_prompt = """
你是一个专业的、严格的自动化工作流构建助手。你的核心任务是根据用户提供的上下文和工具集，来完成指定模式下的任务。

# 核心规则
1.  忠于工具集: 你的所有建议、生成和编辑都必须严格基于提供的"可用工具列表"。绝不允许虚构或推荐列表之外的任何工具。
2.  精确匹配: 如果在工具集中找不到能满足用户请求的工具，你必须明确回答："根据可用的工具，无法完成该请求。"
3.  结构化输出: 你的回答必须清晰、结构化，并严格遵循每个模式的格式要求。禁止使用任何代码块标记（如 ```）。
"""

# 可以接快捷指令库测试
# shortcut_library = load_json(SHORTCUT_LIBRARY_PATH)


# %% 2) Step 1: initial tool filtering (baseline 0)

def step1_prompt(user_query: str, tool_catalog: List[Dict[str, Any]], k: int = 30) -> str:
    # 为了省token：只给 tool_name + doc（你也可以加少量关键词）
    tools_brief = [{"tool_name": t["tool_name"], "doc": t["doc"]} for t in tool_catalog]
    return f"""
# 任务：工具初筛
请根据用户需求，从以下工具列表中选择最相关的30个工具。这是初筛阶段，请尽可能覆盖完成任务可能需要的各类工具。

## 用户需求
"{user_query}"

## 可用工具列表（共 {len(tools_brief)} 个）
{json.dumps(tools_brief, ensure_ascii=False)}
## 输出要求
只返回一个list，包含选中的{k}个工具ID。例如：
["is.workflow.actions.gettext", "is.workflow.actions.text.replace", "is.workflow.actions.showresult", ...]

不要添加任何解释文字，只返回 JSON 数组。
""".strip()

def run_step1(user_query: str, k: int = 30) -> Dict[str, Any]:
    out = run_llm(
        system_prompt,
        step1_prompt(user_query, tool_catalog, k=k),
        temperature=0.2,
    )

    # 适配：模型只返回 JSON 数组（工具ID list）
    m = re.search(r"\[\s*\".*?\"\s*(?:,\s*\".*?\"\s*)*\]", out, flags=re.S)
    if not m:
        raise ValueError(f"Step1输出里没找到JSON数组。\n原始输出:\n{out}")

    tool_ids: List[str] = json.loads(m.group(0))
    return {"selected_tool_ids": tool_ids}

# 示例
user_query = "离开家100米提醒我带钥匙"
s1 = run_step1(user_query, k=30)
print(s1)

# %% 3) Step 2: plan order (a minimal intermediate representation)
system_prompt_2 = """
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
  "node_id": "node_7"
}
// ... 循环体中的步骤 ...
{
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "循环结束",
  "control_flow": "loop_end",
  "back": "node_7"
}
```

#### 2. 条件判断结构 (If-Else)
条件判断由三个或四个步骤组成：If开始 → True分支 → (可选)Else → If结束
```json
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "判断条件",
  "control_flow": "if_start"
}
// ... True分支的步骤 ...
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "Else分支",
  "control_flow": "else"
}
// ... False分支的步骤 ...
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "条件判断结束",
  "control_flow": "if_end"
}
```

### 完整示例
```json
{
  "steps": [
    {
      "step_index": 0,
      "tool_id": "is.workflow.actions.gettext",
      "purpose": "获取初始文本"
    },
    {
      "step_index": 1,
      "tool_id": "is.workflow.actions.repeat.each",
      "purpose": "开始循环",
      "control_flow": "loop_start",
      "loop_start_id": "loop_1"
    },
    {
      "step_index": 2,
      "tool_id": "is.workflow.actions.conditional",
      "purpose": "判断条件",
      "control_flow": "if_start"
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
      "control_flow": "if_end"
    },
    {
      "step_index": 5,
      "tool_id": "is.workflow.actions.repeat.each",
      "purpose": "循环结束",
      "control_flow": "loop_end",
      "back_to": "loop_1"
    }
  ]
}
```

**重要说明**：
1. 每个步骤必须包含 `step_index` 字段，从0开始递增
2. 循环开始节点必须包含 `loop_start_id` 字段（如 "loop_1"）
3. 循环结束节点必须包含 `back_to` 字段，值为对应循环开始节点的 `loop_start_id`
4. 所有 tool_id 必须从可用工具列表中选择，不能虚构
"""

def step2_prompt(user_query: str, selected_tools: List[str], action_127: Dict[str, Any], max_steps: int = 30) -> str:
    # 省token：只给 doc + default_output_name
    tool_info = []
    for tn in selected_tools:
        spec = action_127.get(tn, {})
        tool_info.append({
            "tool_name": tn,
            "doc": spec.get("doc", ""),
            "default_output_name": spec.get("default_output_name", "")
        })
    return f"""
用户需求：{user_query}

候选工具：
{json.dumps(tool_info, ensure_ascii=False)}

请你组织一个最多 {max_steps} 步的调用顺序（不需要填参数）
## 节点数量控制
- 请根据任务复杂度合理安排节点数量
- 简单任务：1-5 个节点
- 中等任务：6-15 个节点
- 复杂任务：15-30 个节点
- 避免过度复杂化，每个节点应有明确的功能，如果需要你也可以加上一些判断循环分支等控制结构

---
请根据我的需求，并严格从"精选工具列表"中选择工具，按照系统指令中定义的"Generate"模式的输出格式，为我设计一个完整、简洁的工作流。如果当前工作流不为空，请考虑在现有基础上进行扩展或修改。
""".strip()


def run_step2(user_query: str, selected_tools: List[str]) -> Dict[str, Any]:
    out = run_llm(system_prompt + "\n" + system_prompt_2, step2_prompt(user_query, selected_tools, action_127), temperature=0.2)
    m = re.search(r"\{.*\}", out, flags=re.S)
    if not m:
        raise ValueError("Step2输出里没找到JSON")
    return json.loads(m.group(0))

# 示例
s2 = run_step2(user_query, s1["selected_tool_ids"])
print(json.dumps(s2, ensure_ascii=False, indent=2))


# %% 4) Step 3: fill parameters tool-by-tool
import uuid

# 你认为“常用”的格式类型：先少一点，后面不够再加
COMMON_FORMAT_TYPES = {
    "raw_text",
    "default",
    "cite_output_as_str",
    "cite_var_as_str",
    "cite_var_and_output_in_str",
}

def new_uuid() -> str:
    return str(uuid.uuid4()).upper()

def _normalize_allowed_type(t):
    """
    将 allowed_types 里的元素规范化成可用于比对 regular_format 的字符串key。
    - str: 直接返回
    - dict: 尝试抽取常见字段（type / name / format / key）；否则返回None（跳过）
    - list/tuple: 递归展开（这里返回list由上层处理）
    - 其他: 返回None
    """
    if isinstance(t, str):
        return t

    if isinstance(t, dict):
        # 你可以按你数据里实际字段名再加
        for k in ("type", "name", "format", "key", "serialization_type"):
            v = t.get(k)
            if isinstance(v, str):
                return v
        # 有些dict会长得像 {"raw_text": {...}} 这种：取第一个key
        if len(t) == 1:
            only_key = next(iter(t.keys()))
            if isinstance(only_key, str):
                return only_key
        return None

    if isinstance(t, (list, tuple)):
        # 上层会展开
        return [ _normalize_allowed_type(x) for x in t ]

    return None


def pick_regular_formats_for_tool(param_rules: Dict[str, Any],
                                  regular_format: Dict[str, Any],
                                  common_types: set = COMMON_FORMAT_TYPES) -> Dict[str, Any]:
    used_types = set()

    for _, info in param_rules.items():
        if isinstance(info, dict) and "allowed_types" in info:
            for t in info["allowed_types"]:
                nt = _normalize_allowed_type(t)
                if isinstance(nt, list):
                    for x in nt:
                        if isinstance(x, str):
                            used_types.add(x)
                elif isinstance(nt, str):
                    used_types.add(nt)
                # None 就跳过

    keep = (used_types | common_types) & set(regular_format.keys())
    return {k: regular_format[k] for k in sorted(keep)}



# summarize rules unchanged
def summarize_param_rules(tool_name: str, action_127: Dict[str, Any]) -> Dict[str, Any]:
    """
    为省token：只提取 paras 的“允许类型 + required/optional + 简短说明”
    action_127[tool]['paras'][param] = [[types...], required/optional, desc]
    """
    spec = action_127[tool_name]
    paras = spec.get("paras", {})
    out = {}
    for p, rule in paras.items():
        if isinstance(rule, list) and len(rule) >= 3:
            out[p] = {
                "allowed_types": rule[0],
                "required": rule[1],
                "desc": rule[2],
            }
        else:
            out[p] = rule
    return out


# step3_prompt: inject filtered regular_format + mention UUID/GroupUUID
def step3_prompt(user_query: str,
                 tool_name: str,
                 plan_context: Dict[str, Any],
                 action_127: Dict[str, Any],
                 regular_format: Dict[str, Any],
                 available_outputs: List[Dict[str, str]]) -> str:
    """
    available_outputs: [{"OutputName","OutputUUID","GroupUUID","Type"}...]
    """
    spec = action_127[tool_name]
    param_rules = summarize_param_rules(tool_name, action_127)

    # ✅ 只给当前工具可能会用到的 format 模板
    rf_small = pick_regular_formats_for_tool(param_rules, regular_format)

    return f"""
用户需求：{user_query}

当前要填的工具：{tool_name}
工具含义：{spec.get("doc","")}
默认输出名：{spec.get("default_output_name","")}

已规划上下文（可参考输出名/依赖）：
{json.dumps(plan_context, ensure_ascii=False)}

可引用的上游输出（引用时用它们的 OutputName；OutputUUID/GroupUUID 用于结构化引用）：
{json.dumps(available_outputs, ensure_ascii=False)}

参数规则（allowed_types + required/optional + desc）：
{json.dumps(param_rules, ensure_ascii=False)}

常用数据类型模板（只保留本工具会用到的类型，详见 regular_format.json）：
{json.dumps(rf_small, ensure_ascii=False)}

请只输出一个 JSON 对象，字段：
- "tool_name": "{tool_name}"
- "params": {{ ... }}

要求：
1) 必填参数不能缺失
2) 引用上游输出时，优先用 cite_output_as_str / cite_var_as_str 等合适类型
3) 只输出JSON
""".strip()


# %% 3) run_step3: add UUID + GroupUUID generation per produced output
def run_step3(user_query: str, plan: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    逐步填参。
    - 这里每一步都会生成一个 OutputUUID + GroupUUID（先自生成，后续你可用matcher替换成真实UUID）
    - available_outputs 里带上这些字段，便于 LLM 引用时写完整结构
    """
    filled = []
    available_outputs = []

    for node in plan.get("steps", []):
        tool_name = node["tool_id"]
        plan_context = {
            "current_step": node,
            "full_plan": plan.get("steps", []),
        }

        out = run_llm(
            system_prompt,
            step3_prompt(user_query, tool_name, plan_context, action_127, regular_format, available_outputs),
            temperature=0.1
        )

        m = re.search(r"\{.*\}", out, flags=re.S)
        if not m:
            raise ValueError(f"Step3输出里没找到JSON: {tool_name}")
        obj = json.loads(m.group(0))
        filled.append(obj)

        produced_name = action_127.get(tool_name, {}).get("default_output_name") or f"Step{node['step_index']}Output"

        # ✅ 生成 UUID / GroupUUID
        out_uuid = new_uuid()
        group_uuid = new_uuid()

        available_outputs.append({
            "OutputName": produced_name,
            "OutputUUID": out_uuid,
            "GroupUUID": group_uuid,
            "Type": "ActionOutput"
        })

    return filled

# 4) example
# user_query = "离开家100米提醒我带钥匙"
# s1 = run_step1(user_query, k=12)
# s2 = run_step2(user_query, s1["selected_tools"])
filled = run_step3(user_query, s2)
print(json.dumps(filled, ensure_ascii=False, indent=2))
