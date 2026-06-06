# Shortcut Runtime Assets

This package contains the reusable parts migrated from the temporary
`PrepStation/` folder. It is intentionally smaller than the original folder:
runtime code was copied, while experiment outputs, `runs/`, and `__pycache__`
were left behind.

## What Was Moved

- `shortcuts2func/`: action-level Python handlers. These are single Shortcut
  action implementations. Most return `(output, phone_state)`, which fits the
  Debug Console split between `data_return` and `phone_state_change`.
- `shortcuts2python/`: workflow-level compiler. This parses a full Shortcut
  action list, reconstructs control-flow structure, assigns variables, and emits
  Python-like code.
- `grounding/`: conservative control-flow and data-flow repair utilities.
- `metadata/action_127.json`: local schema used by the compiler and grounding.
- `action_registry.py`: adapter for mock execution. It loads an action handler
  by Shortcut action identifier, drops Shortcuts bookkeeping parameters such as
  `UUID`, maps simple `WFInput` aliases, and normalizes the result.

## How To Think About The Layers

`shortcuts2func` is action mapping:

```text
Action JSON -> Python handler / mock output
```

`shortcuts2python` is workflow compilation:

```text
Shortcut JSON -> ordered control-flow tree -> Python code
```

Both are needed. If generated code has an end/control node before a normal node,
the likely issue is workflow-level ordering or control-flow reconstruction, not
the single-action mapping itself.

## Current Adaptation Notes

The original PrepStation code expected an external `Ingredients/` directory and
some pickle metadata. In this project, the compiler reads
`shortcut_runtime/metadata/action_127.json`. Missing pickle metadata is derived
conservatively from `action_127.json` so imports work without external files.

Debug execution currently supports three modes through `execution.py`:

- `node`: run only the selected node. If it depends on a previous `ActionOutput`
  or variable, the runtime reports an error and suggests `Run To Here`.
- `to-current`: run from the start node to the selected node and pass previous
  outputs through `outputs_by_uuid`, `outputs_by_name`, and `variables`.
- `all`: run the complete workflow trace. Unsupported handlers return fallback
  mock output and mark the node as `warning`.

The runtime also resolves common Shortcuts text-token structures such as
`WFTextTokenString` / `attachmentsByRange`, and accepts `user_inputs` for
`ExtensionInput` so frontend debug runs can provide mock Shortcut input.

