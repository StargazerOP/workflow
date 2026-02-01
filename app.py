# app.py  目前：进出结果一致，但是中间过程流程图不对

from flask import Flask, render_template, request, jsonify, send_file, Response, stream_with_context
import json  
import os
import glob # 导入glob库
import logging
import uuid # 用于生成唯一的UUID
from openai import OpenAI
import re   # 用于解析变量引用
import sys # 导入sys模块用于调试打印
import io # 用于内存文件操作
import pickle # 用于加载预计算的向量
from FlagEmbedding import BGEM3FlagModel # 用于语义搜索

# --- 状态管理 ---
# 这个字典将存储每个已加载文件的原始格式 ('shortcut' 或 'system')
WORKFLOW_ORIGINAL_FORMATS = {}

app = Flask(__name__)  

# 用于记录最后一次保存的工作流的文件
LAST_WORKFLOW_FILE = 'last_workflow.txt'
DEFAULT_WORKFLOW = 'workflow_custom.json'

def get_last_workflow():
    """获取最后一次保存的工作流文件名"""
    if os.path.exists(LAST_WORKFLOW_FILE):
        with open(LAST_WORKFLOW_FILE, 'r', encoding='utf-8') as f:
            return f.read().strip()
    return DEFAULT_WORKFLOW

def set_last_workflow(filename):
    """设置最后一次保存的工作流文件名"""
    with open(LAST_WORKFLOW_FILE, 'w', encoding='utf-8') as f:
        f.write(filename)



@app.route('/')  
def index():  
    return render_template('index.html')

# 添加actions文件夹的静态文件路由
@app.route('/actions/<path:filename>')
def serve_actions(filename):
    """提供actions文件夹下的JSON配置文件"""
    try:
        filepath = os.path.join('actions', filename)
        if not os.path.exists(filepath):
            return jsonify({"error": f"文件未找到: {filename}"}), 404
        
        with open(filepath, 'r', encoding='utf-8') as f:
            data = json.load(f)
        return jsonify(data)
    except Exception as e:
        logging.error(f"读取actions文件出错: {e}")
        return jsonify({"error": str(e)}), 500

# 配置日志
logging.basicConfig(level=logging.INFO)

@app.route('/list_workflows', methods=['GET'])
def list_workflows():
    """获取当前目录下所有工作流文件列表和最后保存的文件"""
    try:
        # 仅匹配当前目录下的JSON文件（不含子目录）
        workflow_files = [os.path.basename(f) for f in glob.glob('*.json')]
        logging.info(f"匹配到的工作流文件: {workflow_files}")

        if not workflow_files:  # 如果目录为空，确保默认文件存在
            if not os.path.exists(DEFAULT_WORKFLOW):
                with open(DEFAULT_WORKFLOW, 'w', encoding='utf-8') as f:
                    json.dump({"nodes": {}}, f)
            workflow_files.append(DEFAULT_WORKFLOW)

        last_saved = get_last_workflow()
        if last_saved not in workflow_files:
            last_saved = workflow_files[0] if workflow_files else DEFAULT_WORKFLOW
            set_last_workflow(last_saved)

        return jsonify({
            "success": True,
            "workflows": sorted(workflow_files),
            "last_saved": last_saved
        })
    except Exception as e:
        logging.error(f"获取工作流列表出错: {str(e)}")
        return jsonify({"error": str(e)}), 500
    

# --- 您提供的原始函数 ---
def convert_values_to_string(obj):
    """递归将所有的值转换为字符串类型"""
    if obj is None:
        return obj
    if isinstance(obj, (bool, int, float)):
        # 将布尔值转换为小写的 'true'/'false'
        return str(obj).lower() if isinstance(obj, bool) else str(obj)
    if isinstance(obj, list):
        return [convert_values_to_string(item) for item in obj]
    if isinstance(obj, dict):
        return {k: convert_values_to_string(v) for k, v in obj.items()}
    return obj


# ==============================================================================
# “加载”逻辑
# ==============================================================================

def _find_block_end(actions, start_index, group_id):
    """根据 GroupingIdentifier 查找控制流块的结束位置。"""
    nesting_level = 1
    for i in range(start_index + 1, len(actions)):
        params = actions[i].get("WFWorkflowActionParameters", {})
        if params.get("GroupingIdentifier") == group_id:
            mode = params.get("WFControlFlowMode")
            if mode == 0:
                nesting_level += 1
            elif mode in [1, 2]:
                nesting_level -= 1
            if nesting_level == 0:
                return i
    return len(actions) - 1

def _is_duplicate_action(action, seen_actions, index, actions):
    """检查动作是否重复（基于动作标识符、输入/输出引用、UUID 和上下文）。"""
    action_id = action.get("WFWorkflowActionIdentifier")
    params = action.get("WFWorkflowActionParameters", {})
    action_uuid = params.get("UUID", "")
    
    input_value = params.get("WFInput", {}).get("Value", {}) or params.get("WFVariable", {}).get("Value", {})
    input_uuid = input_value.get("OutputUUID", input_value.get("VariableName", ""))
    input_name = input_value.get("OutputName", "")
    url_value = params.get("WFURL", {}).get("Value", {})
    url_uuid = url_value.get("OutputUUID", "")
    url_name = url_value.get("OutputName", "")
    
    action_key = (action_id, input_uuid, input_name, url_uuid, url_name, str(params.get("WFMatchTextPattern")), action_uuid)
    
    if action_id in ["is.workflow.actions.detect.link", "is.workflow.actions.downloadurl"]:
        for prev_index, prev_action in enumerate(actions[:index]):
            prev_params = prev_action.get("WFWorkflowActionParameters", {})
            prev_input = prev_params.get("WFInput", {}).get("Value", {})
            prev_url = prev_params.get("WFURL", {}).get("Value", {})
            if (prev_action.get("WFWorkflowActionIdentifier") == action_id and
                prev_input.get("OutputUUID") == input_value.get("OutputUUID") and
                prev_input.get("OutputName") == input_name and
                prev_url.get("OutputUUID") == url_value.get("OutputUUID") and
                prev_url.get("OutputName") == url_name):
                return True
    
    if action_id == "is.workflow.actions.savetocameraroll" and action_uuid in seen_actions:
        return True
    
    seen_actions.add(action_uuid)
    return action_key in seen_actions

def get_default_output_name(action_id):
    """
    获取action的默认输出名称
    """
    # 从action_126.json中获取默认输出名称
    try:
        with open('actions/action_126.json', 'r', encoding='utf-8') as f:
            action_definitions = json.load(f)
        
        if action_id in action_definitions:
            output_name = action_definitions[action_id].get('default_output_name', 'Output')
            # 如果输出名称为空，使用通用名称
            return output_name if output_name else 'Output'
    except:
        pass
    
    # 如果找不到定义，返回通用名称
    return 'Output'

def convert_shortcut_to_workflow(shortcut_data, filename):
    """
    将快捷指令格式转换为内部工作流格式，并将所有控制流块（包括结束块）具象化为节点。
    """
    actions = shortcut_data.get("WFWorkflowActions", [])
    nodes = {"node_1": {"name": "开始", "type": "start"}}
    uuid_to_node_id = {}
    action_index_to_node_id = {}
    group_id_context = {}
    node_id_counter = 2
    output_uuid_to_var = {}

    # --- 第一遍：创建所有节点，并处理控制流 ---
    for i, action in enumerate(actions):
        params = action.get("WFWorkflowActionParameters", {})
        action_id = action.get("WFWorkflowActionIdentifier", "unknown")
        mode = params.get("WFControlFlowMode")
        group_id = params.get("GroupingIdentifier")

        # 优化：如果遇到 'Else' (mode=1)，不创建独立节点，而是将其信息附加到对应的 'If' (mode=0) 节点上
        if action_id == "is.workflow.actions.conditional" and mode == 1:
            if group_id and group_id in group_id_context:
                start_node_id = group_id_context[group_id].get('start_node_id')
                if start_node_id and start_node_id in nodes:
                    # 将 else 的参数保存到 condition 节点中，用于后续保存操作
                    nodes[start_node_id]['tool']['else_params'] = params.copy()
                # 记录 else 动作的索引，用于连接逻辑
                group_id_context[group_id]['else_action_index'] = i
            continue  # 跳过为此 'Else' 操作创建节点

        node_id = f"node_{node_id_counter}"
        action_index_to_node_id[i] = node_id
        node_id_counter += 1

        node_type = 'task'
        name = params.get("WFComment", action_id.split('.')[-1])

        if action_id == "is.workflow.actions.conditional":
            if mode == 0: node_type = 'condition'
            # mode == 1 已在上面处理
            elif mode == 2: node_type = 'condition_end'; name = '如果结束'
        elif action_id.startswith("is.workflow.actions.repeat"):
            if mode == 0: node_type = 'loop'
            elif mode == 2: node_type = 'loop_end'; name = '循环结束'
        
        output_var = params.get("CustomOutputName", f"{node_id}_output")
        
        nodes[node_id] = {
            "type": node_type,
            "name": name,
            "tool": {
                "name": action_id,
                "output_var": output_var,
                "params": params.copy()
            }
        }
        
        # 如果没有UUID，为其分配一个UUID
        if not params.get("UUID"):
            import uuid as uuid_module
            new_uuid = str(uuid_module.uuid4()).upper()
            params["UUID"] = new_uuid
            nodes[node_id]["tool"]["params"]["UUID"] = new_uuid
            uuid_to_node_id[new_uuid] = node_id
            output_uuid_to_var[new_uuid] = output_var
        else:
            uuid_to_node_id[params.get("UUID")] = node_id
            output_uuid_to_var[params.get("UUID")] = output_var

        if group_id:
            if group_id not in group_id_context:
                group_id_context[group_id] = {}
            if mode == 0:
                group_id_context[group_id]['start_node_id'] = node_id
                group_id_context[group_id]['start_index'] = i
            # mode == 1 的 'else_node_id' 不再需要
            elif mode == 2:
                group_id_context[group_id]['end_node_id'] = node_id

    # --- 第二遍：链接节点 ---
    sorted_indices = sorted(action_index_to_node_id.keys())
    for i in range(len(sorted_indices)):
        current_index = sorted_indices[i]
        current_node_id = action_index_to_node_id[current_index]
        current_node = nodes[current_node_id]
        
        # 寻找下一个有效节点
        next_node_id = None
        if i + 1 < len(sorted_indices):
            next_index = sorted_indices[i+1]
            next_node_id = action_index_to_node_id[next_index]

        # 默认连接
        if current_node['type'] == 'task':
            current_node['next'] = next_node_id

    # --- 第三遍：处理控制流的特殊链接 ---
    nodes['node_1']['next'] = action_index_to_node_id.get(sorted_indices[0]) if sorted_indices else None

    for gid, context in group_id_context.items():
        start_node_id = context.get('start_node_id')
        end_node_id = context.get('end_node_id')
        else_action_index = context.get('else_action_index') # 新增：获取 else 的索引

        if not start_node_id or not end_node_id:
            continue

        start_node = nodes[start_node_id]
        end_node = nodes[end_node_id]

        # 找到整个控制块后的第一个节点
        end_node_index_in_actions = list(action_index_to_node_id.keys())[list(action_index_to_node_id.values()).index(end_node_id)]
        join_point_index_pos = sorted_indices.index(end_node_index_in_actions) + 1
        join_point_node_id = action_index_to_node_id.get(sorted_indices[join_point_index_pos]) if join_point_index_pos < len(sorted_indices) else None
        
        end_node['next'] = join_point_node_id

        if start_node['type'] == 'condition':
            start_index_pos = sorted_indices.index(context['start_index'])
            end_node_index_in_actions = list(action_index_to_node_id.keys())[list(action_index_to_node_id.values()).index(end_node_id)]
            end_index_pos = sorted_indices.index(end_node_index_in_actions)

            # --- True Branch Logic (Optimized) ---
            true_branch_start_pos = start_index_pos + 1
            
            # true 分支的结束边界是 else 动作的位置，或者 end 节点的位置
            true_branch_end_boundary_pos = end_index_pos
            if else_action_index:
                # 找到第一个在 else_action_index 之后的节点位置，作为 true 分支的结束边界
                pos = end_index_pos
                for i, action_idx in enumerate(sorted_indices):
                    if action_idx > else_action_index:
                        pos = i
                        break
                true_branch_end_boundary_pos = pos

            if true_branch_start_pos < true_branch_end_boundary_pos:
                start_node['true_branch'] = action_index_to_node_id[sorted_indices[true_branch_start_pos]]
                true_leaf_node_id = action_index_to_node_id[sorted_indices[true_branch_end_boundary_pos - 1]]
                nodes[true_leaf_node_id]['next'] = end_node_id
            else:
                start_node['true_branch'] = end_node_id

            # --- False Branch Logic (Optimized) ---
            if else_action_index:
                # false 分支从 else 动作之后开始
                false_branch_start_pos = -1
                for i, action_idx in enumerate(sorted_indices):
                    if action_idx > else_action_index:
                        false_branch_start_pos = i
                        break
                
                if false_branch_start_pos != -1 and false_branch_start_pos < end_index_pos:
                    # 如果 false 分支有内容，连接到第一个动作
                    start_node['false_branch'] = action_index_to_node_id[sorted_indices[false_branch_start_pos]]
                    # false 分支的最后一个节点连接到 end 节点
                    false_leaf_node_id = action_index_to_node_id[sorted_indices[end_index_pos - 1]]
                    nodes[false_leaf_node_id]['next'] = end_node_id
                else:
                    # 如果 false 分支为空，直接连接到 end 节点
                    start_node['false_branch'] = end_node_id
            else:
                # 没有 else 块，false 分支直接到 end 节点
                start_node['false_branch'] = end_node_id

        elif start_node['type'] == 'loop':
            start_index_pos = sorted_indices.index(context['start_index'])
            end_index_pos = sorted_indices.index(list(action_index_to_node_id.keys())[list(action_index_to_node_id.values()).index(end_node_id)])
            
            start_node['next_after_loop'] = join_point_node_id
            end_node['back'] = start_node_id

            loop_body_start_pos = start_index_pos + 1
            if loop_body_start_pos < end_index_pos:
                start_node['next_in_loop'] = action_index_to_node_id[sorted_indices[loop_body_start_pos]]
                loop_leaf_node_id = action_index_to_node_id[sorted_indices[end_index_pos - 1]]
                nodes[loop_leaf_node_id]['next'] = end_node_id
            else:
                start_node['next_in_loop'] = end_node_id

    # --- 第四遍：为隐式引用的节点添加WFInput参数 ---
    for i in range(len(sorted_indices)):
        current_index = sorted_indices[i]
        current_node_id = action_index_to_node_id[current_index]
        current_node = nodes[current_node_id]
        
        # 跳过第一个节点和控制流节点
        if i == 0 or current_node['type'] in ['condition', 'condition_else', 'condition_end', 'loop', 'loop_end']:
            continue
        
        # 如果没有WFInput参数，添加隐式引用
        if "WFInput" not in current_node["tool"]["params"]:
            # 找到前一个有效节点
            prev_node_id = None
            for j in range(i - 1, -1, -1):
                prev_index = sorted_indices[j]
                prev_node_id = action_index_to_node_id[prev_index]
                prev_node = nodes[prev_node_id]
                
                # 跳过控制流节点
                if prev_node['type'] in ['condition', 'condition_else', 'condition_end', 'loop', 'loop_end']:
                    continue
                
                # 找到有UUID的节点
                if prev_node["tool"]["params"].get("UUID"):
                    break
            
            # 如果找到了前一个节点，添加WFInput参数
            if prev_node_id and prev_node["tool"]["params"].get("UUID"):
                prev_uuid = prev_node["tool"]["params"]["UUID"]
                prev_output_name = prev_node["tool"]["params"].get("CustomOutputName", prev_node["name"])
                
                # 添加WFInput参数
                current_node["tool"]["params"]["WFInput"] = create_shortcut_reference(prev_uuid, prev_output_name)
    
    workflow = {
        "metadata": {"name": os.path.splitext(os.path.basename(filename))[0]},
        "nodes": nodes,
        "variables": {}
    }
    return workflow


# ==============================================================================
# “保存”逻辑 
# ==============================================================================


def create_shortcut_reference(output_uuid, output_name="Output"):
    """辅助函数：创建一个标准的快捷指令变量引用结构。"""
    return {
        "Value": {
            "OutputUUID": output_uuid,
            "OutputName": output_name,
            "Type": "ActionOutput"
        },
        "WFSerializationType": "WFTextTokenAttachment"
    }

def convert_workflow_to_shortcut(workflow_data):
    """
    Converts the internal graph-based workflow format back to a linear shortcut action list.
    This is a completely new, more robust implementation that correctly handles control flow.
    """
    nodes = workflow_data.get('nodes', {})
    if not nodes:
        return {}

    # --- Pre-processing Step ---
    nodes = unconvert_values_from_string(nodes)
    
    output_var_to_uuid = {}
    for node_id, node in nodes.items():
        if node.get('type') not in ['start', 'end']:
            tool = node.get('tool', {})
            output_var = tool.get('output_var')
            
            # 添加类型检查和转换：确保 output_var 是字符串
            if isinstance(output_var, dict):
                # 如果是字典，尝试提取字符串值或使用默认值
                output_var = output_var.get('Value') or output_var.get('value') or f"{node_id}_output"
                tool['output_var'] = output_var  # 更新为字符串
                logging.warning(f"节点 {node_id} 的 output_var 是字典类型，已转换为字符串: {output_var}")
            
            if 'params' not in tool: tool['params'] = {}
            if 'UUID' not in tool['params']:
                tool['params']['UUID'] = str(uuid.uuid4()).upper()
            
            # 确保 output_var 是字符串后再使用
            if output_var and isinstance(output_var, str):
                output_var_to_uuid[output_var] = tool['params']['UUID']

    def find_end_node(start_node_id):
        start_node = nodes[start_node_id]
        # Use the original GroupingIdentifier from the loaded data to find the matching end
        group_id = start_node.get('tool', {}).get('params', {}).get('GroupingIdentifier')
        if not group_id: return None, None
        
        node_type = start_node.get('type')
        end_type = 'loop_end' if node_type == 'loop' else 'condition_end'
        
        for nid, n in nodes.items():
            if (n.get('type') == end_type and 
                n.get('tool', {}).get('params', {}).get('GroupingIdentifier') == group_id):
                return nid, n
        return None, None

    def resolve_references(params):
        if isinstance(params, dict):
            if "WFSerializationType" in params and "Value" in params:
                value = params.get("Value")
                # Case 1: Direct variable reference as a string
                if isinstance(value, str) and value in output_var_to_uuid:
                    return create_shortcut_reference(output_var_to_uuid[value], value)
                
                # Case 2: Magic variable in a text field (attachmentsByRange)
                if isinstance(value, dict) and "string" in value and "attachmentsByRange" in value:
                    for key, attachment in value.get("attachmentsByRange", {}).items():
                        var_name = attachment.get("VariableName")
                        if attachment.get("Type") == "Variable" and var_name in output_var_to_uuid:
                            attachment["Type"] = "ActionOutput"
                            attachment["OutputUUID"] = output_var_to_uuid[var_name]
                            attachment["OutputName"] = var_name.replace(f"_{var_name.split('_')[-1]}", "") if "_" in var_name else var_name
                            del attachment["VariableName"]
                # Case 3: Direct variable reference in a 'Variable' typed attachment
                elif value.get("Type") == "Variable" and value.get("VariableName") in output_var_to_uuid:
                     var_name = value["VariableName"]
                     return create_shortcut_reference(output_var_to_uuid[var_name], var_name)

                return params

            return {k: resolve_references(v) for k, v in params.items()}
        
        elif isinstance(params, list):
            return [resolve_references(item) for item in params]
        
        elif isinstance(params, str) and params in output_var_to_uuid:
            return create_shortcut_reference(output_var_to_uuid[params], params)
            
        return params

    def build_action_list(start_node_id, stop_node_id=None):
        """
        Iteratively builds the action list, correctly handling control flow blocks.
        This is NOT recursive for the main flow, only for inner branches.
        """
        actions = []
        current_node_id = start_node_id
        
        while current_node_id and current_node_id != stop_node_id:
            node = nodes.get(current_node_id)
            if not node: break

            node_type = node.get('type')
            tool = node.get('tool', {})
            tool_name = tool.get('name')

            if node_type in ['condition', 'loop']:
                end_node_id, end_node = find_end_node(current_node_id)
                if not end_node_id:
                    print(f"Warning: Malformed control block at {current_node_id}. Skipping.")
                    current_node_id = node.get('next')
                    continue

                # --- Handle the entire block atomically ---
                new_group_id = str(uuid.uuid4()).upper()
                
                # 1. Start Action
                start_params = resolve_references(tool.get('params', {}))
                start_params['GroupingIdentifier'] = new_group_id
                start_params['WFControlFlowMode'] = 0
                actions.append({"WFWorkflowActionIdentifier": tool_name, "WFWorkflowActionParameters": start_params})

                # 2. Inner Actions (Recursive call for the branch body)
                if node_type == 'condition':
                    # True branch
                    actions.extend(build_action_list(node.get('true_branch'), end_node_id))
                    
                    # Else branch
                    false_branch_start_id = node.get('false_branch')
                    if false_branch_start_id and false_branch_start_id != end_node_id:
                        else_params = node.get('tool', {}).get('else_params', {})
                        else_params['GroupingIdentifier'] = new_group_id
                        else_params['WFControlFlowMode'] = 1
                        actions.append({"WFWorkflowActionIdentifier": "is.workflow.actions.conditional", "WFWorkflowActionParameters": else_params})
                        actions.extend(build_action_list(false_branch_start_id, end_node_id))

                elif node_type == 'loop':
                    actions.extend(build_action_list(node.get('next_in_loop'), end_node_id))

                # 3. End Action
                end_params = resolve_references(end_node.get('tool', {}).get('params', {}))
                end_params['GroupingIdentifier'] = new_group_id
                end_params['WFControlFlowMode'] = 2
                actions.append({"WFWorkflowActionIdentifier": end_node.get('tool', {}).get('name'), "WFWorkflowActionParameters": end_params})
                
                # 4. Move to the node AFTER the block
                current_node_id = end_node.get('next')

            else: # Regular task node
                if tool_name:
                    params = resolve_references(tool.get('params', {}))
                    actions.append({"WFWorkflowActionIdentifier": tool_name, "WFWorkflowActionParameters": params})
                
                current_node_id = node.get('next')
                
        return actions

    # --- Main Execution ---
    start_node_id = nodes.get('node_1', {}).get('next')
    final_actions = build_action_list(start_node_id)

    # --- Assemble Final Shortcut File ---
    shortcut_template = {
        "WFWorkflowMinimumClientVersionString": "1113",
        "WFWorkflowMinimumClientVersion": 1113,
        "WFWorkflowIcon": {"WFWorkflowIconStartColor": 4282601983, "WFWorkflowIconGlyphNumber": 59784},
        "WFWorkflowClientVersion": "1505.3.0.2",
        "WFWorkflowOutputContentItemClasses": [],
        "WFWorkflowNoInputBehavior": {"Name": "WFWorkflowNoInputBehaviorGetClipboard", "Parameters": {}},
        "WFWorkflowInputContentItemClasses": ["WFURLContentItem", "WFSafariWebPageContentItem", "WFStringContentItem"],
        "WFWorkflowImportQuestions": [],
        "WFQuickActionSurfaces": [],
        "WFWorkflowTypes": ["Watch", "ActionExtension"],
        "WFWorkflowHasShortcutInputVariables": True,
        "WFWorkflowActions": final_actions
    }
    return shortcut_template
# --- 新增的逆向转换相关函数 ---

def unconvert_values_from_string(obj):
    """递归地将字符串恢复为原始数据类型（bool、int、float）。"""
    if isinstance(obj, str):
        if obj.lower() == 'true':
            return True
        if obj.lower() == 'false':
            return False
        try:
            return int(obj)
        except ValueError:
            try:
                return float(obj)
            except ValueError:
                return obj
    elif isinstance(obj, list):
        return [unconvert_values_from_string(item) for item in obj]
    elif isinstance(obj, dict):
        return {k: unconvert_values_from_string(v) for k, v in obj.items()}
    return obj



@app.route('/load_workflow', methods=['GET'])
def load_workflow():
    """根据文件名加载工作流，并记录其原始格式"""
    filename = request.args.get('filename')
    if not filename or '..' in filename or not filename.endswith('.json'):
        return jsonify({"error": "无效的文件名"}), 400
        
    try:
        filepath = os.path.join(os.path.dirname(__file__), filename)
        if not os.path.exists(filepath):
            return jsonify({"error": "文件未找到"}), 404

        with open(filepath, 'r', encoding='utf-8') as f:
            workflow_data = json.load(f)
        
        # 核心修正：在这里记录原始格式并将其包含在响应中
        original_format = 'system' # 默认为系统格式
        if 'WFWorkflowActions' in workflow_data and 'nodes' not in workflow_data:
            print(f"检测到标准输入格式 ('shortcut')，正在为 '{filename}' 进行转换...")
            original_format = 'shortcut'
            workflow_data = convert_shortcut_to_workflow(workflow_data, filename)
        else:
            print(f"检测到系统处理格式 ('system')，直接加载 '{filename}'。")
            original_format = 'system'
            
        WORKFLOW_ORIGINAL_FORMATS[filename] = original_format
        
        # 将所有值转换为字符串以便在前端处理
        workflow_data = convert_values_to_string(workflow_data)
        
        # 在返回的数据中添加原始格式信息
        if 'metadata' not in workflow_data:
            workflow_data['metadata'] = {}
        workflow_data['metadata']['original_format'] = original_format
        
        set_last_workflow(filename)
        return jsonify(workflow_data)
        
    except json.JSONDecodeError:
        return jsonify({"error": "无效的JSON文件"}), 400
    except Exception as e:
        app.logger.error(f"加载工作流时发生错误: {e}", exc_info=True)
        return jsonify({"error": f"处理文件时发生内部错误: {e}"}), 500


# --- 修改后的保存路由函数 ---
@app.route('/save_workflow', methods=['POST'])
def save_workflow():
    """
    保存工作流到指定文件。
    - 如果是导出请求 (export_as_shortcut=True)，则强制转换为快捷指令格式。
    - 否则，根据文件原始加载的格式决定是否转换。
    """
    try:
        payload = request.json
        filename = payload.get('filename')
        workflow_data = payload.get('data')
        is_export = payload.get('export_as_shortcut', False)

        if not filename or '..' in filename or not filename.endswith('.json'):
            return jsonify({"error": "无效的文件名"}), 400
        
        final_data_to_save = {}

        # 关键逻辑：如果 'export_as_shortcut' 标志为 true，则强制转换
        if is_export:
            print(f"接收到导出请求，强制将工作流转换为快捷指令格式并保存到 '{filename}'。")
            # 1. 恢复数据类型
            data_with_proper_types = unconvert_values_from_string(workflow_data)
            # 2. 执行转换
            final_data_to_save = convert_workflow_to_shortcut(data_with_proper_types)
        else:
            # 否则，执行原有的保存逻辑
            original_format = WORKFLOW_ORIGINAL_FORMATS.get(filename)
            if original_format == 'shortcut':
                print(f"'{filename}' 的原始格式是 'shortcut'，将转换后保存。")
                data_with_proper_types = unconvert_values_from_string(workflow_data)
                final_data_to_save = convert_workflow_to_shortcut(data_with_proper_types)
            else:
                print(f"'{filename}' 的原始格式是 'system' 或未知，直接保存。")
                # 对于内部格式，我们仍然需要恢复类型，因为UI以字符串形式发送所有内容
                final_data_to_save = unconvert_values_from_string(workflow_data)
            
        # 安全地构建文件路径
        filepath = os.path.join(os.path.dirname(__file__), filename)

        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(final_data_to_save, f, indent=4, ensure_ascii=False)
        
        # 仅在非导出操作时更新最后保存的工作流
        if not is_export:
            set_last_workflow(filename)
            
        return jsonify({"success": True, "message": f"工作流已成功处理并保存到 {filename}"})
    except Exception as e:
        app.logger.error(f"保存/导出工作流时发生错误: {e}", exc_info=True)
        return jsonify({"error": str(e)}), 500
    


@app.route('/upload_workflow', methods=['POST'])
def upload_workflow():
    """上传并保存工作流文件"""
    if 'file' not in request.files:
        return jsonify({"success": False, "error": "没有文件部分"}), 400
    
    file = request.files['file']
    
    if file.filename == '':
        return jsonify({"success": False, "error": "没有选择文件"}), 400
        
    if file and file.filename.endswith('.json'):
        try:
            # 安全地处理文件名
            from werkzeug.utils import secure_filename
            filename = secure_filename(file.filename)
            
            # 定义保存路径（项目根目录）
            filepath = os.path.join(os.path.dirname(__file__), filename)
            
            # 保存文件
            file.save(filepath)
            
            # 更新最后保存的工作流记录
            set_last_workflow(filename)
            
            logging.info(f"文件 '{filename}' 上传成功并保存。")
            return jsonify({"success": True, "filename": filename})
        except Exception as e:
            logging.error(f"文件上传失败: {str(e)}")
            return jsonify({"success": False, "error": str(e)}), 500
    else:
        return jsonify({"success": False, "error": "无效的文件类型，请上传JSON文件"}), 400

# AI分析端点，处理客户端发送的AI分析请求
import json
import logging
import requests

# --- 全局变量和初始化 ---

# 初始化大语言模型客户端
client = OpenAI(
    api_key='sk-ddb0c5f164084663a560e7b887db0875',
    base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
)

# 模型配置
LLM_MODEL = "qwen-max"
TEMPERATURE = 0.3

# 在应用启动时加载一次工具信息
AVAILABLE_TOOLS = {}
try:
    with open('static/js/data/3_all_api2info_name_summary.json', 'r', encoding='utf-8') as f:
        AVAILABLE_TOOLS = json.load(f)
except Exception as e:
    logging.error(f"加载工具文件失败: {e}")

def filter_tools(query, tools, max_count=20):
    """根据用户查询过滤和排序工具列表（新版）"""
    if not query:
        return dict(list(tools.items())[:max_count])

    query_lower = query.lower()
    scored_tools = []

    for name, info in tools.items():
        score = 0
        cn_name = info.get('中文名称', '').lower()
        description = info.get('一句话中文描述', '').lower()

        # 规则1: 中文名称是查询的一部分 (例如, 查询="我需要保存文件", 名称="保存文件")
        # 给予高分，并根据名称长度加权，以优先匹配更具体的工具
        if cn_name in query_lower:
            score += 50 + len(cn_name) * 2

        # 规则2: 查询是中文名称的一部分 (例如, 查询="保存", 名称="保存文件")
        # 适用于用户输入单个关键词的情况
        if query_lower in cn_name:
            score += 30

        # 规则3: 查询与描述有重合
        # 计算查询词和描述之间的重合字符数，作为基础分
        common_chars_count = len(set(query_lower) & set(description))
        if common_chars_count > 1:
            score += common_chars_count

        if score > 0:
            scored_tools.append((name, info, score))

    # 按分数从高到低排序
    scored_tools.sort(key=lambda x: x[2], reverse=True)

    # 构建最终的有序字典
    filtered_tools = {name: info for name, info, score in scored_tools}
    
    return dict(list(filtered_tools.items())[:max_count])


# ==========================================
# 语义搜索 - LiteSearcher 类
# ==========================================

class LiteSearcher:
    """基于BGE-M3模型的语义搜索器"""
    def __init__(self, data_path, name_vecs_path, desc_vecs_path, model_name):
        print(">>> 正在初始化 Lite 搜索器...")

        # 1. 加载原始数据 (只为了最后根据 index 取 shortcut 内容)
        try:
            with open(data_path, 'r', encoding='utf-8') as f:
                self.raw_data = json.load(f)
                # 兼容处理：如果根节点是 dict 且有 shortcut_history_list key
                if isinstance(self.raw_data, dict) and 'shortcut_history_list' in self.raw_data:
                    self.shortcuts = self.raw_data['shortcut_history_list']
                else:
                    self.shortcuts = self.raw_data
            print(f"1. 原始数据加载完毕，共 {len(self.shortcuts)} 条")
        except Exception as e:
            print(f"Error loading data: {e}")
            self.shortcuts = []

        # 2. 加载预计算的向量 (PKL)
        print("2. 正在加载向量缓存...")
        with open(name_vecs_path, 'rb') as f:
            self.name_vecs = pickle.load(f)
        with open(desc_vecs_path, 'rb') as f:
            self.desc_vecs = pickle.load(f)
        print(f"   向量加载完毕. Name shape: {self.name_vecs.shape}, Desc shape: {self.desc_vecs.shape}")

        # 3. 初始化 BGE-M3 模型 (仅用于编码 Query)
        print(f"3. 正在加载模型 {model_name}...")
        self.model = BGEM3FlagModel(model_name, use_fp16=True)
        print(">>> 初始化完成")

    def search(self, query, top_k=5, alpha=0.6):
        """
        执行语义搜索
        alpha: 权重系数，越大越看重 name 的匹配度 (0.6 表示 name占60%, desc占40%)
        """
        # 1. 编码 Query
        query_emb = self.model.encode([query],
                                      batch_size=1,
                                      max_length=128)['dense_vecs']

        # 2. 计算相似度 (矩阵乘法 / 点积)
        score_name = self.name_vecs @ query_emb.T
        score_desc = self.desc_vecs @ query_emb.T

        # 展平为一维数组
        score_name = score_name.flatten()
        score_desc = score_desc.flatten()

        # 3. 加权融合分数
        final_scores = score_name * alpha + score_desc * (1 - alpha)

        # 4. 获取 Top K 的索引
        top_indices = final_scores.argsort()[::-1][:top_k]

        # 5. 组装结果
        result_list = []
        print(f"\n>>> 搜索词: [{query}]")
        for rank, idx in enumerate(top_indices):
            item = self.shortcuts[idx]
            score = final_scores[idx]

            print(f"Rank {rank + 1}: {item.get('NameINStore', '无名称')} (Score: {score:.4f})")

            target_content = item.get("shortcut", "")
            result_json = {
                "index": int(idx),
                "score": float(score),
                "name": item.get('name'),
                "shortcut": target_content
            }
            result_list.append(result_json)

        return result_list


# 全局变量，用于存储搜索器实例
global_searcher = None

# 语义搜索配置路径
SEMANTIC_SEARCH_DATA_PATH = '5_shortcuts_len_30_party_1_no_unreadable_feq_above_eq_25_2474.json'
SEMANTIC_SEARCH_NAME_VEC_PKL = 'name_vecs_2474.pkl'
SEMANTIC_SEARCH_DESC_VEC_PKL = 'desc_vecs_2474.pkl'
SEMANTIC_SEARCH_MODEL_PATH = r'C:\\Users\\王凌云\Desktop\\codes\\RAGdata\bge-m3'

def init_semantic_searcher():
    """初始化语义搜索器"""
    global global_searcher
    try:
        if os.path.exists(SEMANTIC_SEARCH_DATA_PATH) and os.path.exists(SEMANTIC_SEARCH_NAME_VEC_PKL) and os.path.exists(SEMANTIC_SEARCH_DESC_VEC_PKL):
            global_searcher = LiteSearcher(
                SEMANTIC_SEARCH_DATA_PATH, 
                SEMANTIC_SEARCH_NAME_VEC_PKL, 
                SEMANTIC_SEARCH_DESC_VEC_PKL, 
                SEMANTIC_SEARCH_MODEL_PATH
            )
            logging.info("✅ 语义搜索器初始化成功")
        else:
            logging.warning("⚠️ 警告: 语义搜索数据文件不存在，语义搜索功能将不可用")
            logging.warning(f"   数据文件: {os.path.exists(SEMANTIC_SEARCH_DATA_PATH)}")
            logging.warning(f"   Name向量: {os.path.exists(SEMANTIC_SEARCH_NAME_VEC_PKL)}")
            logging.warning(f"   Desc向量: {os.path.exists(SEMANTIC_SEARCH_DESC_VEC_PKL)}")
    except Exception as e:
        logging.error(f"❌ 语义搜索器初始化失败: {e}", exc_info=True)
        global_searcher = None

# 在应用启动时初始化语义搜索器
init_semantic_searcher()


@app.route('/find_similar_template', methods=['POST'])
def find_similar_template():
    """
    根据用户输入查找最相似的工作流模板（基于语义搜索）。
    如果语义搜索不可用，则回退到基于文件名的简单匹配。
    """
    try:
        data = request.json
        user_input = data.get('input', '').strip()
        
        if not user_input:
            return jsonify({"template": None, "score": 0})

        # 尝试使用语义搜索
        if global_searcher is not None:
            logging.info(f"🔍 [语义搜索] 用户输入: {user_input}")
            
            try:
                # 执行语义搜索，只取最匹配的一个结果
                results = global_searcher.search(user_input, top_k=1, alpha=0.6)
                
                if results:
                    top_result = results[0]
                    highest_score = top_result['score']
                    best_match = top_result['name']
                    
                    # 语义搜索的阈值（向量相似度通常在0-1之间）
                    SEMANTIC_THRESHOLD = 0.45
                    
                    if highest_score > SEMANTIC_THRESHOLD:
                        logging.info(f'✅ [语义搜索-匹配成功] 模板: "{best_match}" (得分: {highest_score:.4f})')
                        return jsonify({
                            "template": best_match,
                            "score": highest_score
                        })
                    else:
                        logging.info(f'❌ [语义搜索-匹配失败] 最高得分 {highest_score:.4f} 低于阈值 {SEMANTIC_THRESHOLD}')
                        return jsonify({"template": None, "score": 0})
                else:
                    logging.warning("⚠️ [语义搜索] 未返回任何结果")
                    return jsonify({"template": None, "score": 0})
                    
            except Exception as e:
                logging.error(f"❌ [语义搜索] 执行失败: {e}", exc_info=True)
                # 继续执行下面的回退方案
        
        # 回退方案：基于文件名的简单匹配
        logging.info(f"🔍 [回退方案-文件名匹配] 用户输入: {user_input}")
        
        workflow_files = glob.glob('*.json')
        excluded_files = ['blank_workflow.json', 'workflow_custom.json', 'workflow_default.json', 'last_recommended_tools.json']
        
        best_match = None
        highest_score = 0
        user_input_lower = user_input.lower()

        for filename in workflow_files:
            if filename in excluded_files:
                continue
            
            template_name = os.path.splitext(filename)[0].replace('_', ' ').replace('-', ' ').lower()
            user_words = set(user_input_lower.split())
            template_words = set(template_name.split())
            
            common_words = user_words.intersection(template_words)
            score = len(common_words)
            
            if template_name in user_input_lower or user_input_lower in template_name:
                score += 5

            if score > highest_score:
                highest_score = score
                best_match = filename

        threshold = 1
        
        if highest_score > threshold:
            logging.info(f'✅ [文件名匹配-成功] 模板: "{best_match}" (得分: {highest_score})')
            result = {"template": best_match, "score": highest_score}
        else:
            logging.info(f'❌ [文件名匹配-失败] 未找到匹配，将使用AI生成')
            result = {"template": None, "score": 0}
        
        return jsonify(result)

    except Exception as e:
        logging.error(f"❌ 查找相似模板时出错: {e}", exc_info=True)
        return jsonify({"error": str(e)}), 500


# @app.route('/find_similar_template', methods=['POST'])
# def find_similar_template():
#     """
#     根据用户输入查找最相似的工作流模板。
#     """
#     try:
#         data = request.json
#         user_input = data.get('input', '').lower()
        
#         if not user_input:
#             return jsonify({"template": None, "score": 0})

#         workflow_files = glob.glob('*.json')
        
#         # 排除的文件列表
#         excluded_files = ['blank_workflow.json', 'workflow_custom.json', 'workflow_default.json', 'last_recommended_tools.json']
        
#         best_match = None
#         highest_score = 0

#         for filename in workflow_files:
#             if filename in excluded_files:
#                 continue
            
#             template_name = os.path.splitext(filename)[0].replace('_', ' ').replace('-', ' ').lower()
#             user_words = set(user_input.split())
#             template_words = set(template_name.split())
            
#             common_words = user_words.intersection(template_words)
#             score = len(common_words)
            
#             if template_name in user_input or user_input in template_name:
#                 score += 5

#             if score > highest_score:
#                 highest_score = score
#                 best_match = filename

#         # 设定一个阈值，只有得分大于0才认为找到了匹配
#         threshold = 1
        
#         if highest_score > threshold:
#             print(f'🔍 [分支1-模板查找] 找到相似模板: "{best_match}" (得分: {highest_score})')
#             result = {"template": best_match, "score": highest_score}
#         else:
#             print(f'🔍 [分支1-模板查找] 未找到相似模板，将使用AI生成')
#             result = {"template": None, "score": 0}
        
#         return jsonify(result)

#     except Exception as e:
#         logging.error(f"查找相似模板时出错: {e}", exc_info=True)
#         return jsonify({"error": str(e)}), 500


@app.route('/ai_analysis', methods=['POST'])
def ai_analysis():
    """AI分析接口 - 支持流式输出"""
    try:
        data = request.json
        user_input = data.get('input', '')
        mode = data.get('mode', 'tool-suggestion')
        selected_node_ids = data.get('selected_node_ids', [])
        workflow_data = data.get('workflow_data', {})
        stream = data.get('stream', False)  # 是否使用流式输出

        # --- 动态构建System Prompt ---
        system_prompt = """
你是一个专业的、严格的自动化工作流构建助手。你的核心任务是根据用户提供的上下文和工具集，来完成指定模式下的任务。

# 核心规则
1.  忠于工具集: 你的所有建议、生成和编辑都必须严格基于提供的“可用工具列表”。绝不允许虚构或推荐列表之外的任何工具。
2.  精确匹配: 如果在工具集中找不到能满足用户请求的工具，你必须明确回答：“根据可用的工具，无法完成该请求。”
3.  结构化输出: 你的回答必须清晰、结构化，并严格遵循每个模式的格式要求。禁止使用任何代码块标记（如 ```）。

# 任务模式详解

## 模式: Tool Suggestion (工具推荐)
-   目标: 根据用户模糊的需求，从“可用工具列表”中推荐3-5个最相关的工具。
-   输出格式: 每个工具的推荐信息另起一段，用分割线 `---` 隔开。
    -   工具ID: `[工具的ID]`
    -   中文名称: `[工具的中文名称]`
    -   一句话描述: `[工具的一句话描述]`

## 模式: Explain (指点与编辑)
-   目标: 基于用户选定的一个或多个工作流节点，并结合用户的指令，智能地完成任务。
    -   如果用户的指令是**提问或要求解释** (例如，“这是做什么的？”，“解释一下这个循环”)，你的任务是清晰、准确地解释这些节点在整个工作流上下文中的功能、目的以及数据流。
    -   如果用户的指令是**要求修改** (例如，“把它换成...”，“增加一个保存文件的功能”)，你的任务是提供具体的优化或修改建议，这可能包括修改参数、替换为更合适的工具，或调整节点逻辑。
-   上下文: 你会收到完整的“当前工作流”信息、“已选节点信息”和“可用工具列表”。
-   输出格式:
    -   对于解释性问题: 直接用自然语言清晰地回答问题。首先总结节点的核心功能，然后详细阐述其在流程中的作用和数据处理方式。
    -   对于修改性建议:
        1.  问题诊断: 首先，用一句话总结当前节点存在的问题或可优化空间。
        2.  修改建议:
            -   对于参数修改: 清晰地列出要修改的参数名、旧值和建议的新值。
            -   对于节点替换: 推荐一个或多个“可用工具列表”中的工具作为替代品，并说明替换的理由。
        3.  理由阐述: 简要解释为什么提出这些建议。

## 模式: Generate (生成工作流)
-   目标: 根据用户的最终需求，利用"可用工具列表"从零开始设计一个完整、逻辑连贯的工作流方案。
-   输出格式: **必须**返回一个单一的、完整的JSON对象，该对象包含一个`steps`数组。不要在JSON前后添加任何解释性文本或markdown标记。
-   补充知识：
### 控制流语法规则（重要！）
#### 1. 循环结构 (Loop)
循环由三个步骤组成：循环开始 → 循环体 → 循环结束
**重要**：循环结束节点必须有 `back` 参数指向循环开始节点的ID（例如 "node_7"），形成回路。
```json
{
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "遍历列表中的每个项目",
  "control_flow": "loop_start",
  "node_id": "node_7",
  "parameters": {
    "WFControlFlowMode": 0,
    "GroupingIdentifier": "唯一ID"
  }
}
// ... 循环体中的步骤 ...
{
  "tool_id": "is.workflow.actions.repeat.each",
  "purpose": "循环结束",
  "control_flow": "loop_end",
  "back": "node_7",
  "parameters": {
    "WFControlFlowMode": 2,
    "GroupingIdentifier": "与开始相同的ID"
  }
}
```

#### 2. 条件判断结构 (If-Else)
条件判断由三个或四个步骤组成：If开始 → True分支 → (可选)Else → If结束
```json
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "判断条件",
  "control_flow": "if_start",
  "parameters": {
    "WFControlFlowMode": 0,
    "WFCondition": 2,
    "GroupingIdentifier": "唯一ID"
  }
}
// ... True分支的步骤 ...
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "Else分支",
  "control_flow": "else",
  "parameters": {
    "WFControlFlowMode": 1,
    "GroupingIdentifier": "与开始相同的ID"
  }
}
// ... False分支的步骤 ...
{
  "tool_id": "is.workflow.actions.conditional",
  "purpose": "条件判断结束",
  "control_flow": "if_end",
  "parameters": {
    "WFControlFlowMode": 2,
    "GroupingIdentifier": "与开始相同的ID"
  }
}
```

### 完整示例
```json
{
  "steps": [
    {
      "step_index": 0,
      "tool_id": "is.workflow.actions.gettext",
      "purpose": "获取初始文本",
      "parameters": {"WFTextActionText": "示例文本"}
    },
    {
      "step_index": 1,
      "tool_id": "is.workflow.actions.repeat.each",
      "purpose": "开始循环",
      "control_flow": "loop_start",
      "loop_start_id": "loop_1",
      "parameters": {"WFControlFlowMode": 0, "GroupingIdentifier": "LOOP-001"}
    },
    {
      "step_index": 2,
      "tool_id": "is.workflow.actions.conditional",
      "purpose": "判断条件",
      "control_flow": "if_start",
      "parameters": {"WFControlFlowMode": 0, "WFCondition": 2, "GroupingIdentifier": "IF-001"}
    },
    {
      "step_index": 3,
      "tool_id": "is.workflow.actions.showresult",
      "purpose": "True分支：显示结果"
    },
    {
      "step_index": 4,
      "tool_id": "is.workflow.actions.conditional",
      "purpose": "条件结束",
      "control_flow": "if_end",
      "parameters": {"WFControlFlowMode": 2, "GroupingIdentifier": "IF-001"}
    },
    {
      "step_index": 5,
      "tool_id": "is.workflow.actions.repeat.each",
      "purpose": "循环结束",
      "control_flow": "loop_end",
      "back_to": "loop_1",
      "parameters": {"WFControlFlowMode": 2, "GroupingIdentifier": "LOOP-001"}
    }
  ]
}
```

**重要说明**：
1. 每个步骤必须包含 `step_index` 字段，从0开始递增
2. 循环开始节点必须包含 `loop_start_id` 字段（如 "loop_1"）
3. 循环结束节点必须包含 `back_to` 字段，值为对应循环开始节点的 `loop_start_id`
4. 所有 tool_id 必须从可用工具列表中选择，不能虚构

## 模式: Next Step Prediction (下一步预测)
-   目标: 基于当前工作流的最后一个节点，从“可用工具列表”中推荐最可能使用的3个工具。
-   输出格式: **必须**返回一个JSON格式的字符串数组，其中只包含推荐的工具ID。例如: `["is.workflow.actions.text.split", "is.workflow.actions.showresult", "is.workflow.actions.setvariable"]`
"""
        
        final_user_prompt = ""
        
        # --- 根据模式构建 User Prompt ---
        
        # 为所有模式准备一个精简的工具列表字符串
        # 使用 filter_tools 减少上下文长度
        relevant_tools = filter_tools(user_input, AVAILABLE_TOOLS, max_count=40)
        tool_list_str = "\n".join([f"- {name} ({info.get('中文名称', 'N/A')}): {info.get('一句话中文描述', 'N/A')}" for name, info in relevant_tools.items()])

        if mode == 'Explain':
            if not selected_node_ids:
                return jsonify({'response': '请先在工作流中选中一个或多个节点，再进行提问或修改操作。'})
            
            # 1. 提取选定节点及其上下文的信息
            nodes_map = workflow_data.get('nodes', {})
            selected_nodes_context = {}
            
            # 创建一个反向映射，用于查找父节点
            node_parents = {child_id: parent_id for parent_id, node in nodes_map.items() for child_id in [node.get('next'), node.get('true_branch'), node.get('false_branch'), node.get('next_in_loop')] if child_id}

            for node_id in selected_node_ids:
                node_data = nodes_map.get(node_id, {})
                
                # 查找前驱节点
                predecessor_id = node_parents.get(node_id)
                predecessor_info = None
                if predecessor_id and predecessor_id in nodes_map:
                    predecessor_node = nodes_map[predecessor_id]
                    predecessor_info = f"{predecessor_node.get('name')} ({predecessor_id})"

                # 查找后继节点
                successor_id = node_data.get('next') or node_data.get('true_branch') # 简化处理，取第一个可能的后继
                successor_info = None
                if successor_id and successor_id in nodes_map:
                    successor_node = nodes_map[successor_id]
                    successor_info = f"{successor_node.get('name')} ({successor_id})"

                selected_nodes_context[node_id] = {
                    "name": node_data.get("name"),
                    "type": node_data.get("type"),
                    "tool_id": node_data.get("tool", {}).get("name"),
                    "parameters": node_data.get("tool", {}).get("params", {}),
                    "predecessor": predecessor_info,
                    "successor": successor_info
                }
            context_info = json.dumps(selected_nodes_context, indent=2, ensure_ascii=False)
            workflow_context_str = json.dumps(workflow_data, indent=2, ensure_ascii=False)

            # 2. 意图检测和动态构建用户提示
            explanatory_keywords = ["什么", "解释", "干什么", "做什么", "why", "what", "explain", "how", "什"] # 增加了"什"以匹配不完整的提问
            is_explanatory = any(keyword in user_input.lower() for keyword in explanatory_keywords)

            print(f"[DEBUG] 用户输入: '{user_input}', 判断为解释性问题: {is_explanatory}", file=sys.stderr)

            if is_explanatory:
                # 如果是解释性问题，构建一个不含工具列表的、更专注的提示
                print("[DEBUG] 正在构建【解释模式】的提示 (不含工具列表)...", file=sys.stderr)
                final_user_prompt = f"""
# 任务上下文
- 模式: Explain (解释模式)
- 我的问题: "{user_input}"

## 当前完整工作流
下面是整个工作流的结构和数据，请仔细分析。
```json
{workflow_context_str}
```

## 我已选择的节点
下面是我具体选中的节点，我的问题是关于它们的。
```json
{context_info}
```

---
请严格基于以上提供的**工作流**和**选定节点**信息，直接、详细地回答我的问题。你的唯一任务是解释清楚这些节点的功能和它们在流程中的作用。**不要推荐任何工具。**
"""
                print("[DEBUG] 最终生成的【解释模式】提示:\n" + final_user_prompt, file=sys.stderr)
            else:
                # 如果是修改性请求，保持原来的提示结构
                print("[DEBUG] 正在构建【修改模式】的提示 (包含工具列表)...", file=sys.stderr)
                final_user_prompt = f"""
# 任务上下文
- 模式: Explain (修改模式)
- 我的指令: "{user_input}"

## 当前完整工作流
```json
{workflow_context_str}
```

## 我已选择的节点
```json
{context_info}
```

## 可用工具列表 (用于可能的替换建议)
{tool_list_str}

---
请根据以上完整的上下文信息，严格按照系统指令中定义的“Explain”模式，智能地响应我的指令。如果我是在提问，请详细解释；如果我要求修改，请给出具体建议。
"""
                print("[DEBUG] 最终生成的【修改模式】提示:\n" + final_user_prompt, file=sys.stderr)
        elif mode == 'generate':
            print('\n┌─────────────────────────────────────────────────────┐')
            print('│ 🤖 [后端-Generate模式] 开始两阶段生成流程          │')
            print('└─────────────────────────────────────────────────────┘')
            
            # 为生成模式添加当前工作流的摘要
            workflow_summary = "当前工作流为空。"
            if workflow_data and 'nodes' in workflow_data and len(workflow_data['nodes']) > 1:
                node_count = len(workflow_data['nodes'])
                node_names = [f"{node.get('name', '未知节点')}" for nid, node in workflow_data['nodes'].items() if nid != 'node_1']
                workflow_summary = f"当前工作流已有 {node_count-1} 个有效节点，依次为：{' -> '.join(node_names)}。"
                print(f'📊 [后端-Generate] 当前工作流状态: {node_count-1} 个节点')
                print(f'📋 [后端-Generate] 节点列表: {" -> ".join(node_names)}')
            else:
                print(f'📊 [后端-Generate] 当前工作流状态: 空工作流')

            # ========== 第一阶段：工具筛选（初筛30个） ==========
            print('\n🔍 [第一阶段] 开始工具初筛（目标：30个工具）...')
            
            # 准备所有工具的简化列表（只包含ID和中文名称）
            all_tools_simple = {name: info.get('中文名称', 'N/A') for name, info in AVAILABLE_TOOLS.items()}
            tools_simple_str = "\n".join([f"- {tool_id}: {cn_name}" for tool_id, cn_name in list(all_tools_simple.items())[:100]])
            
            stage1_prompt = f"""
                            # 任务：工具初筛
                            请根据用户需求，从以下工具列表中选择最相关的30个工具。这是初筛阶段，请尽可能覆盖完成任务可能需要的各类工具。

                            ## 用户需求
                            "{user_input}"

                            ## 可用工具列表（共 {len(all_tools_simple)} 个）
                            {tools_simple_str}

                            ## 输出要求
                            只返回一个 JSON 数组，包含选中的30个 工具 ID。例如：
                            ["is.workflow.actions.gettext", "is.workflow.actions.text.replace", "is.workflow.actions.showresult", ...]

                            不要添加任何解释文字，只返回 JSON 数组。
                            """
            
            # 调用 LLM 进行第一阶段筛选
            stage1_response = client.chat.completions.create(
                model=LLM_MODEL,
                messages=[
                    {"role": "system", "content": "你是一个工具筛选助手，根据用户需求选择最相关的工具。请严格返回30个工具。"},
                    {"role": "user", "content": stage1_prompt}
                ],
                temperature=0.2,
            )
            stage1_text = stage1_response.choices[0].message.content.strip()
            print(f'📝 [第一阶段] LLM 原始响应: {stage1_text[:200]}...')
            
            # 解析第一阶段的结果
            try:
                # 清理可能的 markdown 代码块标记
                stage1_text = re.sub(r'^```(?:json)?\s*\n?', '', stage1_text, flags=re.MULTILINE)
                stage1_text = re.sub(r'\n?```\s*$', '', stage1_text, flags=re.MULTILINE)
                selected_tool_ids = json.loads(stage1_text.strip())
                if not isinstance(selected_tool_ids, list):
                    raise ValueError("第一阶段返回的不是数组")
                
                # 确保至少有30个工具，如果不足则用备用方案补充
                if len(selected_tool_ids) < 30:
                    print(f'⚠️ [第一阶段] LLM 只返回了 {len(selected_tool_ids)} 个工具，使用备用方案补充到30个')
                    backup_tools = list(filter_tools(user_input, AVAILABLE_TOOLS, max_count=30).keys())
                    # 合并并去重
                    selected_tool_ids = list(dict.fromkeys(selected_tool_ids + backup_tools))[:30]
                
                # 限制最多30个
                selected_tool_ids = selected_tool_ids[:30]
                print(f'✅ [第一阶段] 成功初筛出 {len(selected_tool_ids)} 个工具')
                print(f'🔧 [第一阶段] 选中的工具: {selected_tool_ids[:5]}... (共{len(selected_tool_ids)}个)')
            except Exception as e:
                print(f'⚠️ [第一阶段] 解析失败，使用备用方案: {e}')
                # 备用方案：使用原有的 filter_tools
                selected_tool_ids = list(filter_tools(user_input, AVAILABLE_TOOLS, max_count=30).keys())
                print(f'🔧 [第一阶段-备用] 使用字符串匹配筛选出 {len(selected_tool_ids)} 个工具')
            
            # ========== 第二阶段：工作流生成 ==========
            print('\n🎨 [第二阶段] 开始工作流生成...')
            
            # 获取筛选出的工具的详细信息
            selected_tools_detailed = {tid: AVAILABLE_TOOLS.get(tid, {}) for tid in selected_tool_ids if tid in AVAILABLE_TOOLS}
            detailed_tool_list_str = "\n".join([
                f"- {name}\n  中文名称: {info.get('中文名称', 'N/A')}\n  描述: {info.get('一句话中文描述', 'N/A')}"
                for name, info in selected_tools_detailed.items()
            ])
            
            print(f'📦 [第二阶段] 使用 {len(selected_tools_detailed)} 个工具的详细信息')

            final_user_prompt = f"""
                                # 任务上下文
                                - 模式: Generate
                                - 我的需求: "{user_input}"
                                - {workflow_summary}

                                ## 精选工具列表（已根据需求筛选）
                                {detailed_tool_list_str}

                                ## 节点数量控制
                                - 请根据任务复杂度合理安排节点数量
                                - 简单任务：5-8 个节点
                                - 中等任务：8-12 个节点
                                - 复杂任务：12-15 个节点
                                - 避免过度复杂化，每个节点应有明确的功能，如果需要你也可以加上一些判断循环分支等控制结构

                                ---
                                请根据我的需求，并严格从"精选工具列表"中选择工具，按照系统指令中定义的"Generate"模式的输出格式，为我设计一个完整、简洁的工作流。如果当前工作流不为空，请考虑在现有基础上进行扩展或修改。
                                """
            print(f'✅ [第二阶段] 提示词构建完成，长度: {len(final_user_prompt)} 字符')
            
            
        else:  # 'tool-suggestion'
            final_user_prompt = f"""
                                # 任务上下文
                                - 模式: Tool Suggestion
                                - 我的需求: "{user_input}"

                                ## 可用工具列表
                                {tool_list_str}

                                ---
                                请根据我的需求，严格按照系统指令中定义的“Tool Suggestion”模式的输出格式，为我推荐5个以内最相关的工具，注意工具要用''括起来，比如： "  工具ID: 'is.workflow.actions.savetocameraroll' "
                                """

        # 调用大语言模型API - 支持流式输出
        if stream:
            # 流式输出
            def generate():
                try:
                    response = client.chat.completions.create(
                        model=LLM_MODEL,
                        messages=[
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": final_user_prompt}
                        ],
                        temperature=TEMPERATURE,
                        stream=True,
                    )
                    
                    for chunk in response:
                        if chunk.choices[0].delta.content:
                            content = chunk.choices[0].delta.content
                            yield f"data: {json.dumps({'content': content}, ensure_ascii=False)}\n\n"
                    
                    yield "data: [DONE]\n\n"
                except Exception as e:
                    logging.error(f"流式输出错误: {str(e)}", exc_info=True)
                    yield f"data: {json.dumps({'error': str(e)}, ensure_ascii=False)}\n\n"
            
            return Response(stream_with_context(generate()), mimetype='text/event-stream')
        else:
            # 非流式输出（保持向后兼容）
            response = client.chat.completions.create(
                model=LLM_MODEL,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": final_user_prompt}
                ],
                temperature=TEMPERATURE,
            )
            ai_response_text = response.choices[0].message.content.strip()
            
            return jsonify({'response': ai_response_text})

    except Exception as e:
        logging.error(f"AI分析时发生严重错误: {str(e)}", exc_info=True)
        return jsonify({'error': f'AI分析失败，服务器内部错误: {str(e)}'}), 500



@app.route('/save_recommended_tools', methods=['POST'])
def save_recommended_tools():
    """保存推荐的工具列表到 last_recommended_tools.json"""
    try:
        data = request.json
        if 'tool_names' not in data or not isinstance(data['tool_names'], list):
            return jsonify({"error": "无效的数据格式"}), 400

        filepath = os.path.join(os.path.dirname(__file__), 'last_recommended_tools.json')
        
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
            
        logging.info(f"推荐工具已保存到 {filepath}")
        return jsonify({"success": True, "message": "推荐工具已成功保存"})
        
    except Exception as e:
        logging.error(f"保存推荐工具时出错: {str(e)}", exc_info=True)
        return jsonify({"error": str(e)}), 500

@app.route('/ai_group_workflow', methods=['POST'])
def ai_group_workflow():
    """AI自动分组工作流节点为功能块"""
    try:
        data = request.json
        workflow_data = data.get('workflow_data', {})
        
        if not workflow_data or not workflow_data.get('nodes'):
            return jsonify({"error": "工作流数据为空，无法进行分组"}), 400
        
        # 提取节点信息，为LLM提供上下文
        nodes_info = []
        for node_id, node_details in workflow_data['nodes'].items():
            nodes_info.append({
                "id": node_id,
                "name": node_details.get('name', node_id),
                "type": node_details.get('type', 'task'),
                "tool_name": node_details.get('tool', {}).get('name', 'N/A'),
                "description": node_details.get('description', 'N/A'),
                "next": node_details.get('next'),
                "true_branch": node_details.get('true_branch'),
                "false_branch": node_details.get('false_branch'),
                "next_in_loop": node_details.get('next_in_loop'),
                "next_after_loop": node_details.get('next_after_loop'),
            })
        
        system_prompt = """
你是一个帮助将 workflow 节点分组成功能块的智能助手。请基于用户提供的节点信息生成 JSON 数组，回答时只输出 JSON，不要添加额外的解释文字。

【核心规则 - 必须严格遵守】：
1. **严禁节点重复**：每个节点必须且只能出现在一个功能块的 node_ids 中，绝对不允许同一个节点出现在多个功能块中。这是最重要的规则！
2. **完整覆盖**：必须包含所有节点（node_1 可以加入，也可忽略），不能遗漏任何节点。
3. **顺序分组**：功能块应按照工作流的执行顺序（从上游到下游）进行分组，每个功能块包含连续的节点，不允许交叉、重叠或跳跃。
4. **控制流处理**：控制流节点（如条件判断、循环）应与其内部的所有节点归为同一个功能块。
5. **避免“一个大块吃掉全部”**：除非整个工作流本身只有 1–3 个节点，否则不要把几乎所有节点都放进同一个功能块。通常应拆分成 2–5 个有明确阶段意义的功能块。
6. **避免大量单节点功能块**：不要把每个节点都单独放在一个功能块里。单节点功能块只在节点确实是独立阶段（例如“最终发送结果通知”）时使用，整体上应以 2–8 个节点的中等大小功能块为主。
7. **输出格式**：每个功能块必须包含 id、description、detail、node_ids、color 字段。
8. **文案要求**：description 不超过 15 个汉字的短标题；detail 是一句话的详细说明（说明本阶段做什么、接收/输出是什么），适合在折叠态展示。
9. **颜色统一**：颜色统一使用 rgba(33, 150, 243, 0.15)。

【重要检查步骤】：
在输出 JSON 之前，请仔细检查：
- 是否每个节点都只出现在一个功能块中？
- 是否有节点被遗漏？
- 功能块是否按照执行顺序排列，没有交叉重叠？
- 是否避免了“一个功能块几乎包含全部节点”？
- 是否避免了大量只包含 1 个节点的功能块？
"""
        
        # 统计节点数量
        total_nodes = len(nodes_info)
        
        # 收集所有节点ID用于验证
        all_node_ids = [node['id'] for node in nodes_info]
        
        user_prompt = f"""
请根据以下工作流节点列表，将其分组为功能块。工作流共有 {total_nodes} 个节点。

节点列表：
```json
{json.dumps(nodes_info, indent=2, ensure_ascii=False)}
```

【严格要求】：
1. **绝对禁止节点重复**：每个节点只能出现在一个功能块的 node_ids 中。如果发现某个节点出现在多个功能块中，这是严重错误，必须修正。
2. **必须覆盖所有节点**：所有 {total_nodes} 个节点都必须被分配到某个功能块中，不能遗漏。
3. **按顺序分组**：功能块应按照工作流的执行顺序（从 node_1 开始，沿着 next、true_branch、false_branch、next_in_loop 等连接关系）进行分组，每个功能块包含连续的节点段，不允许交叉、重叠。
4. **控制流处理**：如果节点包含控制流（如条件判断、循环），控制流节点应与其内部的所有节点归为同一个功能块。
5. **输出格式**：每个功能块必须包含以下字段：
   - id: 功能块ID（如 "block_1"）
   - description: 短标题（不超过15个汉字）
   - detail: 详细说明（一句话，说明该阶段做什么、输入输出是什么）
   - node_ids: 节点ID数组（必须确保没有重复）
   - color: "rgba(33, 150, 243, 0.15)"

【输出前自检】：
在返回 JSON 之前，请确认：
✓ 每个节点都只出现在一个功能块的 node_ids 中
✓ 所有节点都被包含在内
✓ 功能块按执行顺序排列，没有交叉重叠

输出时仅返回 JSON 数组，无需额外说明。
"""
        
        response = client.chat.completions.create(
            model=LLM_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=TEMPERATURE,
        )
        ai_response_text = response.choices[0].message.content.strip()
        
        # 清理AI响应中的markdown代码块标记和额外文本
        cleaned_response = ai_response_text
        
        # 首先尝试提取JSON数组部分（可能被包裹在代码块中）
        # 方法1: 查找第一个 [ 到匹配的 ] 之间的内容
        json_start = cleaned_response.find('[')
        if json_start != -1:
            # 找到第一个 [，然后找到匹配的 ]
            bracket_count = 0
            json_end = json_start
            for i in range(json_start, len(cleaned_response)):
                if cleaned_response[i] == '[':
                    bracket_count += 1
                elif cleaned_response[i] == ']':
                    bracket_count -= 1
                    if bracket_count == 0:
                        json_end = i + 1
                        break
            if bracket_count == 0:
                # 找到了完整的JSON数组
                cleaned_response = cleaned_response[json_start:json_end]
            else:
                # 如果没找到匹配的 ]，尝试其他方法
                # 使用正则表达式去除markdown代码块标记
                cleaned_response = re.sub(r'^```(?:json)?\s*\n?', '', cleaned_response, flags=re.MULTILINE)
                cleaned_response = re.sub(r'\n?```\s*$', '', cleaned_response, flags=re.MULTILINE)
                # 尝试找到第一个完整的JSON数组
                match = re.search(r'\[[\s\S]*?\]', cleaned_response)
                if match:
                    cleaned_response = match.group(0)
        else:
            # 如果没有找到 [，尝试使用正则表达式提取
            match = re.search(r'\[[\s\S]*?\]', cleaned_response)
            if match:
                cleaned_response = match.group(0)
            else:
                # 使用正则表达式去除markdown代码块标记
                cleaned_response = re.sub(r'^```(?:json)?\s*\n?', '', cleaned_response, flags=re.MULTILINE)
                cleaned_response = re.sub(r'\n?```\s*$', '', cleaned_response, flags=re.MULTILINE)
        
        # 再次去除首尾空白
        cleaned_response = cleaned_response.strip()
        
        # 尝试解析AI的响应
        try:
            function_blocks_data = json.loads(cleaned_response)
            if not isinstance(function_blocks_data, list):
                raise ValueError("AI响应不是一个JSON数组")
            
            # 验证每个block的结构（detail 也要求返回，如果缺失则稍后用 description 兜底）
            required_keys = ["id", "description", "node_ids", "color"]
            for block in function_blocks_data:
                if not all(k in block for k in required_keys):
                    raise ValueError("AI响应中的功能块缺少必要字段")
            
            # 收集所有已分组的节点ID，并清理重复分组：
            # 同一个节点只保留第一次出现的功能块归属，后续重复归属将被移除。
            cleaned_blocks = []
            grouped_node_ids = set()
            for block in function_blocks_data:
                # 兼容 node_ids / nodeIds 两种命名
                raw_ids = block.get("node_ids")
                if raw_ids is None:
                    raw_ids = block.get("nodeIds")
                if raw_ids is None:
                    raw_ids = []
                node_ids = list(raw_ids) if isinstance(raw_ids, list) else []

                unique_ids_for_block = []
                for node_id in node_ids:
                    if node_id in grouped_node_ids:
                        logging.warning(f"节点 {node_id} 被重复分组，将保留第一次出现的分组，其余归属将被移除")
                        # 跳过该节点在当前块中的重复归属
                        continue
                    grouped_node_ids.add(node_id)
                    unique_ids_for_block.append(node_id)

                block["node_ids"] = unique_ids_for_block
                # 如果存在旧的 nodeIds 字段，清理掉，统一使用 node_ids
                if "nodeIds" in block:
                    del block["nodeIds"]

                # 若该功能块在去重后仍然包含节点，则保留；否则丢弃空块
                if unique_ids_for_block:
                    cleaned_blocks.append(block)

            function_blocks_data = cleaned_blocks
            
            # 获取所有应该被分组的节点ID（排除开始节点node_1，但如果有其他节点包含它也可以）
            all_node_ids = set(workflow_data['nodes'].keys())
            # node_1（开始节点）可以包含在分组中，但不强制要求
            
            # 找出未分组的节点
            ungrouped_node_ids = all_node_ids - grouped_node_ids
            
            # 如果有未分组的节点，将它们添加到最后一个功能块或创建新功能块
            if ungrouped_node_ids:
                logging.warning(f"发现 {len(ungrouped_node_ids)} 个未分组的节点: {ungrouped_node_ids}")
                
                # 将未分组的节点添加到最后一个功能块
                if function_blocks_data:
                    last_block = function_blocks_data[-1]
                    existing_node_ids = last_block.get("node_ids", [])
                    if not isinstance(existing_node_ids, list):
                        existing_node_ids = []
                    
                    # 添加未分组的节点
                    last_block["node_ids"] = existing_node_ids + list(ungrouped_node_ids)
                    logging.info(f"已将未分组的节点添加到功能块 {last_block.get('id')}: {ungrouped_node_ids}")
                else:
                    # 如果没有功能块，创建一个新功能块包含所有未分组的节点
                    function_blocks_data.append({
                        "id": "block_ungrouped",
                        "description": "未分组节点",
                        "node_ids": list(ungrouped_node_ids),
                        "color": "rgba(33, 150, 243, 0.15)"
                    })
                    logging.info(f"创建新功能块包含未分组的节点: {ungrouped_node_ids}")
            
            # 验证：确保所有节点都被分组（node_1可以例外）
            final_grouped_nodes = set()
            for block in function_blocks_data:
                node_ids = block.get("node_ids", [])
                if isinstance(node_ids, list):
                    final_grouped_nodes.update(node_ids)
            
            missing_nodes = all_node_ids - final_grouped_nodes
            if missing_nodes and 'node_1' not in missing_nodes:
                logging.warning(f"仍有节点未被分组: {missing_nodes}")
            
            logging.info(f"分组完成：共 {len(function_blocks_data)} 个功能块，包含 {len(final_grouped_nodes)} 个节点")
            
            return jsonify({"success": True, "blocks": function_blocks_data})
        except json.JSONDecodeError as e:
            logging.error(f"AI响应解析失败: {e}\n清理后的响应: {cleaned_response}\n原始响应: {ai_response_text}")
            return jsonify({"error": f"AI响应格式错误: {e}", "raw_response": ai_response_text, "cleaned_response": cleaned_response}), 500
        except ValueError as e:
            logging.error(f"AI响应内容验证失败: {e}\n清理后的响应: {cleaned_response}\n原始响应: {ai_response_text}")
            return jsonify({"error": f"AI响应内容错误: {e}", "raw_response": ai_response_text, "cleaned_response": cleaned_response}), 500
        
    except Exception as e:
        logging.error(f"AI分块时发生严重错误: {str(e)}", exc_info=True)
        return jsonify({'error': f'AI分块失败，服务器内部错误: {str(e)}'}), 500

@app.route('/predict_next_step', methods=['POST'])
def predict_next_step():
    print("\n[DEBUG] --- /predict_next_step endpoint called ---", file=sys.stderr)
    try:
        data = request.json
        print(f"[DEBUG] Received request data: {json.dumps(data, indent=2, ensure_ascii=False)}", file=sys.stderr)

        last_node_name = data.get('last_node_name', '')
        workflow_data = data.get('workflow_data', {})
        
        print(f"[DEBUG] Extracted last_node_name: '{last_node_name}'", file=sys.stderr)

        # 1. 构建 System Prompt
        system_prompt = f"""
你是一个专业的、严格的自动化工作流构建助手。你的核心任务是根据用户提供的上下文和工具集，来完成指定模式下的任务。
# 核心规则
1.  忠于工具集: 你的所有建议、生成和编辑都必须严格基于提供的"可用工具列表"。绝不允许虚构或推荐列表之外的任何工具。
2.  精确匹配: 如果在工具集中找不到能满足用户请求的工具，你必须明确回答："根据可用的工具，无法完成该请求。"
3.  结构化输出: 你的回答必须清晰、结构化，并严格遵循每个模式的格式要求。禁止使用任何代码块标记（如 ```）。
# 任务模式详解
## 模式: Next Step Prediction (下一步预测)
-   目标: 基于当前工作流的最后一个节点，从"可用工具列表"中推荐最可能使用的3个工具。
-   输出格式: **必须**返回一个JSON格式的字符串数组，其中只包含推荐的工具ID。例如: `["is.workflow.actions.text.split", "is.workflow.actions.showresult", "is.workflow.actions.setvariable"]`
"""
        # 2. 构建 User Prompt
        nodes_map = workflow_data.get('nodes', {})
        node_names = [node.get('name', '未知节点') for nid, node in nodes_map.items() if nid != 'node_1']
        context_nodes = " -> ".join(node_names[-3:])
        
        query_for_filter = f"{last_node_name} {context_nodes}"
        relevant_tools = filter_tools(query_for_filter, AVAILABLE_TOOLS, max_count=50)
        tool_list_str = "\n".join([f"- {name} ({info.get('中文名称', 'N/A')}): {info.get('一句话中文描述', 'N/A')}" for name, info in relevant_tools.items()])

        user_prompt = f"""
# 任务上下文
- 模式: Next Step Prediction
- 当前工作流的最后几个节点: "{context_nodes}"
- 当前最后一个节点的名称: "{last_node_name}"
## 可用工具列表
{tool_list_str}
---
请根据以上上下文，严格按照 "Next Step Prediction" 模式的输出格式，为我推荐接下来最可能使用的3个工具。
"""
        print(f"[DEBUG] Constructed user_prompt for LLM:\n{user_prompt}", file=sys.stderr)

        # 3. 调用大语言模型API
        response = client.chat.completions.create(
            model=LLM_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=TEMPERATURE,
        )
        ai_response_text = response.choices[0].message.content.strip()
        print(f"[DEBUG] Received raw response from LLM: {ai_response_text}", file=sys.stderr)

        # 4. 解析模型的返回结果
        try:
            predictions = json.loads(ai_response_text)
            if not isinstance(predictions, list):
                raise json.JSONDecodeError("Response is not a list.", ai_response_text, 0)
        except json.JSONDecodeError as e:
            print(f"[DEBUG] AI response is not valid JSON ({e}), attempting regex extraction.", file=sys.stderr)
            predictions = re.findall(r'["\'](is\.workflow\.actions\.[a-zA-Z0-9\.]+?)["\']', ai_response_text)
            if not predictions:
                 predictions = re.findall(r'["\']([a-zA-Z0-9\.\-]+?)["\']', ai_response_text)

        print(f"[DEBUG] Parsed predictions: {predictions}", file=sys.stderr)
        
        final_predictions = predictions[:3]
        print(f"[DEBUG] Returning final predictions to frontend: {final_predictions}", file=sys.stderr)
        return jsonify({"predictions": final_predictions})

    except Exception as e:
        logging.error(f"下一步预测失败: {str(e)}", exc_info=True)
        print(f"[DEBUG] Error in /predict_next_step: {e}", file=sys.stderr)
        return jsonify({"error": str(e)}), 500

@app.route('/convert_and_save', methods=['GET'])
def convert_and_save():
    try:
        source_filename = '小红书保存图片.json'
        target_filename = '小红书保存图片-final.shortcut.json'

        # 1. Load the internal workflow data
        with open(source_filename, 'r', encoding='utf-8') as f:
            workflow_data = json.load(f)

        # 2. Convert it to the shortcut format using the new logic
        shortcut_data = convert_workflow_to_shortcut(workflow_data)

        # 3. Save the result to the target file
        with open(target_filename, 'w', encoding='utf-8') as f:
            json.dump(shortcut_data, f, indent=4, ensure_ascii=False)

        return jsonify({"success": True, "message": f"Conversion successful. Saved to {target_filename}"})
    except Exception as e:
        logging.error(f"Conversion and save failed: {str(e)}", exc_info=True)
        return jsonify({"error": str(e)}), 500

@app.route('/export_for_download', methods=['POST'])
def export_for_download():
    """
    将工作流数据转换为快捷指令格式，并作为文件返回以供下载。
    """
    try:
        payload = request.json
        workflow_data = payload.get('data')

        # 1. 恢复数据类型
        data_with_proper_types = unconvert_values_from_string(workflow_data)
        
        # 2. 转换为快捷指令格式
        shortcut_data = convert_workflow_to_shortcut(data_with_proper_types)

        # 3. 准备下载
        # 使用 io.BytesIO 在内存中保存JSON数据
        json_bytes = json.dumps(shortcut_data, indent=4, ensure_ascii=False).encode('utf-8')
        mem_file = io.BytesIO(json_bytes)
        
        # 4. 使用 send_file 将数据作为可下载文件返回
        return send_file(
            mem_file,
            mimetype='application/json',
            as_attachment=True,
            # 前端会设置最终的文件名，这里提供一个备用名
            download_name='workflow.shortcut.json' 
        )
    except Exception as e:
        app.logger.error(f"导出供下载的工作流时发生错误: {e}", exc_info=True)
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True)
