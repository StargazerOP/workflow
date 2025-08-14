import json
from app import convert_workflow_to_shortcut, unconvert_values_from_string
from app import convert_shortcut_to_workflow  # 添加加载函数以验证

# 1. 创建一个符合您内部格式的、包含复杂逻辑的测试用例
internal_workflow_dict = {
    "metadata": {
        "name": "test_workflow"
    },
    "nodes": {
        "node_1": {
            "name": "开始",
            "type": "start",
            "next": "node_2"
        },
        "node_2": {
            "type": "task",
            "name": "link",
            "tool": {
                "name": "is.workflow.actions.detect.link",
                "params": {
                    "WFInput": {
                        "Value": {
                            "string": "￼",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "Type": "ExtensionInput"
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    },
                    "UUID": "C70D5B80-29A3-4292-B1E2-3ECF86470553"
                }
            },
            "next": "node_3"
        },
        "node_3": {
            "type": "task",
            "name": "downloadurl",
            "tool": {
                "name": "is.workflow.actions.downloadurl",
                "params": {
                    "WFURL": {
                        "Value": {
                            "string": "￼",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "OutputUUID": "C70D5B80-29A3-4292-B1E2-3ECF86470553",
                                    "Type": "ActionOutput",
                                    "OutputName": "URL"
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    },
                    "UUID": "7D21E165-C477-4AF8-8F79-7442670B4061"
                }
            },
            "next": "node_4"
        },
        "node_4": {
            "type": "task",
            "name": "gethtmlfromrichtext",
            "tool": {
                "name": "is.workflow.actions.gethtmlfromrichtext",
                "params": {
                    "WFInput": {
                        "Value": {
                            "OutputUUID": "7D21E165-C477-4AF8-8F79-7442670B4061",
                            "Type": "ActionOutput",
                            "OutputName": "URL的内容"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    },
                    "WFMakeFullDocument": 'false',
                    "UUID": "BF412438-BDBA-4E91-8FAB-7FF08EBDC37A"
                }
            },
            "next": "node_5"
        },
        "node_5": {
            "type": "task",
            "name": "match",
            "tool": {
                "name": "is.workflow.actions.text.match",
                "params": {
                    "WFMatchTextPattern": "content=\[](http://sns-webpic-qc.xhscdn.com[^\"]+)\"",
                    "text": {
                        "Value": {
                            "string": "￼",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "OutputUUID": "BF412438-BDBA-4E91-8FAB-7FF08EBDC37A",
                                    "Type": "ActionOutput",
                                    "OutputName": "来自多信息文本的HTML"
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    },
                    "UUID": "3BDD1EBD-B44D-4462-8B72-68EC93CF6120"
                }
            },
            "next": "node_6"
        },
        "node_6": {
            "type": "task",
            "name": "setvariable",
            "tool": {
                "name": "is.workflow.actions.setvariable",
                "params": {
                    "WFInput": {
                        "Value": {
                            "OutputUUID": "3BDD1EBD-B44D-4462-8B72-68EC93CF6120",
                            "Type": "ActionOutput",
                            "OutputName": "匹配"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    },
                    "WFVariableName": "照片匹配组"
                }
            },
            "next": "node_7"
        },
        "node_7": {
            "type": "loop",
            "name": "each",
            "tool": {
                "name": "is.workflow.actions.repeat.each",
                "params": {
                    "WFInput": {
                        "Value": {
                            "VariableName": "照片匹配组",
                            "Type": "Variable"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    },
                    "GroupingIdentifier": "8D3F38A4-3AA9-4F6C-9452-A3AB37A9317E",
                    "WFControlFlowMode": 0
                }
            },
            "next": "node_8",
            "next_in_loop": "node_8",
            "next_after_loop": "node_10"
        },
        "node_8": {
            "type": "task",
            "name": "link",
            "tool": {
                "name": "is.workflow.actions.detect.link",
                "params": {
                    "WFInput": {
                        "Value": {
                            "string": "￼",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "VariableName": "Repeat Item",
                                    "Type": "Variable"
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    },
                    "UUID": "19DFF85E-4D28-471F-B698-05A4ECC1FC43"
                }
            },
            "next": "node_9"
        },
        "node_9": {
            "type": "task",
            "name": "downloadurl",
            "tool": {
                "name": "is.workflow.actions.downloadurl",
                "params": {
                    "WFURL": {
                        "Value": {
                            "string": "￼",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "OutputUUID": "19DFF85E-4D28-471F-B698-05A4ECC1FC43",
                                    "Type": "ActionOutput",
                                    "OutputName": "URL"
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    },
                    "UUID": "F4B34273-0154-4AC5-8752-E17D103C4BD9"
                }
            },
            "next": "node_10",
            "back": "node_7"
        },
        "node_10": {
            "type": "task",
            "name": "count",
            "tool": {
                "name": "is.workflow.actions.count",
                "params": {
                    "Input": {
                        "Value": {
                            "OutputUUID": "72037D32-CEB3-4AC2-9598-9006542427CF",
                            "Type": "ActionOutput",
                            "OutputName": "所有照片"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    },
                    "UUID": "1BB2CDBF-51BF-47A2-9168-E1FC0E66B3B7"
                }
            },
            "next": "node_11"
        },
        "node_11": {
            "type": "condition",
            "name": "conditional",
            "tool": {
                "name": "is.workflow.actions.conditional",
                "params": {
                    "WFNumberValue": "1",
                    "WFInput": {
                        "Type": "Variable",
                        "Variable": {
                            "Value": {
                                "OutputUUID": "1BB2CDBF-51BF-47A2-9168-E1FC0E66B3B7",
                                "Type": "ActionOutput",
                                "OutputName": "数量"
                            },
                            "WFSerializationType": "WFTextTokenAttachment"
                        }
                    },
                    "WFControlFlowMode": 0,
                    "GroupingIdentifier": "BDCC02D4-94E3-4363-9EAD-793DED2D13D6",
                    "WFCondition": 2
                }
            },
            "true_branch": "node_12",
            "false_branch": "node_13"
        },
        "node_12": {
            "type": "task",
            "name": "choosefromlist",
            "tool": {
                "name": "is.workflow.actions.choosefromlist",
                "params": {
                    "WFInput": {
                        "Value": {
                            "OutputUUID": "72037D32-CEB3-4AC2-9598-9006542427CF",
                            "Type": "ActionOutput",
                            "OutputName": "所有照片"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    },
                    "WFChooseFromListActionPrompt": {
                        "Value": {
                            "string": "￼张照片",
                            "attachmentsByRange": {
                                "{0, 1}": {
                                    "OutputUUID": "1BB2CDBF-51BF-47A2-9168-E1FC0E66B3B7",
                                    "Type": "ActionOutput",
                                    "OutputName": "数量"
                                }
                            }
                        },
                        "WFSerializationType": "WFTextTokenString"
                    },
                    "UUID": "31A9A51A-F689-4CD0-8EE3-CEF62F81EDB5",
                    "WFChooseFromListActionSelectMultiple": 'true',
                    "WFChooseFromListActionSelectAll": 'true'
                }
            },
            "next": "node_14"
        },
        "node_13": {
            "type": "task",
            "name": "getvariable",
            "tool": {
                "name": "is.workflow.actions.getvariable",
                "params": {
                    "WFVariable": {
                        "Value": {
                            "OutputUUID": "72037D32-CEB3-4AC2-9598-9006542427CF",
                            "Type": "ActionOutput",
                            "OutputName": "所有照片"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    }
                }
            },
            "next": "node_14"
        },
        "node_14": {
            "type": "task",
            "name": "savetocameraroll",
            "tool": {
                "name": "is.workflow.actions.savetocameraroll",
                "params": {
                    "WFInput": {
                        "Value": {
                            "OutputUUID": "25E6F19F-A15A-4CB5-9DD5-A9308F9D4726",
                            "Type": "ActionOutput",
                            "OutputName": "选择的照片"
                        },
                        "WFSerializationType": "WFTextTokenAttachment"
                    },
                    "UUID": "5D250D91-DB85-4414-9E19-4F676D12D572"
                }
            },
            "next": 'null'
        }
    },
    "variables": {}
}

def find_actions_by_group_id(actions, group_id):
    """根据 GroupingIdentifier 查找所有相关的动作"""
    return [a for a in actions if a.get("WFWorkflowActionParameters", {}).get("GroupingIdentifier") == group_id]

def get_action_mode(action):
    """获取动作的 WFControlFlowMode"""
    return action.get("WFWorkflowActionParameters", {}).get("WFControlFlowMode")

def run_test():
    """
    运行测试，调用保存函数并分析结果。
    """
    print("="*20)
    print("开始测试保存逻辑...")
    print("="*20)
    
    # 调用您的保存转换函数
    shortcut_result = convert_workflow_to_shortcut(internal_workflow_dict)
    
    # 保存结果到文件以便检查
    with open("saved_shortcut.json", "w", encoding="utf-8") as f:
        json.dump(shortcut_result, f, ensure_ascii=False, indent=4)
    
    print("转换后的快捷指令格式 (部分):")
    print(json.dumps(shortcut_result.get("WFWorkflowActions", []), indent=4, ensure_ascii=False))

    print("\n" + "="*20)
    print("自动分析转换结果:")
    print("="*20)
    
    actions = shortcut_result.get("WFWorkflowActions", [])
    if not actions:
        print("❌ 失败: 未能生成任何动作。")
        return

    # --- 1. 验证条件 (Conditional) 模块 ---
    print("\n--- 正在验证 '条件' 模块 ---")
    if_start_action = next((a for a in actions if a.get("WFWorkflowActionIdentifier") == "is.workflow.actions.conditional" and get_action_mode(a) == 0), None)
    
    if not if_start_action:
        print("❌ 失败: 未能找到 '如果' 条件的开始动作 (WFControlFlowMode: 0)。")
    else:
        print("✅ 成功: 找到了 '如果' 条件的开始动作。")
        group_id = if_start_action["WFWorkflowActionParameters"]["GroupingIdentifier"]
        
        conditional_block = find_actions_by_group_id(actions, group_id)
        
        otherwise_marker = next((a for a in conditional_block if get_action_mode(a) == 1), None)
        if not otherwise_marker:
            print("❌ 失败: 未能找到 '否则' 分支的标记 (WFControlFlowMode: 1)。")
        else:
            print("✅ 成功: 找到了 '否则' 分支的标记。")

        end_if_marker = next((a for a in conditional_block if get_action_mode(a) == 2), None)
        if not end_if_marker:
            print("❌ 失败: 未能找到 '结束如果' 的标记 (WFControlFlowMode: 2)。")
        else:
            print("✅ 成功: 找到了 '结束如果' 的标记。")

        # 验证假分支动作顺序
        if otherwise_marker and end_if_marker:
            false_branch_start = conditional_block.index(otherwise_marker) + 1
            end_if_index = conditional_block.index(end_if_marker)
            false_branch_actions = conditional_block[false_branch_start:end_if_index]
            if len(false_branch_actions) >= 2 and \
               false_branch_actions[0]["WFWorkflowActionIdentifier"] == "is.workflow.actions.getvariable" and \
               false_branch_actions[1]["WFWorkflowActionIdentifier"] == "is.workflow.actions.savetocameraroll":
                print("✅ 成功: 假分支动作顺序正确 (getvariable -> savetocameraroll)。")
            else:
                print("❌ 失败: 假分支动作顺序不正确或缺失。")
                print("假分支动作:", [a["WFWorkflowActionIdentifier"] for a in false_branch_actions])

    # --- 2. 验证循环 (Loop) 模块 ---
    print("\n--- 正在验证 '循环' 模块 ---")
    loop_start_action = next((a for a in actions if a.get("WFWorkflowActionIdentifier") == "is.workflow.actions.repeat.each" and get_action_mode(a) == 0), None)
    
    if not loop_start_action:
        print("❌ 失败: 未能找到 '循环' 的开始动作 (WFControlFlowMode: 0)。")
    else:
        print("✅ 成功: 找到了 '循环' 的开始动作。")
        group_id = loop_start_action["WFWorkflowActionParameters"]["GroupingIdentifier"]
        loop_block = find_actions_by_group_id(actions, group_id)
        
        end_loop_marker = next((a for a in loop_block if get_action_mode(a) == 2), None)
        if not end_loop_marker:
            print("❌ 失败: 未能找到 '结束循环' 的标记 (WFControlFlowMode: 2)。")
        else:
            print("✅ 成功: 找到了 '结束循环' 的标记。")

    # --- 3. 验证保存-加载循环 ---
    print("\n" + "="*20)
    print("验证保存-加载循环:")
    print("="*20)
    reloaded_workflow = convert_shortcut_to_workflow(shortcut_result, "test_workflow")
    if reloaded_workflow.get("nodes", {}).get("node_13", {}).get("next") == "node_14":
        print("✅ 成功: 假分支 'getvariable' 的 'next' 正确链接到 'savetocameraroll'。")
    else:
        print("❌ 失败: 假分支 'next' 链接丢失或不正确。")
        print("重新加载后的 node_13:", reloaded_workflow.get("nodes", {}).get("node_13"))

if __name__ == "__main__":
    run_test()