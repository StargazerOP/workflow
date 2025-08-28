# app.py  目前：进出结果一致，但是中间过程流程图不对

from flask import Flask, render_template, request, jsonify  
import json  
import os
import glob # 导入glob库
import logging
import uuid # 用于生成唯一的UUID
import re   # 用于解析变量引用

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

    # --- 第一遍：创建所有节点，包括控制流的开始、Else和结束节点 ---
    for i, action in enumerate(actions):
        params = action.get("WFWorkflowActionParameters", {})
        action_id = action.get("WFWorkflowActionIdentifier", "unknown")
        node_id = f"node_{node_id_counter}"
        action_index_to_node_id[i] = node_id
        node_id_counter += 1

        node_type = 'task'
        name = params.get("WFComment", action_id.split('.')[-1])
        
        mode = params.get("WFControlFlowMode")
        group_id = params.get("GroupingIdentifier")

        if action_id == "is.workflow.actions.conditional":
            if mode == 0: node_type = 'condition'
            elif mode == 1: node_type = 'condition_else'; name = '否则'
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
        
        if params.get("UUID"):
            uuid_to_node_id[params.get("UUID")] = node_id
            output_uuid_to_var[params.get("UUID")] = output_var

        if group_id:
            if group_id not in group_id_context:
                group_id_context[group_id] = {}
            if mode == 0:
                group_id_context[group_id]['start_node_id'] = node_id
                group_id_context[group_id]['start_index'] = i
            elif mode == 1:
                group_id_context[group_id]['else_node_id'] = node_id
            elif mode == 2:
                group_id_context[group_id]['end_node_id'] = node_id

        # # [已禁用] 处理输入引用 - 此逻辑已移至前端
        # # 新的前端逻辑 (buildUuidToNameMap) 被设计为直接处理原始的、复杂的引用结构。
        # # 因此，我们不再需要在后端将它们简化为变量名。
        # # 这保留了前端UI所需的关键 'OutputName' 字段。
        # for key in ["WFInput", "WFURL", "text"]:
        #     if key in params and isinstance(params[key], dict):
        #         value = params[key].get("Value", {})
        #         # 处理直接引用
        #         output_uuid = value.get("OutputUUID")
        #         if output_uuid and output_uuid in uuid_to_node_id:
        #             ref_node_id = uuid_to_node_id[output_uuid]
        #             ref_output_var = output_uuid_to_var.get(output_uuid, f"{ref_node_id}_output")
        #             nodes[node_id]["tool"]["params"][key] = ref_output_var
        #         # 处理附件中的引用
        #         if "attachmentsByRange" in value:
        #             for k, v in value["attachmentsByRange"].items():
        #                 output_uuid = v.get("OutputUUID")
        #                 if output_uuid and output_uuid in uuid_to_node_id:
        #                      ref_node_id = uuid_to_node_id[output_uuid]
        #                      ref_output_var = output_uuid_to_var.get(output_uuid, f"{ref_node_id}_output")
        #                      # 简化表示，直接用变量名替换
        #                      v['Type'] = 'Variable'
        #                      v['VariableName'] = ref_output_var
        #                      del v['OutputUUID']
        #                      del v['OutputName']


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
        else_node_id = context.get('else_node_id')
        end_node_id = context.get('end_node_id')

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
            else_index_pos = -1
            if else_node_id:
                else_index_pos = sorted_indices.index(list(action_index_to_node_id.keys())[list(action_index_to_node_id.values()).index(else_node_id)])
            end_index_pos = sorted_indices.index(list(action_index_to_node_id.keys())[list(action_index_to_node_id.values()).index(end_node_id)])

            # True Branch
            true_branch_start_pos = start_index_pos + 1
            true_branch_end_pos = else_index_pos if else_index_pos != -1 else end_index_pos
            if true_branch_start_pos < true_branch_end_pos:
                start_node['true_branch'] = action_index_to_node_id[sorted_indices[true_branch_start_pos]]
                true_leaf_node_id = action_index_to_node_id[sorted_indices[true_branch_end_pos - 1]]
                nodes[true_leaf_node_id]['next'] = else_node_id or end_node_id
            else:
                start_node['true_branch'] = else_node_id or end_node_id

            # False Branch
            if else_node_id:
                nodes[else_node_id]['next'] = end_node_id
                false_branch_start_pos = else_index_pos + 1
                if false_branch_start_pos < end_index_pos:
                    start_node['false_branch'] = action_index_to_node_id[sorted_indices[false_branch_start_pos]]
                    false_leaf_node_id = action_index_to_node_id[sorted_indices[end_index_pos - 1]]
                    nodes[false_leaf_node_id]['next'] = end_node_id
                else:
                    start_node['false_branch'] = end_node_id
            else:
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

def _find_branch_leaf(start_node_id, nodes):
    """
    辅助函数：从一个分支的起始节点开始，找到该分支的最后一个节点（叶子节点）。
    一个叶子节点是其'next'节点有多个父节点的节点，或者是没有'next'的节点。
    """
    current_id = start_node_id
    while current_id:
        current_node = nodes.get(current_id)
        if not current_node:
            return current_id
        next_id = current_node.get('next')
        if not next_id:
            return current_id
        next_node = nodes.get(next_id)
        if not next_node:
            return current_id
        if len(next_node.get('parents', [])) > 1:
            return current_id
        current_id = next_id
    return current_id

def _build_actions_recursive(current_node_id, nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map, stop_at_node_id=None):
    if not current_node_id or current_node_id == stop_at_node_id or current_node_id in visited:
        return []
    
    visited.add(current_node_id)
    node = nodes.get(current_node_id, {})
    node_type = node.get('type')
    actions = []
    
    def restore_input_references(params):
        restored_params = params.copy()
        for key in ['WFInput', 'WFURL', 'text']:
            if key in restored_params and isinstance(restored_params[key], str) and restored_params[key].endswith("_output"):
                input_var = restored_params[key]
                input_uuid = output_var_to_uuid.get(input_var)
                if input_uuid:
                    restored_params[key] = create_shortcut_reference(input_uuid, input_var)
            elif key in restored_params and isinstance(restored_params[key], dict) and "Value" in restored_params[key] and "attachmentsByRange" in restored_params[key]["Value"]:
                 for k, v in restored_params[key]["Value"]["attachmentsByRange"].items():
                     if v.get('Type') == 'Variable' and 'VariableName' in v:
                         var_name = v['VariableName']
                         if var_name in output_var_to_uuid:
                             v['OutputUUID'] = output_var_to_uuid[var_name]
                             v['OutputName'] = var_name.replace(f"_{var_name.split('_')[-1]}", "")
                             v['Type'] = 'ActionOutput'
                             del v['VariableName']
        return restored_params

    if node_type == 'start':
        return _build_actions_recursive(node.get('next'), nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map)

    if node_type == 'task':
        params = restore_input_references(node.get('tool', {}).get('params', {}))
        actions.append({"WFWorkflowActionIdentifier": node.get('tool', {}).get('name'), "WFWorkflowActionParameters": params})
        actions.extend(_build_actions_recursive(node.get('next'), nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map))
        return actions

    # --- Control Flow Logic ---
    # Find the corresponding end node for the current control flow block
    original_group_id = node.get('tool', {}).get('params', {}).get('GroupingIdentifier')
    end_node_id = None
    else_node_id = None
    
    if node_type in ['condition', 'loop']:
        for nid, n in nodes.items():
            if n.get('tool', {}).get('params', {}).get('GroupingIdentifier') == original_group_id:
                if n.get('type') in ['condition_end', 'loop_end']:
                    end_node_id = nid
                if n.get('type') == 'condition_else':
                    else_node_id = nid
        
        group_id = str(uuid.uuid4()).upper()
        start_params = restore_input_references(node.get('tool', {}).get('params', {}))
        start_params['GroupingIdentifier'] = group_id
        start_params['WFControlFlowMode'] = 0
        actions.append({"WFWorkflowActionIdentifier": node.get('tool', {}).get('name'), "WFWorkflowActionParameters": start_params})

        if node_type == 'condition':
            actions.extend(_build_actions_recursive(node.get('true_branch'), nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map, stop_at_node_id=else_node_id or end_node_id))
            if else_node_id:
                visited.add(else_node_id)
                else_node = nodes[else_node_id]
                else_params = else_node.get('tool', {}).get('params', {})
                else_params['GroupingIdentifier'] = group_id
                else_params['WFControlFlowMode'] = 1
                actions.append({"WFWorkflowActionIdentifier": else_node.get('tool', {}).get('name'), "WFWorkflowActionParameters": else_params})
                actions.extend(_build_actions_recursive(node.get('false_branch'), nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map, stop_at_node_id=end_node_id))
        
        elif node_type == 'loop':
            actions.extend(_build_actions_recursive(node.get('next_in_loop'), nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map, stop_at_node_id=end_node_id))

        if end_node_id:
            visited.add(end_node_id)
            end_node = nodes[end_node_id]
            end_params = restore_input_references(end_node.get('tool', {}).get('params', {}))
            end_params['GroupingIdentifier'] = group_id
            end_params['WFControlFlowMode'] = 2
            actions.append({"WFWorkflowActionIdentifier": end_node.get('tool', {}).get('name'), "WFWorkflowActionParameters": end_params})
            actions.extend(_build_actions_recursive(end_node.get('next'), nodes, node_id_to_uuid, output_var_to_uuid, visited, group_id_map))
            
        return actions

    return []

def convert_workflow_to_shortcut(workflow_data):
    nodes = workflow_data.get('nodes', {})
    if not nodes:
        return {}

    node_id_to_uuid = {}
    output_var_to_uuid = {}
    
    # 预处理，确保所有节点都有UUID，并建立 output_var -> UUID 的映射
    for nid, n in nodes.items():
        if n.get('type') not in ['start', 'end']:
            # 优先使用节点中存储的原始UUID
            action_uuid = n.get('tool', {}).get('params', {}).get('UUID')
            if not action_uuid:
                # 如果没有，则生成一个新的
                action_uuid = str(uuid.uuid4()).upper()
                if 'params' not in n.get('tool', {}):
                    if 'tool' not in n: n['tool'] = {}
                    n['tool']['params'] = {}
                n['tool']['params']['UUID'] = action_uuid

            node_id_to_uuid[nid] = action_uuid
            output_var = n.get('tool', {}).get('output_var')
            if output_var:
                output_var_to_uuid[output_var] = action_uuid

    start_node_id = 'node_1'
    visited_nodes = set()
    group_id_map = {} # 用于在递归中传递新生成的group_id
    
    final_actions = _build_actions_recursive(start_node_id, nodes, node_id_to_uuid, output_var_to_uuid, visited_nodes, group_id_map)
    
    # 检查是否有未访问的节点（孤立节点），并尝试处理
    all_node_ids = set(n for n in nodes if nodes[n].get('type') not in ['start', 'end'])
    unvisited_ids = all_node_ids - visited_nodes
    if unvisited_ids:
        print(f"警告：发现未连接的节点: {unvisited_ids}。将它们附加到末尾。")
        for node_id in sorted(list(unvisited_ids)):
            if node_id not in visited_nodes:
                final_actions.extend(_build_actions_recursive(node_id, nodes, node_id_to_uuid, output_var_to_uuid, visited_nodes, group_id_map))

    shortcut_json = {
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
    return shortcut_json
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
        
        # **核心修正：在这里记录原始格式并将其包含在响应中**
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
    """保存工作流到指定文件，根据原始格式决定是否转换"""
    try:
        payload = request.json
        filename = payload.get('filename')
        workflow_data = payload.get('data')

        if not filename or '..' in filename or not filename.endswith('.json'):
            return jsonify({"error": "无效的文件名"}), 400
        
        # 决定是否需要转换
        original_format = WORKFLOW_ORIGINAL_FORMATS.get(filename)
        
        final_data_to_save = {}

        if original_format == 'shortcut':
            print(f"'{filename}' 的原始格式是 'shortcut'，将转换后保存。")
            # 1. 先将UI传来的字符串值恢复成原始数据类型
            data_with_proper_types = unconvert_values_from_string(workflow_data)
            # 2. 再执行转换
            final_data_to_save = convert_workflow_to_shortcut(data_with_proper_types)
        else:
            print(f"'{filename}' 的原始格式是 'system' 或未知，直接保存。")
            final_data_to_save = convert_values_to_string(workflow_data)
            
        # 安全地构建文件路径
        filepath = os.path.join(os.path.dirname(__file__), filename)

        with open(filepath, 'w', encoding='utf-8') as f:
            # indent=4 使JSON文件可读性更强
            json.dump(final_data_to_save, f, indent=4, ensure_ascii=False)
        
        set_last_workflow(filename) # 更新最后保存的文件记录
        return jsonify({"success": True, "message": f"工作流已保存到 {filename}"})
    except Exception as e:
        app.logger.error(f"保存工作流时发生错误: {e}", exc_info=True)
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
from openai import OpenAI

# 初始化大语言模型客户端
client = OpenAI(
    api_key='sk-ddb0c5f164084663a560e7b887db0875',
    base_url="https://dashscope.aliyuncs.com/compatible-mode/v1",
)

# 模型配置
LLM_MODEL = "qwen-vl-plus"  # 使用xAI的Grok 3模型，需根据实际API调整
TEMPERATURE = 0.3  # 生成文本的随机性，值越低越稳定


# AI分析端点，处理客户端发送的AI分析请求
@app.route('/ai_analysis', methods=['POST'])
def ai_analysis():
    try:
        # 1. 获取并解析前端数据
        data = request.json
        user_input = data.get('input', '')
        mode = data.get('mode', 'tool-suggestion') # 默认为工具推荐
        selected_node_ids = data.get('selected_node_ids', [])
        workflow_data = data.get('workflow_data', {})
        
        # 2. 根据模式构建动态的、上下文感知的Prompt
        instruction = ""
        context_data = ""

        if mode == 'point-and-edit' and selected_node_ids:
            instruction = "你是一个工作流编辑助手。用户选择了一个或多个节点，并提供了一些指令。请分析节点信息和用户指令，然后生成一个简洁、可执行的修改建议或对节点的解释。以Markdown格式返回。"
            selected_nodes = {node_id: workflow_data.get('nodes', {}).get(node_id) for node_id in selected_node_ids}
            context_data = f"""
### 已选节点信息
```json
{json.dumps(selected_nodes, indent=2, ensure_ascii=False)}
```
"""
        elif mode == 'generate':
            instruction = "你是一个工作流生成专家。请根据用户的描述，设计一个满足需求的工作流结构。返回一个清晰的步骤列表或高级概述。以Markdown格式返回。"
            # 在生成模式下，可以提供整个工作流作为上下文
            context_data = f"""
                            ### 当前工作流概览
                            (为了简洁，这里只显示节点数量: {len(workflow_data.get('nodes', {}))})
                            """
        else: # 默认是 'tool-suggestion'
            instruction = "你是一个工具推荐助手。根据用户的自然语言输入，从可用工具列表中推荐最合适的工具或操作。如果可能，请解释为什么推荐该工具。以Markdown格式返回。"
            # 在此模式下，可以提供工具列表作为上下文
            # context_data = "### 可用工具列表\n- 工具A\n- 工具B\n- ..."

        # 组合最终的Prompt
        final_prompt = f"""
                        **任务指令:**
                        {instruction}

                        **上下文:**
                        {context_data}

                        **用户输入:**
                        {user_input}
                        """
                
        # 3. 调用大语言模型API (这里使用模拟回复)
        # 在实际应用中，您将取消下面的注释并调用真实API
        # response = client.chat.completions.create(
        #     model=LLM_MODEL,
        #     messages=[
        #         {"role": "system", "content": instruction},
        #         {"role": "user", "content": f"Context:\n{context_data}\n\nInput: {user_input}"}
        #     ],
        #     temperature=TEMPERATURE,
        # )
        # ai_response_text = response.choices[0].message.content.strip()

        # --- 模拟回复 ---
        ai_response_text = f"#### AI 模拟回复\n\n"
        ai_response_text += f"**收到模式**: `{mode}`\n"
        ai_response_text += f"**用户输入**: `{user_input}`\n"
        if selected_node_ids:
            ai_response_text += f"**选中节点**: `{', '.join(selected_node_ids)}`\n\n"
        ai_response_text += "根据您的请求，我建议执行以下操作：[这里是AI生成的具体建议...]"
        # --- 模拟回复结束 ---

        # 4. 返回与前端期望格式一致的JSON
        return jsonify({'response': ai_response_text})

    except Exception as e:
        logging.error(f"AI分析时发生严重错误: {str(e)}", exc_info=True)
        return jsonify({'error': f'AI分析失败，服务器内部错误: {str(e)}'}), 500

if __name__ == '__main__':  
    app.run(debug=True)
