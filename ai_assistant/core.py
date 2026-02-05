# -*- coding: utf-8 -*-
"""
AI Assistant Core Module
AI助手核心模块 - 包含三大核心功能（统一生成逻辑：三步生成法，支持模板参考）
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

# 假设同级目录下存在这三个模块（保持原有导入结构）
from .config import AIConfig
from .tool_filter import filter_tools
from .prompts import PromptBuilder

# 配置日志格式
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)
logger = logging.getLogger(__name__)

class AIAssistant:
    """AI助手核心类（统一生成逻辑：三步生成法，支持模板参考）"""
    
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
        
        # 语义搜索器（支持依赖注入）
        self.searcher = searcher
        
        # 初始化OpenAI客户端
        self.client = OpenAI(
            api_key=self.config.api_key,
            base_url=self.config.base_url,
        )
        
        # 加载可用工具和Prompt构建器
        self.available_tools = self._load_tools()
        self.prompt_builder = PromptBuilder()
        
        # 初始化日志
        logger.info(f"✅ AI助手初始化成功，加载了 {len(self.available_tools)} 个工具")
        if self.searcher:
            logger.info("✅ 语义搜索器已注入，模板匹配功能可用")
        else:
            logger.warning("⚠️ 语义搜索器未注入，模板匹配将使用文件名回退方案")
    
    # -------------------------- 基础工具加载方法 --------------------------
    def _load_tools(self) -> Dict[str, Any]:
        """加载工具数据（从配置指定路径读取JSON文件）"""
        try:
            # 校验工具文件路径是否存在
            if not os.path.exists(self.config.tools_data_path):
                raise FileNotFoundError(f"工具数据文件不存在: {self.config.tools_data_path}")
            
            with open(self.config.tools_data_path, 'r', encoding='utf-8') as f:
                tools = json.load(f)
            
            logger.info(f"成功加载工具数据: {len(tools)} 个工具")
            return tools
        except Exception as e:
            logger.error(f"加载工具数据失败: {str(e)}", exc_info=True)
            return {}
    
    # -------------------------- 工具推荐功能 --------------------------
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
        logger.info(f"🔧 [Tool Suggestion] 用户输入: {user_input}, stream={stream}")
        
        if not user_input.strip():
            msg = "请输入有效的需求描述，以便我为你推荐合适的工具。"
            if stream:
                def empty_gen():
                    yield msg
                return empty_gen()
            return msg

        logger.info(f"[Tool Suggestion] 开始过滤工具，available_tools 数量: {len(self.available_tools)}")
        
        # 筛选相关工具
        relevant_tools = filter_tools(
            user_input, 
            self.available_tools, 
            max_count=self.config.max_tools_for_suggestion or max_tools
        )
        
        logger.info(f"[Tool Suggestion] filter_tools 返回 {len(relevant_tools)} 个工具")
        
        if not relevant_tools:
            msg = f"未找到与你的需求「{user_input}」相关的工具，请尝试调整需求描述。"
            if stream:
                def empty_gen():
                    yield msg
                return empty_gen()
            return msg

        logger.info(f"[Tool Suggestion] 筛选出 {len(relevant_tools)} 个相关工具: {list(relevant_tools.keys())[:5]}...")
        
        # 构建Prompt
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_tool_suggestion_prompt(
            user_input, 
            relevant_tools
        )
        
        logger.info(f"[Tool Suggestion] system_prompt 长度: {len(system_prompt) if system_prompt else 0}")
        logger.info(f"[Tool Suggestion] user_prompt 长度: {len(user_prompt) if user_prompt else 0}")
        
        if not system_prompt or not user_prompt:
            msg = "工具推荐失败，提示词构建异常，请稍后重试。"
            if stream:
                def empty_gen():
                    yield msg
                return empty_gen()
            return msg
        
        # 调用LLM并返回结果
        if stream:
            # 流式模式：返回包装后的生成器，处理异常
            def stream_wrapper():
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
            return stream_wrapper()
        else:
            try:
                logger.info("[Tool Suggestion] 开始非流式调用 LLM...")
                response = self._call_llm_nonstream(system_prompt, user_prompt)
                logger.info(f"✅ [Tool Suggestion] 推荐完成，响应长度: {len(response)}")
                return response
            except Exception as e:
                error_msg = f"工具推荐失败：{str(e)}"
                logger.error(f"[Tool Suggestion] LLM调用失败: {error_msg}", exc_info=True)
                return error_msg
    
    # -------------------------- 工作流解释与编辑功能 --------------------------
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
        logger.info(f"💡 [Explain] 用户输入: {user_input}, 选中节点: {selected_node_ids}, stream={stream}")
        
        if not selected_node_ids:
            msg = '请先在工作流中选中一个或多个节点，再进行提问或修改操作。'
            def empty_stream():
                yield msg
            return empty_stream() if stream else msg
        
        # 提取节点上下文
        nodes_context = self._extract_nodes_context(selected_node_ids, workflow_data)
        is_explanatory = self._is_explanatory_question(user_input)
        system_prompt = self.prompt_builder.build_system_prompt()
        
        # 构建不同模式的User Prompt
        if is_explanatory:
            user_prompt = self.prompt_builder.build_explain_prompt(
                user_input, nodes_context, workflow_data, include_tools=False
            )
            logger.info("[Explain] 使用解释模式（不含工具列表）")
        else:
            relevant_tools = filter_tools(
                user_input, self.available_tools, max_count=self.config.max_tools_for_suggestion
            )
            user_prompt = self.prompt_builder.build_explain_prompt(
                user_input, nodes_context, workflow_data, include_tools=True, tools=relevant_tools
            )
            logger.info("[Explain] 使用修改模式（包含工具列表）")
        
        # 调用LLM并返回结果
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
            def error_stream():
                yield error_msg
            return error_stream() if stream else error_msg
    
    # -------------------------- 下一步工具预测功能 --------------------------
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
        
        if not workflow_data or not workflow_data.get('nodes'):
            logger.warning("[Next Step] 工作流数据为空，无法预测")
            return []
        
        # 提取节点上下文
        nodes_map = workflow_data.get('nodes', {})
        node_names = [
            node.get('name', '未知节点') 
            for nid, node in nodes_map.items() 
            if nid != 'node_1'
        ]
        context_nodes = " -> ".join(node_names[-3:])
        
        # 筛选相关工具
        query_for_filter = f"{last_node_name} {context_nodes}"
        relevant_tools = filter_tools(
            query_for_filter,
            self.available_tools,
            max_count=self.config.max_tools_for_next_step
        )
        
        # 构建Prompt
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_next_step_prompt(
            last_node_name,
            context_nodes,
            relevant_tools
        )
        
        # 调用LLM并解析结果
        try:
            response = self._call_llm_nonstream(system_prompt, user_prompt)
            predictions = self._parse_predictions(response)
            logger.info(f"✅ [Next Step] 预测完成: {predictions[:3]}")
            return predictions[:3]
        except Exception as e:
            logger.error(f"[Next Step] LLM调用失败: {str(e)}", exc_info=True)
            return []
    
    # -------------------------- 模板匹配相关方法 --------------------------
    def find_similar_template(self, user_input: str) -> Dict[str, Any]:
        """
        根据用户输入查找最相似的工作流模板
        
        核心逻辑：
        1. 输入校验：空输入直接返回 {"template": None, "score": 0}
        2. 优先使用语义搜索（如果 searcher 已注入）
        3. 语义搜索失败/不可用时，回退到文件名关键词匹配
        
        Args:
            user_input: 用户输入的需求描述
            
        Returns:
            标准化结果字典：{"template": 模板文件名/None, "score": 匹配得分/0}
        """
        logger.info(f"🔍 [模板匹配] 开始匹配，用户输入: {user_input[:50]}...")
        
        # Step 1: 输入校验
        if not user_input or not user_input.strip():
            logger.warning("[模板匹配] 输入为空，跳过匹配")
            return {"template": None, "score": 0}
        
        user_input = user_input.strip()
        
        # Step 2: 优先尝试语义搜索
        if self.searcher is not None:
            try:
                logger.info("[模板匹配-语义搜索] 开始执行语义搜索...")
                results = self.searcher.search(
                    user_input, 
                    top_k=1, 
                    alpha=self.config.template_search_alpha
                )
                
                if results:
                    top_result = results[0]
                    score = top_result.get('score', 0)
                    template_name = top_result.get('name', '')
                    
                    if score > self.config.template_semantic_threshold:
                        logger.info(f"✅ [模板匹配-语义搜索] 匹配成功: \"{template_name}\" (得分: {score:.4f})")
                        return {
                            "template": template_name,
                            "score": round(score, 4)
                        }
                    else:
                        logger.info(f"❌ [模板匹配-语义搜索] 得分 {score:.4f} 低于阈值 {self.config.template_semantic_threshold}")
                else:
                    logger.warning("[模板匹配-语义搜索] 未返回任何结果")
                    
            except Exception as e:
                logger.error(f"❌ [模板匹配-语义搜索] 执行失败: {str(e)}", exc_info=True)
                # 继续执行回退方案
        
        # Step 3: 回退方案 - 文件名关键词匹配
        logger.info("[模板匹配-文件名匹配] 开始执行文件名匹配...")
        return self._fallback_filename_match(user_input)
    
    def _fallback_filename_match(self, user_input: str) -> Dict[str, Any]:
        """
        回退方案：基于文件名的关键词匹配
        
        Args:
            user_input: 用户输入（已去除首尾空白）
            
        Returns:
            标准化结果字典：{"template": 模板文件名/None, "score": 匹配得分/0}
        """
        try:
            # 获取模板文件列表
            search_dir = self.config.template_search_dir
            if not os.path.exists(search_dir):
                logger.warning(f"[模板匹配-文件名匹配] 模板目录不存在: {search_dir}")
                return {"template": None, "score": 0}
            
            pattern = os.path.join(search_dir, '*.json')
            workflow_files = glob.glob(pattern)
            
            if not workflow_files:
                logger.warning(f"[模板匹配-文件名匹配] 在 {search_dir} 目录下未找到任何 JSON 文件")
                return {"template": None, "score": 0}
            
            # 初始化匹配变量
            excluded_files = self.config.excluded_templates or []
            best_match = None
            highest_score = 0
            user_input_lower = user_input.lower()
            user_words = set(user_input_lower.split())
            
            # 遍历所有模板文件进行匹配
            for filepath in workflow_files:
                filename = os.path.basename(filepath)
                
                # 跳过排除的文件
                if filename in excluded_files:
                    continue
                
                # 文件名预处理
                template_name = os.path.splitext(filename)[0]
                template_name_processed = template_name.replace('_', ' ').replace('-', ' ').lower()
                template_words = set(template_name_processed.split())
                
                # 计算匹配得分
                common_words = user_words.intersection(template_words)
                score = len(common_words)
                
                # 包含关系额外加分
                if template_name_processed in user_input_lower or user_input_lower in template_name_processed:
                    score += 5
                
                # 更新最佳匹配
                if score > highest_score:
                    highest_score = score
                    best_match = filename
            
            # 判断是否超过阈值
            threshold = self.config.template_filename_threshold or 1
            if highest_score > threshold:
                logger.info(f"✅ [模板匹配-文件名匹配] 匹配成功: \"{best_match}\" (得分: {highest_score})")
                return {
                    "template": best_match,
                    "score": highest_score
                }
            else:
                logger.info(f"❌ [模板匹配-文件名匹配] 最高得分 {highest_score} 未超过阈值 {threshold}")
                return {"template": None, "score": 0}
                
        except Exception as e:
            logger.error(f"❌ [模板匹配-文件名匹配] 执行失败: {str(e)}", exc_info=True)
            return {"template": None, "score": 0}
    
    def _load_template_content(self, template_filename: str) -> str:
        """
        加载模板文件内容，提取工作流核心上下文（用于注入三步生成法）
        
        Args:
            template_filename: 模板文件名
            
        Returns:
            格式化的模板上下文字符串
        """
        try:
            template_path = os.path.join(self.config.template_search_dir, template_filename)
            if not os.path.exists(template_path):
                raise FileNotFoundError(f"模板文件不存在: {template_path}")
            
            with open(template_path, 'r', encoding='utf-8') as f:
                template_data = json.load(f)
            
            # 提取模板核心信息
            nodes = template_data.get('nodes', {})
            node_count = len(nodes) - 1  # 排除默认节点 node_1
            node_names = []
            for nid, node in nodes.items():
                if nid != 'node_1':
                    node_name = node.get('name', '未知节点')
                    tool_name = node.get('tool', {}).get('name', '未知工具')
                    node_names.append(f"{node_name}（工具：{tool_name}）")
            
            # 构建模板上下文（限制长度，避免LLM上下文溢出）
            template_steps = ' -> '.join(node_names[:10])
            template_json = json.dumps(template_data, ensure_ascii=False, indent=2)[:2000]
            
            template_context = f"""
【重要参考模板】
模板名称：{template_filename}
模板节点数量：{node_count}
模板流程步骤：{template_steps}{'...' if len(node_names) > 10 else ''}
模板核心数据：
{template_json}{'...' if len(template_json) >= 2000 else ''}

要求：严格参考此模板的结构、工具使用规范和参数格式进行工作流生成，保证生成结果的一致性和可用性。
"""
            return template_context.strip()
        
        except Exception as e:
            error_msg = f"加载模板 {template_filename} 失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            return f"【参考模板加载失败】{error_msg}"
    
    # -------------------------- 核心：统一三步生成法 --------------------------
    def generate_workflow_three_steps(
        self,
        user_input: str,
        workflow_data: Optional[Dict[str, Any]] = None,
        llm_caller: Optional[callable] = None,
        stream: bool = False
    ) -> Union[str, Generator[str, None, None], Dict[str, Any]]:
        """
        增强版三步工作流生成方法（唯一生成逻辑）
        无论是否匹配到模板，均使用三步生成法，模板仅作为参考上下文提升生成质量
        
        流程：
        1. 模板检测：查找相似模板，加载模板内容
        2. Step 1: 工具初筛 - 从全部工具中筛选最相关的30个
        3. Step 2: 步骤规划 - 根据筛选工具+模板参考规划流程
        4. Step 3: 参数填充 - 逐步为每个步骤填充具体参数
        
        Args:
            user_input: 用户输入的需求描述
            workflow_data: 当前工作流数据（可选，暂未使用）
            llm_caller: 可选LLM调用函数（开发模式使用）
            stream: 是否流式返回
        
        Returns:
            流式生成器 / 结构化生成结果 / 错误信息
        """
        logger.info(f"🎨 [统一三步生成] 开始，用户输入: {user_input[:50]}... | stream={stream}")
        
        # 步骤0：模板检测 + 加载模板上下文
        template_context = ""
        template_name = None
        try:
            template_result = self.find_similar_template(user_input)
            template_name = template_result.get('template')
            if template_name:
                template_context = self._load_template_content(template_name)
        except Exception as e:
            logger.warning(f"[三步生成] 模板处理失败，将不使用模板参考: {str(e)}")
        
        # 初始化LLM调用器
        call_llm = llm_caller or self._call_llm_nonstream
        
        # Step 1: 工具初筛
        try:
            if not stream:
                print('\n' + '=' * 60)
                print('📋 [Step 1/3] 工具初筛')
                print('=' * 60)
            
            step1_result = self._step1_tool_filtering(user_input, template_context, call_llm)
            selected_tool_ids = step1_result.get('selected_tool_ids', [])
            
            if not selected_tool_ids:
                error_msg = "工具初筛失败，未能选择任何有效工具。"
                logger.error(error_msg)
                if stream:
                    def error_gen():
                        yield error_msg
                    return error_gen()
                return error_msg
            
            if not stream:
                print(f'✅ [Step 1] 完成，筛选出 {len(selected_tool_ids)} 个有效工具')
        except Exception as e:
            error_msg = f"[Step 1] 执行失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            if stream:
                def error_gen():
                    yield error_msg
                return error_gen()
            return error_msg
        
        # Step 2: 工作流步骤规划
        try:
            if not stream:
                print('\n' + '=' * 60)
                print('📋 [Step 2/3] 规划工作流步骤')
                print('=' * 60)
            
            step2_result = self._step2_plan_workflow(user_input, selected_tool_ids, template_context, call_llm)
            plan_steps = step2_result.get('steps', [])
            
            if not plan_steps:
                error_msg = "工作流步骤规划失败，未能生成任何有效步骤。"
                logger.error(error_msg)
                if stream:
                    def error_gen():
                        yield error_msg
                    return error_gen()
                return error_msg
            
            if not stream:
                print(f'✅ [Step 2] 完成，规划了 {len(plan_steps)} 个工作流步骤')
        except Exception as e:
            error_msg = f"[Step 2] 执行失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            if stream:
                def error_gen():
                    yield error_msg
                return error_gen()
            return error_msg
        
        # Step 3: 逐步填充参数
        try:
            if not stream:
                print('\n' + '=' * 60)
                print('📋 [Step 3/3] 逐步填充参数')
                print('=' * 60)
            
            if stream:
                # 流式模式：逐步骤返回生成结果
                return self._step3_stream_fill_parameters(user_input, step2_result, template_context, call_llm)
            else:
                # 非流式模式：返回完整结构化结果
                step3_result = self._step3_fill_parameters(user_input, step2_result, template_context, call_llm)
                
                print(f'✅ [Step 3] 完成，填充了 {len(step3_result)} 个步骤的参数')
                print('\n' + '=' * 60)
                print('🎉 三步骤工作流生成完成！')
                print('=' * 60)
                
                # 构建返回结果
                return {
                    "status": "success",
                    "selected_tools": selected_tool_ids,
                    "plan": step2_result,
                    "filled_steps": step3_result,
                    "reference_template": template_name or "无",
                    "message": "工作流生成成功"
                }
        except Exception as e:
            error_msg = f"[Step 3] 执行失败: {str(e)}"
            logger.error(error_msg, exc_info=True)
            if stream:
                def error_gen():
                    yield error_msg
                return error_gen()
            return error_msg
    
    def _step1_tool_filtering(
        self, 
        user_input: str,
        template_context: str,
        call_llm: callable,
        k: int = 30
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
        # 构建工具简要信息列表
        tools_brief = []
        for tool_name, spec in self.available_tools.items():
            tools_brief.append({
                "tool_name": tool_name,
                "doc": spec.get('一句话中文描述', spec.get('doc', '无描述'))
            })
        
        # 构建Prompt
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
1. 只返回一个JSON数组，包含选中的工具ID（即tool_name字段的值）
2. 必须从上述工具列表中选择，不得虚构工具ID
3. 若相关工具不足{k}个，返回所有相关工具即可
4. 示例输出：["is.workflow.actions.gettext", "is.workflow.actions.text.replace"]
5. 禁止添加任何额外内容，仅返回JSON数组本身
"""
        
        # 调用LLM并解析结果
        logger.info(f"[Step 1] 正在调用LLM进行工具筛选...")
        try:
            response = call_llm(system_prompt, user_prompt)
            logger.info(f"[Step 1] LLM响应长度: {len(response)}")
            
            # 清理响应内容（去除Markdown代码块、多余空格）
            cleaned_response = re.sub(r'^```(?:json)?\s*\n?', '', response, flags=re.MULTILINE)
            cleaned_response = re.sub(r'\n?```\s*$', '', cleaned_response, flags=re.MULTILINE)
            cleaned_response = cleaned_response.strip()
            
            # 解析JSON数组
            if not cleaned_response.startswith('['):
                # 尝试提取响应中的JSON数组
                match = re.search(r'\[[\s\S]*?\]', cleaned_response)
                if not match:
                    raise ValueError(f"响应中未找到有效JSON数组，响应内容：{cleaned_response[:200]}...")
                cleaned_response = match.group(0)
            
            tool_ids = json.loads(cleaned_response)
            if not isinstance(tool_ids, list):
                raise ValueError(f"解析结果不是列表类型，类型：{type(tool_ids)}")
            
            # 验证工具ID有效性
            valid_tool_ids = [tid for tid in tool_ids if tid in self.available_tools]
            invalid_tool_ids = [tid for tid in tool_ids if tid not in self.available_tools]
            
            if invalid_tool_ids:
                logger.warning(f"[Step 1] 发现 {len(invalid_tool_ids)} 个无效工具ID：{invalid_tool_ids[:5]}...")
            if not valid_tool_ids:
                raise ValueError("筛选结果中无有效工具ID")
            
            logger.info(f"[Step 1] 成功筛选出 {len(valid_tool_ids)} 个有效工具")
            return {"selected_tool_ids": valid_tool_ids, "invalid_tool_ids": invalid_tool_ids}
        
        except Exception as e:
            logger.error(f"[Step 1] 工具筛选解析失败: {str(e)}", exc_info=True)
            return {"selected_tool_ids": [], "error": str(e)}
    
    def _step2_plan_workflow(
        self,
        user_input: str,
        selected_tool_ids: List[str],
        template_context: str,
        call_llm: callable,
        max_steps: int = 30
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
        # 构建工具详细信息
        tool_info = []
        for tid in selected_tool_ids:
            spec = self.available_tools.get(tid, {})
            tool_info.append({
                "tool_name": tid,
                "doc": spec.get('一句话中文描述', spec.get('doc', '无描述')),
                "default_output_name": spec.get('default_output_name', '无默认输出')
            })
        
        # 构建Prompt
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
        
        # 调用LLM并解析结果
        logger.info(f"[Step 2] 正在调用LLM进行工作流步骤规划...")
        try:
            response = call_llm(system_prompt, user_prompt)
            
            # 清理响应内容
            cleaned_response = re.sub(r'^```(?:json)?\s*\n?', '', response, flags=re.MULTILINE)
            cleaned_response = re.sub(r'\n?```\s*$', '', cleaned_response, flags=re.MULTILINE)
            cleaned_response = cleaned_response.strip()
            
            # 解析JSON对象
            result = json.loads(cleaned_response)
            if not isinstance(result, dict) or 'steps' not in result:
                raise ValueError(f"解析结果不符合要求，缺少 'steps' 字段")
            
            # 验证步骤有效性
            plan_steps = result.get('steps', [])
            if not isinstance(plan_steps, list):
                raise ValueError(f"'steps' 字段不是列表类型，类型：{type(plan_steps)}")
            
            logger.info(f"[Step 2] 成功规划 {len(plan_steps)} 个工作流步骤")
            return result
        
        except Exception as e:
            logger.error(f"[Step 2] 步骤规划解析失败: {str(e)}", exc_info=True)
            return {"steps": [], "error": str(e)}
    
    def _step3_fill_parameters(
        self,
        user_input: str,
        plan: Dict[str, Any],
        template_context: str,
        call_llm: callable
    ) -> List[Dict[str, Any]]:
        """
        Step 3: 非流式参数填充 - 逐步为每个步骤填充具体参数
        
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
                filled_steps.append({
                    "step_index": idx,
                    "tool_name": step.get('tool_id', 'unknown'),
                    "params": {},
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
        Step 3: 流式参数填充 - 逐步yield每个步骤的填充过程和结果
        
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
        
        # 初始提示
        yield f"📋 开始进行 {len(plan_steps)} 个步骤的参数填充...\n\n"
        yield '=' * 60 + "\n\n"
        
        # 逐步骤填充
        for idx, step in enumerate(plan_steps):
            tool_id = step.get('tool_id', '未知工具')
            purpose = step.get('purpose', '无用途说明')
            
            # 步骤开始提示
            yield f"[{idx+1}/{len(plan_steps)}] 正在填充工具：{tool_id}\n"
            yield f"    步骤用途：{purpose}\n"
            
            try:
                # 填充单个步骤
                filled_step, new_output = self._step3_fill_single_step(
                    user_input, step, plan, available_outputs, template_context, call_llm
                )
                filled_steps.append(filled_step)
                if new_output:
                    available_outputs.append(new_output)
                
                # 步骤成功提示
                yield f"    ✅ 填充完成（参数数量：{len(filled_step.get('params', {}))}）\n\n"
                logger.info(f"[Step 3] 流式填充 - 步骤 {idx+1}/{len(plan_steps)} 完成")
            except Exception as e:
                error_msg = str(e)
                yield f"    ❌ 填充失败：{error_msg}\n\n"
                logger.error(f"[Step 3] 流式填充 - 步骤 {idx+1}/{len(plan_steps)} 失败: {error_msg}", exc_info=True)
        
        # 生成最终结果
        yield "\n" + "=" * 60 + "\n"
        yield "📦 最终工作流生成结果（结构化数据）：\n"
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
        填充单个步骤的参数
        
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
        tool_id = step.get('tool_id', '')
        if not tool_id or tool_id not in self.available_tools:
            raise ValueError(f"无效工具ID：{tool_id}")
        
        # 获取工具详细信息
        spec = self.available_tools.get(tool_id, {})
        param_rules = self._summarize_param_rules(tool_id)
        default_output_name = spec.get('default_output_name', f"Step{step.get('step_index', 0)}Output")
        
        # 构建Prompt
        system_prompt = """你是一个专业的工具参数填充助手，负责根据用户需求、工作流上下文和参考模板，为工具填充准确、完整的参数。
只返回JSON对象，不得添加任何解释文字、Markdown格式或额外内容。"""
        
        user_prompt = f"""
# 任务：工具参数填充
请根据用户需求、工作流上下文、上游输出和参考模板，为指定工具填充准确、完整的参数，确保工具能够正常运行。

## 用户需求
"{user_input}"

## 当前填充信息
工具ID：{tool_id}
工具描述：{spec.get('一句话中文描述', spec.get('doc', '无描述'))}
默认输出名称：{default_output_name}
步骤用途：{step.get('purpose', '无用途说明')}

## 参考上下文
{template_context if template_context else "无参考模板，需全新填充。"}

## 工作流上下文
完整步骤规划：
{json.dumps(plan, ensure_ascii=False, indent=2)[:1000]}...

上游可用输出（可直接引用）：
{json.dumps(available_outputs, ensure_ascii=False, indent=2) if available_outputs else "无上游输出"}

## 参数规则
{json.dumps(param_rules, ensure_ascii=False, indent=2)}

## 输出要求
1.  只返回一个JSON对象，包含 `tool_name` 和 `params` 两个字段。
2.  `tool_name` 字段值为当前工具ID：{tool_id}。
3.  `params` 字段为参数键值对，必须满足参数规则，必填参数不得缺失。
4.  引用上游输出时，需使用正确的格式，确保能够被工作流解析。
5.  示例输出：{{"tool_name": "is.workflow.actions.gettext", "params": {{"text": "示例文本"}}}}
6.  禁止添加任何额外内容，仅返回符合规范的JSON对象。
"""
        
        # 调用LLM并解析结果
        response = call_llm(system_prompt, user_prompt)
        
        # 清理并解析响应
        cleaned_response = re.sub(r'^```(?:json)?\s*\n?', '', response, flags=re.MULTILINE)
        cleaned_response = re.sub(r'\n?```\s*$', '', cleaned_response, flags=re.MULTILINE)
        cleaned_response = cleaned_response.strip()
        
        match = re.search(r'\{[\s\S]*\}', cleaned_response)
        if not match:
            raise ValueError(f"响应中未找到有效JSON对象，响应内容：{cleaned_response[:200]}...")
        
        filled_step = json.loads(match.group(0))
        if not isinstance(filled_step, dict) or 'tool_name' not in filled_step or 'params' not in filled_step:
            raise ValueError(f"解析结果不符合要求，缺少必要字段")
        
        # 确保返回的步骤包含前端期望的字段格式
        # 前端 workflowManager.generateWorkflowFromAI 期望 tool_id 而不是 tool_name
        filled_step['tool_id'] = filled_step.get('tool_name', tool_id)
        filled_step['step_index'] = step.get('step_index', 0)
        filled_step['purpose'] = step.get('purpose', '')
        
        # 如果有控制流信息，也传递给前端
        if step.get('control_flow'):
            filled_step['control_flow'] = step['control_flow']
        if step.get('loop_start_id'):
            filled_step['loop_start_id'] = step['loop_start_id']
        if step.get('back_to'):
            filled_step['back_to'] = step['back_to']
        
        # 将 params 重命名为 parameters（前端期望的字段名）
        if 'params' in filled_step:
            filled_step['parameters'] = filled_step.pop('params')
        
        # 生成新输出信息
        new_output = {
            "OutputName": default_output_name,
            "OutputUUID": str(uuid.uuid4()).upper(),
            "GroupUUID": str(uuid.uuid4()).upper(),
            "Type": "ActionOutput"
        }
        
        return filled_step, new_output
    
    # -------------------------- 辅助方法 --------------------------
    def _summarize_param_rules(self, tool_id: str) -> Dict[str, Any]:
        """提取工具的参数规则摘要"""
        spec = self.available_tools.get(tool_id, {})
        paras = spec.get('paras', {})
        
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
        """提取选定节点的上下文信息"""
        nodes_map = workflow_data.get('nodes', {})
        selected_nodes_context = {}
        
        # 构建节点父子关系映射
        node_parents = {}
        for parent_id, node in nodes_map.items():
            for child_key in ['next', 'true_branch', 'false_branch', 'next_in_loop']:
                child_id = node.get(child_key)
                if child_id and child_id not in node_parents:
                    node_parents[child_id] = parent_id
        
        # 提取每个选定节点的上下文
        for node_id in selected_node_ids:
            node_data = nodes_map.get(node_id, {})
            
            # 前驱节点信息
            predecessor_info = None
            predecessor_id = node_parents.get(node_id)
            if predecessor_id and predecessor_id in nodes_map:
                predecessor_node = nodes_map[predecessor_id]
                predecessor_info = f"{predecessor_node.get('name', '未知节点')}（ID：{predecessor_id}）"
            
            # 后继节点信息
            successor_info = None
            successor_id = node_data.get('next') or node_data.get('true_branch')
            if successor_id and successor_id in nodes_map:
                successor_node = nodes_map[successor_id]
                successor_info = f"{successor_node.get('name', '未知节点')}（ID：{successor_id}）"
            
            # 构建节点上下文
            selected_nodes_context[node_id] = {
                "node_id": node_id,
                "name": node_data.get("name", "未知节点"),
                "type": node_data.get("type", "未知类型"),
                "tool_id": node_data.get("tool", {}).get("name", "未知工具"),
                "parameters": node_data.get("tool", {}).get("params", {}),
                "predecessor": predecessor_info,
                "successor": successor_info,
                "full_data": node_data
            }
        
        return selected_nodes_context
    
    def _is_explanatory_question(self, user_input: str) -> bool:
        """判断是否为解释性问题"""
        explanatory_keywords = [
            "什么", "解释", "干什么", "做什么", "为什么", "怎么",
            "why", "what", "explain", "how", "describe"
        ]
        user_input_lower = user_input.lower()
        return any(keyword in user_input_lower for keyword in explanatory_keywords)
    
    def _analyze_workflow(self, workflow_data: Optional[Dict[str, Any]]) -> str:
        """分析当前工作流状态"""
        if not workflow_data or 'nodes' not in workflow_data or len(workflow_data['nodes']) <= 1:
            return "当前工作流为空，无现有节点。"
        
        node_count = len(workflow_data['nodes'])
        node_names = [
            f"{node.get('name', '未知节点')}" 
            for nid, node in workflow_data['nodes'].items() 
            if nid != 'node_1'
        ]
        
        return f"当前工作流已有 {node_count-1} 个有效节点，节点顺序：{' -> '.join(node_names)}。"
    
    def _parse_predictions(self, response: str) -> List[str]:
        """解析下一步工具预测结果"""
        try:
            # 尝试直接解析JSON列表
            predictions = json.loads(response)
            if isinstance(predictions, list):
                return [str(p).strip() for p in predictions if p]
        except (json.JSONDecodeError, TypeError):
            # 回退：使用正则提取工具ID
            predictions = re.findall(r'["\']([a-zA-Z0-9\.\-_\:]+?)["\']', response)
        
        # 去重并返回非空结果
        return list(dict.fromkeys([p.strip() for p in predictions if p.strip()]))
    
    def _call_llm_nonstream(self, system_prompt: str, user_prompt: str) -> str:
        """调用大语言模型（非流式）"""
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
        """调用大语言模型（流式）"""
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
            
            for chunk in stream_response:
                if chunk.choices[0].delta.content is not None:
                    yield chunk.choices[0].delta.content
        except Exception as e:
            raise Exception(f"LLM流式调用失败：{str(e)}") from e
    
    # -------------------------- 兼容方法 --------------------------
    def generate_workflow(self, *args, **kwargs):
        """
        方法别名（兼容原有调用）
        实际调用统一的三步生成法
        """
        return self.generate_workflow_three_steps(*args, **kwargs)