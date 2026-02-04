# -*- coding: utf-8 -*-
"""
AI Assistant Module
AI助手核心模块，包含三大核心功能：
1. Tool Suggestion (工具推荐)
2. Explain (解释与编辑)
3. Generate (工作流生成)
"""

from .core import AIAssistant
from .config import AIConfig

__all__ = ['AIAssistant', 'AIConfig']
__version__ = '1.0.0'
