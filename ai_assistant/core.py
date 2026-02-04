# -*- coding: utf-8 -*-
"""
AI Assistant Core Module
AI助手核心模块 - 包含三大核心功能
"""

import json
import logging
import re
import sys
import os
import glob
import traceback
from typing import Dict, Any, List, Optional, Generator, Union
from openai import OpenAI

from .config import AIConfig
from .tool_filter import filter_tools
from .prompts import PromptBuilder


class AIAssistant:
    """AI助手核心类"""
    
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
        
        self.client = OpenAI(
            api_key=self.config.api_key,
            base_url=self.config.base_url,
        )
        
        self.available_tools = self._load_tools()
        self.prompt_builder = PromptBuilder()
        
        logging.info(f"✅ AI助手初始化成功，加载了 {len(self.available_tools)} 个工具")
        if self.searcher:
            logging.info("✅ 语义搜索器已注入，模板匹配功能可用")
        else:
            logging.info("⚠️ 语义搜索器未注入，模板匹配将使用文件名回退方案")
    
    def _load_tools(self) -> Dict[str, Any]:
        """加载工具数据"""
        try:
            with open(self.config.tools_data_path, 'r', encoding='utf-8') as f:
                tools = json.load(f)
            logging.info(f"成功加载工具数据: {len(tools)} 个工具")
            return tools
        except Exception as e:
            logging.error(f"加载工具数据失败: {e}")
            return {}
    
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
        print(f"🔧 [Tool Suggestion] 用户输入: {user_input}, stream={stream}", file=sys.stderr)
        
        if not user_input.strip():
            msg = "请输入有效的需求描述，以便我为你推荐合适的工具。"
            print(f"[Tool Suggestion] 输入为空，返回提示信息", file=sys.stderr)
            if stream:
                def empty_gen():
                    yield msg
                return empty_gen()
            return msg

        print(f"[Tool Suggestion] 开始过滤工具，available_tools 数量: {len(self.available_tools)}", file=sys.stderr)
        
        relevant_tools = filter_tools(
            user_input, 
            self.available_tools, 
            max_count=self.config.max_tools_for_suggestion
        )
        
        print(f"[Tool Suggestion] filter_tools 返回 {len(relevant_tools)} 个工具", file=sys.stderr)
        
        if not relevant_tools:
            msg = f"未找到与你的需求「{user_input}」相关的工具，请尝试调整需求描述。"
            print(f"[Tool Suggestion] 没有找到相关工具，返回提示信息", file=sys.stderr)
            if stream:
                def empty_gen():
                    yield msg
                return empty_gen()
            return msg

        print(f"[Tool Suggestion] 筛选出 {len(relevant_tools)} 个相关工具: {list(relevant_tools.keys())[:5]}...", file=sys.stderr)
        
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_tool_suggestion_prompt(
            user_input, 
            relevant_tools
        )
        
        print(f"[Tool Suggestion] system_prompt 长度: {len(system_prompt) if system_prompt else 0}", file=sys.stderr)
        print(f"[Tool Suggestion] user_prompt 长度: {len(user_prompt) if user_prompt else 0}", file=sys.stderr)
        
        if not system_prompt or not user_prompt:
            msg = "工具推荐失败，提示词构建异常，请稍后重试。"
            print(f"[Tool Suggestion] 提示词为空，返回错误信息", file=sys.stderr)
            if stream:
                def empty_gen():
                    yield msg
                return empty_gen()
            return msg
        
        if stream:
            # 流式模式：返回一个包装的生成器，内部处理异常
            def stream_wrapper():
                try:
                    print("[Tool Suggestion] 开始流式调用 LLM...", file=sys.stderr)
                    token_count = 0
                    for token in self._call_llm_stream(system_prompt, user_prompt):
                        token_count += 1
                        if token_count <= 3:
                            print(f"[Tool Suggestion] 收到 token {token_count}: {repr(token[:20] if len(token) > 20 else token)}", file=sys.stderr)
                        yield token
                    print(f"[Tool Suggestion] 流式调用完成，共收到 {token_count} 个 token", file=sys.stderr)
                except Exception as e:
                    print(f"[Tool Suggestion] 流式LLM调用失败: {str(e)}", file=sys.stderr)
                    import traceback
                    traceback.print_exc(file=sys.stderr)
                    yield f"工具推荐失败：{str(e)}"
            return stream_wrapper()
        else:
            try:
                print("[Tool Suggestion] 开始非流式调用 LLM...", file=sys.stderr)
                response = self._call_llm_nonstream(system_prompt, user_prompt)
                print(f"✅ [Tool Suggestion] 推荐完成，响应长度: {len(response)}", file=sys.stderr)
                return response
            except Exception as e:
                print(f"[Tool Suggestion] LLM调用失败: {str(e)}", file=sys.stderr)
                import traceback
                traceback.print_exc(file=sys.stderr)
                return f"工具推荐失败：{str(e)}"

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
        logging.info(f"💡 [Explain] 用户输入: {user_input}, 选中节点: {selected_node_ids}, stream={stream}")
        
        if not selected_node_ids:
            msg = '请先在工作流中选中一个或多个节点，再进行提问或修改操作。'
            def empty_stream():
                yield msg
            return empty_stream() if stream else msg
        
        nodes_context = self._extract_nodes_context(selected_node_ids, workflow_data)
        is_explanatory = self._is_explanatory_question(user_input)
        system_prompt = self.prompt_builder.build_system_prompt()
        
        if is_explanatory:
            user_prompt = self.prompt_builder.build_explain_prompt(
                user_input, nodes_context, workflow_data, include_tools=False
            )
            logging.info("[Explain] 使用解释模式（不含工具列表）")
        else:
            relevant_tools = filter_tools(
                user_input, self.available_tools, max_count=self.config.max_tools_for_suggestion
            )
            user_prompt = self.prompt_builder.build_explain_prompt(
                user_input, nodes_context, workflow_data, include_tools=True, tools=relevant_tools
            )
            logging.info("[Explain] 使用修改模式（包含工具列表）")
        
        try:
            if stream:
                return self._call_llm_stream(system_prompt, user_prompt)
            else:
                response = self._call_llm_nonstream(system_prompt, user_prompt)
                logging.info(f"✅ [Explain] 完成")
                return response
        except Exception as e:
            logging.error(f"[Explain] LLM调用失败: {str(e)}")
            msg = f"解释工作流失败：{str(e)}"
            def error_stream():
                yield msg
            return error_stream() if stream else msg
    
    def generate_workflow(
        self,
        user_input: str,
        workflow_data: Optional[Dict[str, Any]] = None,
        stream: bool = False
    ) -> Union[str, Generator[str, None, None]]:
        """
        工作流生成功能（支持流式和非流式两种模式）
        
        核心流程：
        1. 前置模板匹配：尝试查找相似模板
        2. 工具初筛：根据用户需求筛选相关工具
        3. 工作流生成：调用 LLM 生成工作流
        
        Args:
            user_input: 用户输入的需求描述
            workflow_data: 当前工作流数据（可选）
            stream: 是否流式返回
            
        Returns:
            生成的工作流文本或生成器
        """
        logging.info(f"🎨 [Generate] 用户输入: {user_input} | stream={stream}")
        
        # ==========================================
        # 前置流程：模板匹配
        # ==========================================
        print('\n🔍 [前置阶段] 开始模板匹配...')
        template_result = self.find_similar_template(user_input)
        template_name = template_result.get('template')
        template_score = template_result.get('score', 0)
        
        template_context = ""
        if template_name:
            print(f'✅ [前置阶段] 找到相似模板: "{template_name}" (得分: {template_score})')
            # 尝试加载模板内容作为参考
            template_context = f"\n\n【参考模板】: 找到相似模板 \"{template_name}\"，可参考其结构进行优化。"
        else:
            print('ℹ️ [前置阶段] 未找到相似模板，将全新生成工作流')
        
        # ==========================================
        # 第一阶段：工具初筛
        # ==========================================
        workflow_summary = self._analyze_workflow(workflow_data)
        
        print('\n🔍 [第一阶段] 开始工具初筛...')
        selected_tool_ids = self._stage1_tool_selection(user_input)
        print(f'✅ [第一阶段] 初筛出 {len(selected_tool_ids)} 个工具')
        
        selected_tools = {
            tid: self.available_tools.get(tid, {})
            for tid in selected_tool_ids
            if tid in self.available_tools
        }
        
        # ==========================================
        # 第二阶段：工作流生成
        # ==========================================
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_generate_prompt(
            user_input + template_context,
            selected_tools,
            workflow_summary
        )
        
        print('\n🎨 [第二阶段] 开始工作流生成...')
        
        try:
            if stream:
                return self._call_llm_stream(system_prompt, user_prompt)
            else:
                response = self._call_llm_nonstream(system_prompt, user_prompt)
                print('✅ [第二阶段] 工作流生成完成')
                return response
        except Exception as e:
            logging.error(f"[Generate] LLM调用失败: {str(e)}")
            msg = f"工作流生成失败：{str(e)}"
            if stream:
                def error_stream():
                    yield msg
                return error_stream()
            else:
                return msg

    def predict_next_step(
        self, 
        last_node_name: str, 
        workflow_data: Dict[str, Any]
    ) -> List[str]:
        """
        预测下一步可能使用的工具
        """
        logging.info(f"🔮 [Next Step] 最后节点: {last_node_name}")
        
        nodes_map = workflow_data.get('nodes', {})
        node_names = [
            node.get('name', '未知节点') 
            for nid, node in nodes_map.items() 
            if nid != 'node_1'
        ]
        context_nodes = " -> ".join(node_names[-3:])
        
        query_for_filter = f"{last_node_name} {context_nodes}"
        relevant_tools = filter_tools(
            query_for_filter,
            self.available_tools,
            max_count=self.config.max_tools_for_next_step
        )
        
        system_prompt = self.prompt_builder.build_system_prompt()
        user_prompt = self.prompt_builder.build_next_step_prompt(
            last_node_name,
            context_nodes,
            relevant_tools
        )
        
        try:
            response = self._call_llm_nonstream(system_prompt, user_prompt)
        except Exception as e:
            logging.error(f"[Next Step] LLM调用失败: {str(e)}")
            return []
        
        predictions = self._parse_predictions(response)
        
        logging.info(f"✅ [Next Step] 预测完成: {predictions}")
        return predictions[:3]
    
    def _stage1_tool_selection(self, user_input: str) -> List[str]:
        """第一阶段：工具初筛"""
        all_tools_simple = {
            name: info.get('中文名称', 'N/A') 
            for name, info in self.available_tools.items()
        }
        tools_simple_str = "\n".join([
            f"- {tool_id}: {cn_name}" 
            for tool_id, cn_name in list(all_tools_simple.items())[:100]
        ])
        
        stage1_prompt = f"""
# 任务：工具初筛
请根据用户需求，从以下工具列表中选择最相关的30个工具。这是初筛阶段，请尽可能覆盖完成任务可能需要的各类工具。

## 用户需求
"{user_input}"

## 可用工具列表（共 {len(all_tools_simple)} 个）
{tools_simple_str}

## 输出要求
只返回一个 JSON 数组，包含选中的30个工具ID。例如：
["is.workflow.actions.gettext", "is.workflow.actions.text.replace", "is.workflow.actions.showresult", ...]

不要添加任何解释文字，只返回 JSON 数组。
"""
        
        stage1_response = self.client.chat.completions.create(
            model=self.config.model,
            messages=[
                {"role": "system", "content": "你是一个工具筛选助手，根据用户需求选择最相关的工具。请严格返回30个工具。"},
                {"role": "user", "content": stage1_prompt}
            ],
            temperature=0.2,
        )
        stage1_text = stage1_response.choices[0].message.content.strip()
        
        try:
            stage1_text = re.sub(r'^```(?:json)?\s*\n?', '', stage1_text, flags=re.MULTILINE)
            stage1_text = re.sub(r'\n?```\s*$', '', stage1_text, flags=re.MULTILINE)
            selected_tool_ids = json.loads(stage1_text.strip())
            
            if not isinstance(selected_tool_ids, list):
                raise ValueError("第一阶段返回的不是数组")
            
            if len(selected_tool_ids) < 30:
                print(f'⚠️ [第一阶段] LLM 只返回了 {len(selected_tool_ids)} 个工具，使用备用方案补充')
                backup_tools = list(filter_tools(
                    user_input, 
                    self.available_tools, 
                    max_count=30
                ).keys())
                selected_tool_ids = list(dict.fromkeys(selected_tool_ids + backup_tools))[:30]
            
            selected_tool_ids = selected_tool_ids[:30]
            
        except Exception as e:
            print(f'⚠️ [第一阶段] 解析失败，使用备用方案: {e}')
            selected_tool_ids = list(filter_tools(
                user_input, 
                self.available_tools, 
                max_count=30
            ).keys())
        
        return selected_tool_ids
    
    def _call_llm_nonstream(self, system_prompt: str, user_prompt: str) -> str:
        """调用大语言模型（非流式）"""
        response = self.client.chat.completions.create(
            model=self.config.model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=self.config.temperature,
            stream=False,
        )
        return response.choices[0].message.content.strip()

    def _call_llm_stream(self, system_prompt: str, user_prompt: str) -> Generator[str, None, None]:
        """调用大语言模型（流式）"""
        stream_response = self.client.chat.completions.create(
            model=self.config.model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=self.config.temperature,
            stream=True,
        )
        
        for chunk in stream_response:
            if chunk.choices[0].delta.content is not None:
                yield chunk.choices[0].delta.content
            
    def _extract_nodes_context(
        self, 
        selected_node_ids: List[str], 
        workflow_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """提取选定节点的上下文信息"""
        nodes_map = workflow_data.get('nodes', {})
        selected_nodes_context = {}
        
        node_parents = {
            child_id: parent_id 
            for parent_id, node in nodes_map.items() 
            for child_id in [
                node.get('next'), 
                node.get('true_branch'), 
                node.get('false_branch'), 
                node.get('next_in_loop')
            ] 
            if child_id
        }
        
        for node_id in selected_node_ids:
            node_data = nodes_map.get(node_id, {})
            
            predecessor_id = node_parents.get(node_id)
            predecessor_info = None
            if predecessor_id and predecessor_id in nodes_map:
                predecessor_node = nodes_map[predecessor_id]
                predecessor_info = f"{predecessor_node.get('name')} ({predecessor_id})"
            
            successor_id = node_data.get('next') or node_data.get('true_branch')
            successor_info = None
            if successor_id and successor_id in nodes_map:
                successor_node = nodes_map[successor_id]
                successor_info = f"{successor_node.get('name')} ({successor_id})"
            
            selected_nodes_context[node_id] = {
                "name": node_data.get("name"),
                "type": node_data.get("type"),
                "tool_id": node_data.get("tool", {}).get("name"),
                "parameters": node_data.get("tool", {}).get("params", {}),
                "predecessor": predecessor_info,
                "successor": successor_info
            }
        
        return selected_nodes_context
    
    def _is_explanatory_question(self, user_input: str) -> bool:
        """判断是否为解释性问题"""
        explanatory_keywords = [
            "什么", "解释", "干什么", "做什么", 
            "why", "what", "explain", "how", "什"
        ]
        return any(keyword in user_input.lower() for keyword in explanatory_keywords)
    
    def _analyze_workflow(self, workflow_data: Optional[Dict[str, Any]]) -> str:
        """分析当前工作流状态"""
        if not workflow_data or 'nodes' not in workflow_data or len(workflow_data['nodes']) <= 1:
            return "当前工作流为空。"
        
        node_count = len(workflow_data['nodes'])
        node_names = [
            f"{node.get('name', '未知节点')}" 
            for nid, node in workflow_data['nodes'].items() 
            if nid != 'node_1'
        ]
        
        return f"当前工作流已有 {node_count-1} 个有效节点，依次为：{' -> '.join(node_names)}。"
    
    def _parse_predictions(self, response: str) -> List[str]:
        """解析预测结果"""
        try:
            predictions = json.loads(response)
            if not isinstance(predictions, list):
                raise json.JSONDecodeError("Response is not a list.", response, 0)
        except json.JSONDecodeError:
            predictions = re.findall(
                r'["\']([a-zA-Z0-9\.\-]+?)["\']', 
                response
            )
        
        return predictions

    # ==========================================
    # 模板匹配功能（用于 generate 功能的前置流程）
    # ==========================================
    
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
        logging.info(f"🔍 [模板匹配] 开始匹配，用户输入: {user_input}")
        
        # Step 1: 输入校验
        if not user_input or not user_input.strip():
            logging.warning("[模板匹配] 输入为空，跳过匹配")
            return {"template": None, "score": 0}
        
        user_input = user_input.strip()
        
        # Step 2: 优先尝试语义搜索
        if self.searcher is not None:
            try:
                logging.info("[模板匹配-语义搜索] 开始执行语义搜索...")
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
                        logging.info(f"✅ [模板匹配-语义搜索] 匹配成功: \"{template_name}\" (得分: {score:.4f})")
                        return {
                            "template": template_name,
                            "score": round(score, 4)
                        }
                    else:
                        logging.info(f"❌ [模板匹配-语义搜索] 得分 {score:.4f} 低于阈值 {self.config.template_semantic_threshold}")
                else:
                    logging.warning("[模板匹配-语义搜索] 未返回任何结果")
                    
            except Exception as e:
                logging.error(f"❌ [模板匹配-语义搜索] 执行失败: {e}")
                traceback.print_exc()
                # 继续执行回退方案
        else:
            logging.info("[模板匹配] 语义搜索器未注入，跳过语义搜索")
        
        # Step 3: 回退方案 - 文件名关键词匹配
        logging.info("[模板匹配-文件名匹配] 开始执行文件名匹配...")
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
            # 获取模板文件搜索目录
            search_dir = self.config.template_search_dir
            pattern = os.path.join(search_dir, '*.json')
            workflow_files = glob.glob(pattern)
            
            if not workflow_files:
                logging.warning(f"[模板匹配-文件名匹配] 在 {search_dir} 目录下未找到任何 JSON 文件")
                return {"template": None, "score": 0}
            
            # 获取排除列表
            excluded_files = self.config.excluded_templates
            
            best_match = None
            highest_score = 0
            user_input_lower = user_input.lower()
            user_words = set(user_input_lower.split())
            
            for filepath in workflow_files:
                filename = os.path.basename(filepath)
                
                # 跳过排除的文件
                if filename in excluded_files:
                    continue
                
                # 文件名预处理：去除 .json 后缀，将 _ 和 - 替换为空格，统一转小写
                template_name = os.path.splitext(filename)[0]
                template_name_processed = template_name.replace('_', ' ').replace('-', ' ').lower()
                template_words = set(template_name_processed.split())
                
                # 评分规则 1：关键词集合交集数量
                common_words = user_words.intersection(template_words)
                score = len(common_words)
                
                # 评分规则 2：文件名与输入互为包含关系，额外加 5 分
                if template_name_processed in user_input_lower or user_input_lower in template_name_processed:
                    score += 5
                
                if score > highest_score:
                    highest_score = score
                    best_match = filename
            
            # 判断是否超过阈值
            threshold = self.config.template_filename_threshold
            
            if highest_score > threshold:
                logging.info(f"✅ [模板匹配-文件名匹配] 匹配成功: \"{best_match}\" (得分: {highest_score})")
                return {
                    "template": best_match,
                    "score": highest_score
                }
            else:
                logging.info(f"❌ [模板匹配-文件名匹配] 最高得分 {highest_score} 未超过阈值 {threshold}")
                return {"template": None, "score": 0}
                
        except Exception as e:
            logging.error(f"❌ [模板匹配-文件名匹配] 执行失败: {e}")
            traceback.print_exc()
            return {"template": None, "score": 0}
