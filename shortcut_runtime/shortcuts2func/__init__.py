# -*- coding: utf-8 -*-
from __future__ import annotations
# ↑ 让“类型注解”的解析更现代：
#   - 在 Python 3.7+ 中可用，主要好处是：注解可以用字符串/延迟解析，
#     避免一些循环导入问题。
#   - 这段代码即使不用类型注解，也保留无害。

import importlib
# ↑ importlib.import_module 用于“通过字符串动态导入模块”
#   例如 importlib.import_module("PrepStation.shortcuts2func.is_workflow_actions_number")

import pkgutil
# ↑ pkgutil.iter_modules 用来枚举一个包路径下的子模块（文件/子包）
#   我们用它来扫描 shortcuts2func 目录下有哪些 .py 文件可作为模块导入


__all__ = []
# ↑ __all__ 是“该包对外导出的公共 API 列表”
#   - 当别人写 `from PrepStation.shortcuts2func import *` 时，
#     只有 __all__ 里的名字会被导入（如果定义了 __all__）
#   - 我们平时显式写 `from ... import is_workflow_actions_number` 不依赖 __all__
#     但维护 __all__ 仍然是好习惯：帮助 IDE 补全、限制 * 导出、让公共接口更清晰。


# -------------------------
# 自动导出核心逻辑
# -------------------------

# __path__ 是“包的搜索路径列表”（只在包里存在，普通 .py 模块没有）
# 对于 PrepStation.shortcuts2func 来说，__path__ 通常包含该目录的路径：
#   .../PrepStation/shortcuts2func
#
# pkgutil.iter_modules(__path__) 会产出一个个 ModuleInfo，
# 其中 m.name 就是模块名（通常对应文件名，不含 .py 后缀）
for m in pkgutil.iter_modules(__path__):
    name = m.name  # 例如： "is_workflow_actions_number"

    # --- 过滤规则：避免把不该暴露的模块也导出 ---
    # 1) 跳过以下划线开头的模块（约定为“内部/私有实现”）
    #    例如：_utils.py、_internal.py
    if name.startswith("_"):
        continue

    # 2) 跳过我们明确不想作为公共 API 导出的模块
    #    例如 need_LLM.py 是内部辅助，不希望别人 `from ... import need_LLM`
    if name in {"need_LLM"}:
        continue

    # 动态 import 当前包下的子模块：
    # __name__ 在这里等于 "PrepStation.shortcuts2func"
    # 所以 f"{__name__}.{name}" 拼出来就是：
    #   "PrepStation.shortcuts2func.is_workflow_actions_number"
    module = importlib.import_module(f"{__name__}.{name}")

    # 从该模块对象里取出“同名属性”
    # 按我们的约定：模块名 == 函数名，所以我们尝试取 module.<name>
    # 如果模块里没有定义这个同名函数，就会返回 None（默认值）
    obj = getattr(module, name, None)

    # callable(obj) 用来判断 obj 是否“可调用”
    # - 函数可调用
    # - 实现了 __call__ 的对象也可调用
    # 这里用 callable 是为了更健壮：只要是能当函数用的，我们都导出
    if callable(obj):
        # globals() 返回“当前 __init__.py 模块的全局命名空间字典”
        # 我们把这个函数挂到包级别，使得：
        #   PrepStation.shortcuts2func.is_workflow_actions_number  直接可用
        globals()[name] = obj

        # 同步加入 __all__，让它成为“公共导出 API”
        __all__.append(name)
        