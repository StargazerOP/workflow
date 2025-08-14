#!/usr/bin/env python
# -*- coding: utf-8 -*-

import json
import os
import re
import argparse
from collections import defaultdict

def load_api_doc(file_path):
    """加载API文档"""
    print(f"正在加载API文档: {file_path}")
    with open(file_path, 'r', encoding='utf-8') as f:
        return json.load(f)

def search_by_name(api_doc, query, is_categorized=False):
    """按API名称搜索"""
    results = []
    
    if is_categorized:
        # 在分类文档中搜索
        for prefix, prefix_apis in api_doc["categories_by_prefix"].items():
            if isinstance(prefix_apis, dict):
                for sub_key, sub_apis in prefix_apis.items():
                    if isinstance(sub_apis, dict):
                        # 二级分类
                        for api_name, api_data in sub_apis.items():
                            if query.lower() in api_name.lower():
                                results.append((api_name, api_data))
                    else:
                        # 一级分类的API
                        if query.lower() in sub_key.lower():
                            results.append((sub_key, prefix_apis[sub_key]))
            else:
                # 没有子分类的API
                if query.lower() in prefix.lower():
                    results.append((prefix, prefix_apis))
    else:
        # 在统一文档中搜索
        for api_name, api_data in api_doc.items():
            if query.lower() in api_name.lower():
                results.append((api_name, api_data))
    
    return results

def search_by_description(api_doc, query, is_categorized=False):
    """按API描述搜索"""
    results = []
    
    if is_categorized:
        # 在分类文档中搜索 - 只在categories_by_function中搜索更高效
        for category, category_apis in api_doc["categories_by_function"].items():
            for api_name, api_data in category_apis.items():
                description = api_data.get("description", "")
                user_friendly = api_data.get("user_friendly_summary", "")
                if description and query.lower() in description.lower() or (user_friendly and query.lower() in user_friendly.lower()):
                    results.append((api_name, api_data))
    else:
        # 在统一文档中搜索
        for api_name, api_data in api_doc.items():
            description = api_data.get("description", "")
            user_friendly = api_data.get("user_friendly_summary", "")
            if description and query.lower() in description.lower() or (user_friendly and query.lower() in user_friendly.lower()):
                results.append((api_name, api_data))
    
    return results

def search_by_function(api_doc, category):
    """按功能类别搜索"""
    results = []
    
    if "categories_by_function" in api_doc:
        # 在分类文档中搜索
        if category in api_doc["categories_by_function"]:
            for api_name, api_data in api_doc["categories_by_function"][category].items():
                results.append((api_name, api_data))
    else:
        print("错误: 未找到功能分类，请使用分类API文档")
    
    return results

def search_by_prefix(api_doc, prefix):
    """按API前缀搜索"""
    results = []
    
    if "categories_by_prefix" in api_doc:
        # 在分类文档中搜索
        if prefix in api_doc["categories_by_prefix"]:
            prefix_data = api_doc["categories_by_prefix"][prefix]
            if isinstance(prefix_data, dict):
                for sub_key, sub_apis in prefix_data.items():
                    if isinstance(sub_apis, dict):
                        # 二级分类
                        for api_name, api_data in sub_apis.items():
                            results.append((api_name, api_data))
                    else:
                        # 一级分类的API
                        results.append((sub_key, sub_apis))
            else:
                # 没有子分类的API
                results.append((prefix, prefix_data))
    else:
        print("错误: 未找到前缀分类，请使用分类API文档")
    
    return results

def print_api_details(api_name, api_data, show_params=False):
    """打印API详情"""
    try:
        description = api_data.get("description", "无描述")
        user_friendly = api_data.get("user_friendly_summary", "")
        code_example = api_data.get("code_example", "")
        
        print(f"\n{'='*80}")
        print(f"API名称: {api_name}")
        print(f"{'='*80}")
        print(f"描述: {description}")
        if user_friendly:
            print(f"用户友好描述: {user_friendly}")
        print(f"代码示例: {code_example}")
        
        if show_params and "parameters" in api_data:
            print("\n参数列表:")
            for param_name, param_info in api_data["parameters"].items():
                required = "必填" if param_info.get("required", False) else "可选"
                default = f", 默认值: {param_info.get('default')}" if param_info.get("default") else ""
                print(f"  - {param_name} ({param_info.get('type', '未知类型')}): {required}{default}")
                print(f"    描述: {param_info.get('description', '无描述')}")
                print(f"    格式: {param_info.get('format', '无格式说明')}")
                
                # 修复示例值显示错误
                if param_info.get("example_values"):
                    # 确保所有示例值都转换为字符串
                    example_values = [str(val) for val in param_info.get("example_values")]
                    print(f"    示例值: {', '.join(example_values)}")
                print()
        
        if "return_value" in api_data and api_data["return_value"]:
            print("\n返回值:")
            return_value = api_data["return_value"]
            print(f"  类型: {return_value.get('type', '未知类型')}")
            print(f"  描述: {return_value.get('description', '无描述')}")
    except Exception as e:
        print(f"显示API详情时出错: {e}")

def print_statistics(api_doc):
    """打印API统计信息"""
    try:
        if "statistics" in api_doc:
            stats = api_doc["statistics"]
            print(f"\n{'='*80}")
            print(f"API统计信息")
            print(f"{'='*80}")
            print(f"总API数量: {stats.get('total_apis', 0)}")
            
            print("\n按功能分类:")
            for category, count in sorted(stats.get("by_function", {}).items(), key=lambda x: x[1], reverse=True):
                print(f"  {category}: {count}个API")
            
            print("\n主要API前缀:")
            top_prefixes = sorted(stats.get("by_prefix", {}).items(), key=lambda x: x[1].get("total", 0), reverse=True)[:10]
            for prefix, prefix_stats in top_prefixes:
                print(f"  {prefix}: {prefix_stats.get('total', 0)}个API")
                if "subcategories" in prefix_stats:
                    top_subs = sorted(prefix_stats["subcategories"].items(), key=lambda x: x[1], reverse=True)[:5]
                    for sub, count in top_subs:
                        if count > 5:  # 只显示数量大于5的子分类
                            print(f"    - {sub}: {count}个API")
        else:
            print("未找到统计信息，请使用分类API文档")
    except Exception as e:
        print(f"显示统计信息时出错: {e}")

def list_function_categories(api_doc):
    """列出所有功能分类"""
    try:
        if "categories_by_function" in api_doc:
            categories = api_doc["categories_by_function"].keys()
            print("\n可用的功能分类:")
            for category in sorted(categories):
                count = len(api_doc["categories_by_function"][category])
                print(f"  - {category} ({count}个API)")
        else:
            print("未找到功能分类，请使用分类API文档")
    except Exception as e:
        print(f"列出功能分类时出错: {e}")

def list_prefix_categories(api_doc):
    """列出所有前缀分类"""
    try:
        if "categories_by_prefix" in api_doc:
            prefixes = api_doc["categories_by_prefix"].keys()
            print("\n可用的前缀分类:")
            for prefix in sorted(prefixes):
                if isinstance(api_doc["categories_by_prefix"][prefix], dict):
                    # 计算总API数量
                    total = 0
                    for sub_key, sub_apis in api_doc["categories_by_prefix"][prefix].items():
                        if isinstance(sub_apis, dict):
                            total += len(sub_apis)
                        else:
                            total += 1
                    print(f"  - {prefix} ({total}个API)")
                else:
                    print(f"  - {prefix} (1个API)")
        else:
            print("未找到前缀分类，请使用分类API文档")
    except Exception as e:
        print(f"列出前缀分类时出错: {e}")

def main():
    parser = argparse.ArgumentParser(description="API文档搜索工具")
    parser.add_argument("--file", "-f", default="categorized_api_documentation.json", help="API文档文件路径")
    parser.add_argument("--unified", "-u", action="store_true", help="使用统一API文档而非分类文档")
    parser.add_argument("--query", "-q", help="搜索查询")
    parser.add_argument("--name", "-n", action="store_true", help="按API名称搜索")
    parser.add_argument("--description", "-d", action="store_true", help="按API描述搜索")
    parser.add_argument("--function", "-c", help="按功能类别搜索")
    parser.add_argument("--prefix", "-p", help="按API前缀搜索")
    parser.add_argument("--list-functions", "-lf", action="store_true", help="列出所有功能分类")
    parser.add_argument("--list-prefixes", "-lp", action="store_true", help="列出所有前缀分类")
    parser.add_argument("--statistics", "-s", action="store_true", help="显示API统计信息")
    parser.add_argument("--detailed", "-D", action="store_true", help="显示详细参数信息")
    parser.add_argument("--limit", "-l", type=int, default=10, help="最大结果数量")
    
    args = parser.parse_args()
    
    try:
        # 确定文件路径
        current_dir = os.path.dirname(os.path.abspath(__file__))
        if args.unified:
            file_path = os.path.join(current_dir, "unified_api_documentation.json")
        else:
            file_path = os.path.join(current_dir, args.file)
        
        # 加载API文档
        try:
            api_doc = load_api_doc(file_path)
        except FileNotFoundError:
            print(f"错误: 未找到文件 {file_path}")
            return
        except json.JSONDecodeError:
            print(f"错误: 文件格式不正确 {file_path}")
            return
        
        # 显示统计信息
        if args.statistics:
            print_statistics(api_doc)
            return
        
        # 列出所有功能分类
        if args.list_functions:
            list_function_categories(api_doc)
            return
        
        # 列出所有前缀分类
        if args.list_prefixes:
            list_prefix_categories(api_doc)
            return
        
        # 执行搜索
        results = []
        
        if args.name and args.query:
            name_results = search_by_name(api_doc, args.query, not args.unified)
            results.extend(name_results)
            print(f"\n按名称搜索 '{args.query}' 找到 {len(name_results)} 个结果")
        
        if args.description and args.query:
            desc_results = search_by_description(api_doc, args.query, not args.unified)
            results.extend(desc_results)
            print(f"\n按描述搜索 '{args.query}' 找到 {len(desc_results)} 个结果")
        
        if args.function:
            func_results = search_by_function(api_doc, args.function)
            results.extend(func_results)
            print(f"\n在功能类别 '{args.function}' 中找到 {len(func_results)} 个API")
        
        if args.prefix:
            prefix_results = search_by_prefix(api_doc, args.prefix)
            results.extend(prefix_results)
            print(f"\n以前缀 '{args.prefix}' 开头找到 {len(prefix_results)} 个API")
        
        # 限制结果数量
        if len(results) > args.limit:
            print(f"\n结果太多，只显示前 {args.limit} 个")
            results = results[:args.limit]
        
        # 打印结果
        for api_name, api_data in results:
            print_api_details(api_name, api_data, args.detailed)
        
        # 如果没有任何参数，显示帮助信息
        if not (args.query or args.function or args.prefix or args.statistics or args.list_functions or args.list_prefixes):
            parser.print_help()
    except Exception as e:
        print(f"程序执行出错: {e}")

if __name__ == "__main__":
    main() 