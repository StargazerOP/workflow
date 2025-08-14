#生成注释
'''
Python 函数从当前目录读取 
categories.json、3_all_api2info_doc-qwen.json 和 3_all_api2info_name_summary.json，
整合数据生成符合指定格式的 tboxItem.json 文件。
'''
import json
import os
from datetime import datetime

def generate_tbox_item(categories_file='categories.json', 
                     api_info_file='3_all_api2info_doc-qwen.json', 
                     name_summary_file='3_all_api2info_name_summary.json'):
    """
    整合 categories.json, 3_all_api2info_doc-qwen.json 和 3_all_api2info_name_summary.json，
    生成符合指定格式的 tboxItem.json 文件，输出文件名包含时间戳。
    
    参数:
        categories_file (str): 类别 JSON 文件名（默认: 'categories.json'）
        api_info_file (str): API 详细信息 JSON 文件名（默认: '3_all_api2info_doc-qwen.json'）
        name_summary_file (str): API 名称和摘要 JSON 文件名（默认: '3_all_api2info_name_summary.json'）
    
    返回:
        None: 将整合后的数据写入新的 tboxItem.json 文件
    """
    # 读取输入 JSON 文件
    try:
        with open(categories_file, 'r', encoding='utf-8') as f:
            categories_data = json.load(f)
        with open(api_info_file, 'r', encoding='utf-8') as f:
            api_info_data = json.load(f)
        with open(name_summary_file, 'r', encoding='utf-8') as f:
            name_summary_data = json.load(f)
    except FileNotFoundError as e:
        print(f"错误：文件未找到 - {e}")
        return
    except json.JSONDecodeError as e:
        print(f"错误：JSON 格式无效 - {e}")
        return

    # 创建类别和子类别图标映射
    icon_map = {}
    category_id_map = {}
    for category in categories_data.get('categories', []):
        category_id = category['id']
        category_id_map[category['name']] = category_id
        for subcategory in category.get('subcategories', []):
            icon_map[(category_id, subcategory['id'])] = subcategory['icon']

    # 创建工具所属类别和子类别映射
    tool_category_map = {}
    for category in categories_data.get('categories', []):
        category_id = category['id']
        for subcategory in category.get('subcategories', []):
            subcategory_id = subcategory['id']
            for tool in subcategory.get('tools', []):
                tool_category_map[tool] = (category_id, subcategory_id)

    # 生成 tboxItem 数据
    tbox_items = []
    for tool_name, info in api_info_data.items():
        # 获取名称和描述
        summary = name_summary_data.get(tool_name, {})
        name_zh = summary.get('中文名称', info.get('Action名称', info.get('Action Name', tool_name)))
        name_en = summary.get('英文名称', info.get('Action Name', tool_name))
        description_zh = summary.get('一句话中文描述', info.get('整体功能介绍', ''))
        description_en = summary.get('一句话英文描述', info.get('整体功能介绍', ''))

        # 获取类别和子类别
        category_id, subcategory_id = tool_category_map.get(tool_name, (None, None))
        if not category_id or not subcategory_id:
            print(f"警告：工具 '{tool_name}' 未找到对应的类别或子类别")
            continue

        # 获取图标
        icon = icon_map.get((category_id, subcategory_id), '⚙️')

        # 处理输出
        outputs = info.get('outputs', {})
        output_names = outputs.get('custom_output_name_examples', []) if outputs.get('has_output', False) else []

        # 构建 tboxItem
        tbox_item = {
            'type': 'task',
            'name': name_en,
            'icon': icon,
            'description': description_en,
            'category': category_id,
            'subcategory': subcategory_id,
            'template': {
                'tool': {
                    'name': tool_name,
                    'params': info.get('params', {}),
                    'outputs': output_names
                }
            },
            'name_en': name_en,
            'name_zh': name_zh,
            'description_en': description_en,
            'description_zh': description_zh
        }
        tbox_items.append(tbox_item)

    # 生成带时间戳的输出文件名
    timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
    output_filename = f'tboxItem_{timestamp}.json'

    # 写入输出 JSON 文件
    try:
        with open(output_filename, 'w', encoding='utf-8') as f:
            json.dump(tbox_items, f, ensure_ascii=False, indent=2)
        print(f"整合后的 tboxItem 数据已写入 {output_filename}")
    except Exception as e:
        print(f"写入输出文件时出错：{e}")

if __name__ == '__main__':
    generate_tbox_item()