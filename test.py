import requests
import json

def test_ai_analysis_endpoint():
    """测试 /ai_analysis 端点的函数"""
    base_url = "http://127.0.0.1:5000"
    endpoint = f"{base_url}/ai_analysis"
    
    headers = {"Content-Type": "application/json"}

    print("="*50)
    print("AI分析端点测试")
    print(f"目标服务器: {base_url}")
    print("确保Flask服务器 (app.py) 正在另一个终端中运行。")
    print("="*50)

    # 测试用例1: 工具推荐
    print("\n--- 测试: 工具推荐 ---")
    payload1 = {
        "input": "我需要保存文件",
        "mode": "tool-suggestion"
    }
    try:
        response1 = requests.post(endpoint, json=payload1, headers=headers)
        response1.raise_for_status()
        print("请求成功，AI回复:")
        print(response1.json().get('response'))
    except requests.exceptions.RequestException as e:
        print(f"请求失败: {e}")
        if e.response:
            print(f"错误详情: {e.response.text}")

    # 测试用例2: 生成工作流
    print("\n--- 测试: 生成工作流 ---")
    payload2 = {
        "input": "创建一个流程，先获取剪贴板内容，然后将其保存到文件",
        "mode": "generate"
    }
    try:
        response2 = requests.post(endpoint, json=payload2, headers=headers)
        response2.raise_for_status()
        print("请求成功，AI回复:")
        print(response2.json().get('response'))
    except requests.exceptions.RequestException as e:
        print(f"请求失败: {e}")
        if e.response:
            print(f"错误详情: {e.response.text}")

    # 测试用例3: 指点与编辑 (使用模拟数据)
    print("\n--- 测试: 指点与编辑 ---")
    payload3 = {
        "input": "这个节点的'路径'参数应该怎么填？",
        "mode": "point-and-edit",
        "selected_node_ids": ["node_123"],
        "workflow_data": {
            "nodes": {
                "node_123": {
                    "type": "task",
                    "name": "保存文件",
                    "tool": {
                        "name": "is.workflow.actions.documentpicker.save",
                        "params": {"WFSavePath": ""}
                    }
                }
            }
        }
    }
    try:
        response3 = requests.post(endpoint, json=payload3, headers=headers)
        response3.raise_for_status()
        print("请求成功，AI回复:")
        print(response3.json().get('response'))
    except requests.exceptions.RequestException as e:
        print(f"请求失败: {e}")
        if e.response:
            print(f"错误详情: {e.response.text}")

if __name__ == '__main__':
    test_ai_analysis_endpoint()
