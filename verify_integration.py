#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""验证语义搜索功能集成"""

with open('app.py', 'r', encoding='utf-8') as f:
    content = f.read()

print('=' * 60)
print('语义搜索功能集成验证')
print('=' * 60)

checks = {
    '导入 FlagEmbedding': 'from FlagEmbedding import BGEM3FlagModel' in content,
    '导入 pickle': 'import pickle' in content,
    'LiteSearcher 类定义': 'class LiteSearcher:' in content,
    '全局搜索器初始化函数': 'def init_semantic_searcher():' in content,
    '全局搜索器初始化调用': 'init_semantic_searcher()' in content,
    'find_similar_template 路由': "@app.route('/find_similar_template'" in content,
    'BGE-M3 模型路径配置': 'bge-m3' in content,
    '数据文件路径配置': '5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json' in content,
    'Name向量文件配置': 'name_vecs_2474.pkl' in content,
    'Desc向量文件配置': 'desc_vecs_2474.pkl' in content,
}

all_passed = True
for check_name, result in checks.items():
    status = '✅' if result else '❌'
    print(f'{status} {check_name}: {result}')
    if not result:
        all_passed = False

print('=' * 60)
if all_passed:
    print('✅ 所有检查通过！语义搜索功能已成功集成到 app.py')
else:
    print('❌ 部分检查未通过，请检查集成情况')
print('=' * 60)
