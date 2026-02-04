# -*- coding: utf-8 -*-
"""
Tool Filter Module
工具过滤模块
"""

from typing import Dict, Any


def filter_tools(query: str, tools: Dict[str, Any], max_count: int = 20) -> Dict[str, Any]:
    """
    根据用户查询过滤和排序工具列表
    
    Args:
        query: 用户查询字符串
        tools: 工具字典 {tool_id: tool_info}
        max_count: 返回的最大工具数量
        
    Returns:
        过滤后的工具字典
    """
    if not query:
        return dict(list(tools.items())[:max_count])

    query_lower = query.lower()
    scored_tools = []

    for name, info in tools.items():
        score = 0
        cn_name = info.get('中文名称', '').lower()
        description = info.get('一句话中文描述', '').lower()

        # 规则1: 中文名称是查询的一部分
        # 给予高分，并根据名称长度加权，以优先匹配更具体的工具
        if cn_name in query_lower:
            score += 50 + len(cn_name) * 2

        # 规则2: 查询是中文名称的一部分
        # 适用于用户输入单个关键词的情况
        if query_lower in cn_name:
            score += 30

        # 规则3: 查询与描述有重合
        # 计算查询词和描述之间的重合字符数，作为基础分
        common_chars_count = len(set(query_lower) & set(description))
        if common_chars_count > 1:
            score += common_chars_count

        if score > 0:
            scored_tools.append((name, info, score))

    # 按分数从高到低排序
    scored_tools.sort(key=lambda x: x[2], reverse=True)

    # 构建最终的有序字典
    filtered_tools = {name: info for name, info, score in scored_tools}
    
    return dict(list(filtered_tools.items())[:max_count])
