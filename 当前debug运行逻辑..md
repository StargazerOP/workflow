# 当前 Debug 运行逻辑

本文档记录当前 Mock Execution Debug 的后端运行链路、三种运行方式，以及 `shortcuts2python` 如何接入中间代码面板并保持“一节点一代码块”的前端交互。

## 1. 总体链路

Debug Console 现在不是纯前端 mock。点击运行按钮后，前端会优先请求后端：

```text
Debug Console 按钮
-> POST /api/debug/run
-> shortcut_runtime/execution.py
-> shortcut_runtime/action_registry.py
-> shortcut_runtime/shortcuts2func/*
```

后端返回：

```text
trace: 每个节点的运行状态、输入、输出、变量表、phone state change、错误信息
code_lines: 由 shortcuts2python 生成并带 node_id / output_var 映射的 Python 代码行
final_output: 本次运行范围内最后一个有效输出
phone_state_changes: 本次运行产生的手机状态变化列表
```

前端如果请求后端失败，会回退到 `debug_panel.js` 里的旧前端 mock，避免 Debug Console 空白。点击节点只会选中、高亮和滚动到对应代码块；只有点击右上角运行按钮才会触发执行。

## 2. 三种运行方式

### Run Node

只运行当前选中的节点。

执行范围：

```text
{selected_node_id}
```

如果当前节点不依赖前序输出，就直接调用对应 action handler。

例如：

```text
is.workflow.actions.notification
-> shortcut_runtime/shortcuts2func/is_workflow_actions_notification.py
```

如果当前节点依赖前序 `ActionOutput` 或 `Variable`，采用方式 B：

```text
不让用户手动填写前序输出
直接报错并提示使用 Run To Here
```

这样可以避免用户在单节点运行里填一堆难以理解的中间变量。

### Run To Here

从开始节点一路运行到当前选中的节点。

执行范围：

```text
start -> selected_node_id
```

每执行完一个节点，runtime 会保存它的输出：

```text
outputs_by_uuid
outputs_by_name
variables
```

后续节点如果引用前序 `ActionOutput`，会从这些表里自动取值。`WFTextTokenString` / `attachmentsByRange` 这类 Shortcuts 魔法文本也会被还原成前序输出或拼接文本。

例如：

```text
节点 2: Text -> 输出 "hello"
节点 3: Notification -> 引用节点 2 输出
```

`Run To Here` 会把 `"hello"` 传给 notification handler，并返回类似：

```text
[phone action] Show a local notification with body 'hello', with sound.
```

### Run All

从开始节点运行完整个 workflow。

执行范围：

```text
all executable nodes
```

它会返回完整 trace、最终输出和所有 phone state changes。如果遇到未覆盖的 action handler，会标记为 `warning`，使用 fallback mock output 继续执行，避免整条链路因为一个未适配 action 中断。

## 3. shortcuts2func 的作用

`shortcuts2func` 是节点级运行层。

它负责：

```text
单个 Shortcut action
-> Python handler
-> output + phone_state
```

当前三种运行方式真正执行节点时，调用的是这一层。

已经接入的关键路径：

```text
execution.py
-> run_action_handler(action_identifier, params)
-> shortcuts2func/<action handler>.py
```

如果 handler 存在，就真实调用 handler；如果 handler 不存在，就返回 fallback mock output，并把节点状态标为 `warning`。

## 4. shortcuts2python 的作用

`shortcuts2python` 是完整 Shortcut 到 Python-like 代码的转换层。

它负责：

```text
Shortcut action list
-> 控制流解析
-> 变量名生成
-> Python-like code
```

当前已经接入 Debug Console 中间代码面板。也就是说，中间代码区优先展示的已经不是前端手写拼出来的伪代码，而是后端通过 `shortcuts2python.convert_shortcut()` 生成的代码。

## 5. 一节点一代码块如何实现

`shortcuts2python` 原本只返回一整段代码字符串，不直接返回 source map。

为了保持当前前端逻辑：

```text
点击节点 -> 中间代码高亮
点击节点 -> 自动滚动到对应代码块
运行状态 -> 节点和代码块同步
```

现在采用 marker/source map 方案。

后端在调用 `shortcuts2python` 前，会在每个真实 action 前插入一个临时 comment action：

```text
__WORKFLOW_UI_NODE__:node_2
```

`shortcuts2python` 会把它转换为 Python 注释：

```python
# __WORKFLOW_UI_NODE__:node_2
```

后端再解析生成后的代码：

```text
遇到 marker -> 记录当前 node_id
marker 后面的代码行 -> 归属于这个 node_id
下一个 marker 出现前 -> 都属于当前节点
最后移除 marker 行
```

最终返回给前端的是：

```json
[
  {"text": "import datetime", "node_id": null},
  {"text": "", "node_id": null},
  {"text": "text = 'hello'", "node_id": "node_2"},
  {
    "text": "notification = is_workflow_actions_notification(WFNotificationActionBody=text, WFInput=text)",
    "node_id": "node_3"
  }
]
```

前端会把 `node_id` 转成内部的 `nodeId`，继续复用原来的代码高亮、滚动定位和节点联动逻辑。

## 6. 当前边界

当前已经完成：

```text
三种运行模式 -> 后端 mock runtime
shortcuts2func -> 节点级 handler 执行
shortcuts2python -> 中间代码面板真实代码生成
source map -> 一节点一代码块联动
output_var -> 代码展示与执行 trace 变量名对齐
Run Error -> 执行结果顶部展示错误原因和修正建议
ExtensionInput -> 前端推断输入类型并通过 user_inputs 传给后端
```

当前仍未完成 / 仍需增强：

```text
Grounding 运行前检查
复杂控制流下更精细的分支 trace
将原始 Shortcut JSON 全量保留并作为 shortcuts2python 的首选输入
把 prompt 式输入升级为真正的类型化输入面板（URL、文件、JSON、列表等控件）
```

下一步最自然的是把 Grounding 的控制流/引用检查结果合并到节点 error/warning 里，并将当前 prompt 式 Shortcut 输入升级为可复用的输入面板。
