# -*- coding: utf-8 -*-
"""
AI Assistant Core Module
AI助手核心模块 - 包含三大核心功能（统一生成逻辑：四步生成法，支持模板参考+元数据补齐）
"""

import json
import logging
import re
import sys
import os
import glob
import traceback
import uuid
from typing import Dict, Any, List, Optional, Generator, Union
from openai import OpenAI

from .config import AIConfig
from .tool_filter import filter_tools
from .prompts import PromptBuilder

# -------------------------- 日志配置（优化：格式更简洁，避免重复输出） --------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger(__name__)

# -------------------------- 常量定义 --------------------------
# LLM响应清理相关常量
REGEX_MD_CODE_BLOCK = r'^```(?:json)?\s*\n?'
REGEX_MD_CODE_BLOCK_END = r'\n?```\s*$'
REGEX_JSON_ARRAY = r'\[[\s\S]*?\]'
REGEX_JSON_OBJECT = r'\{[\s\S]*\}'

# 工作流生成相关常量
DEFAULT_TOOL_FILTER_COUNT = 30
MAX_WORKFLOW_STEPS = 30
DEFAULT_TEMPLATE_THRESHOLD = 1
JSON_CONTENT_TRUNCATE_LENGTH = 2000
NODE_DISPLAY_TRUNCATE_COUNT = 10

# Step4 元数据相关常量
STEP4_REQUIRED_META_KEYS = [
    "WFWorkflowInputContentItemClasses",
    "WFWorkflowNoInputBehavior",
    "WFWorkflowTypes",
    "WFWorkflowOutputContentItemClasses",
    "WFWorkflowHasOutputFallback",
    "WFWorkflowHasShortcutInputVariables",
]

DEFAULT_WORKFLOW_BASE_META = {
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

# 解释性问题关键词常量
EXPLANATORY_KEYWORDS = {
    "什么", "解释", "干什么", "做什么", "为什么", "怎么",
    "why", "what", "explain", "how", "describe"
}

# ========== 固定路径常量 ==========
ACTION_127_PATH = r"actions/action_127.json"
REGULAR_FORMAT_PATH = r"actions/regular_format.json"


class AIAssistant:
    """
    AI助手核心类（统一生成逻辑：四步生成法，支持模板参考+元数据补齐）
    
    保持原有核心接口，与sc_direct.py完全兼容，提供：
    1.  工具推荐功能
    2.  工作流解释与编辑功能
    3.  下一步工具预测功能
    4.  四步式工作流生成功能（三步核心+元数据补齐）
    5.  模板匹配与加载功能
    6.  支持 regular_format 格式模板（提升复杂参数填充准确性）
    """
    
    def __init__(self, config: Optional[AIConfig] = None, searcher: Any = None):
        """
        初始化AI助手
        
        Args:
            config: AI配置对象，如果为None则使用默认配置
            searcher: 语义搜索器实例（可选），用于模板匹配功能
                      支持依赖注入，如果为None则模板匹配将使用文件名回退方案
        """
        self.config = config or AIConfig()
        self.config.validate()
        
        # 语义搜索器（支持依赖注入，保持原有逻辑）
        self.searcher = searcher
        
        # 初始化OpenAI客户端（保持原有配置，确保与sc_direct.py兼容）
        self.client = OpenAI(
            api_key=self.config.api_key,
            base_url=self.config.base_url,
        )
        
        # 加载可用工具、regular_format 格式模板和Prompt构建器（新增：regular_format）
        self.available_tools = self._load_tools()
        self.regular_format = self._load_regular_format()  # 新增：加载格式模板
        self.prompt_builder = PromptBuilder()
        
        # 初始化日志（优化：补充工具数量、格式模板明细，提升可追溯性）
        logger.info(f"✅ AI助手初始化成功，加载了 {len(self.available_tools)} 个工具")
        logger.info(f"✅ 加载了 {len(self.regular_format)} 个常用数据格式模板")
        if self.searcher:
            logger.info("✅ 语义搜索器已注入，模板匹配功能可用")
        else:
            logger.warning("⚠️ 语义搜索器未注入，模板匹配将使用文件名回退方案")
    def __init__(self, config: Optional[AIConfig] = None, searcher: Any = None):
        """
        初始化AI助手（新增：配置兜底，对齐 sc_direct.py 固定路径）
        
        Args:
            config: AI配置对象，如果为None则使用默认配置
            searcher: 语义搜索器实例（可选），用于模板匹配功能
        """
        self.config = config or AIConfig()
        self.config.validate()
        
        # 语义搜索器（支持依赖注入）
        self.searcher = searcher
        
        # ========== 核心改造：配置兜底（对齐 sc_direct.py） ==========
        # 1. tools_data_path 兜底：配置无效/不存在时，使用 ACTION_127_PATH
        if not hasattr(self.config, 'tools_data_path') or not self.config.tools_data_path or not os.path.exists(os.path.abspath(self.config.tools_data_path)):
            self.config.tools_data_path = ACTION_127_PATH
            logger.warning(f"⚠️  配置的工具数据路径无效，自动兜底到：{ACTION_127_PATH}")
        
        # 2. regular_format_path 兜底：配置无效/不存在时，使用 REGULAR_FORMAT_PATH
        if not hasattr(self.config, 'regular_format_path') or not self.config.regular_format_path or not os.path.exists(os.path.abspath(self.config.regular_format_path)):
            self.config.regular_format_path = REGULAR_FORMAT_PATH
            logger.warning(f"⚠️  配置的 regular_format 路径无效，自动兜底到：{REGULAR_FORMAT_PATH}")
        
        # 初始化OpenAI客户端
        self.client = OpenAI(
            api_key=self.config.api_key,
            base_url=self.config.base_url,
        )
        
        # 加载可用工具、regular_format 格式模板和Prompt构建器
        self.available_tools = self._load_tools()  # 改造后：加载 action_127 详细格式
        self.regular_format = self._load_regular_format()
        self.prompt_builder = PromptBuilder()
        
        # 初始化日志（优化：补充详细工具信息）
        logger.info(f"✅ AI助手初始化成功，加载了 {len(self.available_tools)} 个工具（详细格式）")
        logger.info(f"✅ 加载了 {len(self.regular_format)} 个常用数据格式模板")
        
        # 新增：打印示例工具信息，验证加载结果
        if self.available_tools:
            sample_tool_id = next(iter(self.available_tools))
            sample_tool_spec = self.available_tools[sample_tool_id]
            sample_paras_keys = list(sample_tool_spec.get('paras', {}).keys())[:3]  # 只取前3个参数避免日志过长
            logger.info(f"📌 示例工具验证：{sample_tool_id} | doc={sample_tool_spec.get('doc', '无描述')[:50]}... | 前3个参数={sample_paras_keys}")
        
        if self.searcher:
            logger.info("✅ 语义搜索器已注入，模板匹配功能可用")
        else:
            logger.warning("⚠️  语义搜索器未注入，模板匹配将使用文件名回退方案")
    # -------------------------- 基础加载方法（新增：_load_regular_format，优化：_load_tools） --------------------------
    def _load_tools(self) -> Dict[str, Any]:
        """
        加载工具数据（优先 sc_direct.py 的 action_127.json 详细格式）
        字段标准化：确保所有工具都有 doc/paras/default_output_name 等关键字段，兼容旧格式
        Returns:
            工具字典（tool_name -> tool_spec），加载失败返回空字典
        """
        try:
            # 校验工具文件路径是否存在
            tool_file_path = os.path.abspath(self.config.tools_data_path)
            if not os.path.exists(tool_file_path):
                raise FileNotFoundError(f"工具数据文件不存在: {tool_file_path}")
            
            with open(tool_file_path, 'r', encoding='utf-8') as f:
                tools = json.load(f)
            
            # 校验工具数据格式是否为字典
            if not isinstance(tools, dict):
                logger.error("工具数据格式无效，必须为JSON字典")
                return {}
            
            # ========== 核心：字段标准化（对齐 sc_direct.py） ==========
            for tool_id, spec in tools.items():
                # 1. 描述字段：双向兼容，优先 doc → 兜底 一句话中文描述 → 默认值
                spec['doc'] = spec.get('doc') or spec.get('一句话中文描述', '无详细描述')
                spec['一句话中文描述'] = spec.get('一句话中文描述') or spec.get('doc', '无详细描述')
                
                # 2. paras 字段：确保是字典，缺失则为空字典，无效格式则重置
                paras = spec.get('paras', {})
                if not isinstance(paras, dict):
                    spec['paras'] = {}
                    logger.warning(f"⚠️  工具 {tool_id} 的 paras 格式无效，已重置为空字典")
                else:
                    spec['paras'] = paras  # 保留原始详细参数规则
                
                # 3. default_output_name 字段：缺失则默认填充 Step+工具ID 简化名
                spec['default_output_name'] = spec.get('default_output_name', f"Step_{tool_id.split('.')[-1]}_Output")
                
                # 4. output_type 字段：缺失则默认 unknown，用于上游输出类型标识
                spec['output_type'] = spec.get('output_type', 'unknown')
                
                # 5. 补充其他必要字段（避免后续逻辑报错）
                spec['中文名称'] = spec.get('中文名称', tool_id)
                spec['英文名称'] = spec.get('英文名称', tool_id)
            
            logger.info(f"✅ 成功加载详细工具数据: {len(tools)} 个工具（来自：{tool_file_path}）")
            return tools
        
        except Exception as e:
            logger.error(f"加载工具数据失败: {str(e)}", exc_info=True)
            return {}
    
    def _load_regular_format(self) -> Dict[str, Any]:
        """
        加载 regular_format 常用数据格式模板（对齐 sc_direct.py，支持配置兜底）
        用于辅助LLM填充复杂参数，尤其是上游输出引用格式
        Returns:
            格式模板字典，加载失败返回空字典
        """
        try:
            # 优先从配置获取路径，无配置/配置无效则使用兜底路径
            rf_path = getattr(self.config, 'regular_format_path', REGULAR_FORMAT_PATH)
            rf_file_path = os.path.abspath(rf_path)
            
            if not os.path.exists(rf_file_path):
                raise FileNotFoundError(f"regular_format 模板文件不存在: {rf_file_path}")
            
            with open(rf_file_path, 'r', encoding='utf-8') as f:
                rf_data = json.load(f)
            
            # 校验格式模板数据格式
            if not isinstance(rf_data, dict):
                logger.error("regular_format 数据格式无效，必须为JSON字典")
                return {}
            
            logger.info(f"✅ 成功加载 regular_format 模板: {len(rf_data)} 个格式项（来自：{rf_file_path}）")
            return rf_data
        
        except Exception as e:
            logger.error(f"加载 regular_format 模板失败: {str(e)}", exc_info=True)
            return {}
    # -------------------------- 工具推荐功能（优化：减少冗余变量，提升流式返回稳定性） --------------------------
    def suggest_tools(
        self, 
        user_input: str, 
        max_tools: int = 5,
        stream: bool = False
    ) -> Union[str, Generator[str, None, None]]:
        """
        工具推荐功能
        
        Args:
            user_input: 用户输入的需求描述
            max_tools: 最多推荐的工具数量
            stream: 是否流式返回
            
        Returns:
            格式化的工具推荐文本或生成器
        """
        logger.info(f"🔧 [Tool Suggestion] 用户输入: {user_input[:50]}... , stream={stream}")
        
        # 输入校验（优化：简化空输入判断逻辑，避免冗余生成器）
        user_input_stripped = user_input.strip() if user_input else ""
        if not user_input_stripped:
            error_msg = "请输入有效的需求描述，以便我为你推荐合适的工具。"
            if stream:
                def _empty_gen():
                    yield error_msg
                return _empty_gen()
            return error_msg

        # 筛选相关工具（优化：使用配置默认值，减少魔法值）
        max_filter_count = self.config.max_tools_for_suggestion or max_tools
        relevant_tools = filter_tools(
            user_input_stripped, 
            self.available_tools, 
            max_count=max_filter_count
        )
        
        logger.info(f"[Tool Suggestion] filter_tools 返回 {len(relevant_tools)} 个工具")
        
        # 无相关工具兜底（优化：统一返回格式，提升用户体验）
        if not relevant_tools:
            error_msg = f"未找到与你的需求「{user_input_stripped}」相关的工具，请尝试调整需求描述。"
            if stream:
                def _no_tools_gen():
                    yield error_msg
                return _no_tools_gen()
            return error_msg

        # 构建Prompt（优化：减少冗余长度计算日志，只保留核心流程日志）
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_tool_suggestion_prompt(
            user_input_stripped, 
            relevant_tools
        )
        
        # Prompt有效性校验（优化：简化空值判断，避免无效LLM调用）
        if not all([system_prompt, user_prompt]):
            error_msg = "工具推荐失败，提示词构建异常，请稍后重试。"
            if stream:
                def _prompt_err_gen():
                    yield error_msg
                return _prompt_err_gen()
            return error_msg
        
        # 调用LLM并返回结果（优化：拆分流式/非流式逻辑，提升可读性）
        if stream:
            return self._tool_suggestion_stream_wrapper(system_prompt, user_prompt)
        else:
            return self._tool_suggestion_nonstream(system_prompt, user_prompt)
    
    def _tool_suggestion_stream_wrapper(self, system_prompt: str, user_prompt: str) -> Generator[str, None, None]:
        """
        工具推荐流式调用包装器（提取公共逻辑，减少冗余）
        
        Args:
            system_prompt: 系统提示词
            user_prompt: 用户提示词
            
        Returns:
            流式生成器
        """
        try:
            logger.info("[Tool Suggestion] 开始流式调用 LLM...")
            token_count = 0
            for token in self._call_llm_stream(system_prompt, user_prompt):
                token_count += 1
                if token_count <= 3:
                    logger.debug(f"[Tool Suggestion] 收到 token {token_count}: {repr(token[:20] if len(token) > 20 else token)}")
                yield token
            logger.info(f"[Tool Suggestion] 流式调用完成，共收到 {token_count} 个 token")
        except Exception as e:
            error_msg = f"工具推荐失败：{str(e)}"
            logger.error(f"[Tool Suggestion] 流式LLM调用失败: {error_msg}", exc_info=True)
            yield error_msg
    
    def _tool_suggestion_nonstream(self, system_prompt: str, user_prompt: str) -> str:
        """
        工具推荐非流式调用（提取公共逻辑，减少冗余）
        
        Args:
            system_prompt: 系统提示词
            user_prompt: 用户提示词
            
        Returns:
            LLM响应结果或错误信息
        """
        try:
            logger.info("[Tool Suggestion] 开始非流式调用 LLM...")
            response = self._call_llm_nonstream(system_prompt, user_prompt)
            logger.info(f"✅ [Tool Suggestion] 推荐完成，响应长度: {len(response)}")
            return response
        except Exception as e:
            error_msg = f"工具推荐失败：{str(e)}"
            logger.error(f"[Tool Suggestion] LLM调用失败: {error_msg}", exc_info=True)
            return error_msg
    
    # -------------------------- 工作流解释与编辑功能（优化：简化逻辑，增强健壮性） --------------------------
    def explain_workflow(
        self, 
        user_input: str, 
        selected_node_ids: List[str],
        workflow_data: Dict[str, Any],
        stream: bool = False
    ) -> Union[str, Generator[str, None, None]]:
        """
        解释与编辑功能
        
        Args:
            user_input: 用户的问题或修改指令
            selected_node_ids: 选中的节点ID列表
            workflow_data: 完整的工作流数据
            stream: 是否流式返回
            
        Returns:
            AI的解释或修改建议或生成器
        """
        logger.info(f"💡 [Explain] 用户输入: {user_input[:50]}... , 选中节点: {selected_node_ids[:3]}... , stream={stream}")
        
        # 空节点校验
        if not selected_node_ids:
            error_msg = '请先在工作流中选中一个或多个节点，再进行提问或修改操作。'
            if stream:
                def _empty_gen():
                    yield error_msg
                return _empty_gen()
            return error_msg
        
        # 提取节点上下文与判断问题类型（优化：减少冗余变量，提升逻辑清晰度）
        nodes_context = self._extract_nodes_context(selected_node_ids, workflow_data)
        is_explanatory = self._is_explanatory_question(user_input)
        system_prompt = self.prompt_builder.build_system_prompt()
        
        # 构建不同模式的User Prompt（优化：简化工具筛选逻辑，减少冗余）
        if is_explanatory:
            user_prompt = self.prompt_builder.build_explain_prompt(
                user_input, nodes_context, workflow_data, include_tools=False
            )
            logger.info("[Explain] 使用解释模式（不含工具列表）")
        else:
            max_filter_count = self.config.max_tools_for_suggestion or DEFAULT_TOOL_FILTER_COUNT
            relevant_tools = filter_tools(
                user_input, self.available_tools, max_count=max_filter_count
            )
            user_prompt = self.prompt_builder.build_explain_prompt(
                user_input, nodes_context, workflow_data, include_tools=True, tools=relevant_tools
            )
            logger.info("[Explain] 使用修改模式（包含工具列表）")
        
        # 调用LLM并返回结果（优化：统一异常处理，减少冗余代码）
        try:
            if stream:
                return self._call_llm_stream(system_prompt, user_prompt)
            else:
                response = self._call_llm_nonstream(system_prompt, user_prompt)
                logger.info(f"✅ [Explain] 完成")
                return response
        except Exception as e:
            error_msg = f"解释工作流失败：{str(e)}"
            logger.error(f"[Explain] LLM调用失败: {error_msg}", exc_info=True)
            if stream:
                def _error_gen():
                    yield error_msg
                return _error_gen()
            return error_msg
    
    # -------------------------- 下一步工具预测功能（优化：简化数据处理，提升解析效率） --------------------------
    def predict_next_step(
        self, 
        last_node_name: str, 
        workflow_data: Dict[str, Any]
    ) -> List[str]:
        """
        预测下一步可能使用的工具
        
        Args:
            last_node_name: 最后一个节点的名称
            workflow_data: 完整的工作流数据
            
        Returns:
            前3个预测的工具列表
        """
        logger.info(f"🔮 [Next Step] 最后节点: {last_node_name}")
        
        # 空工作流校验（优化：简化判断逻辑，避免冗余）
        if not workflow_data or not isinstance(workflow_data.get('nodes'), dict):
            logger.warning("[Next Step] 工作流数据为空或格式无效，无法预测")
            return []
        
        # 提取节点上下文（优化：减少冗余循环，提升效率）
        nodes_map = workflow_data.get('nodes', {})
        node_names = [
            node.get('name', '未知节点') 
            for nid, node in nodes_map.items() 
            if nid != 'node_1'
        ]
        context_nodes = " -> ".join(node_names[-3:])
        
        # 筛选相关工具（优化：使用配置默认值，减少魔法值）
        query_for_filter = f"{last_node_name} {context_nodes}"
        max_filter_count = self.config.max_tools_for_next_step or DEFAULT_TOOL_FILTER_COUNT
        relevant_tools = filter_tools(
            query_for_filter,
            self.available_tools,
            max_count=max_filter_count
        )
        
        # 构建Prompt并调用LLM（优化：简化逻辑，减少冗余变量）
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_next_step_prompt(
            last_node_name,
            context_nodes,
            relevant_tools
        )
        
        # 解析结果（优化：统一异常处理，提升健壮性）
        try:
            response = self._call_llm_nonstream(system_prompt, user_prompt)
            predictions = self._parse_predictions(response)
            logger.info(f"✅ [Next Step] 预测完成: {predictions[:3]}")
            return predictions[:3]
        except Exception as e:
            logger.error(f"[Next Step] LLM调用失败: {str(e)}", exc_info=True)
            return []
    
    # -------------------------- 模板匹配相关方法（优化：提取公共逻辑，减少冗余循环） --------------------------
    def find_similar_template(self, user_input: str) -> Dict[str, Any]:
        """
        根据用户输入查找最相似的工作流模板
        
        核心逻辑：
        1.  输入校验：空输入直接返回 {"template": None, "score": 0}
        2.  优先使用语义搜索（如果 searcher 已注入）
        3.  语义搜索失败/不可用时，回退到文件名关键词匹配
        
        Args:
            user_input: 用户输入的需求描述
            
        Returns:
            标准化结果字典：{"template": 模板文件名/None, "score": 匹配得分/0}
        """
        logger.info(f"🔍 [模板匹配] 开始匹配，用户输入: {user_input[:50]}...")
        
        # Step 1: 输入校验（优化：简化空值判断，提升效率）
        user_input_stripped = user_input.strip() if user_input else ""
        if not user_input_stripped:
            logger.warning("[模板匹配] 输入为空，跳过匹配")
            return {"template": None, "score": 0}
        
        # Step 2: 优先尝试语义搜索（优化：简化结果处理，减少冗余变量）
        if self.searcher is not None:
            try:
                logger.info("[模板匹配-语义搜索] 开始执行语义搜索...")
                results = self.searcher.search(
                    user_input_stripped, 
                    top_k=1, 
                    alpha=self.config.template_search_alpha
                )
                
                if results and len(results) > 0:
                    top_result = results[0]
                    score = top_result.get('score', 0.0)
                    template_name = top_result.get('name', '')
                    threshold = self.config.template_semantic_threshold or DEFAULT_TEMPLATE_THRESHOLD
                    
                    if score > threshold:
                        logger.info(f"✅ [模板匹配-语义搜索] 匹配成功: \"{template_name}\" (得分: {score:.4f})")
                        return {
                            "template": template_name,
                            "score": round(score, 4)
                        }
                    else:
                        logger.info(f"❌ [模板匹配-语义搜索] 得分 {score:.4f} 低于阈值 {threshold}")
                else:
                    logger.warning("[模板匹配-语义搜索] 未返回任何结果")
                    
            except Exception as e:
                logger.error(f"❌ [模板匹配-语义搜索] 执行失败: {str(e)}", exc_info=True)
        
        # Step 3: 回退方案 - 文件名关键词匹配（优化：提取公共逻辑，减少冗余循环）
        logger.info("[模板匹配-文件名匹配] 开始执行文件名匹配...")
        return self._fallback_filename_match(user_input_stripped)
    
    def _fallback_filename_match(self, user_input: str) -> Dict[str, Any]:
        """
        回退方案：基于文件名的关键词匹配
        
        Args:
            user_input: 用户输入（已去除首尾空白）
            
        Returns:
            标准化结果字典：{"template": 模板文件名/None, "score": 匹配得分/0}
        """
        try:
            # 获取模板文件列表（优化：简化路径处理，支持绝对路径）
            template_dir = os.path.abspath(self.config.template_search_dir)
            if not os.path.exists(template_dir):
                logger.warning(f"[模板匹配-文件名匹配] 模板目录不存在: {template_dir}")
                return {"template": None, "score": 0}
            
            workflow_files = glob.glob(os.path.join(template_dir, '*.json'))
            if not workflow_files:
                logger.warning(f"[模板匹配-文件名匹配] 在 {template_dir} 目录下未找到任何 JSON 文件")
                return {"template": None, "score": 0}
            
            # 初始化匹配变量（优化：提取配置值，减少魔法值）
            excluded_files = self.config.excluded_templates or []
            best_match = None
            highest_score = 0
            user_input_lower = user_input.lower()
            user_words = set(user_input_lower.split())
            filename_threshold = self.config.template_filename_threshold or DEFAULT_TEMPLATE_THRESHOLD
            
            # 遍历所有模板文件进行匹配（优化：减少冗余字符串操作，提升效率）
            for filepath in workflow_files:
                filename = os.path.basename(filepath)
                
                # 跳过排除的文件
                if filename in excluded_files:
                    continue
                
                # 文件名预处理（优化：简化字符串替换，提升可读性）
                template_base_name = os.path.splitext(filename)[0]
                template_words = set(
                    template_base_name.replace('_', ' ').replace('-', ' ').lower().split()
                )
                
                # 计算匹配得分（优化：简化逻辑，减少冗余判断）
                common_words_count = len(user_words.intersection(template_words))
                score = common_words_count
                
                # 包含关系额外加分
                template_name_lower = template_base_name.lower()
                if template_name_lower in user_input_lower or user_input_lower in template_name_lower:
                    score += 5
                
                # 更新最佳匹配
                if score > highest_score:
                    highest_score = score
                    best_match = filename
            
            # 判断是否超过阈值（优化：统一返回格式，提升健壮性）
            if highest_score > filename_threshold:
                logger.info(f"✅ [模板匹配-文件名匹配] 匹配成功: \"{best_match}\" (得分: {highest_score})")
                return {
                    "template": best_match,
                    "score": highest_score
                }
            else:
                logger.info(f"❌ [模板匹配-文件名匹配] 最高得分 {highest_score} 未超过阈值 {filename_threshold}")
                return {"template": None, "score": 0}
                
        except Exception as e:
            logger.error(f"❌ [模板匹配-文件名匹配] 执行失败: {str(e)}", exc_info=True)
            return {"template": None, "score": 0}
    
    def _load_template_content(self, template_filename: str) -> str:
        """
        加载模板文件内容，提取工作流核心上下文（用于注入四步生成法）
        
        Args:
            template_filename: 模板文件名
            
        Returns:
            格式化的模板上下文字符串
        """
        try:
            # 构建模板路径（优化：简化路径处理，支持绝对路径）
            template_path = os.path.abspath(
                os.path.join(self.config.template_search_dir, template_filename)
            )
            if not os.path.exists(template_path):
                raise FileNotFoundError(f"模板文件不存在: {template_path}")
            
            # 加载模板数据（优化：校验JSON格式，提升健壮性）
            with open(template_path, 'r', encoding='utf-8') as f:
                template_data = json.load(f)
            if not isinstance(template_data, dict):
                raise ValueError("模板数据格式无效，必须为JSON字典")
            
            # 提取模板核心信息（优化：减少冗余循环，提升效率）
            nodes = template_data.get('nodes', {})
            node_count = len(nodes) - 1  # 排除默认节点 node_1
            node_info_list = []
            
            for nid, node in nodes.items():
                if nid != 'node_1':
                    node_name = node.get('name', '未知节点')
                    tool_name = node.get('tool', {}).get('name', '未知工具')
                    node_info_list.append(f"{node_name}（工具：{tool_name}）")
            
            # 构建模板上下文（优化：提取常量，减少魔法值，避免上下文溢出）
            template_steps = ' -> '.join(node_info_list[:NODE_DISPLAY_TRUNCATE_COUNT])
            template_json = json.dumps(
                template_data, ensure_ascii=False, indent=2
            )[:JSON_CONTENT_TRUNCATE_LENGTH]
            
            # 拼接上下文（优化：简化字符串格式化，提升可读性）
            truncate_mark_node = '...' if len(node_info_list) > NODE_DISPLAY_TRUNCATE_COUNT else ''
            truncate_mark_json = '...' if len(template_json) >= JSON_CONTENT_TRUNCATE_LENGTH else ''
            
            template_context = f"""
【重要参考模板】
模板名称：{template_filename}
模板节点数量：{node_count}
模板流程步骤：{template_steps}{truncate_mark_node}
模板核心数据：
{template_json}{truncate_mark_json}

要求：严格参考此模板的结构、工具使用规范和参数格式进行工作流生成，保证生成结果的一致性和可用性。
""".strip()
            
            return template_context
        
        except Exception as e:
            error_msg = f"加载模板 {template_filename} 失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            return f"【参考模板加载失败】{error_msg}"
    
    # -------------------------- 核心：统一四步生成法（新增：集成Step4元数据补齐） --------------------------
    def generate_workflow_four_steps(
        self,
        user_input: str,
        workflow_data: Optional[Dict[str, Any]] = None,
        llm_caller: Optional[callable] = None,
        stream: bool = False
    ) -> Union[str, Generator[str, None, None], Dict[str, Any]]:
        """
        增强版四步工作流生成方法（唯一生成逻辑）- 完全对齐早期三步返回风格
        """
        logger.info(f"🎨 [统一四步生成] 开始，用户输入: {user_input[:50]}... | stream={stream}")
        
        # 步骤0：模板检测 + 初始化LLM（核心逻辑不变）
        template_context, template_name = self._prepare_template_context(user_input)
        call_llm = llm_caller or self._call_llm_nonstream
        
        try:
            # Step 1: 工具初筛（核心逻辑不变）
            step1_result, selected_tool_ids = self._execute_step1_tool_filtering(
                user_input, template_context, call_llm, stream
            )
            if not selected_tool_ids:
                error_msg = "工具初筛失败，未能选择任何有效工具。"
                if stream:
                    def error_gen():
                        yield error_msg
                    return error_gen()
                return error_msg
            
            # Step 2: 工作流步骤规划（核心逻辑不变）
            step2_result, plan_steps = self._execute_step2_workflow_planning(
                user_input, selected_tool_ids, template_context, call_llm, stream
            )
            if not plan_steps:
                error_msg = "工作流步骤规划失败，未能生成任何有效步骤。"
                if stream:
                    def error_gen():
                        yield error_msg
                    return error_gen()
                return error_msg
            
            # Step 3: 逐步填充参数（-------- 对齐早期三步风格的核心分支 --------）
            if not stream:
                print('\n' + '=' * 60)
                print('📋 [Step 3/4] 逐步填充参数')
                print('=' * 60)
            
            if stream:
                # 流式模式：直接返回生成器（和三步 return _step3_stream_fill 完全一致）
                return self._step3_stream_fill_parameters(user_input, step2_result, template_context, call_llm)
            else:
                # 非流式模式：直接获取结果，打印日志（和三步逻辑完全一致）
                step3_result = self._step3_fill_parameters(user_input, step2_result, template_context, call_llm)
                
                if not step3_result:
                    error_msg = "参数填充失败，未能生成有效步骤参数。"
                    return error_msg
                
                print(f'✅ [Step 3] 完成，填充了 {len(step3_result)} 个步骤的参数')
            
            # Step 4: 元数据补齐（-------- 对齐早期三步风格，直接接收返回结果 --------）
            step4_result = self._execute_step4_workflow_meta(
                user_input, step3_result, selected_tool_ids, step2_result, template_name, template_context, call_llm, stream
            )
            
            # 非流式直接返回Step4的字典结果，流式直接返回Step4的生成器（对齐三步风格）
            return step4_result
            
        except Exception as e:
            error_msg = f"四步生成流程执行失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            if stream:
                # 流式异常：返回简易兜底生成器（和三步异常处理风格一致）
                def error_gen():
                    yield error_msg
                return error_gen()
            else:
                # 非流式异常：直接返回错误字符串（和三步异常处理风格一致）
                return error_msg 
    def _execute_step4_workflow_meta(
        self,
        user_input: str,
        step3_result: List[Dict[str, Any]],
        selected_tool_ids: List[str],
        step2_result: Dict[str, Any],
        template_name: Optional[str],
        template_context: str,
        call_llm: callable,
        stream: bool
    ) -> Union[str, Generator[str, None, None], Dict[str, Any]]:
        """
        执行Step 4：工作流元数据补齐（对齐早期三步返回风格：流返回生成器，非流返回字典/字符串）
        """
        if not stream:
            print('\n' + '=' * 60)
            print('📋 [Step 4/4] 补齐工作流元数据')
            print('=' * 60)
        
        try:
            # 执行Step4元数据填充（核心逻辑不变）
            step4_result = self._step4_fill_workflow_meta(user_input, step3_result, template_context, call_llm)
            
            # 构建完整返回结果（核心数据不变）
            final_result = {
                "status": "success",
                "selected_tools": selected_tool_ids,
                "plan": step2_result,
                "filled_steps": step3_result,
                "complete_workflow": step4_result,
                "reference_template": template_name or "无",
                "message": "工作流生成成功（包含完整元数据，可直接导入Shortcuts）"
            }
            
            # -------- 对齐早期三步风格：流/非流返回逻辑 --------
            if stream:
                # 流式模式：返回一个简洁的生成器（直接yield结果，和三步的_stream_fill逻辑一致）
                def step4_gen():
                    yield "\n" + "=" * 60 + "\n"
                    yield "📦 完整工作流生成结果（可直接导入Shortcuts）：\n"
                    yield "=" * 60 + "\n\n"
                    yield json.dumps(final_result, ensure_ascii=False, indent=2)
                    yield "\n\n🎉 流式四步生成全部完成！"
                return step4_gen()  # 直接返回生成器对象（和三步返回_stream_fill一致）
            else:
                # 非流式模式：直接返回字典（和三步返回结构化结果一致）
                print(f'✅ [Step 4] 完成，补齐 {len(STEP4_REQUIRED_META_KEYS)} 个核心元数据字段')
                print('\n' + '=' * 60)
                print('🎉 四步骤工作流生成完成（可直接运行）！')
                print('=' * 60)
                return final_result
            
        except Exception as e:
            error_msg = f"Step4元数据补齐失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            if stream:
                # 流式异常：返回简易兜底生成器（和三步异常处理风格一致）
                def error_gen():
                    yield f"❌ {error_msg}"
                return error_gen()
            else:
                # 非流式异常：直接返回错误字符串（和三步异常处理风格一致）
                return error_msg
    def _step4_fill_workflow_meta(
        self,
        user_input: str,
        filled_steps: List[Dict[str, Any]],
        template_context: str,
        call_llm: callable
    ) -> Dict[str, Any]:
        """
        Step 4: 工作流元数据补齐 - 填充核心元数据，生成完整可运行的快捷指令（新增）
        
        Args:
            user_input: 用户需求
            filled_steps: Step3参数填充完成的步骤列表
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            
        Returns:
            完整可运行的工作流JSON（包含元数据+动作列表）
        """
        # 构建Prompt（对齐sc_direct.py逻辑，简化字符串格式化）
        system_prompt = """你是Apple Shortcuts（快捷指令）工作流元数据标注助手。
严格遵守输出格式要求，只返回JSON对象，不得添加任何解释文字、Markdown格式或额外内容。"""
        
        user_prompt = f"""
# 任务：补齐工作流元数据
请根据“用户需求”和“动作列表（WFWorkflowActions）”，为该快捷指令补齐 workflow-level 元字段。

## 用户需求
"{user_input}"

## 参考上下文
{template_context if template_context else "无参考模板，需全新补齐。"}

## 动作列表（WFWorkflowActions）
{json.dumps(filled_steps, ensure_ascii=False, indent=2)[:JSON_CONTENT_TRUNCATE_LENGTH]}...

## 必须包含的6个核心字段（不要多也不要少）
1) WFWorkflowInputContentItemClasses: list[str]
2) WFWorkflowNoInputBehavior: object（可为空对象{{}}，或为指定结构）
3) WFWorkflowTypes: list[str]
4) WFWorkflowOutputContentItemClasses: list[str]（无输出一般为空list）
5) WFWorkflowHasOutputFallback: boolean（true/false）
6) WFWorkflowHasShortcutInputVariables: boolean（true/false）

## 字段说明
"WFWorkflowInputContentItemClasses": [
    "输入内容项类型，多选，可选：WFAppContentItem、WFArticleContentItem、WFContactContentItem、WFDateContentItem、WFEmailAddressContentItem、WFFolderContentItem、WFGenericFileContentItem、WFImageContentItem、WFLocationContentItem、WFPDFContentItem、WFPhoneNumberContentItem、WFRichTextContentItem、WFSafariWebPageContentItem、WFStringContentItem、WFURLContentItem"
],
"WFWorkflowNoInputBehavior": "无输入时的行为配置：1. {{"Name": "WFWorkflowNoInputBehaviorGetClipboard", "Parameters": {{}}}}（从剪贴板获取）；2. {{"Name": "WFWorkflowNoInputBehaviorShowError", "Parameters": {{"Error": "<提示词>"}}}}（报错）；3. {{"Name": "WFWorkflowNoInputBehaviorAskForInput", "Parameters": {{"ItemClass": "WFStringContentItem"}}}}（请求输入）；4. 空对象{{}}（直接继续）"
],
"WFWorkflowTypes": [
    "运行场景类型，多选，可选：Watch、MenuBar、ActionExtension、QuickActions、ReceivesOnScreenContent"
],
"WFWorkflowOutputContentItemClasses": "同输入内容项类型，无输出填空列表[]",
"WFWorkflowHasOutputFallback": "是否有输出兜底，一般为false（布尔值）",
"WFWorkflowHasShortcutInputVariables": "是否使用快捷指令输入变量，未使用则填false（布尔值）"

## 约束要求
1.  只输出JSON对象，不修改动作列表，仅补齐元数据字段。
2.  未使用快捷指令输入变量时，WFWorkflowHasShortcutInputVariables必须为false。
3.  无输入需求的工作流，WFWorkflowInputContentItemClasses可填空列表[]，WFWorkflowNoInputBehavior可设为从剪贴板获取。
4.  严格校验6个核心字段，不得缺失或多余。
"""
        
        # 调用LLM并解析结果（对齐sc_direct.py逻辑，增强容错性）
        logger.info(f"[Step 4] 正在调用LLM进行元数据补齐...")
        response = call_llm(system_prompt, user_prompt)
        
        # 清理响应内容（使用增强版JSON提取方法）
        cleaned_response = self._clean_llm_response(response)
        meta_data = self._extract_first_json_object(cleaned_response)  # 新增：更健壮的JSON提取
        
        # 校验核心字段（新增：严格对齐sc_direct.py，避免LLM漏填）
        missing_keys = [k for k in STEP4_REQUIRED_META_KEYS if k not in meta_data]
        extra_keys = [k for k in meta_data.keys() if k not in STEP4_REQUIRED_META_KEYS]
        if missing_keys:
            raise ValueError(f"Step4缺少核心字段: {missing_keys}")
        if extra_keys:
            logger.warning(f"Step4返回多余字段: {extra_keys}（已自动过滤）")
            for k in extra_keys:
                meta_data.pop(k, None)
        
        # 构建完整工作流（合并默认元数据+补齐的元数据+动作列表）
        complete_workflow = {}
        complete_workflow.update(DEFAULT_WORKFLOW_BASE_META)  # 默认基础元数据
        complete_workflow.update(meta_data)  # LLM补齐的核心元数据
        complete_workflow["WFWorkflowActions"] = filled_steps  # Step3填充的动作列表
        
        logger.info(f"[Step 4] 成功补齐元数据，生成完整工作流（共 {len(filled_steps)} 个动作）")
        return complete_workflow
    
    # -------------------------- 兼容三步生成法（已废弃，逻辑已整合到 generate_workflow_four_steps） --------------------------
    
    def _normalize_allowed_type(self, allowed_type: Any) -> str:
        """
        标准化参数允许的类型名称（对齐 sc_direct.py，用于匹配 regular_format）
        优化：增加类型强制转换，兼容非字符串输入（int/bool等）
        
        Args:
            allowed_type: 原始允许类型（支持任意类型，自动转换为字符串处理）
            
        Returns:
            标准化后的类型名称
        """
        # 步骤1：强制转换为字符串，处理非字符串输入（int/bool/None等）
        if allowed_type is None:
            return "unknown"
        # 强制转为字符串，避免 lower() 报错
        allowed_type_str = str(allowed_type).strip()
        if not allowed_type_str:
            return "unknown"
        
        # 常见类型映射（对齐 sc_direct.py）
        type_mappings = {
            "text": "string",
            "number": "integer",
            "boolean": "bool",
            "dict": "object",
            "list": "array",
        }
        
        # 步骤2：对转换后的字符串执行 lower() 处理
        normalized_type = allowed_type_str.lower()
        for original, target in type_mappings.items():
            if original in normalized_type:
                return target
        
        # 无匹配则返回原始标准化结果
        return normalized_type
    def _pick_regular_formats_for_tool(self, param_rules: Dict[str, Any]) -> Dict[str, Any]:
        """
        为当前工具筛选匹配的 regular_format 模板（对齐 sc_direct.py）
        只保留工具参数需要的类型，减少LLM上下文冗余
        
        Args:
            param_rules: 工具的参数规则字典
            
        Returns:
            筛选后的 regular_format 小字典
        """
        if not self.regular_format or not param_rules:
            return {}
        
        # 提取工具需要的所有类型
        required_types = set()
        for param_name, rule in param_rules.items():
            allowed_types = rule.get("allowed_types", "unknown")
            if isinstance(allowed_types, list):
                for at in allowed_types:
                    normalized_type = self._normalize_allowed_type(at)
                    required_types.add(normalized_type)
            else:
                normalized_type = self._normalize_allowed_type(allowed_types)
                required_types.add(normalized_type)
        
        # 筛选匹配的格式模板
        rf_small = {}
        for format_key, format_data in self.regular_format.items():
            format_type = self._normalize_allowed_type(format_key)
            if format_type in required_types or any(rt in format_key.lower() for rt in required_types):
                rf_small[format_key] = format_data
        
        return rf_small
    
    # -------------------------- 优化：Step3 参数填充（集成 regular_format，补齐所有细节） --------------------------
    def _step3_fill_parameters(
        self,
        user_input: str,
        plan: Dict[str, Any],
        template_context: str,
        call_llm: callable
    ) -> List[Dict[str, Any]]:
        """
        Step 3: 非流式参数填充 - 逐步为每个步骤填充具体参数（集成 regular_format，优化细节）
        
        Args:
            user_input: 用户需求
            plan: 步骤规划结果
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            
        Returns:
            填充完成的步骤列表
        """
        filled_steps = []
        available_outputs = []
        plan_steps = plan.get('steps', [])
        
        # 逐步骤填充（优化：简化异常处理，提升流程健壮性，集成 regular_format）
        for idx, step in enumerate(plan_steps):
            try:
                filled_step, new_output = self._step3_fill_single_step(
                    user_input, step, plan, available_outputs, template_context, call_llm
                )
                filled_steps.append(filled_step)
                if new_output:
                    available_outputs.append(new_output)
                logger.info(f"[Step 3] 步骤 {idx+1}/{len(plan_steps)} 填充完成")
            except Exception as e:
                error_msg = f"步骤 {idx+1} 填充失败: {str(e)}"
                logger.error(error_msg, exc_info=True)
                # 兜底步骤（优化：统一格式，避免后续流程崩溃）
                filled_steps.append({
                    "step_index": idx,
                    "tool_name": step.get('tool_id', 'unknown'),
                    "tool_id": step.get('tool_id', 'unknown'),
                    "parameters": {},
                    "error": error_msg
                })
        
        return filled_steps
    
    def _step3_stream_fill_parameters(
        self,
        user_input: str,
        plan: Dict[str, Any],
        template_context: str,
        call_llm: callable
    ) -> Generator[str, None, None]:
        """
        Step 3: 流式参数填充 - 逐步yield每个步骤的填充过程和结果（同步优化，集成 regular_format）
        
        Args:
            user_input: 用户需求
            plan: 步骤规划结果
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            
        Returns:
            流式生成器
        """
        plan_steps = plan.get('steps', [])
        filled_steps = []
        available_outputs = []
        
        # 初始提示（优化：简化字符串，提升用户体验）
        yield f"📋 开始进行 {len(plan_steps)} 个步骤的参数填充...\n\n"
        yield '=' * 60 + "\n\n"
        
        # 逐步骤填充（优化：简化逻辑，提升可读性，集成 regular_format）
        for idx, step in enumerate(plan_steps):
            tool_id = step.get('tool_id', '未知工具')
            purpose = step.get('purpose', '无用途说明')
            
            # 步骤开始提示
            yield f"[{idx+1}/{len(plan_steps)}] 正在填充工具：{tool_id}\n"
            yield f"    步骤用途：{purpose}\n"
            
            try:
                # 填充单个步骤（集成 regular_format）
                filled_step, new_output = self._step3_fill_single_step(
                    user_input, step, plan, available_outputs, template_context, call_llm
                )
                filled_steps.append(filled_step)
                if new_output:
                    available_outputs.append(new_output)
                
                # 步骤成功提示
                param_count = len(filled_step.get('parameters', {}))
                yield f"    ✅ 填充完成（参数数量：{param_count}）\n\n"
                logger.info(f"[Step 3] 流式填充 - 步骤 {idx+1}/{len(plan_steps)} 完成")
            except Exception as e:
                error_msg = str(e)
                yield f"    ❌ 填充失败：{error_msg}\n\n"
                logger.error(f"[Step 3] 流式填充 - 步骤 {idx+1}/{len(plan_steps)} 失败: {error_msg}", exc_info=True)
        
        # 生成最终结果（优化：统一格式，提升兼容性）
        yield "\n" + "=" * 60 + "\n"
        yield "📦 最终步骤填充结果（结构化数据）：\n"
        yield "=" * 60 + "\n\n"
        
        final_result = {
            "status": "success" if filled_steps else "partial_failure",
            "filled_steps": filled_steps,
            "step_count": len(filled_steps)
        }
        yield json.dumps(final_result, ensure_ascii=False, indent=2)
        yield "\n\n🎉 流式参数填充全部完成！"
    
    def _step3_fill_single_step(
        self,
        user_input: str,
        step: Dict[str, Any],
        plan: Dict[str, Any],
        available_outputs: List[Dict[str, str]],
        template_context: str,
        call_llm: callable
    ) -> tuple:
        """
        填充单个步骤的参数（核心优化：集成 regular_format，补齐 OutputType，强化 UUID 约束）
        
        Args:
            user_input: 用户需求
            step: 单个步骤规划信息
            plan: 完整步骤规划结果
            available_outputs: 上游可用输出列表
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            
        Returns:
            (填充完成的步骤, 新生成的输出信息)
        """
        # 工具有效性校验（优化：增强前置校验，避免后续异常）
        tool_id = step.get('tool_id', '')
        if not tool_id or tool_id not in self.available_tools:
            raise ValueError(f"无效工具ID：{tool_id}")
        
        # 获取工具详细信息（优化：减少冗余变量，提升效率，提取 output_type）
        spec = self.available_tools.get(tool_id, {})
        param_rules = self._summarize_param_rules(tool_id)
        step_index = step.get('step_index', 0)
        default_output_name = spec.get('default_output_name', f"Step{step_index}Output")
        output_type = spec.get('output_type', 'unknown')  # 新增：提取 OutputType
        
        # 构建Prompt（核心优化：1. 集成 regular_format 2. 显示 OutputType 3. 强化 UUID 约束）
        system_prompt = """你是一个专业的工具参数填充助手，负责根据用户需求、工作流上下文和参考模板，为工具填充准确、完整的参数。
只返回JSON对象，不得添加任何解释文字、Markdown格式或额外内容。"""
        
        # 截断过长的规划内容（优化：避免LLM上下文溢出，提升性能）
        plan_truncated = json.dumps(plan, ensure_ascii=False, indent=2)[:JSON_CONTENT_TRUNCATE_LENGTH]
        
        # 优化：上游输出显示 OutputType
        available_outputs_str = ""
        if available_outputs:
            outputs_list = []
            for o in available_outputs:
                output_name = o.get('OutputName', '未知输出')
                output_type = o.get('OutputType', 'unknown')
                output_uuid = o.get('OutputUUID', '未知UUID')
                outputs_list.append(f"{output_name} ({output_type}) - {output_uuid}")
            available_outputs_str = "\n".join(outputs_list)
        else:
            available_outputs_str = "无上游输出"
        
        # 构建基础 Prompt
        user_prompt = f"""
# 任务：工具参数填充
请根据用户需求、工作流上下文、上游输出和参考模板，为指定工具填充准确、完整的参数，确保工具能够正常运行。

## 当前填充信息
工具ID：{tool_id}
工具描述：{spec.get('一句话中文描述', spec.get('doc', '无描述'))}
默认输出名称：{default_output_name}
步骤用途：{step.get('purpose', '无用途说明')}

## 参考上下文
{template_context if template_context else "无参考模板，需全新填充。"}

## 工作流上下文
完整步骤规划：
{plan_truncated}...

上游可用输出（可直接引用）：
{available_outputs_str}

## 参数规则
{json.dumps(param_rules, ensure_ascii=False, indent=2)}

## 强制约束（重点）
1.  UUID 必须在 params 内，且键名为 'UUID'（大写），值为合法的 UUID 格式。
2.  引用上游输出时，必须使用正确的格式，严格参考下方的常用数据类型模板。
3.  必填参数不得缺失，参数值必须符合对应的类型要求。

## 输出要求
1.  只返回一个JSON对象，包含 `tool_name` 和 `params` 两个字段。
2.  `tool_name` 字段值为当前工具ID：{tool_id}。
3.  `params` 字段为参数键值对，必须满足参数规则和强制约束。
4.  示例输出：{{"tool_name": "is.workflow.actions.gettext", "params": {{"text": "示例文本", "UUID": "550E8400-E29B-41D4-A716-446655440000"}}}}
5.  禁止添加任何额外内容，仅返回符合规范的JSON对象。
"""
        
        # 核心新增：注入 regular_format 常用数据类型模板
        rf_small = self._pick_regular_formats_for_tool(param_rules)
        if rf_small:
            user_prompt += f"\n## 常用数据类型模板（只保留本工具会用到的类型）\n{json.dumps(rf_small, ensure_ascii=False, indent=2)}"
        else:
            user_prompt += "\n## 常用数据类型模板\n无匹配的格式模板，请根据工具参数要求自行填充。"
        
        # 调用LLM并解析结果（优化：使用增强版 JSON 提取，增加 try-except 兜底）
        response = call_llm(system_prompt, user_prompt)
        
        # 清理并解析响应（增强健壮性）
        cleaned_response = self._clean_llm_response(response)
        try:
            filled_step = self._extract_first_json_object(cleaned_response)
        except Exception as e:
            raise ValueError(f"解析参数填充结果失败：{str(e)}，响应内容：{cleaned_response[:200]}...") from e
        
        # 校验填充结果（优化：增强容错性，提升健壮性）
        required_fields = ['tool_name', 'params']
        if not isinstance(filled_step, dict) or not all(field in filled_step for field in required_fields):
            raise ValueError(f"解析结果不符合要求，缺少必要字段：{required_fields}")
        
        # 格式转换（优化：统一字段名，确保与前端兼容，减少冗余）
        self._normalize_filled_step_fields(filled_step, step, tool_id, step_index)
        
        # 优化：新输出信息添加 OutputType
        new_output = {
            "OutputName": default_output_name,
            "OutputType": output_type,  # 新增：携带输出类型
            "OutputUUID": str(uuid.uuid4()).upper(),
            "GroupUUID": str(uuid.uuid4()).upper(),
            "Type": "ActionOutput"
        }
        
        return filled_step, new_output
    
    # -------------------------- 辅助方法（优化：新增增强版 JSON 提取，提升健壮性） --------------------------
    def _clean_llm_response(self, response: str) -> str:
        """
        清理LLM响应内容（移除Markdown代码块、多余空格）
        
        Args:
            response: LLM原始响应
            
        Returns:
            清理后的响应字符串
        """
        if not response:
            return ""
        
        # 移除Markdown代码块
        cleaned = re.sub(REGEX_MD_CODE_BLOCK, '', response, flags=re.MULTILINE)
        cleaned = re.sub(REGEX_MD_CODE_BLOCK_END, '', cleaned, flags=re.MULTILINE)
        
        # 移除首尾空白
        return cleaned.strip()
    
    def _extract_first_json_object(self, response: str) -> Dict[str, Any]:
        """
        新增：提取响应中的第一个有效JSON对象（比单纯 re.search 更健壮，对齐 sc_direct.py）
        
        Args:
            response: 清理后的LLM响应
            
        Returns:
            解析后的JSON对象
        """
        if not response:
            raise ValueError("响应内容为空，无法提取JSON对象")
        
        # 查找第一个 JSON 对象的起始和结束位置
        start_index = response.find('{')
        if start_index == -1:
            raise ValueError("响应中未找到JSON对象的起始标记 '{'")
        
        # 匹配对应的结束标记（处理嵌套对象）
        brace_count = 0
        end_index = -1
        for i in range(start_index, len(response)):
            if response[i] == '{':
                brace_count += 1
            elif response[i] == '}':
                brace_count -= 1
                if brace_count == 0:
                    end_index = i + 1
                    break
        
        if end_index == -1:
            raise ValueError("响应中未找到与起始标记对应的JSON对象结束标记 '}'")
        
        # 提取并解析 JSON 片段
        json_str = response[start_index:end_index]
        try:
            return json.loads(json_str)
        except json.JSONDecodeError as e:
            raise ValueError(f"解析JSON对象失败：{str(e)}，JSON片段：{json_str[:200]}...") from e
    
    def _parse_llm_response_to_list(self, response: str) -> List[Any]:
        """
        解析LLM响应为列表（增强容错性）
        
        Args:
            response: 清理后的LLM响应
            
        Returns:
            解析后的列表
        """
        if not response.startswith('['):
            # 尝试提取响应中的JSON数组
            match = re.search(REGEX_JSON_ARRAY, response)
            if not match:
                raise ValueError(f"响应中未找到有效JSON数组，响应内容：{response[:200]}...")
            response = match.group(0)
        
        return json.loads(response)
    
    def _normalize_filled_step_fields(self, filled_step: Dict[str, Any], step: Dict[str, Any], tool_id: str, step_index: int) -> None:
        """
        标准化填充步骤的字段名（确保与前端兼容，提取公共逻辑）
        
        Args:
            filled_step: 填充完成的步骤
            step: 原始步骤规划
            tool_id: 工具ID
            step_index: 步骤索引
        """
        # 前端期望的字段映射（优化：提取映射关系，减少冗余判断）
        filled_step['tool_id'] = filled_step.get('tool_name', tool_id)
        filled_step['step_index'] = step_index
        filled_step['purpose'] = step.get('purpose', '')
        
        # 控制流信息传递（优化：简化逻辑，减少冗余）
        control_flow_fields = ['control_flow', 'loop_start_id', 'back_to']
        for field in control_flow_fields:
            if field in step:
                filled_step[field] = step[field]
        
        # 参数名字段重命名（优化：统一前端期望的字段名）
        if 'params' in filled_step:
            filled_step['parameters'] = filled_step.pop('params')
    
    def _summarize_param_rules(self, tool_id: str) -> Dict[str, Any]:
        """
        提取工具的参数规则摘要
        
        Args:
            tool_id: 工具ID
            
        Returns:
            参数规则字典
        """
        spec = self.available_tools.get(tool_id, {})
        paras = spec.get('paras', {})
        
        # 构建参数规则（优化：使用字典推导式，提升效率，符合PEP8）
        param_rules = {}
        for param_name, rule in paras.items():
            if isinstance(rule, list) and len(rule) >= 3:
                param_rules[param_name] = {
                    "allowed_types": rule[0],
                    "required": rule[1],
                    "description": rule[2],
                    "default_value": rule[3] if len(rule) >= 4 else None
                }
            else:
                param_rules[param_name] = {
                    "description": "参数规则未定义",
                    "required": False,
                    "allowed_types": "any"
                }
        
        return param_rules
    
    def _extract_nodes_context(
        self, 
        selected_node_ids: List[str], 
        workflow_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        提取选定节点的上下文信息
        
        Args:
            selected_node_ids: 选中的节点ID列表
            workflow_data: 完整的工作流数据
            
        Returns:
            节点上下文字典
        """
        nodes_map = workflow_data.get('nodes', {})
        selected_nodes_context = {}
        
        # 构建节点父子关系映射（优化：简化循环，提升效率）
        node_parents = self._build_node_parent_mapping(nodes_map)
        
        # 提取每个选定节点的上下文（优化：简化逻辑，提升可读性）
        for node_id in selected_node_ids:
            node_data = nodes_map.get(node_id, {})
            selected_nodes_context[node_id] = self._build_single_node_context(node_id, node_data, node_parents, nodes_map)
        
        return selected_nodes_context
    
    def _build_node_parent_mapping(self, nodes_map: Dict[str, Any]) -> Dict[str, str]:
        """
        构建节点父子关系映射（提取公共逻辑，拆分过长函数）
        
        Args:
            nodes_map: 节点字典
            
        Returns:
            节点父子关系映射
        """
        node_parents = {}
        child_fields = ['next', 'true_branch', 'false_branch', 'next_in_loop']
        
        for parent_id, node in nodes_map.items():
            for child_field in child_fields:
                child_id = node.get(child_field)
                if child_id and child_id not in node_parents:
                    node_parents[child_id] = parent_id
        
        return node_parents
    
    def _build_single_node_context(
        self, 
        node_id: str, 
        node_data: Dict[str, Any], 
        node_parents: Dict[str, str], 
        nodes_map: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        构建单个节点的上下文信息（提取公共逻辑，拆分过长函数）
        
        Args:
            node_id: 节点ID
            node_data: 节点数据
            node_parents: 节点父子关系映射
            nodes_map: 节点字典
            
        Returns:
            单个节点上下文
        """
        # 前驱节点信息
        predecessor_info = self._get_node_predecessor_info(node_id, node_parents, nodes_map)
        
        # 后继节点信息
        successor_info = self._get_node_successor_info(node_data, nodes_map)
        
        # 构建节点上下文（优化：统一格式，提升兼容性）
        return {
            "node_id": node_id,
            "name": node_data.get("name", "未知节点"),
            "type": node_data.get("type", "未知类型"),
            "tool_id": node_data.get("tool", {}).get("name", "未知工具"),
            "parameters": node_data.get("tool", {}).get("params", {}),
            "predecessor": predecessor_info,
            "successor": successor_info,
            "full_data": node_data
        }
    
    def _get_node_predecessor_info(self, node_id: str, node_parents: Dict[str, str], nodes_map: Dict[str, Any]) -> Optional[str]:
        """
        获取节点前驱信息（提取公共逻辑，拆分过长函数）
        
        Args:
            node_id: 节点ID
            node_parents: 节点父子关系映射
            nodes_map: 节点字典
            
        Returns:
            前驱节点信息或None
        """
        predecessor_id = node_parents.get(node_id)
        if not predecessor_id or predecessor_id not in nodes_map:
            return None
        
        predecessor_node = nodes_map[predecessor_id]
        return f"{predecessor_node.get('name', '未知节点')}（ID：{predecessor_id}）"
    
    def _get_node_successor_info(self, node_data: Dict[str, Any], nodes_map: Dict[str, Any]) -> Optional[str]:
        """
        获取节点后继信息（提取公共逻辑，拆分过长函数）
        
        Args:
            node_data: 节点数据
            nodes_map: 节点字典
            
        Returns:
            后继节点信息或None
        """
        successor_id = node_data.get('next') or node_data.get('true_branch')
        if not successor_id or successor_id not in nodes_map:
            return None
        
        successor_node = nodes_map[successor_id]
        return f"{successor_node.get('name', '未知节点')}（ID：{successor_id}）"
    
    def _is_explanatory_question(self, user_input: str) -> bool:
        """
        判断是否为解释性问题
        
        Args:
            user_input: 用户输入
            
        Returns:
            是否为解释性问题
        """
        if not user_input:
            return False
        
        # 优化：使用集合查找，提升效率（O(1) 复杂度）
        user_input_lower = user_input.lower()
        return any(keyword in user_input_lower for keyword in EXPLANATORY_KEYWORDS)
    
    def _parse_predictions(self, response: str) -> List[str]:
        """
        解析下一步工具预测结果
        
        Args:
            response: LLM响应
            
        Returns:
            去重后的工具列表
        """
        try:
            # 尝试直接解析JSON列表
            predictions = json.loads(response)
            if isinstance(predictions, list):
                return [str(p).strip() for p in predictions if p]
        except (json.JSONDecodeError, TypeError):
            # 回退：使用正则提取工具ID（优化：使用常量，减少魔法值）
            predictions = re.findall(r'["\']([a-zA-Z0-9\.\-_\:]+?)["\']', response)
        
        # 去重并返回非空结果（优化：使用有序字典，保留原始顺序）
        return list(dict.fromkeys([p.strip() for p in predictions if p.strip()]))
    
    def _call_llm_nonstream(self, system_prompt: str, user_prompt: str) -> str:
        """
        调用大语言模型（非流式）
        
        Args:
            system_prompt: 系统提示词
            user_prompt: 用户提示词
            
        Returns:
            LLM响应内容
        """
        try:
            response = self.client.chat.completions.create(
                model=self.config.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=self.config.temperature or 0.2,
                stream=False,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            raise Exception(f"LLM非流式调用失败：{str(e)}") from e
    
    def _call_llm_stream(self, system_prompt: str, user_prompt: str) -> Generator[str, None, None]:
        """
        调用大语言模型（流式）
        
        Args:
            system_prompt: 系统提示词
            user_prompt: 用户提示词
            
        Returns:
            流式生成器
        """
        try:
            stream_response = self.client.chat.completions.create(
                model=self.config.model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=self.config.temperature or 0.2,
                stream=True,
            )
            
            # 优化：简化流式返回逻辑，避免冗余
            for chunk in stream_response:
                delta_content = chunk.choices[0].delta.content
                if delta_content is not None:
                    yield delta_content
        except Exception as e:
            raise Exception(f"LLM流式调用失败：{str(e)}") from e
    
    # -------------------------- 兼容方法 --------------------------
    def generate_workflow(self, *args, **kwargs):
        """
        方法别名（兼容原有调用，默认使用四步生成法）
        """
        return self.generate_workflow_four_steps(*args, **kwargs)
    
    def _prepare_template_context(self, user_input: str) -> tuple[str, Optional[str]]:
        """
        准备模板上下文（提取公共逻辑，拆分过长函数）
        
        Args:
            user_input: 用户输入的需求描述
            
        Returns:
            (模板上下文, 模板名称)
        """
        template_context = ""
        template_name = None
        try:
            template_result = self.find_similar_template(user_input)
            template_name = template_result.get('template')
            if template_name:
                template_context = self._load_template_content(template_name)
        except Exception as e:
            logger.warning(f"[生成流程] 模板处理失败，将不使用模板参考: {str(e)}")
        return template_context, template_name
    
    def _return_workflow_error(self, error_msg: str, stream: bool) -> Union[str, Generator[str, None, None]]:
        """
        工作流生成错误返回（提取公共逻辑，减少冗余）
        
        Args:
            error_msg: 错误信息
            stream: 是否流式返回
            
        Returns:
            错误信息或流式生成器
        """
        logger.error(error_msg)
        if stream:
            def _err_gen():
                yield error_msg
            return _err_gen()
        return error_msg
    
    def _execute_step1_tool_filtering(
        self,
        user_input: str,
        template_context: str,
        call_llm: callable,
        stream: bool,
        k: int = DEFAULT_TOOL_FILTER_COUNT
    ) -> tuple[Dict[str, Any], List[str]]:
        """
        执行Step 1：工具初筛（提取公共逻辑，拆分过长函数）
        
        Args:
            user_input: 用户需求
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            stream: 是否流式返回
            k: 最大筛选数量
            
        Returns:
            (步骤1结果, 有效工具ID列表)
        """
        if not stream:
            print('\n' + '=' * 60)
            print('📋 [Step 1/4] 工具初筛')
            print('=' * 60)
        
        step1_result = self._step1_tool_filtering(user_input, template_context, call_llm, k)
        selected_tool_ids = step1_result.get('selected_tool_ids', [])
        
        if not stream and selected_tool_ids:
            print(f'✅ [Step 1] 完成，筛选出 {len(selected_tool_ids)} 个有效工具')
        
        return step1_result, selected_tool_ids
    
    def _step1_tool_filtering(
        self, 
        user_input: str,
        template_context: str,
        call_llm: callable,
        k: int = DEFAULT_TOOL_FILTER_COUNT
    ) -> Dict[str, Any]:
        """
        Step 1: 工具初筛 - 从全部工具中筛选最相关的k个工具
        
        Args:
            user_input: 用户需求
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            k: 最大筛选数量
            
        Returns:
            包含有效工具ID的结果字典
        """
        # 构建工具简要信息列表（优化：减少冗余字典操作，提升效率）
        tools_brief = [
            {
                "tool_name": tool_name,
                "doc": spec.get('一句话中文描述', spec.get('doc', '无描述'))
            }
            for tool_name, spec in self.available_tools.items()
        ]
        
        # 构建Prompt（优化：简化字符串格式化，提升可读性，符合PEP8）
        system_prompt = """你是一个专业的工具筛选助手，负责根据用户需求和参考模板，筛选出最相关的工具。
只返回JSON数组，不要添加任何解释文字、Markdown格式或额外内容。"""
        
        user_prompt = f"""
# 任务：工具初筛
请根据用户需求和参考模板，从以下工具列表中选择最相关的{k}个工具。初筛阶段需尽可能覆盖完成任务可能需要的各类工具，保证工具的全面性。

## 用户需求
"{user_input}"

## 参考上下文
{template_context if template_context else "无参考模板，需全新筛选。"}

## 可用工具列表（共 {len(tools_brief)} 个）
{json.dumps(tools_brief, ensure_ascii=False, indent=2)}

## 输出要求
1.  只返回一个JSON数组，包含选中的工具ID（即tool_name字段的值）
2.  必须从上述工具列表中选择，不得虚构工具ID
3.  若相关工具不足{k}个，返回所有相关工具即可
4.  示例输出：["is.workflow.actions.gettext", "is.workflow.actions.text.replace"]
5.  禁止添加任何额外内容，仅返回JSON数组本身
"""
        
        # 调用LLM并解析结果（优化：提取公共清理逻辑，减少冗余）
        logger.info(f"[Step 1] 正在调用LLM进行工具筛选...")
        try:
            response = call_llm(system_prompt, user_prompt)
            logger.info(f"[Step 1] LLM响应长度: {len(response)}")
            
            # 清理响应内容（优化：使用常量，减少魔法值，提升可维护性）
            cleaned_response = self._clean_llm_response(response)
            
            # 解析JSON数组（优化：增强容错性，提升健壮性）
            tool_ids = self._parse_llm_response_to_list(cleaned_response)
            if not isinstance(tool_ids, list):
                raise ValueError(f"解析结果不是列表类型，类型：{type(tool_ids)}")
            
            # 验证工具ID有效性（优化：使用列表推导式，提升效率）
            valid_tool_ids = [tid for tid in tool_ids if tid in self.available_tools]
            invalid_tool_ids = [tid for tid in tool_ids if tid not in self.available_tools]
            
            # 日志记录（优化：简化逻辑，减少冗余）
            if invalid_tool_ids:
                logger.warning(f"[Step 1] 发现 {len(invalid_tool_ids)} 个无效工具ID：{invalid_tool_ids[:5]}...")
            if not valid_tool_ids:
                raise ValueError("筛选结果中无有效工具ID")
            
            logger.info(f"[Step 1] 成功筛选出 {len(valid_tool_ids)} 个有效工具")
            return {
                "selected_tool_ids": valid_tool_ids,
                "invalid_tool_ids": invalid_tool_ids
            }
        
        except Exception as e:
            logger.error(f"[Step 1] 工具筛选解析失败: {str(e)}", exc_info=True)
            return {"selected_tool_ids": [], "invalid_tool_ids": [], "error": str(e)}
    
    def _execute_step2_workflow_planning(
        self,
        user_input: str,
        selected_tool_ids: List[str],
        template_context: str,
        call_llm: callable,
        stream: bool,
        max_steps: int = MAX_WORKFLOW_STEPS
    ) -> tuple[Dict[str, Any], List[Dict[str, Any]]]:
        """
        执行Step 2：工作流步骤规划（提取公共逻辑，拆分过长函数）
        
        Args:
            user_input: 用户需求
            selected_tool_ids: 筛选后的工具ID列表
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            stream: 是否流式返回
            max_steps: 最大步骤数限制
            
        Returns:
            (步骤2结果, 规划步骤列表)
        """
        if not stream:
            print('\n' + '=' * 60)
            print('📋 [Step 2/4] 规划工作流步骤')
            print('=' * 60)
        
        step2_result = self._step2_plan_workflow(user_input, selected_tool_ids, template_context, call_llm, max_steps)
        plan_steps = step2_result.get('steps', [])
        
        if not stream and plan_steps:
            print(f'✅ [Step 2] 完成，规划了 {len(plan_steps)} 个工作流步骤')
        
        return step2_result, plan_steps
    
    def _step2_plan_workflow(
        self,
        user_input: str,
        selected_tool_ids: List[str],
        template_context: str,
        call_llm: callable,
        max_steps: int = MAX_WORKFLOW_STEPS
    ) -> Dict[str, Any]:
        """
        Step 2: 步骤规划 - 根据筛选工具和模板参考，规划工作流步骤顺序
        
        Args:
            user_input: 用户需求
            selected_tool_ids: 筛选后的工具ID列表
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            max_steps: 最大步骤数限制
            
        Returns:
            包含步骤规划的结果字典
        """
        # 构建工具详细信息（优化：使用列表推导式，提升效率，减少冗余）
        tool_info = [
            {
                "tool_name": tid,
                "doc": self.available_tools.get(tid, {}).get('一句话中文描述', self.available_tools.get(tid, {}).get('doc', '无描述')),
                "default_output_name": self.available_tools.get(tid, {}).get('default_output_name', '无默认输出')
            }
            for tid in selected_tool_ids
        ]
        
        # 构建Prompt（优化：简化字符串格式化，提升可读性）
        system_prompt = """你是一个专业的工作流规划专家，负责根据用户需求、候选工具和参考模板，规划出完整、可行的工作流步骤。

## 控制流语法规则
1.  循环结构 (Loop)：由「循环开始 → 循环体 → 循环结束」三个步骤组成，循环结束节点必须包含 `back_to` 参数，指向循环开始节点的 `loop_start_id`。
2.  条件判断结构 (If-Else)：由「If开始 → True分支 → (可选)Else分支 → If结束」三个或四个步骤组成。
3.  控制流字段：每个步骤可包含可选的 `control_flow` 字段，取值为 "loop_start", "loop_end", "if_start", "else", "if_end"。

## 输出格式要求
1.  只返回JSON对象，不得添加任何解释文字、Markdown格式或额外内容。
2.  JSON对象必须包含 `steps` 数组，数组中每个元素为一个步骤对象。
3.  每个步骤对象必须包含：step_index（步骤索引，从0开始）、tool_id（工具ID）、purpose（步骤用途说明）。
4.  控制流相关可选字段：loop_start_id（循环开始标识符）、back_to（循环返回标识符）。
5.  步骤数控制：简单任务1-5步，中等任务6-15步，复杂任务15-30步，避免过度复杂化。
"""
        
        user_prompt = f"""
# 任务：工作流步骤规划
请根据用户需求、候选工具和参考模板，规划一个完整、可行的工作流步骤顺序，最大步骤数不超过 {max_steps}。

## 用户需求
"{user_input}"

## 参考上下文
{template_context if template_context else "无参考模板，需全新规划。"}

## 候选工具列表
{json.dumps(tool_info, ensure_ascii=False, indent=2)}

## 额外要求
1.  严格从候选工具列表中选择工具，不得使用列表外的工具。
2.  每个步骤的 `purpose` 字段需清晰描述该步骤的具体作用，语言简洁明了。
3.  步骤顺序需符合任务执行逻辑，流程顺畅，无冗余步骤。
4.  复杂任务可适当使用循环和条件判断结构，简单任务尽量简化流程。
5.  严格遵守输出格式要求，仅返回符合规范的JSON对象。
"""
        
        # 调用LLM并解析结果（优化：提取公共清理逻辑，减少冗余）
        logger.info(f"[Step 2] 正在调用LLM进行工作流步骤规划...")
        try:
            response = call_llm(system_prompt, user_prompt)
            
            # 清理响应内容
            cleaned_response = self._clean_llm_response(response)
            
            # 解析JSON对象（优化：增强容错性，使用增强版提取方法）
            result = self._extract_first_json_object(cleaned_response)
            if not isinstance(result, dict) or 'steps' not in result:
                raise ValueError(f"解析结果不符合要求，缺少 'steps' 字段")
            
            # 验证步骤有效性（优化：简化逻辑，减少冗余）
            plan_steps = result.get('steps', [])
            if not isinstance(plan_steps, list):
                raise ValueError(f"'steps' 字段不是列表类型，类型：{type(plan_steps)}")
            
            logger.info(f"[Step 2] 成功规划 {len(plan_steps)} 个工作流步骤")
            return result
        
        except Exception as e:
            logger.error(f"[Step 2] 步骤规划解析失败: {str(e)}", exc_info=True)
            return {"steps": [], "error": str(e)}
    
    def _execute_step3_parameter_filling(
        self,
        user_input: str,
        step2_result: Dict[str, Any],
        template_context: str,
        call_llm: callable,
        stream: bool,
        template_name: Optional[str],
        selected_tool_ids: List[str]
    ) -> Union[str, Generator[str, None, None], Dict[str, Any]]:
        """
        执行Step 3：参数填充（提取公共逻辑，拆分过长函数）
        
        Args:
            user_input: 用户需求
            step2_result: 步骤2规划结果
            template_context: 模板参考上下文
            call_llm: LLM调用函数
            stream: 是否流式返回
            template_name: 参考模板名称
            selected_tool_ids: 筛选后的工具ID列表
            
        Returns:
            流式生成器 / 结构化生成结果 / 错误信息
        """
        if not stream:
            print('\n' + '=' * 60)
            print('📋 [Step 3/4] 逐步填充参数')
            print('=' * 60)
        
        if stream:
            # 流式模式：逐步骤返回生成结果（已优化，集成 regular_format）
            return self._step3_stream_fill_parameters(user_input, step2_result, template_context, call_llm)
        else:
            # 非流式模式：返回完整结构化结果（已优化，集成 regular_format）
            step3_result = self._step3_fill_parameters(user_input, step2_result, template_context, call_llm)
            
            print(f'✅ [Step 3] 完成，填充了 {len(step3_result)} 个步骤的参数')
            
            # 构建返回结果（优化：统一格式，提升兼容性）
            return {
                "status": "success",
                "selected_tools": selected_tool_ids,
                "plan": step2_result,
                "filled_steps": step3_result,
                "reference_template": template_name or "无",
                "message": "工作流生成成功"
            }