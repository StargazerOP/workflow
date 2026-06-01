#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""临时脚本：删除app.py中的错误内容"""

with open('app.py', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# 删除第1071-1472行的错误内容
new_lines = lines[:1070] + ['\n'] + lines[1472:]

with open('app.py', 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print(f'已删除第1071-1472行，共{1472-1070}行错误内容')
print(f'原文件行数: {len(lines)}')
print(f'新文件行数: {len(new_lines)}')
