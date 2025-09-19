//详细问答及历史记录
document.addEventListener('DOMContentLoaded', () => {
    // 根据用户建议，创建一个模块级变量来持久化选中的节点
    // 这将作为面板状态的“全局”存储。
    let persistentSelectedNodes = [];

    const AIChatPanel = {
        // --- STATE ---
        isOpen: false,
        messages: [],
        chatSessions: [],
        currentSessionId: null,
        currentMode: 'Generate',
        showHistory: false,
        inputValue: '',
        isAiResponding: false,
        // selectedNodes 现在由模块级的 'persistentSelectedNodes' 管理

        // --- DOM ELEMENTS ---
        container: null,
        panel: null,
        closeButton: null,
        newChatButton: null,
        historyButton: null,
        // ... other elements will be queried or created in init

        // --- ICONS (SVG strings from lucide-react) ---
        icons: {
            messageSquare: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`,
            clock: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
            plus: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
            x: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
            send: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`,
            sparkles: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><path d="m12 3-1.9 5.8-5.8 1.9 5.8 1.9 1.9 5.8 1.9-5.8 5.8-1.9-5.8-1.9z"></path></svg>`,
        },

        // --- INITIALIZATION ---
        init() {
            this.container = document.getElementById('ai-chat-panel-container');
            if (!this.container) {
                console.error('AI Chat Panel container not found!');
                return;
            }

            this.loadSessionsFromLocalStorage();

            // 如果有已保存的会话，则默认加载最新的会话。
            if (this.chatSessions.length > 0) {
                const lastSession = this.chatSessions[0]; // 最新的在最前面
                this.messages = [...lastSession.messages];
                this.currentSessionId = lastSession.id;
                this.currentMode = lastSession.mode || 'Generate';
            }

            this.render();
            this.bindInitialEventListeners();
        },

        // --- RENDER ---
        render() {
            // Clear previous content
            this.container.innerHTML = '';

            // Build the header, body, and input areas directly inside the container
            // This ensures that the flexbox properties on the container apply correctly to its children
            this.container.innerHTML = `
                <div class="ai-chat-header">
                    <div class="header-title">
                        ${this.icons.messageSquare}
                        <span>和Agent讨论！</span>
                    </div>
                    <div class="header-controls">
                        <button class="control-btn" id="ai-chat-history-btn" title="历史记录">${this.icons.clock}</button>
                        <button class="control-btn" id="ai-chat-new-btn" title="新对话">${this.icons.plus}</button>
                        <button class="control-btn" id="ai-chat-close-btn" title="关闭">${this.icons.x}</button>
                    </div>
                </div>
                <div class="ai-chat-body">
                    ${this.showHistory ? this.renderHistoryView() : this.renderChatView()}
                </div>
                ${!this.showHistory ? `
                <div class="ai-chat-input-area">
                    ${this.renderInputArea()}
                </div>
                ` : ''}
            `;

            this.queryAndBindDynamicElements();
            this.scrollToBottom();
        },

        renderChatView() {
            if (this.messages.length === 0) {
                return `<div class="sc-empty-state">
                            ${this.icons.messageSquare}
                            <p>开始新的对话</p>
                            <p style="font-size: 0.75rem; margin-top: 0.25rem;">您的对话将自动保存到历史记录</p>
                        </div>`;
            }
            // New structure with a wrapper for scrolling
            return `<div class="ai-chat-messages-wrapper">
                        <div class="ai-chat-messages">
                            ${this.messages.map(msg => this.renderMessage(msg)).join('')}
                        </div>
                    </div>`;
        },

        renderMessage(message) {
            const formattedTime = new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            if (message.isLoading) {
                return `
                <div class="ai-chat-message-group assistant">
                    <div class="message-bubble-wrapper">
                        <div class="message-bubble assistant">
                            <div class="message-role">AI Assistant</div>
                            <div class="loading-indicator">
                                <div class="dot"></div><div class="dot"></div><div class="dot"></div>
                            </div>
                        </div>
                    </div>
                </div>
                `;
            }

            const relatedNodesHTML = (message.relatedNodes && message.relatedNodes.length > 0)
                ? `<div class="related-nodes">
                     <span class="related-nodes-label">引用节点:</span>
                     ${message.relatedNodes.map(n => `<span class="related-node-tag">${n.title || n.name}</span>`).join('')}
                   </div>`
                : '';

            return `
                <div class="ai-chat-message-group ${message.role}">
                     <div class="message-meta">
                        <span class="message-mode" style="color: ${this.getModeColor(message.mode)}">${message.mode}</span>
                    </div>
                    <div class="message-bubble-wrapper">
                        <div class="message-bubble">
                            <div class="message-role">${message.role === 'user' ? '您' : 'AI Assistant'}</div>
                            <div>${message.content}</div>
                            ${relatedNodesHTML}
                        </div>
                        <span class="message-timestamp">${formattedTime}</span>
                    </div>
                </div>
            `;
        },

        renderHistoryView() {
            if (this.chatSessions.length === 0) {
                return `<div class="sc-empty-state">
                            ${this.icons.clock}
                            <p>暂无历史记录</p>
                            <p style="font-size: 0.75rem; margin-top: 0.25rem;">开始对话后会自动保存</p>
                        </div>`;
            }
            // Add a wrapper for scrolling
            return `<div class="ai-chat-history-wrapper">
                        <div class="ai-chat-history">
                            <h3 style="font-size: 0.875rem; font-weight: 500; margin-bottom: 0.75rem; padding: 0 1rem;">历史对话</h3>
                            ${this.chatSessions.map(session => this.renderSession(session)).join('')}
                        </div>
                    </div>`;
        },

        renderSession(session) {
            const isCurrent = session.id === this.currentSessionId;
            return `
                <div class="history-session ${isCurrent ? 'current' : ''}" data-session-id="${session.id}">
                    <div class="history-session-title">${session.title}</div>
                    <div class="history-session-meta">
                        <span>${session.messages.length} 条消息</span> • 
                        <span>${this.formatDate(session.createdAt)}</span>
                    </div>
                    <button class="history-delete-btn" data-session-id="${session.id}">${this.icons.x}</button>
                </div>
            `;
        },

        renderInputArea() {
            const suggestions = this.getSuggestions();
            const modes = [
                { key: "Tool Suggestion", label: "Tool Suggestion" },
                { key: "Point & Edit", label: "Point & Edit" },
                { key: "Generate", label: "Generate" },
            ];

            let pointAndEditUI = '';
            if (this.currentMode === 'Point & Edit') {
                pointAndEditUI = `
                    <div id="chat-selected-nodes-container" class="selected-nodes-container ${persistentSelectedNodes.length > 0 ? '' : 'hidden'}">
                         <div class="selected-nodes-header">
                            <span class="selected-nodes-label">已选择的节点:</span>
                            <button id="chat-clear-nodes-btn" class="clear-nodes-btn">清空</button>
                        </div>
                        <div id="chat-selected-nodes-list" class="selected-nodes-list">
                            ${persistentSelectedNodes.map(node => this.renderSelectedNode(node)).join('')}
                        </div>
                    </div>
                `;
            }

            return `
                <div class="mode-selector">
                    ${modes.map(mode => `
                        <button 
                            class="mode-btn ${this.currentMode === mode.key ? `active ${mode.key.toLowerCase().replace(/ & /g, '-')}` : ''}" 
                            data-mode="${mode.key}">
                            ${mode.label}
                        </button>
                    `).join('')}
                </div>
                ${pointAndEditUI}
                <div class="input-wrapper">
                    <textarea id="ai-chat-input" class="ai-chat-input" rows="1" placeholder="${this.getPlaceholder()}">${this.inputValue}</textarea>
                </div>
                <div class="action-bar">
                    <span></span>
                    <div class="action-bar-right">
                        <span id="ai-chat-char-counter" class="char-counter">${this.inputValue.length}/2000</span>
                        <button id="ai-chat-send-btn" class="send-btn" ${!this.inputValue.trim() ? 'disabled' : ''}>
                            ${this.icons.send}
                            <span>发送</span>
                        </button>
                    </div>
                </div>
                ${this.inputValue ? '' : `
                    <div class="quick-suggestions">
                        ${suggestions.slice(0, 2).map(s => `<button class="suggestion-btn">${s}</button>`).join('')}
                    </div>
                `}
            `;
        },

        renderSelectedNode(node) {
            // This should match the UI from the main page's agent input box
            return `<div class="selected-node-tag" data-node-id="${node.id}">
                        <span>${node.title || node.name}</span>
                        <button class="remove-node-btn" data-node-id="${node.id}">×</button>
                    </div>`;
        },

        // --- EVENT LISTENERS ---
        bindInitialEventListeners() {
            const mainSubmitBtn = document.getElementById('ai-submit-btn');
            const historyBtn = document.getElementById('history-btn');

            // Listen for history loads from the sidebar panel
            window.addEventListener('load-chat-history', (e) => this.handleLoadHistoryFromSidebar(e));

            // Listen for node selections from the canvas (via dblclick)
            window.addEventListener('add-node-to-chat', (e) => {
                if (this.isOpen && this.currentMode === 'Point & Edit') {
                    const node = e.detail;
                    if (node && node.id && node.title) {
                        if (!persistentSelectedNodes.find(n => n.id === node.id)) {
                            persistentSelectedNodes.push(node);
                            this.render();
                        }
                    }
                }
            });

            if (mainSubmitBtn) {
                mainSubmitBtn.addEventListener('click', () => {
                    const mainInput = document.getElementById('ai-input');
                    const agentContainer = document.getElementById('agent-container');

                    if (mainInput && mainInput.value.trim() && agentContainer && agentContainer._state) {
                        const firstPrompt = mainInput.value.trim();
                        const agentState = agentContainer._state;

                        // 从 agent-container 的状态同步模式和选中的节点
                        this.currentMode = agentState.currentMode || 'Generate';
                        if (this.currentMode === 'Point & Edit') {
                            // 将节点状态同步到持久化变量
                            persistentSelectedNodes = agentState.selectedNodes.map(n => ({...n}));
                        } else {
                            persistentSelectedNodes = [];
                        }

                        this.showHistory = false;
                        // 清空主输入框的值
                        mainInput.value = '';
                        // 打开面板，状态将在面板关闭时清除
                        this.openPanel(firstPrompt);
                    }
                });
            }

            if (historyBtn) {
                historyBtn.addEventListener('click', () => {
                    this.saveCurrentSession(); // Save any pending chat before showing history
                    this.showHistory = true;
                    this.openPanel();
                });
            }
        },

        queryAndBindDynamicElements() {
            // Panel controls
            document.getElementById('ai-chat-close-btn')?.addEventListener('click', () => this.closePanel());
            document.getElementById('ai-chat-new-btn')?.addEventListener('click', () => this.handleNewChat());
            document.getElementById('ai-chat-history-btn')?.addEventListener('click', () => this.toggleHistoryView());

            // Input area
            const inputEl = document.getElementById('ai-chat-input');
            if (inputEl) {
                inputEl.addEventListener('input', (e) => this.handleInputChange(e));
                inputEl.addEventListener('keydown', (e) => this.handleKeyDown(e));
                // Auto-resize
                inputEl.style.height = 'auto';
                inputEl.style.height = `${Math.min(inputEl.scrollHeight, 120)}px`;
            }
            
            document.getElementById('ai-chat-send-btn')?.addEventListener('click', () => this.handleSubmit());

            // Mode buttons
            this.container.querySelectorAll('.mode-btn').forEach(btn => {
                btn.addEventListener('click', (e) => this.handleModeChange(e.currentTarget.dataset.mode));
            });

            // Suggestion buttons
            this.container.querySelectorAll('.suggestion-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    this.inputValue = e.currentTarget.textContent;
                    this.render();
                    document.getElementById('ai-chat-input').focus();
                });
            });

            // Point & Edit buttons
            document.getElementById('chat-clear-nodes-btn')?.addEventListener('click', () => this.handleClearNodes());
            this.container.querySelectorAll('.remove-node-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.handleRemoveNode(e.currentTarget.dataset.nodeId);
                });
            });

            // History session items
            this.container.querySelectorAll('.history-session').forEach(item => {
                item.addEventListener('click', (e) => {
                    if (e.target.closest('.history-delete-btn')) return;
                    this.handleLoadSession(e.currentTarget.dataset.sessionId);
                });
            });
            this.container.querySelectorAll('.history-delete-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.handleDeleteSession(e.currentTarget.dataset.sessionId);
                });
            });

            // Add event listener for related node tags
            const messagesWrapper = this.container.querySelector('.ai-chat-messages-wrapper');
            if (messagesWrapper) {
                messagesWrapper.addEventListener('click', (e) => {
                    const target = e.target.closest('.related-node-tag');
                    if (target) {
                        target.classList.toggle('selected');
                    }
                });
            }

            this.makeDraggable();
        },

        // --- ACTIONS ---
        handleLoadHistoryFromSidebar(e) {
            const { session } = e.detail;
            if (session) {
                const sessionFromStorage = this.chatSessions.find(s => s.id === session.id);
                if (sessionFromStorage) {
                    this.messages = [...sessionFromStorage.messages];
                    this.currentMode = sessionFromStorage.mode || 'Generate';
                    this.currentSessionId = sessionFromStorage.id;
                    this.showHistory = false;
                    this.openPanel();
                }
            }
        },

        handleInputChange(e) {
            this.inputValue = e.target.value;

            // Instead of a full re-render, surgically update only the necessary elements.
            // This prevents the selected nodes UI from disappearing.
            const inputEl = e.target;
            const charCounter = this.container.querySelector('#ai-chat-char-counter');
            const sendBtn = this.container.querySelector('#ai-chat-send-btn');
            const suggestionsContainer = this.container.querySelector('.quick-suggestions');

            if (charCounter) {
                charCounter.textContent = `${this.inputValue.length}/2000`;
            }
            if (sendBtn) {
                sendBtn.disabled = !this.inputValue.trim();
            }

            // Hide suggestions if there is input, show if empty.
            if (suggestionsContainer) {
                suggestionsContainer.style.display = this.inputValue ? 'none' : 'flex';
            }

            // Auto-resize textarea
            if (inputEl) {
                inputEl.style.height = 'auto';
                inputEl.style.height = `${Math.min(inputEl.scrollHeight, 120)}px`;
            }
        },

        handleKeyDown(e) {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                this.handleSubmit();
            }
        },

        async handleSubmit() {
            if (!this.inputValue.trim() || this.isAiResponding) return;
        
            const userMessageContent = this.inputValue.trim();
            const currentMode = this.currentMode;
            const selectedNodes = [...persistentSelectedNodes];
        
            this.addMessage('user', userMessageContent, currentMode, false, selectedNodes);
            this.inputValue = '';
            this.isAiResponding = true;
            this.addMessage('assistant', '', currentMode, true);
            this.render();
        
            try {
                // 1. 获取当前工作流数据
                // 假设工作流数据存储在全局或可访问的作用域中
                const workflowData = window.workflowData || {}; 
        
                // 2. 构建请求体
                const requestBody = {
                    input: userMessageContent,
                    mode: currentMode.toLowerCase().replace(/ & /g, '-'), // e.g., "Point & Edit" -> "point-and-edit"
                    selected_node_ids: selectedNodes.map(n => n.id),
                    workflow_data: workflowData
                };
        
                // 3. 发送 Fetch 请求
                const response = await fetch('/ai_analysis', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(requestBody),
                });
        
                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || 'AI服务连接失败');
                }
        
                const data = await response.json();
                
                // 4. 处理响应 (新逻辑：无依赖)
                this.updateLastMessage(data.response, selectedNodes);

                // 如果是工具推荐模式，则解析、验证并更新UI
                if (currentMode === 'Tool Suggestion') {
                    const aiResponseText = data.response;
                    console.log("AI Response for Tool Suggestion:", aiResponseText);

                    // 更新正则表达式以同时匹配单引号和反引号
                    const toolNameRegex = /(?:`|')([a-zA-Z0-9\._-]+)(?:`|')/g;
                    let matches;
                    const recommendedToolNames = [];
                    while ((matches = toolNameRegex.exec(aiResponseText)) !== null) {
                        recommendedToolNames.push(matches[1]);
                    }
                    console.log("Parsed tool names:", recommendedToolNames);

                    // 验证工具名称是否存在
                    const validToolNames = recommendedToolNames.filter(name => 
                        window.toolboxItems.some(item => item.template.tool.name === name)
                    );
                    console.log("Validated tool names:", validToolNames);

                    // 更新UI中的推荐工具部分
                    if (window.updateRecommendedTools) {
                        window.updateRecommendedTools(validToolNames);
                    } else {
                        console.error("updateRecommendedTools function not found on window.");
                    }

                    // 保存到后端
                    if (validToolNames.length > 0) {
                        console.log('Attempting to save recommended tools:', validToolNames);
                        fetch('/save_recommended_tools', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            body: JSON.stringify({ tool_names: validToolNames }),
                        })
                        .then(response => {
                            if (!response.ok) {
                                throw new Error(`HTTP error! status: ${response.status}`);
                            }
                            return response.json();
                        })
                        .then(data => {
                            if (data.success) {
                                console.log('Successfully saved recommended tools to the backend.');
                            } else {
                                console.error('Backend failed to save recommended tools:', data.error);
                            }
                        })
                        .catch(error => console.error('Error sending request to save recommended tools:', error));
                    }
                }
        
            } catch (error) {
                console.error('AI分析请求失败:', error);
                this.updateLastMessage(`> **错误:** ${error.message}`);
            } finally {
                this.isAiResponding = false;
                // 在这里我们不清除 selectedNodes，让它在 Point & Edit 模式下持久
            }
        },

        handleModeChange(mode) {
            // 当从 Point & Edit 模式切换出去时，清空节点
            if (this.currentMode === 'Point & Edit' && mode !== 'Point & Edit') {
                persistentSelectedNodes = [];
            }
            this.currentMode = mode;
            this.render();
        },

        handleNewChat() {
            this.saveCurrentSession();
            this.messages = [];
            this.currentSessionId = null;
            this.showHistory = false;
            this.render();
        },

        toggleHistoryView() {
            if (!this.showHistory) {
                this.saveCurrentSession();
            }
            this.showHistory = !this.showHistory;
            this.render();
        },

        handleLoadSession(sessionId) {
            this.saveCurrentSession();
            const session = this.chatSessions.find(s => s.id === sessionId);
            if (session) {
                this.messages = [...session.messages]; // Use spread to create a shallow copy
                this.currentMode = session.mode || 'Generate'; // Fallback for older sessions
                this.currentSessionId = session.id;
                this.showHistory = false;
                this.render();
            }
        },

        handleDeleteSession(sessionId) {
            this.chatSessions = this.chatSessions.filter(s => s.id !== sessionId);
            if (this.currentSessionId === sessionId) {
                this.messages = [];
                this.currentSessionId = null;
            }
            this.saveSessionsToLocalStorage();
            this.render();
        },

        saveCurrentSession() {
            if (this.messages.length === 0) return;

            if (!this.currentSessionId) {
                this.currentSessionId = `session-${Date.now()}`;
            }

            const sessionIndex = this.chatSessions.findIndex(s => s.id === this.currentSessionId);
            const newSession = {
                id: this.currentSessionId,
                title: this.messages[0].content.slice(0, 30) + "...",
                messages: [...this.messages],
                createdAt: new Date().toISOString(),
                mode: this.currentMode,
            };

            if (sessionIndex > -1) {
                this.chatSessions[sessionIndex] = newSession;
            } else {
                this.chatSessions.unshift(newSession);
            }
            this.saveSessionsToLocalStorage();
        },

        openPanel(initialPrompt = null) {
            this.isOpen = true;
            this.container.classList.remove('hidden');
            // Hide the main agent input box
            const agentInputBox = document.getElementById('agent-container');
            if (agentInputBox) {
                agentInputBox.style.display = 'none';
            }

            // Use a timeout to allow the display property to apply before transition
            setTimeout(() => {
                this.container.classList.add('open');
            }, 10);

            if (initialPrompt) {
                // Use the new handleSubmit logic to show loading etc.
                this.inputValue = initialPrompt;
                this.handleSubmit();
            } else {
                this.render();
            }
        },

        closePanel() {
            this.isOpen = false;
            this.container.classList.remove('open');
            
            // Show the main agent input box again
            const agentInputBox = document.getElementById('agent-container');
            if (agentInputBox) {
                agentInputBox.style.display = '';
            }

            // 当面板关闭时，清除主画布上的节点选择状态
            const agentContainer = document.getElementById('agent-container');
            if (agentContainer && agentContainer._state) {
                agentContainer._state.selectedNodes = [];
                if (agentContainer._updateUI) {
                    agentContainer._updateUI(); // 移除画布上的高亮
                }
            }
            
            // 清空聊天面板中的持久化节点
            persistentSelectedNodes = [];

            // Hide after transition ends, matching the CSS transition duration
            setTimeout(() => {
                this.container.classList.add('hidden');
                // Reset position for next open
                this.container.style.top = '50%';
                this.container.style.left = '50%';
                this.container.style.transform = 'translate(-50%, -50%) scale(0.95)';
            }, 200);
        },

        addMessage(role, content, mode, isLoading = false, nodes = []) {
            if (!this.currentSessionId && role === 'user') {
                this.currentSessionId = `session-${Date.now()}`;
            }
            const message = {
                id: `msg-${Date.now()}-${Math.random()}`,
                role,
                content,
                mode,
                timestamp: new Date().toISOString(),
                isLoading,
                relatedNodes: [...nodes] // Store a copy of related nodes
            };
            this.messages.push(message);
            // Don't save loading indicators to session history
            if (!isLoading) {
                this.saveCurrentSession();
            }
        },

        updateLastMessage(newContent, nodes = []) {
            if (this.messages.length > 0) {
                const lastMessage = this.messages[this.messages.length - 1];
                if (lastMessage.isLoading) {
                    // 安全地处理文本内容：转义HTML并保留换行
                    const tempDiv = document.createElement('div');
                    tempDiv.textContent = newContent;
                    const escapedContent = tempDiv.innerHTML.replace(/\n/g, '<br>');

                    lastMessage.content = escapedContent;
                    lastMessage.isLoading = false;
                    lastMessage.timestamp = new Date().toISOString();
                    lastMessage.relatedNodes = [...nodes];
                    this.render();
                    this.saveCurrentSession();
                }
            }
        },

        // --- UTILS ---
        scrollToBottom() {
            const messagesContainer = this.container.querySelector('.ai-chat-messages-wrapper');
            if (messagesContainer) {
                // Use a timeout to ensure the DOM has updated before scrolling
                setTimeout(() => {
                    messagesContainer.scrollTop = messagesContainer.scrollHeight;
                }, 0);
            }
        },
        getSuggestions() {
            if (this.currentMode === "Tool Suggestion") {
                return ["我需要处理PDF文档", "自动发送邮件通知", "数据格式转换"];
            } else if (this.currentMode === "Point & Edit") {
                return ["如何配置这个节点？", "参数应该怎么填？", "连接到哪个节点？"];
            }
            return ["创建一个文件处理流程", "设置通知提醒", "批量处理图片"];
        },

        getPlaceholder() {
            switch (this.currentMode) {
                case "Tool Suggestion": return "描述您需要的功能...";
                case "Point & Edit": return "询问节点配置...";
                default: return "描述您的需求...";
            }
        },

        formatDate(dateString) {
            const date = new Date(dateString);
            const now = new Date();
            const isToday = date.toDateString() === now.toDateString();
            
            const timeFormat = { hour: '2-digit', minute: '2-digit' };

            if (isToday) {
                return `今天 ${date.toLocaleTimeString([], timeFormat)}`;
            }
            
            const yesterday = new Date(now);
            yesterday.setDate(now.getDate() - 1);
            if (date.toDateString() === yesterday.toDateString()) {
                return `昨天 ${date.toLocaleTimeString([], timeFormat)}`;
            }

            return date.toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', ...timeFormat });
        },

        getModeColor(mode) {
            switch (mode) {
                case "Tool Suggestion": return "#2563eb";
                case "Point & Edit": return "#16a34a";
                case "Generate": return "#9333ea";
                default: return "#717182";
            }
        },

        // --- LOCAL STORAGE ---
        saveSessionsToLocalStorage() {
            localStorage.setItem('aiChatSessions', JSON.stringify(this.chatSessions));
        },

        loadSessionsFromLocalStorage() {
            const saved = localStorage.getItem('aiChatSessions');
            if (saved) {
                this.chatSessions = JSON.parse(saved).map(s => ({
                    ...s,
                    // Ensure messages is always an array
                    messages: Array.isArray(s.messages) ? s.messages : []
                }));
            }
        },

        // --- Point & Edit Actions ---
        handleClearNodes() {
            persistentSelectedNodes = [];
            this.render();
        },

        handleRemoveNode(nodeId) {
            persistentSelectedNodes = persistentSelectedNodes.filter(n => n.id !== nodeId);
            this.render();
        },

        // --- DRAGGABLE LOGIC ---
        makeDraggable() {
            const panel = this.container;
            const header = panel.querySelector('.ai-chat-header');
            if (!header) return;

            let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;

            header.onmousedown = dragMouseDown;

            function dragMouseDown(e) {
                e = e || window.event;
                e.preventDefault();
                pos3 = e.clientX;
                pos4 = e.clientY;
                document.onmouseup = closeDragElement;
                document.onmousemove = elementDrag;
            }

            function elementDrag(e) {
                e = e || window.event;
                e.preventDefault();

                // On the first drag movement, fix the position
                if (panel.style.transform !== 'none') {
                    const rect = panel.getBoundingClientRect();
                    panel.style.transform = 'none';
                    panel.style.left = `${rect.left}px`;
                    panel.style.top = `${rect.top}px`;
                }

                pos1 = pos3 - e.clientX;
                pos2 = pos4 - e.clientY;
                pos3 = e.clientX;
                pos4 = e.clientY;
                
                panel.style.top = `${panel.offsetTop - pos2}px`;
                panel.style.left = `${panel.offsetLeft - pos1}px`;
            }

            function closeDragElement() {
                document.onmouseup = null;
                document.onmousemove = null;
            }
        }
    };

    // Initialize the panel
    AIChatPanel.init();

    // Make it globally accessible for debugging if needed
    window.AIChatPanel = AIChatPanel;
});


// //详细问答及历史记录
// document.addEventListener('DOMContentLoaded', () => {
//     // 根据用户建议，创建一个模块级变量来持久化选中的节点
//     // 这将作为面板状态的“全局”存储。
//     let persistentSelectedNodes = [];

//     const AIChatPanel = {
//         // --- STATE ---
//         isOpen: false,
//         messages: [],
//         chatSessions: [],
//         currentSessionId: null,
//         currentMode: 'Generate',
//         showHistory: false,
//         inputValue: '',
//         isAiResponding: false,categories
//         // selectedNodes 现在由模块级的 'persistentSelectedNodes' 管理

//         // --- DOM ELEMENTS ---
//         container: null,
//         panel: null,
//         closeButton: null,
//         newChatButton: null,
//         historyButton: null,
//         // ... other elements will be queried or created in init

//         // --- ICONS (SVG strings from lucide-react) ---
//         icons: {
//             messageSquare: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>`,
//             clock: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
//             plus: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`,
//             x: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
//             send: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>`,
//             sparkles: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon"><path d="m12 3-1.9 5.8-5.8 1.9 5.8 1.9 1.9 5.8 1.9-5.8 5.8-1.9-5.8-1.9z"></path></svg>`,
//         },

//         // --- INITIALIZATION ---
//         init() {
//             this.container = document.getElementById('ai-chat-panel-container');
//             if (!this.container) {
//                 console.error('AI Chat Panel container not found!');
//                 return;
//             }

//             this.loadSessionsFromLocalStorage();

//             // 如果有已保存的会话，则默认加载最新的会话。
//             if (this.chatSessions.length > 0) {
//                 const lastSession = this.chatSessions[0]; // 最新的在最前面
//                 this.messages = [...lastSession.messages];
//                 this.currentSessionId = lastSession.id;
//                 this.currentMode = lastSession.mode || 'Generate';
//             }

//             this.render();
//             this.bindInitialEventListeners();
//         },

//         // --- RENDER ---
//         render() {
//             // Clear previous content
//             this.container.innerHTML = '';

//             // Build the header, body, and input areas directly inside the container
//             // This ensures that the flexbox properties on the container apply correctly to its children
//             this.container.innerHTML = `
//                 <div class="ai-chat-header">
//                     <div class="header-title">
//                         ${this.icons.messageSquare}
//                         <span>和Agent讨论！</span>
//                     </div>
//                     <div class="header-controls">
//                         <button class="control-btn" id="ai-chat-history-btn" title="历史记录">${this.icons.clock}</button>
//                         <button class="control-btn" id="ai-chat-new-btn" title="新对话">${this.icons.plus}</button>
//                         <button class="control-btn" id="ai-chat-close-btn" title="关闭">${this.icons.x}</button>
//                     </div>
//                 </div>
//                 <div class="ai-chat-body">
//                     ${this.showHistory ? this.renderHistoryView() : this.renderChatView()}
//                 </div>
//                 ${!this.showHistory ? `
//                 <div class="ai-chat-input-area">
//                     ${this.renderInputArea()}
//                 </div>
//                 ` : ''}
//             `;

//             this.queryAndBindDynamicElements();
//             this.scrollToBottom();
//         },

//         renderChatView() {
//             if (this.messages.length === 0) {
//                 return `<div class="sc-empty-state">
//                             ${this.icons.messageSquare}
//                             <p>开始新的对话</p>
//                             <p style="font-size: 0.75rem; margin-top: 0.25rem;">您的对话将自动保存到历史记录</p>
//                         </div>`;
//             }
//             // New structure with a wrapper for scrolling
//             return `<div class="ai-chat-messages-wrapper">
//                         <div class="ai-chat-messages">
//                             ${this.messages.map(msg => this.renderMessage(msg)).join('')}
//                         </div>
//                     </div>`;
//         },

//         renderMessage(message) {
//             const formattedTime = new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
//             if (message.isLoading) {
//                 return `
//                 <div class="ai-chat-message-group assistant">
//                     <div class="message-bubble-wrapper">
//                         <div class="message-bubble assistant">
//                             <div class="message-role">AI Assistant</div>
//                             <div class="loading-indicator">
//                                 <div class="dot"></div><div class="dot"></div><div class="dot"></div>
//                             </div>
//                         </div>
//                     </div>
//                 </div>
//                 `;
//             }

//             const relatedNodesHTML = (message.relatedNodes && message.relatedNodes.length > 0)
//                 ? `<div class="related-nodes">
//                      <span class="related-nodes-label">引用节点:</span>
//                      ${message.relatedNodes.map(n => `<span class="related-node-tag">${n.title || n.name}</span>`).join('')}
//                    </div>`
//                 : '';

//             return `
//                 <div class="ai-chat-message-group ${message.role}">
//                      <div class="message-meta">
//                         <span class="message-mode" style="color: ${this.getModeColor(message.mode)}">${message.mode}</span>
//                     </div>
//                     <div class="message-bubble-wrapper">
//                         <div class="message-bubble">
//                             <div class="message-role">${message.role === 'user' ? '您' : 'AI Assistant'}</div>
//                             <div>${message.content}</div>
//                             ${relatedNodesHTML}
//                         </div>
//                         <span class="message-timestamp">${formattedTime}</span>
//                     </div>
//                 </div>
//             `;
//         },

//         renderHistoryView() {
//             if (this.chatSessions.length === 0) {
//                 return `<div class="sc-empty-state">
//                             ${this.icons.clock}
//                             <p>暂无历史记录</p>
//                             <p style="font-size: 0.75rem; margin-top: 0.25rem;">开始对话后会自动保存</p>
//                         </div>`;
//             }
//             // Add a wrapper for scrolling
//             return `<div class="ai-chat-history-wrapper">
//                         <div class="ai-chat-history">
//                             <h3 style="font-size: 0.875rem; font-weight: 500; margin-bottom: 0.75rem; padding: 0 1rem;">历史对话</h3>
//                             ${this.chatSessions.map(session => this.renderSession(session)).join('')}
//                         </div>
//                     </div>`;
//         },

//         renderSession(session) {
//             const isCurrent = session.id === this.currentSessionId;
//             return `
//                 <div class="history-session ${isCurrent ? 'current' : ''}" data-session-id="${session.id}">
//                     <div class="history-session-title">${session.title}</div>
//                     <div class="history-session-meta">
//                         <span>${session.messages.length} 条消息</span> • 
//                         <span>${this.formatDate(session.createdAt)}</span>
//                     </div>
//                     <button class="history-delete-btn" data-session-id="${session.id}">${this.icons.x}</button>
//                 </div>
//             `;
//         },

//         renderInputArea() {
//             const suggestions = this.getSuggestions();
//             const modes = [
//                 { key: "Tool Suggestion", label: "Tool Suggestion" },
//                 { key: "Point & Edit", label: "Point & Edit" },
//                 { key: "Generate", label: "Generate" },
//             ];

//             let pointAndEditUI = '';
//             if (this.currentMode === 'Point & Edit') {
//                 pointAndEditUI = `
//                     <div id="chat-selected-nodes-container" class="selected-nodes-container ${persistentSelectedNodes.length > 0 ? '' : 'hidden'}">
//                          <div class="selected-nodes-header">
//                             <span class="selected-nodes-label">已选择的节点:</span>
//                             <button id="chat-clear-nodes-btn" class="clear-nodes-btn">清空</button>
//                         </div>
//                         <div id="chat-selected-nodes-list" class="selected-nodes-list">
//                             ${persistentSelectedNodes.map(node => this.renderSelectedNode(node)).join('')}
//                         </div>
//                     </div>
//                 `;
//             }

//             return `
//                 <div class="mode-selector">
//                     ${modes.map(mode => `
//                         <button 
//                             class="mode-btn ${this.currentMode === mode.key ? `active ${mode.key.toLowerCase().replace(/ & /g, '-')}` : ''}" 
//                             data-mode="${mode.key}">
//                             ${mode.label}
//                         </button>
//                     `).join('')}
//                 </div>
//                 ${pointAndEditUI}
//                 <div class="input-wrapper">
//                     <textarea id="ai-chat-input" class="ai-chat-input" rows="1" placeholder="${this.getPlaceholder()}">${this.inputValue}</textarea>
//                 </div>
//                 <div class="action-bar">
//                     <span></span>
//                     <div class="action-bar-right">
//                         <span id="ai-chat-char-counter" class="char-counter">${this.inputValue.length}/2000</span>
//                         <button id="ai-chat-send-btn" class="send-btn" ${!this.inputValue.trim() ? 'disabled' : ''}>
//                             ${this.icons.send}
//                             <span>发送</span>
//                         </button>
//                     </div>
//                 </div>
//                 ${this.inputValue ? '' : `
//                     <div class="quick-suggestions">
//                         ${suggestions.slice(0, 2).map(s => `<button class="suggestion-btn">${s}</button>`).join('')}
//                     </div>
//                 `}
//             `;
//         },

//         renderSelectedNode(node) {
//             // This should match the UI from the main page's agent input box
//             return `<div class="selected-node-tag" data-node-id="${node.id}">
//                         <span>${node.title || node.name}</span>
//                         <button class="remove-node-btn" data-node-id="${node.id}">×</button>
//                     </div>`;
//         },

//         // --- EVENT LISTENERS ---
//         bindInitialEventListeners() {
//             const mainSubmitBtn = document.getElementById('ai-submit-btn');
//             const historyBtn = document.getElementById('history-btn');

//             // Listen for history loads from the sidebar panel
//             window.addEventListener('load-chat-history', (e) => this.handleLoadHistoryFromSidebar(e));

//             // Listen for node selections from the canvas (via dblclick)
//             window.addEventListener('add-node-to-chat', (e) => {
//                 if (this.isOpen && this.currentMode === 'Point & Edit') {
//                     const node = e.detail;
//                     if (node && node.id && node.title) {
//                         if (!persistentSelectedNodes.find(n => n.id === node.id)) {
//                             persistentSelectedNodes.push(node);
//                             this.render();
//                         }
//                     }
//                 }
//             });

//             if (mainSubmitBtn) {
//                 mainSubmitBtn.addEventListener('click', () => {
//                     const mainInput = document.getElementById('ai-input');
//                     const agentContainer = document.getElementById('agent-container');

//                     if (mainInput && mainInput.value.trim() && agentContainer && agentContainer._state) {
//                         const firstPrompt = mainInput.value.trim();
//                         const agentState = agentContainer._state;

//                         // 从 agent-container 的状态同步模式和选中的节点
//                         this.currentMode = agentState.currentMode || 'Generate';
//                         if (this.currentMode === 'Point & Edit') {
//                             // 将节点状态同步到持久化变量
//                             persistentSelectedNodes = agentState.selectedNodes.map(n => ({...n}));
//                         } else {
//                             persistentSelectedNodes = [];
//                         }

//                         this.showHistory = false;
//                         // 清空主输入框的值
//                         mainInput.value = '';
//                         // 打开面板，状态将在面板关闭时清除
//                         this.openPanel(firstPrompt);
//                     }
//                 });
//             }

//             if (historyBtn) {
//                 historyBtn.addEventListener('click', () => {
//                     this.saveCurrentSession(); // Save any pending chat before showing history
//                     this.showHistory = true;
//                     this.openPanel();
//                 });
//             }
//         },

//         queryAndBindDynamicElements() {
//             // Panel controls
//             document.getElementById('ai-chat-close-btn')?.addEventListener('click', () => this.closePanel());
//             document.getElementById('ai-chat-new-btn')?.addEventListener('click', () => this.handleNewChat());
//             document.getElementById('ai-chat-history-btn')?.addEventListener('click', () => this.toggleHistoryView());

//             // Input area
//             const inputEl = document.getElementById('ai-chat-input');
//             if (inputEl) {
//                 inputEl.addEventListener('input', (e) => this.handleInputChange(e));
//                 inputEl.addEventListener('keydown', (e) => this.handleKeyDown(e));
//                 // Auto-resize
//                 inputEl.style.height = 'auto';
//                 inputEl.style.height = `${Math.min(inputEl.scrollHeight, 120)}px`;
//             }
            
//             document.getElementById('ai-chat-send-btn')?.addEventListener('click', () => this.handleSubmit());

//             // Mode buttons
//             this.container.querySelectorAll('.mode-btn').forEach(btn => {
//                 btn.addEventListener('click', (e) => this.handleModeChange(e.currentTarget.dataset.mode));
//             });

//             // Suggestion buttons
//             this.container.querySelectorAll('.suggestion-btn').forEach(btn => {
//                 btn.addEventListener('click', (e) => {
//                     this.inputValue = e.currentTarget.textContent;
//                     this.render();
//                     document.getElementById('ai-chat-input').focus();
//                 });
//             });

//             // Point & Edit buttons
//             document.getElementById('chat-clear-nodes-btn')?.addEventListener('click', () => this.handleClearNodes());
//             this.container.querySelectorAll('.remove-node-btn').forEach(btn => {
//                 btn.addEventListener('click', (e) => {
//                     e.stopPropagation();
//                     this.handleRemoveNode(e.currentTarget.dataset.nodeId);
//                 });
//             });

//             // History session items
//             this.container.querySelectorAll('.history-session').forEach(item => {
//                 item.addEventListener('click', (e) => {
//                     if (e.target.closest('.history-delete-btn')) return;
//                     this.handleLoadSession(e.currentTarget.dataset.sessionId);
//                 });
//             });
//             this.container.querySelectorAll('.history-delete-btn').forEach(btn => {
//                 btn.addEventListener('click', (e) => {
//                     e.stopPropagation();
//                     this.handleDeleteSession(e.currentTarget.dataset.sessionId);
//                 });
//             });

//             // Add event listener for related node tags
//             const messagesWrapper = this.container.querySelector('.ai-chat-messages-wrapper');
//             if (messagesWrapper) {
//                 messagesWrapper.addEventListener('click', (e) => {
//                     const target = e.target.closest('.related-node-tag');
//                     if (target) {
//                         target.classList.toggle('selected');
//                     }
//                 });
//             }

//             this.makeDraggable();
//         },

//         // --- ACTIONS ---
//         handleLoadHistoryFromSidebar(e) {
//             const { session } = e.detail;
//             if (session) {
//                 const sessionFromStorage = this.chatSessions.find(s => s.id === session.id);
//                 if (sessionFromStorage) {
//                     this.messages = [...sessionFromStorage.messages];
//                     this.currentMode = sessionFromStorage.mode || 'Generate';
//                     this.currentSessionId = sessionFromStorage.id;
//                     this.showHistory = false;
//                     this.openPanel();
//                 }
//             }
//         },

//         handleInputChange(e) {
//             this.inputValue = e.target.value;

//             // Instead of a full re-render, surgically update only the necessary elements.
//             // This prevents the selected nodes UI from disappearing.
//             const inputEl = e.target;
//             const charCounter = this.container.querySelector('#ai-chat-char-counter');
//             const sendBtn = this.container.querySelector('#ai-chat-send-btn');
//             const suggestionsContainer = this.container.querySelector('.quick-suggestions');

//             if (charCounter) {
//                 charCounter.textContent = `${this.inputValue.length}/2000`;
//             }
//             if (sendBtn) {
//                 sendBtn.disabled = !this.inputValue.trim();
//             }

//             // Hide suggestions if there is input, show if empty.
//             if (suggestionsContainer) {
//                 suggestionsContainer.style.display = this.inputValue ? 'none' : 'flex';
//             }

//             // Auto-resize textarea
//             if (inputEl) {
//                 inputEl.style.height = 'auto';
//                 inputEl.style.height = `${Math.min(inputEl.scrollHeight, 120)}px`;
//             }
//         },

//         handleKeyDown(e) {
//             if (e.key === "Enter" && !e.shiftKey) {
//                 e.preventDefault();
//                 this.handleSubmit();
//             }
//         },

//         async handleSubmit() {
//             if (!this.inputValue.trim() || this.isAiResponding) return;
        
//             const userMessageContent = this.inputValue.trim();
//             const currentMode = this.currentMode;
//             const selectedNodes = [...persistentSelectedNodes];
        
//             this.addMessage('user', userMessageContent, currentMode, false, selectedNodes);
//             this.inputValue = '';
//             this.isAiResponding = true;
//             this.addMessage('assistant', '', currentMode, true);
//             this.render();
        
//             try {
//                 // 1. 获取当前工作流数据
//                 // 假设工作流数据存储在全局或可访问的作用域中
//                 const workflowData = window.workflowData || {}; 
        
//                 // 2. 构建请求体
//                 const requestBody = {
//                     input: userMessageContent,
//                     mode: currentMode.toLowerCase().replace(/ & /g, '-'), // e.g., "Point & Edit" -> "point-and-edit"
//                     selected_node_ids: selectedNodes.map(n => n.id),
//                     workflow_data: workflowData
//                 };
        
//                 // 3. 发送 Fetch 请求
//                 const response = await fetch('/ai_analysis', {
//                     method: 'POST',
//                     headers: {
//                         'Content-Type': 'application/json',
//                     },
//                     body: JSON.stringify(requestBody),
//                 });
        
//                 if (!response.ok) {
//                     const errorData = await response.json();
//                     throw new Error(errorData.error || 'AI服务连接失败');
//                 }
        
//                 const data = await response.json();
//                 const aiResponseText = data.response;
                
//                 // 4. 处理响应
//                 this.updateLastMessage(aiResponseText, selectedNodes);

//                 // 5. 如果是工具推荐模式，则解析、验证并更新UI
//                 if (currentMode === 'Tool Suggestion') {
//                     console.log("AI Response for Tool Suggestion:", aiResponseText);

//                     // 使用正则表达式从AI响应中提取工具名称
//                     const toolNameRegex = /`([a-zA-Z0-9\._-]+)`/g;
//                     let matches;
//                     const recommendedToolNames = [];
//                     while ((matches = toolNameRegex.exec(aiResponseText)) !== null) {
//                         recommendedToolNames.push(matches[1]);
//                     }
//                     console.log("Parsed tool names:", recommendedToolNames);

//                     // 验证工具名称是否存在
//                     const validToolNames = recommendedToolNames.filter(name => 
//                         window.toolboxItems.some(item => item.template.tool.name === name)
//                     );
//                     console.log("Validated tool names:", validToolNames);

//                     // 更新UI中的推荐工具部分
//                     if (window.updateRecommendedTools) {
//                         window.updateRecommendedTools(validToolNames);
//                     } else {
//                         console.error("updateRecommendedTools function not found on window.");
//                     }

//                     // 保存到后端
//                     if (validToolNames.length > 0) {
//                         console.log('Attempting to save recommended tools:', validToolNames);
//                         fetch('/save_recommended_tools', {
//                             method: 'POST',
//                             headers: {
//                                 'Content-Type': 'application/json',
//                             },
//                             body: JSON.stringify({ tool_names: validToolNames }),
//                         })
//                         .then(response => {
//                             if (!response.ok) {
//                                 throw new Error(`HTTP error! status: ${response.status}`);
//                             }
//                             return response.json();
//                         })
//                         .then(data => {
//                             if (data.success) {
//                                 console.log('Successfully saved recommended tools to the backend.');
//                             } else {
//                                 console.error('Backend failed to save recommended tools:', data.error);
//                             }
//                         })
//                         .catch(error => console.error('Error sending request to save recommended tools:', error));
//                     }
//                 }
        
//             } catch (error) {
//                 console.error('AI分析请求失败:', error);
//                 this.updateLastMessage(`> **错误:** ${error.message}`);
//             } finally {
//                 this.isAiResponding = false;
//                 // 在这里我们不清除 selectedNodes，让它在 Point & Edit 模式下持久
//             }
//         },

//         handleModeChange(mode) {
//             // 当从 Point & Edit 模式切换出去时，清空节点
//             if (this.currentMode === 'Point & Edit' && mode !== 'Point & Edit') {
//                 persistentSelectedNodes = [];
//             }
//             this.currentMode = mode;
//             this.render();
//         },

//         handleNewChat() {
//             this.saveCurrentSession();
//             this.messages = [];
//             this.currentSessionId = null;
//             this.showHistory = false;
//             this.render();
//         },

//         toggleHistoryView() {
//             if (!this.showHistory) {
//                 this.saveCurrentSession();
//             }
//             this.showHistory = !this.showHistory;
//             this.render();
//         },

//         handleLoadSession(sessionId) {
//             this.saveCurrentSession();
//             const session = this.chatSessions.find(s => s.id === sessionId);
//             if (session) {
//                 this.messages = [...session.messages]; // Use spread to create a shallow copy
//                 this.currentMode = session.mode || 'Generate'; // Fallback for older sessions
//                 this.currentSessionId = session.id;
//                 this.showHistory = false;
//                 this.render();
//             }
//         },

//         handleDeleteSession(sessionId) {
//             this.chatSessions = this.chatSessions.filter(s => s.id !== sessionId);
//             if (this.currentSessionId === sessionId) {
//                 this.messages = [];
//                 this.currentSessionId = null;
//             }
//             this.saveSessionsToLocalStorage();
//             this.render();
//         },

//         saveCurrentSession() {
//             if (this.messages.length === 0) return;

//             if (!this.currentSessionId) {
//                 this.currentSessionId = `session-${Date.now()}`;
//             }

//             const sessionIndex = this.chatSessions.findIndex(s => s.id === this.currentSessionId);
//             const newSession = {
//                 id: this.currentSessionId,
//                 title: this.messages[0].content.slice(0, 30) + "...",
//                 messages: [...this.messages],
//                 createdAt: new Date().toISOString(),
//                 mode: this.currentMode,
//             };

//             if (sessionIndex > -1) {
//                 this.chatSessions[sessionIndex] = newSession;
//             } else {
//                 this.chatSessions.unshift(newSession);
//             }
//             this.saveSessionsToLocalStorage();
//         },

//         openPanel(initialPrompt = null, mode = null, nodes = null) {
//             this.isOpen = true;
//             this.container.classList.remove('hidden');
//             // Hide the main agent input box
//             const agentInputBox = document.getElementById('agent-container');
//             if (agentInputBox) {
//                 agentInputBox.style.display = 'none';
//             }

//             if (mode) {
//                 this.currentMode = mode;
//             }
//             if (nodes) {
//                 persistentSelectedNodes = [...nodes];
//             }

//             // Use a timeout to allow the display property to apply before transition
//             setTimeout(() => {
//                 this.container.classList.add('open');
//             }, 10);

//             if (initialPrompt) {
//                 // Use the new handleSubmit logic to show loading etc.
//                 this.inputValue = initialPrompt;
//                 this.handleSubmit();
//             } else {
//                 this.render();
//             }
//         },

//         closePanel() {
//             this.isOpen = false;
//             this.container.classList.remove('open');
            
//             // Show the main agent input box again
//             const agentInputBox = document.getElementById('agent-container');
//             if (agentInputBox) {
//                 agentInputBox.style.display = '';
//             }

//             // 当面板关闭时，清除主画布上的节点选择状态
//             const agentContainer = document.getElementById('agent-container');
//             if (agentContainer && agentContainer._state) {
//                 agentContainer._state.selectedNodes = [];
//                 if (agentContainer._updateUI) {
//                     agentContainer._updateUI(); // 移除画布上的高亮
//                 }
//             }
            
//             // 清空聊天面板中的持久化节点
//             persistentSelectedNodes = [];

//             // Hide after transition ends, matching the CSS transition duration
//             setTimeout(() => {
//                 this.container.classList.add('hidden');
//                 // Reset position for next open
//                 this.container.style.top = '50%';
//                 this.container.style.left = '50%';
//                 this.container.style.transform = 'translate(-50%, -50%) scale(0.95)';
//             }, 200);
//         },

//         addMessage(role, content, mode, isLoading = false, nodes = []) {
//             if (!this.currentSessionId && role === 'user') {
//                 this.currentSessionId = `session-${Date.now()}`;
//             }
//             const message = {
//                 id: `msg-${Date.now()}-${Math.random()}`,
//                 role,
//                 content,
//                 mode,
//                 timestamp: new Date().toISOString(),
//                 isLoading,
//                 relatedNodes: [...nodes] // Store a copy of related nodes
//             };
//             this.messages.push(message);
//             // Don't save loading indicators to session history
//             if (!isLoading) {
//                 this.saveCurrentSession();
//             }
//         },

//         updateLastMessage(newContent, nodes = []) {
//             if (this.messages.length > 0) {
//                 const lastMessage = this.messages[this.messages.length - 1];
//                 if (lastMessage.isLoading) {
//                     // 安全地处理文本内容：转义HTML并保留换行
//                     const tempDiv = document.createElement('div');
//                     tempDiv.textContent = newContent;
//                     const escapedContent = tempDiv.innerHTML.replace(/\n/g, '<br>');

//                     lastMessage.content = escapedContent;
//                     lastMessage.isLoading = false;
//                     lastMessage.timestamp = new Date().toISOString();
//                     lastMessage.relatedNodes = [...nodes];
//                     this.render();
//                     this.saveCurrentSession();
//                 }
//             }
//         },

//         // --- UTILS ---
//         scrollToBottom() {
//             const messagesContainer = this.container.querySelector('.ai-chat-messages-wrapper');
//             if (messagesContainer) {
//                 // Use a timeout to ensure the DOM has updated before scrolling
//                 setTimeout(() => {
//                     messagesContainer.scrollTop = messagesContainer.scrollHeight;
//                 }, 0);
//             }
//         },
//         getSuggestions() {
//             if (this.currentMode === "Tool Suggestion") {
//                 return ["我需要处理PDF文档", "自动发送邮件通知", "数据格式转换"];
//             } else if (this.currentMode === "Point & Edit") {
//                 return ["如何配置这个节点？", "参数应该怎么填？", "连接到哪个节点？"];
//             }
//             return ["创建一个文件处理流程", "设置通知提醒", "批量处理图片"];
//         },

//         getPlaceholder() {
//             switch (this.currentMode) {
//                 case "Tool Suggestion": return "描述您需要的功能...";
//                 case "Point & Edit": return "询问节点配置...";
//                 default: return "描述您的需求...";
//             }
//         },

//         formatDate(dateString) {
//             const date = new Date(dateString);
//             const now = new Date();
//             const isToday = date.toDateString() === now.toDateString();
            
//             const timeFormat = { hour: '2-digit', minute: '2-digit' };

//             if (isToday) {
//                 return `今天 ${date.toLocaleTimeString([], timeFormat)}`;
//             }
            
//             const yesterday = new Date(now);
//             yesterday.setDate(now.getDate() - 1);
//             if (date.toDateString() === yesterday.toDateString()) {
//                 return `昨天 ${date.toLocaleTimeString([], timeFormat)}`;
//             }

//             return date.toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', ...timeFormat });
//         },

//         getModeColor(mode) {
//             switch (mode) {
//                 case "Tool Suggestion": return "#2563eb";
//                 case "Point & Edit": return "#16a34a";
//                 case "Generate": return "#9333ea";
//                 default: return "#717182";
//             }
//         },

//         // --- LOCAL STORAGE ---
//         saveSessionsToLocalStorage() {
//             localStorage.setItem('aiChatSessions', JSON.stringify(this.chatSessions));
//         },

//         loadSessionsFromLocalStorage() {
//             const saved = localStorage.getItem('aiChatSessions');
//             if (saved) {
//                 this.chatSessions = JSON.parse(saved).map(s => ({
//                     ...s,
//                     // Ensure messages is always an array
//                     messages: Array.isArray(s.messages) ? s.messages : []
//                 }));
//             }
//         },

//         // --- Point & Edit Actions ---
//         handleClearNodes() {
//             persistentSelectedNodes = [];
//             this.render();
//         },

//         handleRemoveNode(nodeId) {
//             persistentSelectedNodes = persistentSelectedNodes.filter(n => n.id !== nodeId);
//             this.render();
//         },

//         // --- DRAGGABLE LOGIC ---
//         makeDraggable() {
//             const panel = this.container;
//             const header = panel.querySelector('.ai-chat-header');
//             if (!header) return;

//             let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;

//             header.onmousedown = dragMouseDown;

//             function dragMouseDown(e) {
//                 e = e || window.event;
//                 e.preventDefault();
//                 pos3 = e.clientX;
//                 pos4 = e.clientY;
//                 document.onmouseup = closeDragElement;
//                 document.onmousemove = elementDrag;
//             }

//             function elementDrag(e) {
//                 e = e || window.event;
//                 e.preventDefault();

//                 // On the first drag movement, fix the position
//                 if (panel.style.transform !== 'none') {
//                     const rect = panel.getBoundingClientRect();
//                     panel.style.transform = 'none';
//                     panel.style.left = `${rect.left}px`;
//                     panel.style.top = `${rect.top}px`;
//                 }

//                 pos1 = pos3 - e.clientX;
//                 pos2 = pos4 - e.clientY;
//                 pos3 = e.clientX;
//                 pos4 = e.clientY;
                
//                 panel.style.top = `${panel.offsetTop - pos2}px`;
//                 panel.style.left = `${panel.offsetLeft - pos1}px`;
//             }

//             function closeDragElement() {
//                 document.onmouseup = null;
//                 document.onmousemove = null;
//             }
//         }
//     };

//     // Initialize the panel
//     AIChatPanel.init();

//     // Make it globally accessible for debugging if needed
//     window.AIChatPanel = AIChatPanel;
// });
