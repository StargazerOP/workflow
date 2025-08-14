#!/usr/bin/env python
# -*- coding: utf-8 -*-

import json
import os
import re
from collections import defaultdict

def extract_return_value(api_info):
    """从API完整信息中提取返回值"""
    return_match = re.search(r"ReturnName->\${(.+?)};", api_info)
    if return_match:
        return return_match.group(1)
    return None

def extract_param_description(api_info, param_name):
    """从API完整信息中提取参数描述"""
    # 尝试在Parameters部分找到参数描述
    param_pattern = fr"{param_name}:\s+(.+?)\.(?:\n|$)"
    param_match = re.search(param_pattern, api_info)
    if param_match:
        return param_match.group(1).strip()
    return f"{param_name}参数"

def get_example_values(shortcuts_params, param_name, param_type):
    """从shortcuts参数中获取常用的参数值示例"""
    examples = []
    for url, steps in shortcuts_params.items():
        for step_idx, params in steps.items():
            if param_name in params:
                example = params[param_name]
                if example not in examples:
                    examples.append(example)
                if len(examples) >= 3:  # 最多收集3个示例
                    break
    
    # 如果没有找到示例，根据类型生成默认示例
    if not examples:
        if "Bool" in param_type:
            examples = ["true", "false"]
        elif "Integer" in param_type:
            examples = ["1", "42", "100"]
        elif "Float" in param_type:
            examples = ["1.0", "3.14", "0.5"]
        elif "String" in param_type:
            examples = ["\"文本\"", "\"example\"", "\"value\""]
        elif "Enum" in param_type:
            # 尝试从类型中提取枚举值
            enum_match = re.search(r'Enum = "(.*?)"', param_type)
            if enum_match:
                examples = [f"\"{enum_match.group(1)}\""]
            else:
                examples = ["\"选项1\"", "\"选项2\""]
    
    return examples[:3]  # 最多返回3个示例

def generate_code_example(api_name, parameters, return_value):
    """生成API调用示例代码"""
    params_str = []
    for param_name, param_info in parameters.items():
        if param_info.get("example_values") and param_info.get("example_values")[0]:
            example_value = param_info["example_values"][0]
            params_str.append(f"{param_name}={example_value}")
        elif param_info.get("default"):
            params_str.append(f"{param_name}={param_info['default']}")
        elif param_info.get("required"):
            if "Bool" in param_info["type"]:
                params_str.append(f"{param_name}=true")
            elif "Integer" in param_info["type"]:
                params_str.append(f"{param_name}=1")
            elif "Float" in param_info["type"]:
                params_str.append(f"{param_name}=1.0")
            elif "String" in param_info["type"] or "Enum" in param_info["type"]:
                params_str.append(f"{param_name}=\"value\"")
            else:
                params_str.append(f"{param_name}=value")
    
    code = f"{api_name}({', '.join(params_str)})"
    
    if return_value:
        code = f"result = {code}\n// 返回值: {return_value}"
    
    return code

def get_format_guide(param_type):
    """生成参数填充格式指南"""
    if "Bool" in param_type:
        return "布尔值: true 或 false"
    elif "Integer" in param_type:
        return "整数值，例如: 1, 42, 100"
    elif "Float" in param_type:
        return "浮点数，例如: 1.0, 3.14, 0.5"
    elif "String" in param_type:
        return "文本字符串，需要用双引号包围，例如: \"文本\""
    elif "WFVariablePickerParameter" in param_type:
        return "变量选择器，可以是变量名或变量引用，例如: \"$shortcutInput\" 或 \"$变量名\""
    elif "WFDatePickerParameter" in param_type:
        return "日期选择器，格式为ISO8601，例如: \"2023-11-01T12:00:00Z\""
    elif "Enum" in param_type:
        # 尝试从类型中提取枚举值
        enum_match = re.search(r'Enum = "(.*?)"', param_type)
        if enum_match:
            return f"枚举值，可选值: \"{enum_match.group(1)}\""
        else:
            return "枚举值，需要用双引号包围，例如: \"选项1\""
    else:
        return f"格式: {param_type}"

def main():
    # 文件路径
    current_dir = os.path.dirname(os.path.abspath(__file__))
    api2info_path = os.path.join(current_dir, "all_api2info.json")
    api2paratype_path = os.path.join(current_dir, "all_api2paraname2paratype.json")
    api2parasummary_path = os.path.join(current_dir, "all_api2parasummary.json")
    shortcuts_params_path = os.path.join(current_dir, "all_shortcuts_paras_that_is_necessary_in_query.json")
    
    # 输出文件路径
    output_path = os.path.join(current_dir, "unified_api_documentation.json")
    
    # 加载所有数据源
    print("正在加载数据文件...")
    with open(api2info_path, 'r', encoding='utf-8') as f:
        api2info = json.load(f)
        
    with open(api2paratype_path, 'r', encoding='utf-8') as f:
        api2paratype = json.load(f)
        
    with open(api2parasummary_path, 'r', encoding='utf-8') as f:
        api2parasummary = json.load(f)
    
    with open(shortcuts_params_path, 'r', encoding='utf-8') as f:
        shortcuts_params = json.load(f)
    
    # 创建整合的数据结构
    print("正在整合API文档...")
    unified_api_doc = {}
    
    # 遍历所有API
    for api_name in api2info:
        # 提取基本信息
        api_detail = api2info[api_name]
        
        # 从API详情中提取描述
        description = ""
        if isinstance(api_detail, str):
            description_match = re.search(r"Description:\s+(.*?)(?:\n\w+:|$)", api_detail, re.DOTALL)
            if description_match:
                description = description_match.group(1).strip()
        
        # 创建新的API条目
        unified_api_doc[api_name] = {
            "description": description,
            "parameters": {},
            "return_value": {},
            "user_friendly_summary": "",
            "code_example": ""
        }
        
        # 提取返回值
        return_value = None
        if isinstance(api_detail, str):
            return_value = extract_return_value(api_detail)
        
        # 添加参数信息
        if api_name in api2paratype:
            for param_name, param_type in api2paratype[api_name].items():
                # 检查是否是返回值
                if param_name.startswith("ThisIsReturnValue:"):
                    return_name = param_name.replace("ThisIsReturnValue:", "")
                    unified_api_doc[api_name]["return_value"] = {
                        "type": param_type,
                        "description": f"返回 {return_name}"
                    }
                    if not return_value:
                        return_value = return_name
                    continue
                    
                # 提取默认值(如果有)
                default_value = None
                required = True
                if " = " in param_type:
                    param_type_parts = param_type.split(" = ", 1)
                    param_type = param_type_parts[0]
                    default_value = param_type_parts[1]
                    required = False
                
                # 获取参数描述
                param_description = extract_param_description(api_detail, param_name) if isinstance(api_detail, str) else f"{param_name}参数"
                
                # 获取参数示例值
                example_values = get_example_values(shortcuts_params, param_name, param_type)
                
                # 添加参数信息
                unified_api_doc[api_name]["parameters"][param_name] = {
                    "type": param_type,
                    "description": param_description,
                    "format": get_format_guide(param_type),
                    "default": default_value,
                    "required": required,
                    "example_values": example_values
                }
        
        # 添加用户友好描述
        if api_name in api2parasummary:
            # 选择第一个描述模板
            summaries = api2parasummary[api_name]
            if summaries:
                # 尝试找到包含最多参数的摘要
                max_params = 0
                best_summary = ""
                for params_str, summary in summaries.items():
                    params_count = len(params_str.split(','))
                    if params_count > max_params:
                        max_params = params_count
                        best_summary = summary
                
                if best_summary:
                    unified_api_doc[api_name]["user_friendly_summary"] = best_summary
                else:
                    first_summary = list(summaries.values())[0]
                    unified_api_doc[api_name]["user_friendly_summary"] = first_summary
        
        # 生成代码示例
        unified_api_doc[api_name]["code_example"] = generate_code_example(
            api_name, 
            unified_api_doc[api_name]["parameters"],
            return_value
        )
    
    # 保存到新文件
    print(f"正在保存统一API文档到 {output_path}...")
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(unified_api_doc, f, ensure_ascii=False, indent=2)
    
    print(f"完成! 已生成统一API文档: {output_path}")
    print(f"文档包含 {len(unified_api_doc)} 个API")

if __name__ == "__main__":
    main() 