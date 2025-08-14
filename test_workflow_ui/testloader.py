# test_loader.py
import json
import sys

# 确保可以从 app.py 导入我们需要的函数
try:
    from app import convert_shortcut_to_workflow
except ImportError:
    print("错误：无法从 app.py 导入 convert_shortcut_to_workflow 函数。")
    print("请确保 test_loader.py 和您最新的 app.py 文件在同一个目录下。")
    sys.exit(1)

# 完整的、复杂的快捷指令JSON，作为我们的测试用例
shortcut_json_string = """

{
    "WFWorkflowMinimumClientVersionString": "1113",
    "WFWorkflowMinimumClientVersion": 1113,
    "WFWorkflowActions": [
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.detect.link",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "string": "￼", "attachmentsByRange": { "{0, 1}": { "Type": "ExtensionInput" } } }, "WFSerializationType": "WFTextTokenString" },
                "UUID": "C70D5B80-29A3-4292-B1E2-3ECF86470553"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
            "WFWorkflowActionParameters": {
                "WFURL": { "Value": { "string": "￼", "attachmentsByRange": { "{0, 1}": { "OutputUUID": "C70D5B80-29A3-4292-B1E2-3ECF86470553", "Type": "ActionOutput", "OutputName": "URL" } } }, "WFSerializationType": "WFTextTokenString" },
                "UUID": "7D21E165-C477-4AF8-8F79-7442670B4061"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.gethtmlfromrichtext",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "OutputUUID": "7D21E165-C477-4AF8-8F79-7442670B4061", "Type": "ActionOutput", "OutputName": "URL的内容" }, "WFSerializationType": "WFTextTokenAttachment" },
                "WFMakeFullDocument": false,
                "UUID": "BF412438-BDBA-4E91-8FAB-7FF08EBDC37A"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.text.match",
            "WFWorkflowActionParameters": {
                "WFMatchTextPattern": "content=\\"(http://sns-webpic-qc.xhscdn.com[^\\"]+)\\"",
                "text": { "Value": { "string": "￼", "attachmentsByRange": { "{0, 1}": { "OutputUUID": "BF412438-BDBA-4E91-8FAB-7FF08EBDC37A", "Type": "ActionOutput", "OutputName": "来自多信息文本的HTML" } } }, "WFSerializationType": "WFTextTokenString" },
                "UUID": "3BDD1EBD-B44D-4462-8B72-68EC93CF6120"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.setvariable",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "OutputUUID": "3BDD1EBD-B44D-4462-8B72-68EC93CF6120", "Type": "ActionOutput", "OutputName": "匹配" }, "WFSerializationType": "WFTextTokenAttachment" },
                "WFVariableName": "照片匹配组"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.repeat.each",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "VariableName": "照片匹配组", "Type": "Variable" }, "WFSerializationType": "WFTextTokenAttachment" },
                "GroupingIdentifier": "8D3F38A4-3AA9-4F6C-9452-A3AB37A9317E",
                "WFControlFlowMode": 0
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.detect.link",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "string": "￼", "attachmentsByRange": { "{0, 1}": { "VariableName": "Repeat Item", "Type": "Variable" } } }, "WFSerializationType": "WFTextTokenString" },
                "UUID": "19DFF85E-4D28-471F-B698-05A4ECC1FC43"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.downloadurl",
            "WFWorkflowActionParameters": {
                "WFURL": { "Value": { "string": "￼", "attachmentsByRange": { "{0, 1}": { "OutputUUID": "19DFF85E-4D28-471F-B698-05A4ECC1FC43", "Type": "ActionOutput", "OutputName": "URL" } } }, "WFSerializationType": "WFTextTokenString" },
                "UUID": "F4B34273-0154-4AC5-8752-E17D103C4BD9"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.repeat.each",
            "WFWorkflowActionParameters": {
                "WFControlFlowMode": 2,
                "CustomOutputName": "所有照片",
                "UUID": "72037D32-CEB3-4AC2-9598-9006542427CF",
                "GroupingIdentifier": "8D3F38A4-3AA9-4F6C-9452-A3AB37A9317E"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.count",
            "WFWorkflowActionParameters": {
                "Input": { "Value": { "OutputUUID": "72037D32-CEB3-4AC2-9598-9006542427CF", "Type": "ActionOutput", "OutputName": "所有照片" }, "WFSerializationType": "WFTextTokenAttachment" },
                "UUID": "1BB2CDBF-51BF-47A2-9168-E1FC0E66B3B7"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "WFNumberValue": "1",
                "WFInput": { "Type": "Variable", "Variable": { "Value": { "OutputUUID": "1BB2CDBF-51BF-47A2-9168-E1FC0E66B3B7", "Type": "ActionOutput", "OutputName": "数量" }, "WFSerializationType": "WFTextTokenAttachment" } },
                "WFControlFlowMode": 0,
                "GroupingIdentifier": "BDCC02D4-94E3-4363-9EAD-793DED2D13D6",
                "WFCondition": 2
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.choosefromlist",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "OutputUUID": "72037D32-CEB3-4AC2-9598-9006542427CF", "Type": "ActionOutput", "OutputName": "所有照片" }, "WFSerializationType": "WFTextTokenAttachment" },
                "WFChooseFromListActionPrompt": { "Value": { "string": "￼张照片", "attachmentsByRange": { "{0, 1}": { "OutputUUID": "1BB2CDBF-51BF-47A2-9168-E1FC0E66B3B7", "Type": "ActionOutput", "OutputName": "数量" } } }, "WFSerializationType": "WFTextTokenString" },
                "UUID": "31A9A51A-F689-4CD0-8EE3-CEF62F81EDB5",
                "WFChooseFromListActionSelectMultiple": true,
                "WFChooseFromListActionSelectAll": true
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "GroupingIdentifier": "BDCC02D4-94E3-4363-9EAD-793DED2D13D6",
                "WFControlFlowMode": 1
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.getvariable",
            "WFWorkflowActionParameters": {
                "WFVariable": { "Value": { "OutputUUID": "72037D32-CEB3-4AC2-9598-9006542427CF", "Type": "ActionOutput", "OutputName": "所有照片" }, "WFSerializationType": "WFTextTokenAttachment" }
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.conditional",
            "WFWorkflowActionParameters": {
                "WFControlFlowMode": 2,
                "CustomOutputName": "选择的照片",
                "UUID": "25E6F19F-A15A-4CB5-9DD5-A9308F9D4726",
                "GroupingIdentifier": "BDCC02D4-94E3-4363-9EAD-793DED2D13D6"
            }
        },
        {
            "WFWorkflowActionIdentifier": "is.workflow.actions.savetocameraroll",
            "WFWorkflowActionParameters": {
                "WFInput": { "Value": { "OutputUUID": "25E6F19F-A15A-4CB5-9DD5-A9308F9D4726", "Type": "ActionOutput", "OutputName": "选择的照片" }, "WFSerializationType": "WFTextTokenAttachment" },
                "UUID": "5D250D91-DB85-4414-9E19-4F676D12D572"
            }
        }
    ]
}
"""


def find_node_by_group_id(nodes, group_id):
    """一个简单的辅助函数，通过原始的 GroupingIdentifier 查找节点"""
    for node_id, node in nodes.items():
        if node.get("tool", {}).get("params", {}).get("GroupingIdentifier") == group_id:
            return node_id, node
    return None, None

def run_load_test():
    """
    运行加载逻辑的测试，并自动验证结果。
    """
    print("=" * 30)
    print("  开始测试 '加载' (Load) 逻辑  ")
    print("=" * 30)
    
    shortcut_data = json.loads(shortcut_json_string)
    
    # 直接调用您代码中的加载函数
    internal_workflow = convert_shortcut_to_workflow(shortcut_data, "test_workflow.json")
    
    print("\n【1. 转换后的内部工作流全貌】:")
    print(json.dumps(internal_workflow, indent=4, ensure_ascii=False))
    
    print("\n" + "=" * 30)
    print("  【2. 自动结构验证】  ")
    print("=" * 30)
    
    nodes = internal_workflow.get("nodes", {})
    success_count = 0
    fail_count = 0
    
    def check(condition, success_msg, fail_msg):
        nonlocal success_count, fail_count
        if condition:
            print(f"✅ 验证通过: {success_msg}")
            success_count += 1
        else:
            print(f"❌ 验证失败: {fail_msg}")
            fail_count += 1

    # === 验证循环 (Repeat) 结构 ===
    print("\n--- 验证循环 (Repeat) 模块 ---")
    loop_node_id, loop_node = find_node_by_group_id(nodes, "8D3F38A4-3AA9-4F6C-9452-A3AB37A9317E")
    check(loop_node and loop_node.get('type') == 'loop', "循环节点已正确创建为 'loop' 类型。", "未能找到或创建 'loop' 类型的循环节点。")
    if loop_node:
        loop_body_start_id = loop_node.get('next_in_loop')
        check(loop_body_start_id is not None, "循环节点拥有指向循环体的 'next_in_loop' 属性。", "循环节点缺少 'next_in_loop' 属性。")
        
        # 找到循环体最后一个节点并检查 'back' 链接
        last_body_node = nodes.get(nodes.get(loop_body_start_id, {}).get('next'))
        check(last_body_node and last_body_node.get('back') == loop_node_id, "循环体最后一个节点通过 'back' 属性正确指回循环节点。", "循环体最后一个节点没有 'back' 属性或指向错误。")

        # 检查循环结束后的汇合点
        after_loop_node_id = loop_node.get('next')
        after_loop_node = nodes.get(after_loop_node_id)
        check(after_loop_node and after_loop_node.get('tool', {}).get('name') == 'is.workflow.actions.count', "循环节点通过 'next' 属性正确链接到 'count' 节点。", "循环节点未能正确链接到其后的 'count' 节点。")

    # === 验证条件 (Conditional) 结构 ===
    print("\n--- 验证条件 (Conditional) 模块 ---")
    cond_node_id, cond_node = find_node_by_group_id(nodes, "BDCC02D4-94E3-4363-9EAD-793DED2D13D6")
    check(cond_node and cond_node.get('type') == 'condition', "条件节点已正确创建为 'condition' 类型。", "未能找到或创建 'condition' 类型的条件节点。")
    if cond_node:
        true_branch_id = cond_node.get('true_branch')
        true_branch_node = nodes.get(true_branch_id)
        check(true_branch_node and true_branch_node.get('tool', {}).get('name') == 'is.workflow.actions.choosefromlist', "'true_branch' 正确指向 'choosefromlist' 节点。", "'true_branch' 指向错误或丢失。")
        
        false_branch_id = cond_node.get('false_branch')
        false_branch_node = nodes.get(false_branch_id)
        check(false_branch_node and false_branch_node.get('tool', {}).get('name') == 'is.workflow.actions.getvariable', "'false_branch' 正确指向 'getvariable' 节点。", "'false_branch' 指向错误或丢失。")

        # 检查条件块结束后的汇合点
        after_cond_node_id = cond_node.get('next')
        after_cond_node = nodes.get(after_cond_node_id)
        check(after_cond_node and after_cond_node.get('tool', {}).get('name') == 'is.workflow.actions.savetocameraroll', "条件节点通过 'next' 属性正确链接到 'savetocameraroll' 节点。", "条件节点未能正确链接到其后的 'savetocameraroll' 节点。")

    print("\n" + "=" * 30)
    print(f"  测试完成: {success_count} 项成功, {fail_count} 项失败。")
    print("=" * 30)
    
    if fail_count == 0:
        print("\n🎉 恭喜！您的加载 (Load) 逻辑已通过所有关键测试！")
    else:
        print("\nℹ️ 请检查上面报告的 '❌' 失败项来定位问题。")

if __name__ == "__main__":
    run_load_test()