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
# 全新“加载”逻辑: 快捷指令格式 -> 您的内部格式 (支持控制流) - 最终调试版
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
    将快捷指令格式转换为内部工作流格式，并保存所有必要参数以实现完美往返。
    """
    actions = shortcut_data.get("WFWorkflowActions", [])
    nodes = {"node_1": {"name": "开始", "type": "start"}}
    uuid_to_node_id = {}
    action_index_to_node_id = {}
    group_id_context = {}
    seen_action_keys = set()
    node_id_counter = 2
    output_uuid_to_var = {}  # 映射 OutputUUID 到 output_var

    # --- 第一遍：创建节点，并记录所有控制流信息 ---
    for i, action in enumerate(actions):
        params = action.get("WFWorkflowActionParameters", {})
        mode = params.get("WFControlFlowMode")
        group_id = params.get("GroupingIdentifier")

        # 记录控制流的 Else 和 End 索引及参数，然后跳过
        if group_id and mode in [1, 2]:
            if group_id in group_id_context:
                if mode == 1:
                    group_id_context[group_id]['else_index'] = i
                if mode == 2:
                    group_id_context[group_id]['end_index'] = i
                    group_id_context[group_id]['end_params'] = params
            continue

        # 去重逻辑
        if _is_duplicate_action(action, seen_action_keys, i, actions):
            continue

        # 创建节点
        action_id = action.get("WFWorkflowActionIdentifier", "unknown")
        node_id = f"node_{node_id_counter}"
        action_index_to_node_id[i] = node_id
        node_id_counter += 1
        node_type = 'task'
        if action_id == "is.workflow.actions.conditional":
            node_type = 'condition'
        elif action_id.startswith("is.workflow.actions.repeat"):
            node_type = 'loop'

        # 处理 output_var
        output_var = params.get("CustomOutputName", f"{node_id}_output")
        nodes[node_id] = {
            "type": node_type,
            "name": params.get("WFComment", action_id.split('.')[-1]),
            "tool": {
                "name": action_id,
                "output_var": output_var,
                "params": params.copy()
            }
        }
        if params.get("UUID"):
            uuid_to_node_id[params.get("UUID")] = node_id
            output_uuid_to_var[params.get("UUID")] = output_var
        if group_id and mode == 0:
            group_id_context[group_id] = {'start_node_id': node_id, 'start_index': i}

        # 处理输入引用（WFInput 或 WFURL）
        for key in ["WFInput", "WFURL"]:
            if key in params:
                value = params[key].get("Value", {})
                output_uuid = value.get("OutputUUID")
                if output_uuid and output_uuid in uuid_to_node_id:
                    ref_node_id = uuid_to_node_id[output_uuid]
                    ref_output_var = output_uuid_to_var.get(output_uuid, f"{ref_node_id}_output")
                    nodes[node_id]["tool"]["params"][key] = ref_output_var

    # 将保存的结束块参数附加到对应的开始节点上
    for gid, context in group_id_context.items():
        if 'end_params' in context and 'start_node_id' in context:
            start_node_id = context['start_node_id']
            if start_node_id in nodes:
                nodes[start_node_id]['end_params'] = context['end_params']
                # 传递 output_var 到 end_params
                if 'CustomOutputName' in context['end_params']:
                    nodes[start_node_id]['tool']['output_var'] = context['end_params']['CustomOutputName']

    # --- 第二遍和第三遍：链接节点 ---
    for i, action in enumerate(actions):
        if i not in action_index_to_node_id:
            continue
        current_node_id = action_index_to_node_id[i]
        node = nodes[current_node_id]
        successor_index = i + 1
        while successor_index < len(actions) and successor_index not in action_index_to_node_id:
            successor_index += 1
        successor_node_id = action_index_to_node_id.get(successor_index)
        if node['type'] == 'task':
            node['next'] = successor_node_id
        elif node['type'] == 'condition':
            context = group_id_context.get(node['tool']['params']['GroupingIdentifier'], {})
            else_index = context.get('else_index', context.get('end_index', len(actions)))
            if successor_node_id and successor_index < else_index:
                node['true_branch'] = successor_node_id
            if 'else_index' in context:
                false_branch_start_index = context['else_index'] + 1
                while false_branch_start_index < len(actions) and false_branch_start_index not in action_index_to_node_id:
                    false_branch_start_index += 1
                if false_branch_start_index in action_index_to_node_id:
                    node['false_branch'] = action_index_to_node_id[false_branch_start_index]
        elif node['type'] == 'loop':
            context = group_id_context.get(node['tool']['params']['GroupingIdentifier'], {})
            end_index = context.get('end_index', len(actions))
            if successor_node_id and successor_index < end_index:
                node['next_in_loop'] = successor_node_id

    first_node_index = 0
    while first_node_index < len(actions) and first_node_index not in action_index_to_node_id:
        first_node_index += 1
    if first_node_index in action_index_to_node_id:
        nodes['node_1']['next'] = action_index_to_node_id[first_node_index]
    for gid, context in group_id_context.items():
        start_node_id = context['start_node_id']
        start_node = nodes[start_node_id]
        end_index = context.get('end_index', len(actions))
        join_point_index = end_index + 1
        while join_point_index < len(actions) and join_point_index not in action_index_to_node_id:
            join_point_index += 1
        join_point_node_id = action_index_to_node_id.get(join_point_index)
        if start_node['type'] == 'condition':
            else_index = context.get('else_index', end_index)
            true_leaf_index = else_index - 1
            while true_leaf_index > context['start_index'] and true_leaf_index not in action_index_to_node_id:
                true_leaf_index -= 1
            if true_leaf_index in action_index_to_node_id:
                nodes[action_index_to_node_id[true_leaf_index]]['next'] = join_point_node_id
            if 'else_index' in context:
                false_leaf_index = end_index - 1
                while false_leaf_index > context['else_index'] and false_leaf_index not in action_index_to_node_id:
                    false_leaf_index -= 1
                if false_leaf_index in action_index_to_node_id:
                    nodes[action_index_to_node_id[false_leaf_index]]['next'] = join_point_node_id
            elif 'true_branch' in start_node and not start_node.get('false_branch'):
                true_leaf_index = else_index - 1
                while true_leaf_index > context['start_index'] and true_leaf_index not in action_index_to_node_id:
                    true_leaf_index -= 1
                if true_leaf_index in action_index_to_node_id:
                    nodes[action_index_to_node_id[true_leaf_index]]['next'] = join_point_node_id
                else:
                    start_node['next'] = join_point_node_id
        if start_node['type'] == 'loop':
            last_in_loop_index = end_index - 1
            while last_in_loop_index > context['start_index'] and last_in_loop_index not in action_index_to_node_id:
                last_in_loop_index -= 1
            if last_in_loop_index in action_index_to_node_id:
                nodes[action_index_to_node_id[last_in_loop_index]]['back'] = start_node_id
            start_node['next_after_loop'] = join_point_node_id

    workflow = {
        "metadata": {"name": os.path.splitext(os.path.basename(filename))[0]},
        "nodes": nodes,
        "variables": {}
    }
    return workflow


# ==============================================================================
# 唯一需要修改的部分：全新“保存”逻辑 - 确保此版本是您正在使用的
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

def _build_actions_recursive(current_node_id, nodes, node_id_to_uuid, output_var_to_uuid, visited, stop_at_node_id=None):
    if not current_node_id or current_node_id == stop_at_node_id or current_node_id in visited:
        return []
    visited.add(current_node_id)
    node = nodes.get(current_node_id, {})
    node_type = node.get('type')
    actions = []

    if node_type == 'start':
        return _build_actions_recursive(node.get('next'), nodes, node_id_to_uuid, output_var_to_uuid, visited)

    if node_type == 'task':
        params = node.get('tool', {}).get('params', {}).copy()
        output_var = node.get('tool', {}).get('output_var', f"{current_node_id}_output")
        params['UUID'] = node_id_to_uuid.get(current_node_id, str(uuid.uuid4()).upper())
        if output_var != f"{current_node_id}_output":
            params['CustomOutputName'] = output_var
        # 将输入的 output_var 转换为 UUID
        for key in ['WFInput', 'WFURL']:
            if key in params and isinstance(params[key], str):
                input_var = params[key]
                input_uuid = output_var_to_uuid.get(input_var)
                if input_uuid:
                    params[key] = create_shortcut_reference(input_uuid, input_var)
                else:
                    params[key] = {"Value": {"string": input_var}, "WFSerializationType": "WFTextTokenString"}
        actions.append({
            "WFWorkflowActionIdentifier": node.get('tool', {}).get('name'),
            "WFWorkflowActionParameters": params
        })
        actions.extend(_build_actions_recursive(node.get('next'), nodes, node_id_to_uuid, output_var_to_uuid, visited, stop_at_node_id))
        return actions

    if node_type in ['condition', 'loop', 'count_loop']:
        group_id = str(uuid.uuid4()).upper()
        action_name = {'condition': 'is.workflow.actions.conditional', 'loop': 'is.workflow.actions.repeat.each', 'count_loop': 'is.workflow.actions.repeat.count'}[node_type]
        start_params = node.get('tool', {}).get('params', {}).copy()
        output_var = node.get('tool', {}).get('output_var', f"{current_node_id}_output")
        start_params.update({'GroupingIdentifier': group_id, 'WFControlFlowMode': 0, 'UUID': node_id_to_uuid.get(current_node_id)})
        if output_var != f"{current_node_id}_output":
            start_params['CustomOutputName'] = output_var
        actions.append({"WFWorkflowActionIdentifier": action_name, "WFWorkflowActionParameters": start_params})
        join_point_id = None
        if node_type == 'condition':
            true_leaf_id = _find_branch_leaf(node.get('true_branch'), nodes) if node.get('true_branch') else None
            false_leaf_id = _find_branch_leaf(node.get('false_branch'), nodes) if node.get('false_branch') else None
            true_join_id = nodes.get(true_leaf_id, {}).get('next') if true_leaf_id else None
            false_join_id = nodes.get(false_leaf_id, {}).get('next') if false_leaf_id else None
            join_point_id = true_join_id if true_join_id == false_join_id else (true_join_id or false_join_id)
            if node.get('true_branch'):
                actions.extend(_build_actions_recursive(node.get('true_branch'), nodes, node_id_to_uuid, output_var_to_uuid, visited, stop_at_node_id=join_point_id))
            if node.get('false_branch'):
                actions.append({"WFWorkflowActionIdentifier": action_name, "WFWorkflowActionParameters": {"GroupingIdentifier": group_id, "WFControlFlowMode": 1}})
                actions.extend(_build_actions_recursive(node.get('false_branch'), nodes, node_id_to_uuid, output_var_to_uuid, visited, stop_at_node_id=join_point_id))
        elif node_type in ['loop', 'count_loop']:
            join_point_id = node.get('next_after_loop')
            actions.extend(_build_actions_recursive(node.get('next_in_loop'), nodes, node_id_to_uuid, output_var_to_uuid, visited, stop_at_node_id=join_point_id))
        end_params = {"GroupingIdentifier": group_id, "WFControlFlowMode": 2}
        original_end_params = node.get('end_params', {})
        if 'CustomOutputName' in original_end_params:
            end_params['CustomOutputName'] = original_end_params['CustomOutputName']
        if 'UUID' in original_end_params:
            end_params['UUID'] = original_end_params['UUID']
        actions.append({"WFWorkflowActionIdentifier": action_name, "WFWorkflowActionParameters": end_params})
        actions.extend(_build_actions_recursive(join_point_id, nodes, node_id_to_uuid, output_var_to_uuid, visited))
        return actions
    return []

def convert_workflow_to_shortcut(workflow_data):
    nodes = workflow_data.get('nodes', {})
    if not nodes:
        return {}
    # Pre-calculate parent nodes for graph traversal logic
    for nid, n in nodes.items():
        n['parents'] = []
    for nid, n in nodes.items():
        for child_prop in ['next', 'true_branch', 'false_branch', 'next_in_loop', 'next_after_loop']:
            child_id = n.get(child_prop)
            if child_id and nodes.get(child_id):
                if nid not in nodes[child_id].get('parents', []):
                    nodes[child_id]['parents'].append(nid)
    node_id_to_uuid = {}
    output_var_to_uuid = {}
    for nid, n in nodes.items():
        if n.get('type') not in ['start', 'end']:
            action_uuid = n.get('tool', {}).get('params', {}).get('UUID') or str(uuid.uuid4()).upper()
            node_id_to_uuid[nid] = action_uuid
            output_var = n.get('tool', {}).get('output_var', f"{nid}_output")
            output_var_to_uuid[output_var] = action_uuid
    start_node_id = 'node_1'
    visited_nodes = set()
    final_actions = _build_actions_recursive(start_node_id, nodes, node_id_to_uuid, output_var_to_uuid, visited_nodes)
    all_node_ids = set(n for n in nodes if nodes[n].get('type') not in ['start', 'end'])
    unvisited_ids = all_node_ids - visited_nodes
    if unvisited_ids:
        print(f"警告：发现未连接的节点: {unvisited_ids}。将它们附加到末尾。")
        for node_id in sorted(list(unvisited_ids)):
            if node_id not in visited_nodes:
                final_actions.extend(_build_actions_recursive(node_id, nodes, node_id_to_uuid, output_var_to_uuid, visited_nodes))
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
        
        # **核心修正：在这里记录原始格式**
        if 'WFWorkflowActions' in workflow_data and 'nodes' not in workflow_data:
            print(f"检测到标准输入格式 ('shortcut')，正在为 '{filename}' 进行转换...")
            WORKFLOW_ORIGINAL_FORMATS[filename] = 'shortcut'  # <--- 加上这一行
            workflow_data = convert_shortcut_to_workflow(workflow_data, filename)
        else:
            print(f"检测到系统处理格式 ('system')，直接加载 '{filename}'。")
            WORKFLOW_ORIGINAL_FORMATS[filename] = 'system'    # <--- 加上这一行
            
        workflow_data = convert_values_to_string(workflow_data)
        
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
        # 获取客户端发送的JSON数据
        data = request.json
        user_input = data.get('input')  # 用户输入的文本
        node_data = data.get('node_data')  # 入口节点数据
        workflow_data = data.get('workflow_data')  # 工作流数据
        
        # 构造提示词
        prompt = {
            "instruction": """
            请根据用户输入和提供的上下文数据，完成以下任务之一：
            1. 如果用户输入涉及特定节点（例如“这个节点的作用是什么？”），分析节点数据（node_data），提供节点的详细解释，包括其 ID、名称、类型、描述、参数和功能。
            2. 如果用户输入涉及整个工作流（例如“工作流如何处理错误？”），分析工作流数据（workflow_data），描述节点之间的关系、流程结构或回答特定问题。
            3. 如果用户输入不明确，基于节点数据和工作流数据提供相关背景信息，并尝试回答。
            返回清晰、结构化的 Markdown 格式响应，包含标题（例如“### 节点分析”或“### 工作流分析”）和必要信息。确保回答简洁、准确，使用中文。
            """,
                        "input": f"""
            ### 入口节点数据
            ```json
            {json.dumps(node_data, ensure_ascii=False)}
            ```

            ### 工作流数据
            ```json
            {json.dumps(workflow_data, ensure_ascii=False)}
            ```

            ### 用户输入
            {user_input}
            """
        }
        prompt_str = json.dumps(prompt, ensure_ascii=False)  # 转换为JSON字符串
        
        # 调用大语言模型API
        response = client.chat.completions.create(
            model=LLM_MODEL,
            messages=[
                {"role": "user", "content": prompt_str},
                {"role": "assistant", "content": ""}
            ],
            temperature=TEMPERATURE,
        )
        
        # 清洗返回结果
        analysis = response.choices[0].message.content.strip()
        analysis = analysis.replace('```json\n', '').replace('\n```', '').strip('"').strip('“').strip('”').rstrip('。')
        
        # 如果API返回空结果，使用模拟响应
        if not analysis:
            analysis = f"""
                ### 模拟响应
                **用户输入**: {user_input}
                **入口节点**: {json.dumps(node_data, ensure_ascii=False)}
                **提示**: 请检查输入或稍后重试。
                """
        
        # 返回JSON格式的分析结果
        return jsonify({'analysis': analysis})
    except Exception as e:
        # 记录详细错误日志并返回用户友好错误信息
        print(f"AI分析错误: {str(e)}")
        return jsonify({'error': 'AI分析失败，请稍后重试'}), 500

if __name__ == '__main__':  
    app.run(debug=True)
