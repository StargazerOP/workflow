# -*- coding: utf-8 -*-
# 0) imports & config
import json
import re
from typing import Dict, Any, List, Optional
import os
from datetime import datetime

os.environ["HTTP_PROXY"] = ""
os.environ["HTTPS_PROXY"] = ""
os.environ["NO_PROXY"] = "*"
DEVELOP_MODE = False  # True: 不调用API，把prompt复制到剪贴板；False: 走OpenAI兼容API
if DEVELOP_MODE:
    import pyperclip

# OpenAI-compatible endpoint (你说的代理)
BASE_URL = "https://api.qingyuntop.top/v1"
MODEL = "gpt-5.2"  # 你后面自己改
API_KEY = "sk-Kuihh2KYcNeeuKpLcJLapy9MUq2GGe5vbJOaCVuC0aU3vtHa"  # 这里别放真key：你本地替换

API_KEY: str = 'sk-ddb0c5f164084663a560e7b887db0875'
BASE_URL: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
MODEL: str = "qwen-max"
TEMPERATURE: float = 0.3

# 数据集路径
SHORTCUT_LIBRARY_PATH = r"actions/5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json"  # 可选
ACTION_127_PATH = r"actions/action_127.json"
REGULAR_FORMAT_PATH = r"actions/regular_format.json"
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
请根据用户需求，从以下工具列表中选择最相关的{k}个工具。这是初筛阶段，请尽可能覆盖完成任务可能需要的各类工具。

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
# user_query = "帮我写一个快捷指令，如果我的剪贴板里有文字，就把文字输出显示，否则就提示没有文字。"
# s1 = run_step1(user_query, k=30)
# print(s1)

# %% 3) Step 2: plan order (a minimal intermediate representation)
system_prompt_2 = """
## 模式: Generate (生成工作流)
- 目标: 根据用户的最终需求，利用"可用工具列表"从零开始设计一个完整、逻辑连贯的工作流方案。
- 输出格式: 必须返回一个单一的、完整的JSON对象，该对象包含一个 steps 数组。不要在JSON前后添加任何解释性文本或markdown标记。
- 重要: 所有 tool_id 必须从"可用工具列表"中选择，不能虚构。

### 控制流语法规则（规划阶段 IR，用于后续 Step3 填参）
你需要用 control_flow 字段显式标注控制流结构，并用同一个ID把入口/分支/结束配对起来。

#### 1) 循环结构 Loop（repeat.each / repeat.count）
循环由两类节点组成：循环入口 →（循环体若干普通步骤）→ 循环结束
- 循环入口：control_flow="loop_start"，必须提供 loop_id
- 循环结束：control_flow="loop_end"，必须提供 loop_id_ref，值等于入口的 loop_id

示例：
{
  "step_index": 0,
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "开始循环：遍历列表",
  "control_flow": "loop_start",
  "loop_id": "loop_1"
}
// ... 循环体中的步骤（不需要 control_flow）...
{
  "step_index": 5,
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "结束循环",
  "control_flow": "loop_end",
  "loop_id_ref": "loop_1"
}

#### 2) 条件判断 If-Else（conditional）
条件判断由三个节点组成：If开始 →（True分支若干普通步骤）→（可选Else节点+False分支若干普通步骤）→ If结束
- If开始：control_flow="if_start"，必须提供 group_id
- Else节点：control_flow="else"，必须提供 group_id_ref，值等于 if_start 的 group_id
- If结束：control_flow="if_end"，必须提供 group_id_ref，值等于 if_start 的 group_id

示例：
{
  "step_index": 0,
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "If开始：判断条件",
  "control_flow": "if_start",
  "group_id": "if_1"
}
// ... True分支的步骤 ...
{
  "step_index": 3,
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "Otherwise(Else)分支开始",
  "control_flow": "else",
  "group_id_ref": "if_1"
}
// ... False分支的步骤 ...
{
  "step_index": 6,
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "If结束",
  "control_flow": "if_end",
  "group_id_ref": "if_1"
}

#### 3) 菜单分支 Choose from Menu（choosefrommenu）
菜单由三类节点组成：菜单入口 →（多个菜单项分支）→ 菜单结束
- 菜单入口：control_flow="menu_start"，必须提供 group_id，并提供 menu_items（字符串数组，列出菜单项标题）
- 菜单项节点：control_flow="menu_item"，必须提供 group_id_ref（对应 menu_start 的 group_id），并提供 menu_item_title（该分支对应的菜单项标题，必须是 menu_items 里的某一个）
- 菜单结束：control_flow="menu_end"，必须提供 group_id_ref（对应 menu_start 的 group_id）

示例：
{
  "step_index": 0,
  "tool_id": "is.workflow.actions.choosefrommenu",
  "purpose": "菜单入口：让用户选择操作",
  "control_flow": "menu_start",
  "group_id": "menu_1",
  "menu_items": ["A方案", "B方案"]
}
// ... A方案分支 ...
{
  "step_index": 1,
  "tool_id": "is.workflow.actions.choosefrommenu",
  "purpose": "菜单项：A方案分支",
  "control_flow": "menu_item",
  "group_id_ref": "menu_1",
  "menu_item_title": "A方案"
}
// ... A方案内部步骤（普通步骤）...
// ... B方案分支 ...
{
  "step_index": 4,
  "tool_id": "is.workflow.actions.choosefrommenu",
  "purpose": "菜单项：B方案分支",
  "control_flow": "menu_item",
  "group_id_ref": "menu_1",
  "menu_item_title": "B方案"
}
// ... B方案内部步骤（普通步骤）...
{
  "step_index": 9,
  "tool_id": "is.workflow.actions.choosefrommenu",
  "purpose": "菜单结束",
  "control_flow": "menu_end",
  "group_id_ref": "menu_1"
}

### 统一要求
1) 每个步骤必须包含 step_index 字段，从0开始递增
2) 对于 loop_start/loop_end、if_start/else/if_end、menu_start/menu_item/menu_end，必须按上述规则提供配对ID字段
3) 普通步骤不需要 control_flow 字段
4) steps 总步数建议不超过 30（简单任务 1-5，中等 6-15，复杂 15-30）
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
请根据我的需求，并严格从"精选工具列表"中选择工具，按照系统指令中定义的"Generate"模式的输出格式，为我设计一个完整、简洁的工作流。
""".strip()


def extract_first_json_object(text: str) -> Any:
    text = text.strip()
    start = text.find("{")
    if start == -1:
        raise ValueError("No '{' found.")
    for end in range(start + 1, len(text)):
        if text[end] == "}":
            chunk = text[start:end+1]
            try:
                return json.loads(chunk)
            except json.JSONDecodeError:
                pass
    raise ValueError("Failed to parse JSON object from output.")


def run_step2(user_query: str, selected_tools: List[str]) -> Dict[str, Any]:
    out = run_llm(system_prompt + "\n" + system_prompt_2, step2_prompt(user_query, selected_tools, action_127), temperature=0.2)
    # m = re.search(r"\{.*\}", out, flags=re.S)
    # if not m:
    #     raise ValueError("Step2输出里没找到JSON")
    # return json.loads(m.group(0))
    return extract_first_json_object(out)


# # 示例
# s2 = run_step2(user_query, s1["selected_tool_ids"])
# print(json.dumps(s2, ensure_ascii=False, indent=2))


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


# step3_prompt: inject filtered regular_format + mention UUID/GroupingIdentifier
def step3_prompt(
    user_query: str,
    tool_name: str,
    plan_context: Dict[str, Any],
    action_127: Dict[str, Any],
    regular_format: Dict[str, Any],
    available_outputs: List[Dict[str, str]],
) -> str:
    """
    available_outputs: [{"OutputName","OutputUUID","Type"}...]
    说明：
    - OutputName 用于在引用模板里给 LLM 选择“引用哪个上游输出”
    - OutputUUID 是“产出该输出的动作UUID”（也就是该动作 WFWorkflowActionParameters["UUID"]），必须原样复制，不允许生成
    """
    spec = action_127[tool_name]
    param_rules = summarize_param_rules(tool_name, action_127)
    rf_small = pick_regular_formats_for_tool(param_rules, regular_format)

    grouping_identifier = plan_context.get("grouping_identifier")
    wf_control_flow_mode = plan_context.get("wf_control_flow_mode")
    action_uuid = plan_context.get("action_uuid")

    ir_fields_notice = """
注意：plan_context 中可能包含 control_flow、group_id/loop_id/menu_items 等“规划阶段IR字段”。
这些字段只用于帮助你理解结构，禁止原样写入 WFWorkflowActionParameters。
你只能输出 Shortcuts 真实需要的参数键（以 action_127 的 paras 为准）。
""".strip()

    control_rules = f"""
控制流强约束（非常重要）：
- 如果该工具的参数规则中包含 "GroupingIdentifier"，且 plan_context.grouping_identifier 非空：
  你必须设置 WFWorkflowActionParameters["GroupingIdentifier"] = "{grouping_identifier}"，不要自己生成新的ID。
- 如果该工具的参数规则中包含 "WFControlFlowMode"，且 plan_context.wf_control_flow_mode 非空：
  你必须设置 WFWorkflowActionParameters["WFControlFlowMode"] = {wf_control_flow_mode}。

提示：WFControlFlowMode 常见含义（仅供避免填反）：
- conditional: 0=If开始, 1=Otherwise(Else), 2=If结束
- choosefrommenu: 0=菜单入口, 1=菜单项分支, 2=菜单结束
- repeat.each / repeat.count: 0=循环入口, 2=循环结束
""".strip()

    uuid_rules = f"""
UUID/引用硬约束（非常重要）：
- 该动作的 UUID 已经给定为：{action_uuid}
- 你必须在 WFWorkflowActionParameters 内写入：WFWorkflowActionParameters["UUID"] = "{action_uuid}"
- 你【禁止】在任何地方“生成/编造/改写”UUID（包括 OutputUUID 等）。
- 当你需要引用上游输出时：
  1) 只能从 available_outputs 中选择一个 OutputName
  2) 并把该条目对应的 OutputUUID【原样复制】到引用结构里
  3) 不允许使用当前动作的 UUID 去替代引用，不允许 new uuid，不允许留空
- 如果 available_outputs 里没有你需要的输出，请改用用户常量输入/文本输入等方式，不要乱引用。
""".strip()

    output_shape_rules = f"""
输出格式强约束（非常重要）：
你必须且只能输出一个 JSON 对象，字段必须是：
- "WFWorkflowActionIdentifier": "{tool_name}"
- "WFWorkflowActionParameters": {{ ... , "UUID": "{action_uuid}" }}

注意：UUID 必须放在 WFWorkflowActionParameters 里面，不允许放在顶层。
""".strip()

    return f"""
用户需求：{user_query}

当前要填的工具：{tool_name}
工具含义：{spec.get("doc","")}
默认输出名：{spec.get("default_output_name","")}

已规划上下文（用于理解结构与依赖）：
{json.dumps(plan_context, ensure_ascii=False)}

可引用的上游输出（引用时请从这里挑选，并原样复制 OutputUUID）：
{json.dumps(available_outputs, ensure_ascii=False)}

参数规则（allowed_types + required/optional + desc）：
{json.dumps(param_rules, ensure_ascii=False)}

常用数据类型模板（只保留本工具会用到的类型，详见 regular_format.json）：
{json.dumps(rf_small, ensure_ascii=False)}

{ir_fields_notice}

{control_rules}

{uuid_rules}

{output_shape_rules}

要求：
1) 必填参数不能缺失
2) 引用上游输出时，必须使用 allowed_types 中合适的引用类型（如 cite_output_as_str / cite_var_as_str / cite_output 等），并且 OutputUUID 必须从 available_outputs 原样复制
3) 只输出 JSON（不要解释、不要多余文本）
""".strip()


# %% 3) run_step3: ensure each action has top-level "UUID"; OutputUUID must copy producer action UUID from available_outputs
from tqdm import tqdm
def run_step3(user_query: str, plan: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Step 3: 逐步为 Step2 的“规划 steps”填充 Shortcuts 参数（WFWorkflowActionParameters）。

    关键点：
    1) GroupingIdentifier（控制流绑定）
       - 只在控制流入口节点生成一次（if_start / loop_start / menu_start）
       - 分支节点与结束节点（else / menu_item / *_end）必须复用同一个 GroupingIdentifier
       - 优先用 Step2 规划里的 *_id / *_id_ref 精准配对；缺失则栈顶兜底

    2) available_outputs（数据流引用）
       - 只存输出引用相关：OutputName / OutputUUID / Type
       - OutputUUID 必须等于“产出该输出的动作 WFWorkflowActionParameters['UUID']”
       - 不混入 GroupingIdentifier

    3) 每个动作都必须在 WFWorkflowActionParameters 内包含 "UUID"
       - 该 UUID 由本函数生成并强制写入（不信任 LLM 自己编 UUID）
       - 引用上游输出时的 OutputUUID 由 LLM 从 available_outputs 复制，本函数不做“瞎修正”
    """
    filled: List[Dict[str, Any]] = []
    available_outputs: List[Dict[str, str]] = []

    steps: List[Dict[str, Any]] = plan.get("steps", [])

    id_map: Dict[str, str] = {}
    control_stack: List[Dict[str, str]] = []

    START_TAGS = {"if_start", "loop_start", "menu_start"}
    END_TAGS = {"if_end", "loop_end", "menu_end"}

    CONTROL_ACTIONS = {
        "is.workflow.actions.conditional": {"if_start": 0, "else": 1, "if_end": 2},
        "is.workflow.actions.repeat.each": {"loop_start": 0, "loop_end": 2},
        "is.workflow.actions.repeat.count": {"loop_start": 0, "loop_end": 2},
        "is.workflow.actions.choosefrommenu": {"menu_start": 0, "menu_item": 1, "menu_end": 2},
    }

    def _control_kind(cf: Optional[str]) -> Optional[str]:
        if not cf:
            return None
        if cf.startswith("if_") or cf == "else":
            return "if"
        if cf.startswith("loop_"):
            return "loop"
        if cf.startswith("menu_"):
            return "menu"
        return None

    def _ir_id_from_node(node: Dict[str, Any], kind: str) -> Optional[str]:
        if kind in ("if", "menu"):
            return node.get("group_id") or node.get("group_id_ref")
        if kind == "loop":
            return node.get("loop_id") or node.get("loop_id_ref")
        return None

    def _wf_mode(tool_id: str, cf: Optional[str]) -> Optional[int]:
        if not cf:
            return None
        mode_map = CONTROL_ACTIONS.get(tool_id)
        if not mode_map:
            return None
        return mode_map.get(cf)

    def _resolve_grouping_identifier(node: Dict[str, Any]) -> Optional[str]:
        cf = node.get("control_flow")
        kind = _control_kind(cf)
        if not kind:
            return None

        ir_id = _ir_id_from_node(node, kind)

        if cf in START_TAGS:
            if not ir_id:
                ir_id = f"{kind}_{node.get('step_index', len(filled))}"
            grouping_id = id_map.get(ir_id)
            if not grouping_id:
                grouping_id = new_uuid()
                id_map[ir_id] = grouping_id

            control_stack.append({
                "kind": kind,
                "ir_id": ir_id,
                "grouping_id": grouping_id,
                "tool_id": node.get("tool_id", ""),
            })
            return grouping_id

        if ir_id and ir_id in id_map:
            return id_map[ir_id]

        for entry in reversed(control_stack):
            if entry["kind"] == kind:
                return entry["grouping_id"]
        return None

    def _maybe_pop_control_stack(node: Dict[str, Any]) -> None:
        cf = node.get("control_flow")
        if cf not in END_TAGS:
            return

        kind = _control_kind(cf)
        if not kind or not control_stack:
            return

        ir_id = _ir_id_from_node(node, kind)

        if ir_id:
            for i in range(len(control_stack) - 1, -1, -1):
                if control_stack[i]["ir_id"] == ir_id:
                    control_stack.pop(i)
                    return

        for i in range(len(control_stack) - 1, -1, -1):
            if control_stack[i]["kind"] == kind:
                control_stack.pop(i)
                return

    def _should_add_output(node: Dict[str, Any]) -> bool:
        tool_id = node.get("tool_id")
        cf = node.get("control_flow")

        if tool_id == "is.workflow.actions.conditional":
            return cf == "if_end"
        if tool_id in ("is.workflow.actions.repeat.each", "is.workflow.actions.repeat.count"):
            return cf == "loop_end"
        if tool_id == "is.workflow.actions.choosefrommenu":
            return cf == "menu_end"

        default_out = action_127.get(tool_id, {}).get("default_output_name")
        return bool(default_out)

    for node in steps:
        tool_id = node.get("tool_id")
        if not tool_id:
            raise ValueError(f"Step3计划节点缺少 tool_id: {node}")

        cf = node.get("control_flow")

        grouping_identifier = _resolve_grouping_identifier(node)
        wf_control_flow_mode = _wf_mode(tool_id, cf)

        # ✅ 当前动作 UUID（只在这里生成一次）
        action_uuid = new_uuid()

        plan_context = {
            "current_step": node,
            "full_plan": steps,
            "grouping_identifier": grouping_identifier,
            "wf_control_flow_mode": wf_control_flow_mode,

            # ✅ 传给 prompt：要求 LLM 写进 Parameters（但我们仍强制注入）
            "action_uuid": action_uuid,

            "ir_id_map": id_map,
            "control_flow_stack": control_stack,
        }

        out = run_llm(
            system_prompt,
            step3_prompt(
                user_query,
                tool_id,
                plan_context,
                action_127,
                regular_format,
                available_outputs,
            ),
            temperature=0.1
        )

        obj = extract_first_json_object(out)

        # ✅ 不信任 LLM：强制正确的 Identifier + Parameters 容器
        obj["WFWorkflowActionIdentifier"] = tool_id
        obj.setdefault("WFWorkflowActionParameters", {})

        # ✅ 关键：UUID 必须包在 WFWorkflowActionParameters 里
        obj["WFWorkflowActionParameters"]["UUID"] = action_uuid

        # ✅ 控制流参数：能确定就强制写（避免 LLM 漏/乱）
        allowed_keys = set(action_127.get(tool_id, {}).get("paras", {}).keys())

        if grouping_identifier is not None and "GroupingIdentifier" in allowed_keys:
            obj["WFWorkflowActionParameters"]["GroupingIdentifier"] = grouping_identifier

        if wf_control_flow_mode is not None and "WFControlFlowMode" in allowed_keys:
            obj["WFWorkflowActionParameters"]["WFControlFlowMode"] = wf_control_flow_mode

        filled.append(obj)

        _maybe_pop_control_stack(node)

        # ✅ 登记默认输出：OutputUUID = 产出者动作 UUID（也就是 Parameters["UUID"]）
        if _should_add_output(node):
            produced_name = (
                action_127.get(tool_id, {}).get("default_output_name")
                or f"Step{node.get('step_index', len(filled)-1)}Output"
            )
            available_outputs.append({
                "OutputName": produced_name,
                "OutputUUID": action_uuid,  # ✅ 不再 new_uuid()
                "Type": "ActionOutput",
            })

    return filled

# 4) example
# user_query = "离开家100米提醒我带钥匙"
# s1 = run_step1(user_query, k=12)
# s2 = run_step2(user_query, s1["selected_tool_ids"])
# filled = run_step3(user_query, s2)
# print(json.dumps(filled, ensure_ascii=False, indent=2))
# %%
STEP4_KEYS = [
    "WFWorkflowInputContentItemClasses",
    "WFWorkflowNoInputBehavior",
    "WFWorkflowTypes",
    "WFWorkflowOutputContentItemClasses",
    "WFWorkflowHasOutputFallback",
    "WFWorkflowHasShortcutInputVariables",
]

def step4_prompt(user_query: str, filled_actions: List[Dict[str, Any]]) -> str:
    """
    让 LLM 只补齐 workflow-level 的少量元字段。
    注意：不要让它改 actions；actions 我们直接用 filled 写入。
    """
    return """
你是Apple Shortcuts（快捷指令）工作流元数据标注助手。
请根据“用户需求”和“动作列表（WFWorkflowActions）”，为该快捷指令补齐 workflow-level 元字段。

用户需求：
""" + user_query + """

动作列表（WFWorkflowActions）：
""" + json.dumps(filled_actions, ensure_ascii=False) + """

你需要输出且只输出一个 JSON 对象，必须包含以下6个key（不要多也不要少）：
1) WFWorkflowInputContentItemClasses: list[str]
2) WFWorkflowNoInputBehavior: object（可为空对象{{}}，或为指定结构）
3) WFWorkflowTypes: list[str]
4) WFWorkflowOutputContentItemClasses: list[str]（无输出一般为空list）
5) WFWorkflowHasOutputFallback: boolean（true/false）
6) WFWorkflowHasShortcutInputVariables: boolean（true/false）

以下是各项介绍：
"WFWorkflowInputContentItemClasses": [
    "输入内容项类型，以list形式填充，多选，可选内容类型包括：WFAppContentItem、WFAppStoreAppContentItem、WFArticleContentItem、WFContactContentItem、WFDateContentItem、WFEmailAddressContentItem、WFFolderContentItem、WFGenericFileContentItem、WFImageContentItem、WFiTunesProductContentItem、WFLocationContentItem、WFDCMapsLinkContentItem、WFAVAssetContentItem、WFPDFContentItem、WFPhoneNumberContentItem、WFRichTextContentItem、WFSafariWebPageContentItem、WFStringContentItem、WFURLContentItem。设定允许哪些类型的数据作为输入。"
],
"WFWorkflowNoInputBehavior": "无输入时的行为配置。可选：1. {\"Name\": \"WFWorkflowNoInputBehaviorGetClipboard\", \"Parameters\": {}}（无输入时从剪贴板获取）；2. {\"Name\": \"WFWorkflowNoInputBehaviorShowError\", \"Parameters\": {\"Error\": \"<提示词>\"}}（无输入时报错并显示提示）；3. {\"Name\": \"WFWorkflowNoInputBehaviorAskForInput\", \"Parameters\": {\"ItemClass\": 从后面单选 \"WFGenericFileContentItem\" | \"WFStringContentItem\" | \"WFPhotoMediaContentItem\" | \"WFContactContentItem\" | \"WFEmailAddressContentItem\" | \"WFMPMediaContentItem\" | \"WFPhoneNumberContentItem\" | \"WFDateContentItem\"}}（无输入时主动请求输入，ItemClass为允许的项）；4. 为空对象{}或省略，代表无输入时直接继续。",
"WFWorkflowTypes": [
    "动作可运行的场景类型list。可选值包括：Watch（手表）、MenuBar（允许加入菜单栏）、ActionExtension（mac：动作扩展）、QuickActions（mac：快速操作）、ReceivesOnScreenContent（mac：接收屏幕内容）。决定快捷指令在哪些环境下可触发。"
],
"WFWorkflowOutputContentItemClasses": [
    "输出内容项类型，以list形式填充，只有有输出才写，一般为空，多选，可选内容类型包括：WFAppContentItem、WFAppStoreAppContentItem、WFArticleContentItem、WFContactContentItem、WFDateContentItem、WFEmailAddressContentItem、WFFolderContentItem、WFGenericFileContentItem、WFImageContentItem、WFiTunesProductContentItem、WFLocationContentItem、WFDCMapsLinkContentItem、WFAVAssetContentItem、WFPDFContentItem、WFPhoneNumberContentItem、WFRichTextContentItem、WFSafariWebPageContentItem、WFStringContentItem、WFURLContentItem。设定允许哪些类型的数据作为输入。"
],
"WFWorkflowHasOutputFallback": "如果无处可输出有兜底吗，一般为false，必须是布尔值，而非字符串，true或者false",
"WFWorkflowHasShortcutInputVariables": "是否在动作里使用了“快捷指令输入”（Shortcut Input）这类变量，必须是布尔值，而非字符串，true或者false"

约束与提示：
- 你只能输出 JSON，不要解释。
- 不要修改动作列表；只标注 workflow-level 这6个key。
- 如果该快捷指令不需要输入（动作自己从剪贴板取），则：
  - WFWorkflowInputContentItemClasses 通常可为空list []
  - WFWorkflowNoInputBehavior 可设为 {{"Name":"WFWorkflowNoInputBehaviorGetClipboard","Parameters":{{}}}} 或者 {{}}（二选一）
- 如果动作里没有引用“Shortcut Input/快捷指令输入”变量，则 WFWorkflowHasShortcutInputVariables=false
""".strip()


DEFAULT_WORKFLOW_META = {
    "WFWorkflowMinimumClientVersionString": "900",
    "WFWorkflowMinimumClientVersion": 900,
    "WFWorkflowIcon": {
        "WFWorkflowIconStartColor": 3679049983,
        "WFWorkflowIconGlyphNumber": 61440
    },
    "WFWorkflowClientVersion": "2510.0.2.1.3",
    "WFWorkflowImportQuestions": [],
    "WFQuickActionSurfaces": [],
}

def run_step4(user_query: str, filled_actions: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    - 让 LLM 返回那6个 workflow-level key
    - 合并默认字段
    - 写入 WFWorkflowActions
    """
    out = run_llm(system_prompt, step4_prompt(user_query, filled_actions), temperature=0.1)

    # 建议你按我之前说的换成 extract_first_json_object；这里先沿用你的正则也能跑
    m = re.search(r"\{.*\}", out, flags=re.S)
    if not m:
        raise ValueError(f"Step4输出里没找到JSON。\n原始输出:\n{out}")
    meta = json.loads(m.group(0))

    # 校验一下 key 是否齐全（很重要，避免 LLM 多/少字段）
    missing = [k for k in STEP4_KEYS if k not in meta]
    extra = [k for k in meta.keys() if k not in STEP4_KEYS]
    if missing:
        raise ValueError(f"Step4缺少字段: {missing}\n返回:\n{meta}")
    if extra:
        raise ValueError(f"Step4多余字段: {extra}\n返回:\n{meta}")

    shortcut = {}
    shortcut.update(DEFAULT_WORKFLOW_META)
    shortcut.update(meta)
    shortcut["WFWorkflowActions"] = filled_actions
    return shortcut

# shortcut_obj = run_step4(user_query, filled)
# %%
# 保存！
def save_shortcut_json(shortcut_obj: Dict[str, Any], user_query: str):
    # 1. 获取今天日期：20260329
    today = datetime.now().strftime("%Y%m%d")
    # 2. 把提示词简化成文件名（去掉特殊字符，保留前18个字）
    feature_name = user_query.strip()[:18].replace(" ", "_").replace("，", "").replace("。", "").replace("/", "").replace("\\", "")
    # 3. 拼接文件名
    filename = f"{today}_{feature_name}.json"
    out_path = f"results/{filename}"
    # 4. 保存
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(shortcut_obj, f, ensure_ascii=False, indent=2)
    print(f"[ok] 已保存快捷指令：{out_path}")

# 4) example
user_query = "在周末，如果今天是周一，就提醒我吃早餐，如果今天是周二，就提醒我吃午餐，如果今天是周三，就提醒我吃晚餐，如果今天是周四，就提醒我吃夜宵，如果今天是周五，就提醒我吃早餐，如果今天是周六，就提醒我吃午餐，如果今天是周日，就提醒我吃晚餐"
s1 = run_step1(user_query, k=12)
print(s1)
s2 = run_step2(user_query, s1["selected_tool_ids"])
print(s2)
filled = run_step3(user_query, s2)
print(json.dumps(filled, ensure_ascii=False, indent=2))
shortcut_obj = run_step4(user_query, filled)
print(json.dumps(shortcut_obj, ensure_ascii=False, indent=2))
# 执行保存（自动带日期 + 功能名）
save_shortcut_json(shortcut_obj, user_query)