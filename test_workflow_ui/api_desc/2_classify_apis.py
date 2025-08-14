#!/usr/bin/env python
# -*- coding: utf-8 -*-

import json
import os
import re
from collections import defaultdict

def extract_category_from_api_name(api_name):
    """从API名称中提取分类"""
    parts = api_name.split('.')
    
    # 基本前缀分类
    if len(parts) >= 3:
        prefix = '.'.join(parts[:3])  # 例如 is.workflow.actions
        
        # 进一步细分actions类别
        if prefix == 'is.workflow.actions' and len(parts) >= 4:
            category = parts[3]  # 例如 filter, detect, get 等
            return prefix, category
        
        return prefix, None
    
    return api_name, None

def categorize_by_functionality(api_name, description):
    """根据API的功能描述进行分类"""
    # 功能类别关键词映射
    functionality_keywords = {
        "文件操作": ["file", "folder", "directory", "zip", "archive", "document", "documentpicker", "makezip", "unzip", "save", "open", "read", "write", "delete", "move", "copy", "rename", "path", "getparentdirectory", "getitemname"],
        
        "媒体处理": ["photo", "image", "video", "music", "audio", "sound", "media", "play", "playmusic", "playsound", "playpodcast", "pausemusic", "screenshot", "takephoto", "takevideo", "takescreenshot", "getlastscreenshot", "getlatestphotoimport", "getlatestlivephotos", "filter.photos", "image.resize", "encodemedia", "extracttextfromimage", "posters", "wallpaper", "poster"],
        
        "通信服务": ["email", "message", "call", "contact", "phone", "sms", "sendemail", "sendmessage", "contacts", "properties.contacts", "detect.contacts", "selectphone", "dismisssiri", "dictatetext"],
        
        "网络服务": ["url", "web", "http", "download", "upload", "openurl", "showinstore", "pocket", "wordpress", "browser", "safari", "chrome", "firefox", "networkconnection", "wifi", "proxy", "ip", "dns", "ping", "ftp", "ssh"],
        
        "系统功能": ["system", "device", "battery", "airplane", "power", "lowpowermode", "airplanemode", "getbatterylevel", "displaysleep", "personalhotspot", "listeningmode", "flashlight", "vibrate", "bluetooth", "wifi", "display", "volume", "brightness", "clipboard", "keyboard", "ejectdisk", "reboot", "shutdown"],
        
        "数据处理": ["text", "number", "date", "time", "calculate", "format", "convert", "calculateexpression", "count", "statistics", "detect.number", "detect.date", "detect.text", "format.date", "getmarkdownfromrichtext", "gethtmlfromrichtext", "getrichtextfrommarkdown", "getitemtype", "gettextfrompdf", "gettimebetweendates", "getvalueforkey", "setvalueforkey", "setvariable", "list", "getitemfromlist", "json", "xml", "csv", "base64", "hash", "encrypt", "decrypt"],
        
        "用户交互": ["alert", "notification", "prompt", "ask", "choose", "menu", "input", "choosefrommenu", "choosefromlist", "showresult", "showinblindsquare", "shownotification", "vibrate", "previewdocument", "quicklook", "print", "scanbarcode", "selectphoto", "dictatetext"],
        
        "位置服务": ["location", "map", "gps", "direction", "travel", "gettraveltime", "filter.locations", "ride.requestride", "navigation", "geolocation", "latitude", "longitude", "altitude", "speed", "heading", "compass", "geocode", "reverse geocode", "nearby", "distance"],
        
        "日程管理": ["calendar", "event", "reminder", "schedule", "getupcomingreminders", "removereminders", "filter.reminders", "removeevents", "addcalendarevent", "alarm", "timer", "stopwatch", "wait", "delay", "waittoreturn"],
        
        "社交媒体": ["facebook", "twitter", "instagram", "social", "post", "share", "like", "follow", "friend", "postonfacebook", "tweet", "snapchat", "linkedin", "pinterest", "reddit", "tumblr", "youtube", "vimeo", "tiktok"],
        
        "第三方服务": ["trello", "evernote", "pocket", "wordpress", "trello.add.card", "properties.trello", "evernote.append", "evernote.delete", "pocket.add", "wordpress.post", "dropbox", "googledrive", "onedrive", "box", "icloud", "slack", "discord", "telegram", "whatsapp", "spotify", "netflix", "hulu", "amazon", "ebay", "paypal", "stripe", "bitcoin", "ethereum"],
        
        "设备控制": ["flashlight", "vibrate", "bluetooth", "wifi", "display", "volume", "brightness", "camera", "microphone", "speaker", "headphones", "airpods", "homepod", "applewatch", "appleTV", "homekit", "siri", "alexa", "googleassistant", "smarthome", "light", "thermostat", "lock", "doorbell", "security", "garage", "blinds", "curtains", "fan", "airconditioner", "heater", "humidifier", "dehumidifier", "purifier"],
        
        "开发工具": ["script", "applescript", "javascript", "python", "shell", "ssh", "runapplescript", "runsshscript", "runjavascript", "runpythonscript", "terminal", "console", "log", "debug", "error", "warning", "info", "variable", "function", "class", "object", "array", "string", "number", "boolean", "null", "undefined", "regex", "api", "sdk", "library", "framework", "package", "module", "import", "export"]
    }
    
    # 尝试从API名称和描述中匹配关键词
    api_name_lower = api_name.lower()
    description_lower = description.lower() if description else ""
    
    for category, keywords in functionality_keywords.items():
        for keyword in keywords:
            if keyword in api_name_lower or (description_lower and keyword in description_lower):
                return category
    
    return "其他功能"

def main():
    # 文件路径
    current_dir = os.path.dirname(os.path.abspath(__file__))
    unified_api_doc_path = os.path.join(current_dir, "unified_api_documentation.json")
    output_path = os.path.join(current_dir, "categorized_api_documentation.json")
    
    # 加载统一API文档
    print("正在加载API文档...")
    with open(unified_api_doc_path, 'r', encoding='utf-8') as f:
        unified_api_doc = json.load(f)
    
    # 创建分类结构
    categories_by_prefix = defaultdict(dict)  # 按API前缀分类
    categories_by_function = defaultdict(dict)  # 按功能分类
    
    # 遍历所有API并分类
    print("正在对API进行分类...")
    total_apis = len(unified_api_doc)
    for idx, (api_name, api_data) in enumerate(unified_api_doc.items()):
        if (idx + 1) % 100 == 0 or idx + 1 == total_apis:
            print(f"已处理 {idx + 1}/{total_apis} 个API...")
        
        # 按前缀分类
        prefix, sub_category = extract_category_from_api_name(api_name)
        if sub_category:
            # 创建二级分类
            if sub_category not in categories_by_prefix[prefix]:
                categories_by_prefix[prefix][sub_category] = {}
            categories_by_prefix[prefix][sub_category][api_name] = api_data
        else:
            # 直接添加到主分类
            categories_by_prefix[prefix][api_name] = api_data
        
        # 按功能分类
        function_category = categorize_by_functionality(api_name, api_data.get("description", ""))
        categories_by_function[function_category][api_name] = api_data
    
    # 创建最终分类文档
    categorized_doc = {
        "categories_by_prefix": dict(categories_by_prefix),
        "categories_by_function": dict(categories_by_function)
    }
    
    # 添加分类统计信息
    prefix_stats = {}
    for prefix, apis in categories_by_prefix.items():
        if isinstance(apis, dict) and all(isinstance(v, dict) for v in apis.values()):
            # 有子分类的情况
            sub_counts = {sub: len(sub_apis) for sub, sub_apis in apis.items()}
            total_count = sum(sub_counts.values())
            prefix_stats[prefix] = {"total": total_count, "subcategories": sub_counts}
        else:
            # 没有子分类的情况
            prefix_stats[prefix] = {"total": len(apis)}
    
    function_stats = {category: len(apis) for category, apis in categories_by_function.items()}
    
    categorized_doc["statistics"] = {
        "by_prefix": prefix_stats,
        "by_function": function_stats,
        "total_apis": total_apis
    }
    
    # 保存到新文件
    print(f"正在保存分类API文档到 {output_path}...")
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(categorized_doc, f, ensure_ascii=False, indent=2)
    
    # 打印分类统计信息
    print(f"\n===== API分类统计 =====")
    print(f"总API数量: {total_apis}")
    
    print("\n按前缀分类:")
    for prefix, stats in prefix_stats.items():
        print(f"  {prefix}: {stats['total']}个API")
        if 'subcategories' in stats:
            for sub, count in sorted(stats['subcategories'].items(), key=lambda x: x[1], reverse=True):
                if count > 5:  # 只显示数量大于5的子分类
                    print(f"    - {sub}: {count}个API")
    
    print("\n按功能分类:")
    for category, count in sorted(function_stats.items(), key=lambda x: x[1], reverse=True):
        print(f"  {category}: {count}个API")
    
    print(f"\n完成! 已生成分类API文档: {output_path}")

if __name__ == "__main__":
    main() 