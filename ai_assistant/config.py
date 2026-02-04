# -*- coding: utf-8 -*-
"""
AI Assistant Configuration Module
AI助手配置模块
"""

import os
from dataclasses import dataclass, field
from typing import Optional, List


@dataclass
class AIConfig:
    """AI助手配置类"""
    
    # OpenAI API配置
    api_key: str = 'sk-ddb0c5f164084663a560e7b887db0875'
    base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    model: str = "qwen-max"
    temperature: float = 0.3
    
    # 工具数据路径
    tools_data_path: str = 'static/js/data/3_all_api2info_name_summary.json'
    
    # 工具过滤配置
    max_tools_for_suggestion: int = 40
    max_tools_for_stage1: int = 30
    max_tools_for_next_step: int = 50
    
    # 语义搜索配置
    semantic_search_enabled: bool = True
    semantic_search_data_path: str = '5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json'
    semantic_search_name_vec_pkl: str = 'name_vecs_2474.pkl'
    semantic_search_desc_vec_pkl: str = 'desc_vecs_2474.pkl'
    semantic_search_model_path: str = r'C:\Users\王凌云\Desktop\codes\RAGdata\bge-m3'
    semantic_search_threshold: float = 0.45
    
    # ==========================================
    # 模板匹配配置（用于 generate 功能的前置模板查找）
    # ==========================================
    
    # 语义搜索匹配阈值（向量相似度，范围 0-1，越高越严格）
    template_semantic_threshold: float = 0.45
    
    # 文件名关键词匹配阈值（整数，关键词交集数量，越高越严格）
    template_filename_threshold: int = 1
    
    # 语义搜索 alpha 权重（name 占比，0.6 表示 name 占 60%，desc 占 40%）
    template_search_alpha: float = 0.6
    
    # 排除的模板文件列表（这些文件不参与模板匹配）
    excluded_templates: List[str] = field(default_factory=lambda: [
        'blank_workflow.json',
        'workflow_custom.json', 
        'workflow_default.json',
        'last_recommended_tools.json',
        'workflow_exp.json'
    ])
    
    # 模板文件搜索目录（默认为当前工作目录）
    template_search_dir: str = '.'
    
    @classmethod
    def from_env(cls) -> 'AIConfig':
        """从环境变量创建配置"""
        return cls(
            api_key=os.getenv('OPENAI_API_KEY', cls.api_key),
            base_url=os.getenv('OPENAI_BASE_URL', cls.base_url),
            model=os.getenv('LLM_MODEL', cls.model),
            temperature=float(os.getenv('LLM_TEMPERATURE', str(cls.temperature))),
            template_semantic_threshold=float(os.getenv('TEMPLATE_SEMANTIC_THRESHOLD', str(cls.template_semantic_threshold))),
            template_filename_threshold=int(os.getenv('TEMPLATE_FILENAME_THRESHOLD', str(cls.template_filename_threshold))),
        )
    
    def validate(self) -> bool:
        """验证配置是否有效"""
        if not self.api_key:
            raise ValueError("API key is required")
        if not self.tools_data_path or not os.path.exists(self.tools_data_path):
            raise ValueError(f"Tools data file not found: {self.tools_data_path}")
        return True
