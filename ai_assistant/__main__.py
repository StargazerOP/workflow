# -*- coding: utf-8 -*-
"""
AI Assistant 独立运行入口
支持命令行调用，可脱离项目独立使用

使用方法:
    # 在项目根目录下运行
    python -m ai_assistant --mode suggest --input "我想保存图片"
    python -m ai_assistant --mode explain --input "这个节点是做什么的"
    python -m ai_assistant --mode generate --input "帮我生成一个下载图片的工作流"
    python -m ai_assistant --interactive  # 交互模式
    python -m ai_assistant --develop      # 开发模式（手动粘贴 LLM 输出）
"""

import argparse
import json
import sys
import os
import pickle
import logging
import re

# 确保可以找到项目根目录的模块
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# 导入 BGE-M3 模型
from FlagEmbedding import BGEM3FlagModel

from ai_assistant.core import AIAssistant
from ai_assistant.config import AIConfig

# ==========================================
# 语义搜索 - LiteSearcher 类
# ==========================================
class LiteSearcher:
    """基于BGE-M3模型的语义搜索器"""
    def __init__(self, data_path, name_vecs_path, desc_vecs_path, model_name):
        print(">>> 正在初始化 Lite 搜索器...")

        # 1. 加载原始数据 (只为了最后根据 index 取 shortcut 内容)
        try:
            with open(data_path, 'r', encoding='utf-8') as f:
                self.raw_data = json.load(f)
                # 兼容处理：如果根节点是 dict 且有 shortcut_history_list key
                if isinstance(self.raw_data, dict) and 'shortcut_history_list' in self.raw_data:
                    self.shortcuts = self.raw_data['shortcut_history_list']
                else:
                    self.shortcuts = self.raw_data
            print(f"1. 原始数据加载完毕，共 {len(self.shortcuts)} 条")
        except Exception as e:
            print(f"Error loading data: {e}")
            self.shortcuts = []

        # 2. 加载预计算的向量 (PKL)
        print("2. 正在加载向量缓存...")
        with open(name_vecs_path, 'rb') as f:
            self.name_vecs = pickle.load(f)
        with open(desc_vecs_path, 'rb') as f:
            self.desc_vecs = pickle.load(f)
        print(f"   向量加载完毕. Name shape: {self.name_vecs.shape}, Desc shape: {self.desc_vecs.shape}")

        # 3. 初始化 BGE-M3 模型 (仅用于编码 Query)
        print(f"3. 正在加载模型 {model_name}...")
        self.model = BGEM3FlagModel(model_name, use_fp16=True)
        print(">>> 初始化完成")

    def search(self, query, top_k=5, alpha=0.6):
        """
        执行语义搜索
        alpha: 权重系数，越大越看重 name 的匹配度 (0.6 表示 name占60%, desc占40%)
        """
        # 1. 编码 Query
        query_emb = self.model.encode([query],
                                      batch_size=1,
                                      max_length=128)['dense_vecs']

        # 2. 计算相似度 (矩阵乘法 / 点积)
        score_name = self.name_vecs @ query_emb.T
        score_desc = self.desc_vecs @ query_emb.T

        # 展平为一维数组
        score_name = score_name.flatten()
        score_desc = score_desc.flatten()

        # 3. 加权融合分数
        final_scores = score_name * alpha + score_desc * (1 - alpha)

        # 4. 获取 Top K 的索引
        top_indices = final_scores.argsort()[::-1][:top_k]

        # 5. 组装结果
        result_list = []
        print(f"\n>>> 搜索词: [{query}]")
        for rank, idx in enumerate(top_indices):
            item = self.shortcuts[idx]
            score = final_scores[idx]

            print(f"Rank {rank + 1}: {item.get('NameINStore', '无名称')} (Score: {score:.4f})")

            target_content = item.get("shortcut", "")
            result_json = {
                "index": int(idx),
                "score": float(score),
                "name": item.get('name'),
                "shortcut": target_content
            }
            result_list.append(result_json)

        return result_list

# ==========================================
# 全局变量与语义搜索配置
# ==========================================
# 全局变量，用于存储搜索器实例
global_searcher = None

# 语义搜索配置路径
SEMANTIC_SEARCH_DATA_PATH = '5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json'
SEMANTIC_SEARCH_NAME_VEC_PKL = 'name_vecs_2474.pkl'
SEMANTIC_SEARCH_DESC_VEC_PKL = 'desc_vecs_2474.pkl'
SEMANTIC_SEARCH_MODEL_PATH = (
    os.getenv('BGE_M3_MODEL_PATH') or
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models', 'bge-m3')
)

# ==========================================
# 初始化语义搜索器
# ==========================================
def init_semantic_searcher():
    """初始化语义搜索器"""
    global global_searcher
    try:
        if os.path.exists(SEMANTIC_SEARCH_DATA_PATH) and os.path.exists(SEMANTIC_SEARCH_NAME_VEC_PKL) and os.path.exists(SEMANTIC_SEARCH_DESC_VEC_PKL):
            global_searcher = LiteSearcher(
                SEMANTIC_SEARCH_DATA_PATH, 
                SEMANTIC_SEARCH_NAME_VEC_PKL, 
                SEMANTIC_SEARCH_DESC_VEC_PKL, 
                SEMANTIC_SEARCH_MODEL_PATH
            )
            logging.info("✅ 语义搜索器初始化成功")
        else:
            logging.warning("⚠️ 警告: 语义搜索数据文件不存在，语义搜索功能将不可用")
            logging.warning(f"   数据文件: {os.path.exists(SEMANTIC_SEARCH_DATA_PATH)}")
            logging.warning(f"   Name向量: {os.path.exists(SEMANTIC_SEARCH_NAME_VEC_PKL)}")
            logging.warning(f"   Desc向量: {os.path.exists(SEMANTIC_SEARCH_DESC_VEC_PKL)}")
    except Exception as e:
        logging.error(f"❌ 语义搜索器初始化失败: {e}", exc_info=True)
        global_searcher = None

# ==========================================
# 功能函数定义
# ==========================================
def print_banner():
    """打印欢迎横幅"""
    banner = """
╔══════════════════════════════════════════════════════════════╗
║                    🤖 AI Assistant v1.0                      ║
║              工作流智能助手 - 独立运行模式                    ║
╠══════════════════════════════════════════════════════════════╣
║  功能模式:                                                   ║
║    • suggest  - 工具推荐 (根据需求推荐合适的工具)            ║
║    • explain  - 解释说明 (解释工作流节点的功能)              ║
║    • generate - 生成工作流 (根据需求生成完整工作流)          ║
╚══════════════════════════════════════════════════════════════╝
"""
    print(banner)


def print_config_info(config: AIConfig):
    """打印配置信息"""
    print("\n📋 当前配置:")
    print(f"   • API Base URL: {config.base_url}")
    print(f"   • 模型: {config.model}")
    print(f"   • Temperature: {config.temperature}")
    print(f"   • 工具数据路径: {config.tools_data_path}")
    print(f"   • 工具数据文件存在: {'✅' if os.path.exists(config.tools_data_path) else '❌ 未找到'}")
    print()


def run_suggest(assistant: AIAssistant, user_input: str, stream: bool = True):
    """运行工具推荐模式"""
    print(f"\n🔧 [工具推荐] 正在分析需求: \"{user_input}\"\n")
    print("-" * 60)
    
    if stream:
        for token in assistant.suggest_tools(user_input, stream=True):
            print(token, end="", flush=True)
        print("\n" + "-" * 60)
    else:
        result = assistant.suggest_tools(user_input, stream=False)
        print(result)
        print("-" * 60)


def run_explain(assistant: AIAssistant, user_input: str, workflow_file: str = None):
    """运行解释模式"""
    print(f"\n💡 [解释模式] 问题: \"{user_input}\"\n")
    
    # 加载工作流数据（如果提供）
    workflow_data = {"nodes": {}}
    selected_node_ids = []
    
    if workflow_file and os.path.exists(workflow_file):
        try:
            with open(workflow_file, 'r', encoding='utf-8') as f:
                workflow_data = json.load(f)
            # 默认选择所有非开始节点
            selected_node_ids = [nid for nid in workflow_data.get('nodes', {}).keys() if nid != 'node_1']
            print(f"   已加载工作流文件: {workflow_file}")
            print(f"   节点数量: {len(selected_node_ids)}")
        except Exception as e:
            print(f"   ⚠️ 加载工作流文件失败: {e}")
    else:
        print("   ⚠️ 未提供工作流文件，将使用空工作流")
    
    print("-" * 60)
    
    for token in assistant.explain_workflow(user_input, selected_node_ids, workflow_data, stream=True):
        print(token, end="", flush=True)
    print("\n" + "-" * 60)


def run_generate(assistant: AIAssistant, user_input: str, stream: bool = True, is_develop: bool = False):
    """
    运行生成模式（适配统一生成逻辑：四步生成法，支持模板参考）  # 注释修改：三步 → 四步
    :param is_develop: 是否为开发模式（手动粘贴 LLM 输出）
    """
    print(f"\n🎨 [生成工作流] 需求: \"{user_input}\"\n")
    print("-" * 60)
    
    try:
        if is_develop:
            # 替换为改造后的灵活步骤函数（若该函数已适配四步，此处无需额外修改，仅保持调用即可）
            print("⚠️ 开发模式已启用，将使用手动粘贴LLM输出的灵活步骤生成...")
            run_flexible_steps_develop(assistant, user_input)  # 若该函数内部是四步逻辑，此处无需改动
        else:
            # 正常模式：直接调用core的统一四步生成法（内置模板检测+参考）  # 注释修改：三步 → 四步
            result = assistant.generate_workflow_four_steps(
                user_input=user_input,
                workflow_data=None,
                stream=stream
            )
            
            if stream:
                # 流式输出：逐段打印
                for token in result:
                    print(token, end="", flush=True)
            else:
                # 非流式输出：打印完整结果
                print(json.dumps(result, ensure_ascii=False, indent=2))
    
    except Exception as e:
        print(f"\n❌ 生成失败: {str(e)}")
        logging.error(f"生成工作流失败: {e}", exc_info=True)
    
    print("\n" + "-" * 60)
    
    
    
# ==========================================
# 开发模式辅助函数（改造后：步骤配置化，支持灵活扩展）
# ==========================================
def copy_to_clipboard(text: str):
    """复制文本到剪贴板"""
    try:
        import pyperclip
        pyperclip.copy(text)
        print("✅ [已复制到剪贴板]")
        return True
    except ImportError:
        print("⚠️ pyperclip 未安装，请手动复制以下内容")
        return False

def read_multiline_input() -> str:
    """
    读取多行输入，遇到空行结束
    """
    print("请粘贴 LLM 输出（输入空行结束）：")
    lines = []
    while True:
        try:
            line = input()
            if line == "":
                break
            lines.append(line)
        except EOFError:
            break
    return "\n".join(lines)

def manual_llm_caller(system_prompt: str, user_prompt: str) -> str:
    """
    开发模式的 LLM 调用器：复制 prompt 到剪贴板，等待用户粘贴输出
    """
    print("\n" + "=" * 60)
    print("📋 [开发模式] 请将以下 prompt 复制到 LLM 中")
    print("=" * 60)
    
    full_prompt = f"[System]\n{system_prompt}\n\n[User]\n{user_prompt}"
    
    if not copy_to_clipboard(full_prompt):
        print(full_prompt)
    
    print("=" * 60)
    
    response = read_multiline_input()
    return response

def parse_llm_response(response: str, parse_type: str) -> any:
    """
    通用化 LLM 响应解析函数（支持不同步骤的解析需求）
    parse_type: "array"（JSON 数组）、"object"（JSON 对象）
    """
    try:
        if parse_type == "array":
            # 匹配 JSON 数组
            match = re.search(r'\[.*\]', response, flags=re.S)
            if match:
                return json.loads(match.group(0))
            else:
                return json.loads(response)
        elif parse_type == "object":
            # 匹配 JSON 对象
            match = re.search(r'\{.*\}', response, flags=re.S)
            if match:
                return json.loads(match.group(0))
            else:
                return json.loads(response)
        else:
            raise ValueError(f"不支持的解析类型：{parse_type}")
    except Exception as e:
        raise Exception(f"解析失败：{e}\n请检查输出格式是否为符合要求的 JSON")

def run_flexible_steps_develop(assistant: AIAssistant, user_input: str):
    """
    改造后：灵活步骤生成（支持三步/四步，配置化扩展）
    无需依赖 AIAssistant 的 get_stepX_prompt 方法
    """
    print(f"\n🎨 [灵活步骤生成 - 开发模式] 需求: \"{user_input}\"\n")
    print("=" * 60)
    print("此模式下，每一步都会将 prompt 复制到剪贴板，")
    print("请手动在其他 LLM 中获取输出后粘贴回来。")
    print("=" * 60)
    
    # --------------------------
    # 步骤配置列表（核心：扩展步骤只需在这里追加配置）
    # 每个步骤包含：name（步骤名称）、sys_prompt（系统提示词）、user_prompt_tpl（用户提示词模板）、parse_type（解析类型）、output_key（输出存储键）
    # --------------------------
    steps_config = [
        {
            "name": "工具初筛",
            "sys_prompt": """
你是一个工作流工具筛选专家，你的任务是根据用户的需求，从可用工具中筛选出最相关的工具 ID 列表。
要求：
1. 只返回 JSON 数组格式，数组中包含工具 ID 字符串
2. 工具 ID 必须是可用工具中存在的
3. 筛选结果控制在 3-10 个之间，优先选择与用户需求高度匹配的工具
4. 不要添加任何额外的解释和说明，只返回纯 JSON 数组
""".strip(),
            "user_prompt_tpl": "用户需求：{user_input}\n请根据该需求筛选出合适的工具 ID 列表，仅返回 JSON 数组格式。",
            "parse_type": "array",
            "output_key": "selected_tool_ids"
        },
        {
            "name": "规划工作流步骤",
            "sys_prompt": """
你是一个工作流规划专家，你的任务是根据用户需求和已筛选的工具 ID，规划出清晰的工作流执行步骤。
要求：
1. 只返回 JSON 对象格式，该对象必须包含 "steps" 数组字段
2. "steps" 数组中的每个元素包含 "tool_id"（工具 ID）和 "purpose"（步骤用途描述）两个字段
3. 步骤要符合逻辑，按执行顺序排列，每个步骤对应一个已筛选的工具 ID
4. 不要添加任何额外的解释和说明，只返回纯 JSON 对象
""".strip(),
            "user_prompt_tpl": "用户需求：{user_input}\n已筛选工具 ID 列表：{selected_tool_ids}\n请根据该需求和工具列表，规划工作流步骤，仅返回包含 \"steps\" 数组的 JSON 对象。",
            "parse_type": "object",
            "output_key": "plan"
        },
        {
            "name": "逐步填充参数",
            "sys_prompt": """
你是一个工作流参数填充专家，你的任务是为工作流的每个步骤填充具体、可执行的参数。
要求：
1. 只返回 JSON 对象格式，该对象包含 "tool_id"（工具 ID）、"params"（参数键值对）两个核心字段
2. "params" 中的参数要符合对应工具的使用要求，尽可能具体、可直接执行
3. 可以参考可用输出列表，合理引用上一步骤的输出结果
4. 不要添加任何额外的解释和说明，只返回纯 JSON 对象
""".strip(),
            "user_prompt_tpl": "",  # 该步骤是循环执行，单独处理模板
            "parse_type": "object",
            "output_key": "filled_steps"
        }
        # --------------------------
        # 扩展四步走示例：在这里追加第四步配置
        # {
        #     "name": "第四步：验证工作流",
        #     "sys_prompt": "验证提示词...",
        #     "user_prompt_tpl": "用户需求：{user_input}\n已生成工作流：{filled_steps}\n请验证...",
        #     "parse_type": "object",
        #     "output_key": "validation_result"
        # }
        # --------------------------
    ]
    
    # 存储各步骤的输出结果
    step_outputs = {
        "user_input": user_input,
        "filled_steps": [],
        "available_outputs": []
    }
    
    # --------------------------
    # 执行前 N 步（除了「逐步填充参数」，它是循环执行）
    # --------------------------
    for step_config in steps_config[:2]:  # 先执行前两步（工具初筛、规划步骤）
        step_name = step_config["name"]
        sys_prompt = step_config["sys_prompt"]
        user_prompt_tpl = step_config["user_prompt_tpl"]
        parse_type = step_config["parse_type"]
        output_key = step_config["output_key"]
        
        print(f"\n📋 [Step {len(step_outputs.keys())-2}/3] {step_name}")
        print("-" * 60)
        
        # 动态渲染用户提示词（替换模板中的变量）
        user_prompt = user_prompt_tpl.format(**step_outputs)
        
        # 调用 LLM 手动交互
        response = manual_llm_caller(sys_prompt, user_prompt)
        
        # 解析响应结果
        try:
            result = parse_llm_response(response, parse_type)
            step_outputs[output_key] = result
            print(f"✅ [{step_name}] 解析成功")
            # 额外处理：规划步骤后提取 steps 列表
            if output_key == "plan":
                step_outputs["steps"] = result.get("steps", [])
                print(f"   规划了 {len(step_outputs['steps'])} 个执行步骤")
        except Exception as e:
            print(f"❌ [{step_name}] {e}")
            return
    
    # 检查是否有规划的步骤
    if not step_outputs.get("steps"):
        print("❌ 未规划到任何工作流步骤，终止生成")
        return
    
    # --------------------------
    # 执行第三步：逐步填充参数（循环处理每个规划步骤）
    # --------------------------
    step_config = steps_config[2]
    sys_prompt = step_config["sys_prompt"]
    parse_type = step_config["parse_type"]
    
    print(f"\n📋 [Step 3/3] {step_config['name']}")
    print("-" * 60)
    
    for i, step in enumerate(step_outputs["steps"]):
        tool_id = step.get('tool_id', '')
        purpose = step.get('purpose', '')
        
        print(f"\n[{i+1}/{len(step_outputs['steps'])}] 填充工具: {tool_id}")
        print(f"    用途: {purpose}")
        
        # 动态生成当前步骤的用户提示词
        user_prompt = f"""
        用户需求：{step_outputs['user_input']}
        当前步骤：{json.dumps(step, ensure_ascii=False)}
        整体工作流规划：{json.dumps(step_outputs['plan'], ensure_ascii=False)}
        可用上一步输出：{json.dumps(step_outputs['available_outputs'], ensure_ascii=False)}
        请为当前步骤填充具体参数，仅返回包含 "tool_id" 和 "params" 的 JSON 对象。
        """.strip()
        
        # 调用 LLM 手动交互
        response = manual_llm_caller(sys_prompt, user_prompt)
        
        # 解析响应结果
        try:
            filled_step = parse_llm_response(response, parse_type)
            step_outputs["filled_steps"].append(filled_step)
            
            # 生成输出信息
            import uuid
            spec = assistant.available_tools.get(tool_id, {})
            produced_name = spec.get('default_output_name') or f"Step{i}Output"
            step_outputs["available_outputs"].append({
                "OutputName": produced_name,
                "OutputUUID": str(uuid.uuid4()).upper(),
                "Type": "ActionOutput"
            })
            
            print(f"    ✅ 完成")
        except Exception as e:
            print(f"    ❌ 失败: {e}")
            step_outputs["filled_steps"].append({"tool_name": tool_id, "params": {}, "error": str(e)})
    
    # --------------------------
    # 执行第四步（如果扩展了四步走，在这里添加逻辑）
    # --------------------------
    # if len(steps_config) >= 4:
    #     step_config = steps_config[3]
    #     ... 参考前两步的执行逻辑 ...
    
    # --------------------------
    # 输出最终结果
    # --------------------------
    print("\n" + "=" * 60)
    print("🎉 灵活步骤生成完成！")
    print("=" * 60)
    
    result = {
        "selected_tools": step_outputs.get("selected_tool_ids", []),
        "plan": step_outputs.get("plan", {}),
        "filled_steps": step_outputs.get("filled_steps", []),
        # "validation_result": step_outputs.get("validation_result", {})  # 四步走扩展字段
    }
    
    print(json.dumps(result, ensure_ascii=False, indent=2))
    
    # 保存结果
    output_file = "flexible_steps_result.json"
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(f"\n📁 结果已保存到: {output_file}")
    



def interactive_mode(assistant: AIAssistant):
    """交互模式（改造：生成模式自动模板检测+兜底三步，支持开发模式）"""
    print_banner()
    print("进入交互模式，输入 'quit' 或 'exit' 退出\n")
    
    while True:
        try:
            # 选择模式
            print("\n请选择功能模式:")
            print("  1. suggest  - 工具推荐")
            print("  2. explain  - 解释说明")
            print("  3. generate - 生成工作流（自动模板检测，无模板则4步生成）")
            print("  q. 退出")
            
            mode_choice = input("\n请输入选项 (1/2/3/q): ").strip().lower()
            
            if mode_choice in ['q', 'quit', 'exit']:
                print("\n👋 再见！")
                break
            
            mode_map = {'1': 'suggest', '2': 'explain', '3': 'generate'}
            mode = mode_map.get(mode_choice, mode_choice)
            
            if mode not in ['suggest', 'explain', 'generate']:
                print("❌ 无效的选项，请重新选择")
                continue
            
            # 获取用户输入
            user_input = input(f"\n请输入您的{'需求描述' if mode == 'suggest' else '问题' if mode == 'explain' else '工作流需求'}: ").strip()
            
            if not user_input:
                print("❌ 输入不能为空")
                continue
            
            # 执行对应功能
            if mode == 'suggest':
                run_suggest(assistant, user_input)
            elif mode == 'explain':
                workflow_file = input("请输入工作流文件路径 (可选，直接回车跳过): ").strip()
                run_explain(assistant, user_input, workflow_file if workflow_file else None)
            elif mode == 'generate':
                # 交互模式下，询问是否使用开发模式
                dev_choice = input("是否使用开发模式？(手动粘贴LLM输出，n/Y): ").strip().lower()
                is_develop = dev_choice in ['y', 'yes', '1']
                # 调用改造后的生成函数
                run_generate(assistant, user_input, stream=True, is_develop=is_develop)
                
        except KeyboardInterrupt:
            print("\n\n👋 再见！")
            break
        except Exception as e:
            print(f"\n❌ 发生错误: {e}")
# ==========================================
# 主函数（程序入口）
# ==========================================
def main():
    """主函数（改造后：移除独立三步分支，生成模式自动模板检测+兜底三步）"""
    parser = argparse.ArgumentParser(
        description='AI Assistant - 工作流智能助手独立运行工具',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
        示例用法:
        # 工具推荐
        python -m ai_assistant --mode suggest --input "我想保存图片到相册"
        
        # 解释工作流
        python -m ai_assistant --mode explain --input "这个循环是做什么的" --workflow workflow.json
        
        # 生成工作流（自动模板检测，无模板则三步生成）
        python -m ai_assistant --mode generate --input "帮我生成一个下载网页图片的工作流"
        
        # 生成工作流-开发模式（手动粘贴LLM输出，无模板时生效）
        python -m ai_assistant --mode generate --input "离开家100米提醒我带钥匙" --develop
        
        # 交互模式
        python -m ai_assistant --interactive
        
        # 使用自定义配置
        python -m ai_assistant --mode suggest --input "保存图片" --tools-path ./my_tools.json

        配置文件说明:
        工具数据文件 (必需): 包含所有可用工具的 JSON 文件
            默认路径: static/js/data/3_all_api2info_name_summary.json
            可通过 --tools-path 指定自定义路径
            
        API 配置 (必需): 需要有效的 OpenAI 兼容 API
            可通过环境变量设置:
            OPENAI_API_KEY - API 密钥
            OPENAI_BASE_URL - API 基础 URL
            LLM_MODEL - 模型名称
        """
    )
    
    parser.add_argument('--mode', '-m', 
                        choices=['suggest', 'explain', 'generate'],
                        help='运行模式: suggest(工具推荐), explain(解释), generate(生成)')
    
    parser.add_argument('--input', '-i', 
                        type=str,
                        help='用户输入的需求或问题')
    
    parser.add_argument('--workflow', '-w',
                        type=str,
                        help='工作流 JSON 文件路径 (explain 模式使用)')
    
    parser.add_argument('--interactive', '-I',
                        action='store_true',
                        help='进入交互模式')
    
    parser.add_argument('--tools-path', '-t',
                        type=str,
                        help='工具数据文件路径 (默认: static/js/data/3_all_api2info_name_summary.json)')
    
    parser.add_argument('--api-key', '-k',
                        type=str,
                        help='OpenAI API Key (也可通过 OPENAI_API_KEY 环境变量设置)')
    
    parser.add_argument('--base-url', '-u',
                        type=str,
                        help='API Base URL (也可通过 OPENAI_BASE_URL 环境变量设置)')
    
    parser.add_argument('--model',
                        type=str,
                        help='模型名称 (默认: qwen-max)')
    
    parser.add_argument('--no-stream',
                        action='store_true',
                        help='禁用流式输出')
    
    parser.add_argument('--show-config',
                        action='store_true',
                        help='显示当前配置信息')
    
    parser.add_argument('--develop', '-D',
                        action='store_true',
                        help='开发模式：手动粘贴 LLM 输出（生成模式无模板时生效）')

    args = parser.parse_args()
    
    # 如果没有任何参数，进入交互模式
    if len(sys.argv) == 1:
        args.interactive = True
    
    # 创建配置
    config = AIConfig.from_env()
    
    # 应用命令行参数覆盖配置
    if args.tools_path:
        config.tools_data_path = args.tools_path
    if args.api_key:
        config.api_key = args.api_key
    if args.base_url:
        config.base_url = args.base_url
    if args.model:
        config.model = args.model
    
    # 显示配置信息
    if args.show_config:
        print_banner()
        print_config_info(config)
        return
    
    # 验证配置
    try:
        config.validate()
    except ValueError as e:
        print(f"\n❌ 配置错误: {e}")
        print("\n💡 提示: 请确保工具数据文件存在，或使用 --tools-path 指定正确的路径")
        print("   默认路径: static/js/data/3_all_api2info_name_summary.json")
        sys.exit(1)
    
    # 初始化语义搜索器
    print("\n⏳ 正在初始化语义搜索器...")
    init_semantic_searcher()
    
    # 初始化 AI 助手
    try:
        print("\n⏳ 正在初始化 AI 助手...")
        assistant = AIAssistant(config, searcher=global_searcher)
        print("✅ 初始化成功！")
    except Exception as e:
        print(f"\n❌ 初始化失败: {e}")
        sys.exit(1)
    
    # 交互模式
    if args.interactive:
        interactive_mode(assistant)
        return
    
    # 命令行模式：无独立三步分支，所有生成走统一的run_generate
    if not args.mode:
        print("❌ 请指定运行模式 (--mode) 或使用交互模式 (--interactive)")
        parser.print_help()
        sys.exit(1)
    
    if not args.input:
        print("❌ 请提供输入内容 (--input)")
        sys.exit(1)
    
    stream = not args.no_stream
    
    if args.mode == 'suggest':
        run_suggest(assistant, args.input, stream)
    elif args.mode == 'explain':
        run_explain(assistant, args.input, args.workflow)
    elif args.mode == 'generate':
        # 调用改造后的生成函数，传入开发模式标识
        run_generate(assistant, args.input, stream, is_develop=args.develop)


if __name__ == '__main__':
    main()