(function () {
    const state = {
        enabled: false,
        maximized: false,
        actionsCollapsed: false,
        traceCollapsed: true,
        selectedNodeId: null,
        runMode: 'all',
        running: false,
        hasRun: false,
        backendError: null,
        trace: [],
        codeLines: [],
        backendCodeLines: [],
        nodeOutputVars: new Map(),
        nodeOrder: [],
        revealTimer: null,
        requestToken: 0,
        codeRequestToken: 0,
        shortcutInputValue: ''
    };

    function getNodes() {
        if (!window.workflowData || !window.workflowData.nodes) return {};
        return window.workflowData.nodes;
    }

    function getNodeId(node, fallbackId) {
        return node.id || fallbackId;
    }

    function getOrderedNodes() {
        const nodes = getNodes();
        const visited = new Set();
        const ordered = [];

        const startEntry = Object.entries(nodes).find(([, node]) => node.type === 'start');

        function visit(id) {
            if (!id || visited.has(id) || !nodes[id]) return;
            visited.add(id);
            const node = nodes[id];
            ordered.push({ id, node });

            ['next', 'true_branch', 'false_branch', 'next_in_loop', 'next_after_loop', 'back'].forEach(key => {
                if (node[key]) visit(node[key]);
            });
        }

        if (startEntry) visit(startEntry[0]);

        Object.entries(nodes)
            .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
            .forEach(([id]) => visit(id));

        return ordered;
    }

    function compactValue(value) {
        if (value === undefined) return null;
        if (value === null) return null;
        if (typeof value === 'string') return value.length > 80 ? `${value.slice(0, 80)}...` : value;
        if (typeof value === 'number' || typeof value === 'boolean') return value;
        if (Array.isArray(value)) return value.slice(0, 4).map(compactValue);
        if (typeof value === 'object') {
            const result = {};
            Object.entries(value).slice(0, 6).forEach(([key, item]) => {
                result[key] = compactValue(item);
            });
            return result;
        }
        return String(value);
    }

    function findReferences(value, refs = []) {
        if (!value || typeof value !== 'object') return refs;
        if (value.Value && value.Value.Type === 'ActionOutput') {
            refs.push({
                type: 'ActionOutput',
                outputName: value.Value.OutputName || value.Value.OutputUUID || 'previous_output'
            });
        }
        if (value.Type === 'Variable' || value.VariableName) {
            refs.push({
                type: 'Variable',
                outputName: value.VariableName || value.OutputName || 'variable'
            });
        }
        Object.values(value).forEach(item => findReferences(item, refs));
        return refs;
    }

    function getExecutionIds(mode = state.runMode) {
        if (!state.nodeOrder.length) return new Set();
        if (mode === 'all') return new Set(state.nodeOrder.map(item => item.id));
        if (!state.selectedNodeId) return new Set();
        if (mode === 'node') return new Set([state.selectedNodeId]);

        const targetIndex = state.nodeOrder.findIndex(item => item.id === state.selectedNodeId);
        if (targetIndex < 0) return new Set();
        return new Set(state.nodeOrder.slice(0, targetIndex + 1).map(item => item.id));
    }

    function buildTrace() {
        const variables = {};
        const executionIds = getExecutionIds();
        return state.nodeOrder.map(({ id, node }, index) => {
            const params = node.tool && node.tool.params ? node.tool.params : {};
            const references = findReferences(params);
            const actionName = node.tool ? node.tool.name : node.type;
            const unsupported = node.type === 'task' && !node.tool;
            const hasMissingReference = references.some(ref => ref.outputName === 'previous_output');
            const shouldExecute = executionIds.has(id);
            const status = shouldExecute
                ? (unsupported || hasMissingReference ? 'error' : 'success')
                : 'skipped';
            const outputName = getNodeOutputVar(node, id)
                || (node.tool && node.tool.params && node.tool.params.UUID ? `output_${index + 1}` : null);

            if (shouldExecute && outputName && status === 'success') {
                variables[outputName] = `<${node.name || actionName} result>`;
            }

            const isPhoneStateChange = /notification|alert|message|home|set|open|call|email|save|delete/i.test(actionName || '');

            return {
                node_id: id,
                index: index + 1,
                name: node.name || id,
                action: actionName,
                status,
                input: {
                    params: compactValue(params),
                    references
                },
                output: status === 'success'
                    ? {
                        kind: isPhoneStateChange ? 'phone_state_change' : 'data_return',
                        value: isPhoneStateChange
                            ? `${node.name || actionName} updates device/application state`
                            : `${node.name || actionName} returns mock data`
                    }
                    : null,
                output_var: outputName,
                variables: { ...variables },
                state_change: isPhoneStateChange && status === 'success'
                    ? { target: actionName, effect: 'mock state updated' }
                    : {},
                error: status === 'error'
                    ? {
                        reason: unsupported ? '未覆盖动作：缺少 tool 定义' : '变量引用不完整：无法定位 ActionOutput',
                        suggestion: unsupported ? '补充动作适配器或提供 mock handler' : '检查引用节点输出名称和 UUID'
                    }
                    : null
            };
        });
    }

    async function requestBackendTrace(mode, userInputs = {}) {
        const response = await fetch('/api/debug/run', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                workflow: window.workflowData || {},
                selected_node_id: state.selectedNodeId,
                mode,
                user_inputs: userInputs
            })
        });
        const payload = await response.json();
        if (!response.ok) {
            throw new Error(payload.error || `Debug runtime returned ${response.status}`);
        }
        return {
            trace: Array.isArray(payload.trace) ? payload.trace : [],
            codeLines: Array.isArray(payload.code_lines)
                ? decorateCodeLines(expandCodeLines(payload.code_lines.map(line => ({
                    text: line.text || '',
                    nodeId: line.node_id || line.nodeId || null,
                    outputVar: line.output_var || line.outputVar || null
                }))))
                : []
        };
    }

    async function requestBackendCode() {
        const response = await fetch('/api/debug/code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                workflow: window.workflowData || {}
            })
        });
        const payload = await response.json();
        if (!response.ok) {
            throw new Error(payload.error || `Debug code renderer returned ${response.status}`);
        }
        return Array.isArray(payload.code_lines)
            ? decorateCodeLines(expandCodeLines(payload.code_lines.map(line => ({
                text: line.text || '',
                nodeId: line.node_id || line.nodeId || null,
                outputVar: line.output_var || line.outputVar || null
            }))))
            : [];
    }

    function decorateCodeLines(lines) {
        const seen = new Set();
        const nodeIndex = new Map(state.nodeOrder.map((item, index) => [item.id, { index, node: item.node }]));
        const nodeOutputVars = new Map();
        lines.forEach(line => {
            if (line.nodeId && line.outputVar && !nodeOutputVars.has(line.nodeId)) {
                nodeOutputVars.set(line.nodeId, line.outputVar);
            }
        });
        const decorated = [];
        lines.forEach(line => {
            if (line.nodeId && !seen.has(line.nodeId)) {
                const entry = nodeIndex.get(line.nodeId);
                const nodeName = entry && entry.node ? (entry.node.name || line.nodeId) : line.nodeId;
                const indexText = entry ? `${entry.index + 1}. ` : '';
                const outputVar = nodeOutputVars.get(line.nodeId) || getNodeOutputVar(entry && entry.node, line.nodeId);
                const outputText = outputVar ? ` -> ${outputVar}` : '';
                if (decorated.length && decorated[decorated.length - 1].text !== '') {
                    decorated.push({ text: '', nodeId: null });
                }
                decorated.push({
                    text: `# ${indexText}${nodeName}${outputText}`,
                    nodeId: line.nodeId,
                    outputVar,
                    blockHeader: true
                });
                seen.add(line.nodeId);
            }
            decorated.push(line);
        });
        return decorated;
    }

    function getNodeOutputVar(node, nodeId = null) {
        if (nodeId && state.nodeOutputVars.has(nodeId)) return state.nodeOutputVars.get(nodeId);
        if (!node || !node.tool) return null;
        return node.tool.output_var || node.tool.params?.CustomOutputName || node.tool.params?.WFOutputName || null;
    }

    function rememberNodeOutputVars(lines) {
        lines.forEach(line => {
            if (line.nodeId && line.outputVar) {
                state.nodeOutputVars.set(line.nodeId, line.outputVar);
            }
        });
    }

    function expandCodeLines(lines) {
        const expanded = [];
        lines.forEach(line => {
            const text = line.text || '';
            const openParen = text.indexOf('(');
            const closeParen = text.lastIndexOf(')');
            const shouldSplit = text.length > 96 && openParen > 0 && closeParen > openParen;
            if (!shouldSplit) {
                expanded.push(line);
                return;
            }

            const prefix = text.slice(0, openParen + 1);
            const body = text.slice(openParen + 1, closeParen);
            const suffix = text.slice(closeParen);
            const parts = splitTopLevelArguments(body);
            if (parts.length < 2) {
                expanded.push(line);
                return;
            }

            expanded.push({ ...line, text: prefix });
            parts.forEach((part, index) => {
                const wrappedParts = wrapLongArgument(part.trim());
                const comma = index === parts.length - 1 ? '' : ',';
                expanded.push({
                    ...line,
                    text: `    ${wrappedParts.length === 1 ? `${wrappedParts[0]}${comma}` : wrappedParts[0]}`,
                    nodeId: line.nodeId,
                    continuation: true
                });
                wrappedParts.slice(1).forEach((wrappedPart, wrappedIndex) => {
                    const isLastWrappedPart = wrappedIndex === wrappedParts.length - 2;
                    expanded.push({
                        ...line,
                        text: `        ${wrappedPart}${isLastWrappedPart ? comma : ''}`,
                        nodeId: line.nodeId,
                        continuation: true,
                        softWrap: true
                    });
                });
            });
            expanded.push({ ...line, text: suffix, nodeId: line.nodeId, continuation: true });
        });
        return expanded;
    }

    function wrapLongArgument(text, maxLength = 108) {
        if (text.length <= maxLength) return [text];
        const chunks = [];
        let rest = text;
        while (rest.length > maxLength) {
            const windowText = rest.slice(0, maxLength);
            const breakAt = Math.max(
                windowText.lastIndexOf('_'),
                windowText.lastIndexOf('.'),
                windowText.lastIndexOf(' ')
            );
            const index = breakAt > 32 ? breakAt + 1 : maxLength;
            chunks.push(rest.slice(0, index));
            rest = rest.slice(index);
        }
        if (rest) chunks.push(rest);
        return chunks;
    }

    function splitTopLevelArguments(text) {
        const parts = [];
        let start = 0;
        let depth = 0;
        let quote = null;
        let escaped = false;

        for (let i = 0; i < text.length; i += 1) {
            const char = text[i];
            if (quote) {
                if (escaped) escaped = false;
                else if (char === '\\') escaped = true;
                else if (char === quote) quote = null;
                continue;
            }
            if (char === '"' || char === "'") {
                quote = char;
                continue;
            }
            if (char === '(' || char === '[' || char === '{') depth += 1;
            else if (char === ')' || char === ']' || char === '}') depth = Math.max(0, depth - 1);
            else if (char === ',' && depth === 0) {
                parts.push(text.slice(start, i));
                start = i + 1;
            }
        }
        parts.push(text.slice(start));
        return parts.filter(part => part.trim());
    }

    function buildCodeLines() {
        const lines = [
            { text: 'def run_shortcut(context):', nodeId: null },
            { text: '    variables = {}', nodeId: null },
            { text: '    phone_state = {}', nodeId: null }
        ];

        state.nodeOrder.forEach(({ id, node }, index) => {
            const trace = state.trace.find(item => item.node_id === id);
            const actionName = node.tool ? node.tool.name : node.type;
            const safeName = (node.name || id).replace(/["\\]/g, '');
            const paramKeys = Object.keys(node.tool?.params || {}).filter(key => !key.startsWith('_'));
            const inputSummary = paramKeys.length
                ? `{${paramKeys.slice(0, 5).join(', ')}${paramKeys.length > 5 ? ', ...' : ''}}`
                : '{}';
            lines.push({ text: '', nodeId: null });
            lines.push({ text: `    # ${index + 1}. ${safeName}`, nodeId: id });
            lines.push({ text: `    step_${index + 1}_input = resolve_inputs(${inputSummary})`, nodeId: id });

            if (trace && trace.status === 'error') {
                lines.push({ text: `    raise MockExecutionError("${trace.error.reason}")`, nodeId: id });
            } else if (trace && trace.status === 'skipped') {
                lines.push({ text: `    # skipped by ${state.runMode} execution mode`, nodeId: id });
            } else if (trace && trace.output.kind === 'phone_state_change') {
                lines.push({ text: `    phone_state.update(run_action("${actionName}", step_${index + 1}_input))`, nodeId: id });
            } else {
                lines.push({ text: `    variables["step_${index + 1}"] = run_action("${actionName}", step_${index + 1}_input)`, nodeId: id });
            }
        });

        lines.push({ text: '', nodeId: null });
        lines.push({ text: '    return variables, phone_state', nodeId: null });
        return expandCodeLines(lines);
    }

    function renderNodeList() {
        const container = document.getElementById('debug-node-list');
        if (!container) return;

        if (!state.nodeOrder.length) {
            container.innerHTML = '<div class="debug-empty">暂无工作流节点。</div>';
            return;
        }

        container.innerHTML = state.nodeOrder.map(({ id, node }, index) => {
            const trace = state.trace.find(item => item.node_id === id);
            const statusClass = trace && trace.status === 'error' ? ' error' : (trace && trace.status === 'warning' ? ' warning' : '');
            const skippedClass = trace && trace.status === 'skipped' ? ' skipped' : '';
            const activeClass = state.selectedNodeId === id ? ' active' : '';
            const actionName = node.tool ? node.tool.name : node.type;
            return `
                <button class="debug-node-item${statusClass}${skippedClass}${activeClass}" data-node-id="${id}">
                    <span class="debug-node-name">${index + 1}. ${escapeHtml(node.name || id)}</span>
                    <span class="debug-node-meta">${escapeHtml(id)} / ${escapeHtml(actionName || 'unknown')} / ${trace ? trace.status : 'pending'}</span>
                </button>
            `;
        }).join('');

        container.querySelectorAll('.debug-node-item').forEach(item => {
            item.addEventListener('click', () => selectNode(item.dataset.nodeId));
        });
    }

    function renderCode() {
        const container = document.getElementById('debug-code-view');
        if (!container) return;
        container.innerHTML = state.codeLines.map((line, index) => {
            const active = line.nodeId && line.nodeId === state.selectedNodeId ? ' active' : '';
            const continuation = line.continuation ? ' continuation' : '';
            const softWrap = line.softWrap ? ' soft-wrap' : '';
            const blockHeader = line.blockHeader ? ' block-header' : '';
            const nodeAttr = line.nodeId ? ` data-node-id="${line.nodeId}"` : '';
            return `<span class="debug-code-line${active}${continuation}${softWrap}${blockHeader}${line.text ? '' : ' blank'}"${nodeAttr}><span class="debug-line-number">${index + 1}</span><span class="debug-line-text">${escapeHtml(line.text)}</span></span>`;
        }).join('');
    }

    function revealCodeForSelectedNode() {
        const container = document.getElementById('debug-code-view');
        if (!container || !state.selectedNodeId) return;

        requestAnimationFrame(() => {
            const escapedNodeId = window.CSS && CSS.escape
                ? CSS.escape(state.selectedNodeId)
                : String(state.selectedNodeId).replace(/"/g, '\\"');
            const targetLine = container.querySelector(`.debug-code-line[data-node-id="${escapedNodeId}"]`);
            if (!targetLine) return;

            const targetTop = targetLine.offsetTop;
            const targetHeight = targetLine.offsetHeight || 20;
            const nextScrollTop = Math.max(0, targetTop - (container.clientHeight / 2) + (targetHeight / 2));
            container.scrollTo({
                top: nextScrollTop,
                behavior: 'smooth'
            });

            targetLine.classList.add('revealed');
            if (state.revealTimer) clearTimeout(state.revealTimer);
            state.revealTimer = setTimeout(() => {
                targetLine.classList.remove('revealed');
            }, 900);
        });
    }

    function renderTrace() {
        const container = document.getElementById('debug-trace-view');
        if (!container) return;
        const trace = state.trace.find(item => item.node_id === state.selectedNodeId);
        if (!trace) {
            container.innerHTML = state.running
                ? '<div class="debug-empty">Running mock runtime...</div>'
                : '<div class="debug-empty">选择一个节点查看模拟输入、输出、变量和错误。</div>';
            return;
        }

        const errorBlock = trace.error ? `
            <div class="debug-trace-section debug-trace-error-card">
                <h4>Run Error</h4>
                ${trace.error.reason ? `<div class="debug-error-reason">${escapeHtml(trace.error.reason)}</div>` : ''}
                ${trace.error.suggestion ? `<div class="debug-error-suggestion">${escapeHtml(trace.error.suggestion)}</div>` : ''}
                <pre class="debug-json">${escapeHtml(JSON.stringify(trace.error, null, 2))}</pre>
            </div>
        ` : '';

        container.innerHTML = `
            ${state.backendError ? `<div class="debug-runtime-error">${escapeHtml(state.backendError)}</div>` : ''}
            <span class="debug-trace-status ${trace.status === 'error' ? 'error' : (trace.status === 'warning' ? 'warning' : '')}">${trace.status}</span>
            <span class="debug-trace-mode">${escapeHtml(getRunModeLabel())}</span>
            ${trace.output_var ? `<span class="debug-trace-mode">var ${escapeHtml(trace.output_var)}</span>` : ''}
            ${errorBlock}
            <div class="debug-trace-section">
                <h4>Input</h4>
                <pre class="debug-json">${escapeHtml(JSON.stringify(trace.input, null, 2))}</pre>
            </div>
            <div class="debug-trace-section">
                <h4>Output</h4>
                <pre class="debug-json">${escapeHtml(JSON.stringify(trace.output, null, 2))}</pre>
            </div>
            <div class="debug-trace-section">
                <h4>Variables</h4>
                <pre class="debug-json">${escapeHtml(JSON.stringify(trace.variables, null, 2))}</pre>
            </div>
            <div class="debug-trace-section">
                <h4>Phone State Change</h4>
                <pre class="debug-json">${escapeHtml(JSON.stringify(trace.state_change, null, 2))}</pre>
            </div>
        `;
    }

    function renderAll() {
        state.nodeOrder = getOrderedNodes();
        if (!state.selectedNodeId && state.nodeOrder.length) {
            state.selectedNodeId = state.nodeOrder[0].id;
        }
        if (!state.trace.length && state.hasRun && !state.running) {
            state.trace = buildTrace();
        }
        state.codeLines = state.backendCodeLines.length ? state.backendCodeLines : buildCodeLines();
        renderNodeList();
        renderCode();
        renderTrace();
        highlightCanvasNode();
        revealCodeForSelectedNode();
    }

    function selectNode(nodeId) {
        state.selectedNodeId = nodeId;
        renderNodeList();
        renderCode();
        renderTrace();
        highlightCanvasNode();
        revealCodeForSelectedNode();
    }

    async function refreshBackendCode() {
        if (!state.enabled) return;
        const requestToken = ++state.codeRequestToken;
        try {
            const codeLines = await requestBackendCode();
            if (requestToken !== state.codeRequestToken) return;
            state.backendCodeLines = codeLines;
            rememberNodeOutputVars(codeLines);
            renderAll();
        } catch (error) {
            if (requestToken !== state.codeRequestToken) return;
            state.backendError = `代码转换暂不可用，已回退到前端 mock：${error.message}`;
            state.backendCodeLines = [];
            renderAll();
        }
    }

    function getRunModeLabel() {
        if (state.runMode === 'node') return 'Run Node';
        if (state.runMode === 'to-current') return 'Run To Here';
        return 'Run All';
    }

    function containsExtensionInput(value) {
        if (!value || typeof value !== 'object') return false;
        if (Array.isArray(value)) return value.some(containsExtensionInput);
        if (value.Type === 'ExtensionInput') return true;
        if (value.Value && containsExtensionInput(value.Value)) return true;
        return Object.values(value).some(containsExtensionInput);
    }

    function needsShortcutInputForRun(mode) {
        const executionIds = getExecutionIds(mode);
        return state.nodeOrder.some(({ id, node }) => {
            if (!executionIds.has(id)) return false;
            return containsExtensionInput(node.tool?.params || {});
        });
    }

    function getExecutedNodes(mode) {
        const executionIds = getExecutionIds(mode);
        return state.nodeOrder.filter(({ id }) => executionIds.has(id));
    }

    function inferShortcutInputSpec(mode) {
        const executedNodes = getExecutedNodes(mode);
        const actionNames = executedNodes
            .filter(({ node }) => containsExtensionInput(node.tool?.params || {}))
            .map(({ node }) => node.tool?.name || node.type || '')
            .join(' ');
        const downstreamNames = executedNodes
            .map(({ node }) => node.tool?.name || node.type || '')
            .join(' ');
        const haystack = `${actionNames} ${downstreamNames}`.toLowerCase();

        const rules = [
            {
                test: /detect\.link|downloadurl|openurl|url/,
                type: 'URL / 含链接文本',
                example: 'https://example.com',
                help: '当前流程会检测或下载链接，请输入一个 URL，或一段包含 URL 的文本。'
            },
            {
                test: /detect\.images|selectphoto|photo|image|wallpaper|savetocameraroll/,
                type: '图片 / 图片路径',
                example: 'C:\\\\Users\\\\...\\\\Pictures\\\\sample.jpg',
                help: '当前流程会处理图片，请输入图片路径、图片 URL，或可代表图片的 mock 文本。'
            },
            {
                test: /file|documentpicker|folder/,
                type: '文件 / 文件路径',
                example: 'C:\\\\Users\\\\...\\\\Downloads\\\\sample.pdf',
                help: '当前流程会处理文件，请输入本地文件路径或文件 URL。'
            },
            {
                test: /dictionary|json/,
                type: '字典 / JSON',
                example: '{"title":"demo","count":3}',
                help: '当前流程会解析字典，请输入 JSON 对象或键值文本。'
            },
            {
                test: /choosefromlist|getitemfromlist|list|count/,
                type: '列表 / 多行文本',
                example: '["item 1","item 2","item 3"]',
                help: '当前流程会处理列表，请输入 JSON 数组，或用换行分隔多个项目。'
            },
            {
                test: /date|timebetween|calendar/,
                type: '日期 / 时间',
                example: '2026-06-06 10:30',
                help: '当前流程会处理日期，请输入日期或日期时间字符串。'
            },
            {
                test: /contact|phone|email|message/,
                type: '联系人 / 通讯信息',
                example: '{"name":"Alice","email":"alice@example.com"}',
                help: '当前流程会处理联系人或通讯信息，请输入姓名、邮箱、手机号，或 JSON 对象。'
            },
            {
                test: /location|maps|placemark|weather/,
                type: '位置 / 地址',
                example: 'Cupertino, CA',
                help: '当前流程会处理位置，请输入地址、地点名称，或经纬度。'
            }
        ];

        const matched = rules.find(rule => rule.test.test(haystack));
        return matched || {
            type: '文本',
            example: '用于模拟执行的输入文本',
            help: '当前流程需要外部 Shortcut 输入，请输入一段文本作为 mock 输入。'
        };
    }

    function collectUserInputsForRun(mode) {
        if (!needsShortcutInputForRun(mode)) return {};
        const spec = inferShortcutInputSpec(mode);
        const nextValue = window.prompt(
            [
                '当前运行范围需要 Shortcut 输入。',
                `推断输入类型：${spec.type}`,
                spec.help,
                `示例：${spec.example}`,
                '',
                '请输入用于模拟执行的输入内容：'
            ].join('\n'),
            state.shortcutInputValue || spec.example
        );
        if (nextValue === null) return null;
        state.shortcutInputValue = nextValue;
        return { shortcut_input: nextValue };
    }

    async function executeMode(mode) {
        if (!state.nodeOrder.length) {
            state.nodeOrder = getOrderedNodes();
        }
        if (!state.selectedNodeId && state.nodeOrder.length) {
            state.selectedNodeId = state.nodeOrder[0].id;
        }
        const userInputs = collectUserInputsForRun(mode);
        if (userInputs === null) return;
        state.runMode = mode;
        state.traceCollapsed = false;
        state.hasRun = true;
        state.running = true;
        state.backendError = null;
        state.trace = [];
        const requestToken = ++state.requestToken;
        applyLayoutState();
        renderAll();
        updateRunModeButtons();
        try {
            const result = await requestBackendTrace(mode, userInputs);
            if (requestToken !== state.requestToken) return;
            state.trace = result.trace;
            state.backendCodeLines = result.codeLines;
            rememberNodeOutputVars(result.codeLines);
        } catch (error) {
            if (requestToken !== state.requestToken) return;
            state.backendError = `后端 runtime 暂不可用，已回退到前端 mock：${error.message}`;
            state.trace = buildTrace();
            state.backendCodeLines = [];
        } finally {
            if (requestToken !== state.requestToken) return;
            state.running = false;
            renderAll();
            updateRunModeButtons();
        }
    }

    function updateRunModeButtons() {
        const buttonMap = {
            node: document.getElementById('debug-run-node-btn'),
            'to-current': document.getElementById('debug-run-slice-btn'),
            all: document.getElementById('debug-run-all-btn')
        };
        Object.entries(buttonMap).forEach(([mode, button]) => {
            if (button) button.classList.toggle('active', state.runMode === mode);
        });
    }

    function highlightCanvasNode() {
        if (!window.d3) return;
        d3.selectAll('.node')
            .classed('debug-active', d => state.enabled && d && d.id === state.selectedNodeId)
            .classed('debug-error', d => {
                if (!state.enabled || !d) return false;
                const trace = state.trace.find(item => item.node_id === d.id);
                return trace && trace.status === 'error';
            });
    }

    function toggleDebugPanel(force) {
        state.actionsCollapsed = document.body.classList.contains('actions-collapsed');
        state.enabled = typeof force === 'boolean' ? force : !state.enabled;
        document.body.classList.toggle('debug-mode', state.enabled);
        const panel = document.getElementById('debug-panel');
        const button = document.getElementById('debug-mode-btn');
        if (panel) panel.classList.toggle('hidden', !state.enabled);
        if (button) button.classList.toggle('active', state.enabled);
        applyLayoutState();
        if (state.enabled) {
            state.traceCollapsed = true;
            renderAll();
            refreshBackendCode();
        }
        else {
            state.maximized = false;
            applyLayoutState();
            highlightCanvasNode();
        }
        window.dispatchEvent(new Event('resize'));
    }

    function applyLayoutState() {
        document.body.classList.toggle('debug-maximized', state.enabled && state.maximized);
        document.body.classList.toggle('actions-collapsed', state.actionsCollapsed);
        document.body.classList.toggle('debug-trace-collapsed', state.enabled && state.traceCollapsed);

        const maximizeButton = document.getElementById('debug-maximize-btn');
        const actionsButton = document.getElementById('actions-toggle-btn');
        const traceToggleButton = document.getElementById('debug-trace-toggle-btn');
        if (maximizeButton) {
            maximizeButton.innerHTML = state.maximized
                ? '<i class="fas fa-window-minimize"></i>'
                : '<i class="fas fa-up-right-and-down-left-from-center"></i>';
            maximizeButton.title = state.maximized ? '最小化 Debug Console' : '放大 Debug Console';
            maximizeButton.setAttribute('aria-label', maximizeButton.title);
        }
        if (actionsButton) {
            actionsButton.innerHTML = state.actionsCollapsed
                ? '<i class="fas fa-chevron-right"></i>'
                : '<i class="fas fa-chevron-left"></i>';
            actionsButton.title = state.actionsCollapsed ? '显示 Actions' : '隐藏 Actions';
            actionsButton.setAttribute('aria-label', actionsButton.title);
            actionsButton.classList.toggle('active', state.actionsCollapsed);
        }
        if (traceToggleButton) {
            traceToggleButton.innerHTML = state.traceCollapsed
                ? '<i class="fas fa-window-restore"></i>'
                : '<i class="fas fa-window-minimize"></i>';
            traceToggleButton.title = state.traceCollapsed ? '展开执行结果' : '最小化执行结果';
            traceToggleButton.setAttribute('aria-label', traceToggleButton.title);
            traceToggleButton.classList.toggle('active', state.traceCollapsed);
        }
        updateRunModeButtons();
    }

    function toggleMaximized() {
        if (!state.enabled) return;
        state.maximized = !state.maximized;
        applyLayoutState();
    }

    function toggleActionsCollapsed() {
        state.actionsCollapsed = !state.actionsCollapsed;
        applyLayoutState();
        window.dispatchEvent(new Event('resize'));
    }

    function toggleTraceCollapsed() {
        state.traceCollapsed = !state.traceCollapsed;
        applyLayoutState();
        window.dispatchEvent(new Event('resize'));
        revealCodeForSelectedNode();
    }

    function initTraceResizeHandle() {
        const handle = document.getElementById('debug-trace-resizer');
        if (!handle) return;

        let startX = 0;
        let startWidth = 0;

        const onPointerMove = (event) => {
            const delta = startX - event.clientX;
            const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
            const minWidth = 280;
            const maxWidth = Math.max(minWidth, Math.round(viewportWidth * 0.56));
            const nextWidth = Math.min(maxWidth, Math.max(minWidth, startWidth + delta));
            document.documentElement.style.setProperty('--debug-trace-width', `${nextWidth}px`);
        };

        const onPointerUp = () => {
            document.body.classList.remove('debug-trace-resizing');
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };

        handle.addEventListener('pointerdown', (event) => {
            const pane = document.querySelector('.trace-pane');
            if (!pane) return;
            if (state.traceCollapsed) {
                state.traceCollapsed = false;
                applyLayoutState();
            }
            startX = event.clientX;
            startWidth = pane.getBoundingClientRect().width;
            document.body.classList.add('debug-trace-resizing');
            window.addEventListener('pointermove', onPointerMove);
            window.addEventListener('pointerup', onPointerUp);
            event.preventDefault();
        });
    }

    function initResizeHandle() {
        const handle = document.getElementById('debug-resize-handle');
        if (!handle) return;

        let startY = 0;
        let startHeight = 0;

        const onPointerMove = (event) => {
            const delta = startY - event.clientY;
            const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
            const minHeight = Math.max(180, Math.round(viewportHeight * 0.22));
            const maxHeight = Math.max(minHeight, Math.round(viewportHeight * 0.72));
            const nextHeight = Math.min(maxHeight, Math.max(minHeight, startHeight + delta));
            document.documentElement.style.setProperty('--debug-panel-height', `${nextHeight}px`);
        };

        const onPointerUp = () => {
            document.body.classList.remove('debug-resizing');
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
        };

        handle.addEventListener('pointerdown', (event) => {
            if (state.maximized) return;
            const panel = document.getElementById('debug-panel');
            if (!panel) return;
            startY = event.clientY;
            startHeight = panel.getBoundingClientRect().height;
            document.body.classList.add('debug-resizing');
            window.addEventListener('pointermove', onPointerMove);
            window.addEventListener('pointerup', onPointerUp);
            event.preventDefault();
        });
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    document.addEventListener('DOMContentLoaded', () => {
        const debugButton = document.getElementById('debug-mode-btn');
        const runNodeButton = document.getElementById('debug-run-node-btn');
        const runAllButton = document.getElementById('debug-run-all-btn');
        const runSliceButton = document.getElementById('debug-run-slice-btn');
        const maximizeButton = document.getElementById('debug-maximize-btn');
        const actionsButton = document.getElementById('actions-toggle-btn');
        const traceToggleButton = document.getElementById('debug-trace-toggle-btn');

        if (debugButton) debugButton.addEventListener('click', () => toggleDebugPanel());
        if (maximizeButton) maximizeButton.addEventListener('click', toggleMaximized);
        if (actionsButton) actionsButton.addEventListener('click', toggleActionsCollapsed);
        if (traceToggleButton) traceToggleButton.addEventListener('click', toggleTraceCollapsed);
        if (runNodeButton) runNodeButton.addEventListener('click', () => executeMode('node'));
        if (runSliceButton) runSliceButton.addEventListener('click', () => executeMode('to-current'));
        if (runAllButton) runAllButton.addEventListener('click', () => executeMode('all'));
        initResizeHandle();
        initTraceResizeHandle();

        window.addEventListener('workflow-loaded', () => {
            state.hasRun = false;
            state.trace = [];
            state.backendCodeLines = [];
            if (state.enabled) {
                renderAll();
                refreshBackendCode();
            }
        });
    });

    window.DebugPanel = {
        refresh: renderAll,
        selectNode,
        toggle: toggleDebugPanel,
        toggleMaximized,
        toggleActionsCollapsed,
        toggleTraceCollapsed,
        isEnabled: () => state.enabled
    };
})();
