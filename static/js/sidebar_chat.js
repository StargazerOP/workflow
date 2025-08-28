class SidebarChatPanel {
    constructor(onSubmit) {
        this.onSubmit = onSubmit; // Callback to send data to the backend
        this.modes = ["Tool Suggestion", "Point & Edit", "Generate"];
        this.currentMode = "Tool Suggestion";
        this.currentSessionId = null;
        this.chatSessions = [];
        this.messages = [];

        this.dom = {
            panel: null,
            headerTitle: null,
            historyButton: null,
            newChatButton: null,
            closeButton: null,
            contentArea: null,
            textarea: null,
            sendButton: null,
            charCount: null,
            modeSelector: null,
        };

        this._init();
    }

    _init() {
        this._loadSessions();
        // The panel is created but not shown until open() is called
    }

    _createPanel() {
        // Create main panel
        this.dom.panel = document.createElement('div');
        this.dom.panel.id = 'sidebar-chat-panel';
        this.dom.panel.innerHTML = `
            <div class="sc-header">
                <div class="sc-header-title">
                    <i class="fas fa-comments"></i>
                    <span>和 Agent 讨论</span>
                </div>
                <div class="sc-header-actions">
                    <button id="sc-history-btn" title="历史记录"><i class="fas fa-history"></i></button>
                    <button id="sc-new-chat-btn" title="新对话"><i class="fas fa-plus"></i></button>
                    <button id="sc-close-btn" title="关闭"><i class="fas fa-times"></i></button>
                </div>
            </div>
            <div id="sc-content-area" class="sc-content"></div>
            <div class="sc-input-area">
                <div id="sc-mode-selector" class="sc-mode-selector"></div>
                <div class="sc-input-wrapper">
                    <textarea id="sc-textarea" placeholder="描述您的需求..." rows="1"></textarea>
                </div>
                <div class="sc-input-actions">
                    <span id="sc-char-count" class="sc-char-count">0/2000</span>
                    <button id="sc-send-btn" class="sc-send-button" disabled>
                        <i class="fas fa-paper-plane"></i>
                        <span>发送</span>
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(this.dom.panel);

        // Assign DOM elements
        this.dom.headerTitle = this.dom.panel.querySelector('.sc-header-title span');
        this.dom.historyButton = document.getElementById('sc-history-btn');
        this.dom.newChatButton = document.getElementById('sc-new-chat-btn');
        this.dom.closeButton = document.getElementById('sc-close-btn');
        this.dom.contentArea = document.getElementById('sc-content-area');
        this.dom.textarea = document.getElementById('sc-textarea');
        this.dom.sendButton = document.getElementById('sc-send-btn');
        this.dom.charCount = document.getElementById('sc-char-count');
        this.dom.modeSelector = document.getElementById('sc-mode-selector');

        this._renderModeSelector();
        this._attachEventListeners();
        this.showChatView();
    }

    _attachEventListeners() {
        this.dom.closeButton.addEventListener('click', () => this.close());
        this.dom.newChatButton.addEventListener('click', () => this.startNewChat());
        this.dom.historyButton.addEventListener('click', () => this.toggleHistoryView());
        this.dom.sendButton.addEventListener('click', () => this._handleSubmit());
        this.dom.textarea.addEventListener('input', () => this._handleInputChange());
        this.dom.textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this._handleSubmit();
            }
        });
    }

    _renderModeSelector() {
        this.dom.modeSelector.innerHTML = '';
        this.modes.forEach(mode => {
            const button = document.createElement('button');
            button.textContent = mode;
            button.dataset.mode = mode;
            if (mode === this.currentMode) {
                button.classList.add('active');
            }
            button.addEventListener('click', () => this.setMode(mode));
            this.dom.modeSelector.appendChild(button);
        });
    }

    _handleInputChange() {
        const text = this.dom.textarea.value;
        this.dom.charCount.textContent = `${text.length}/2000`;
        this.dom.sendButton.disabled = text.trim().length === 0;

        // Auto-resize textarea
        this.dom.textarea.style.height = 'auto';
        this.dom.textarea.style.height = `${Math.min(this.dom.textarea.scrollHeight, 120)}px`;
    }

    async _handleSubmit() {
        const content = this.dom.textarea.value.trim();
        if (!content) return;

        this.addMessage('user', content);
        this.dom.textarea.value = '';
        this._handleInputChange();

        if (this.onSubmit) {
            const loadingMsgId = this.addMessage('assistant', '思考中...');
            try {
                const response = await this.onSubmit(content, this.currentMode, this.messages);
                this.updateMessage(loadingMsgId, response);
            } catch (error) {
                console.error("Sidebar Chat Error:", error);
                this.updateMessage(loadingMsgId, `抱歉，请求出错: ${error.message}`);
            }
        }
    }

    // Public Methods
    open(initialPrompt = null) {
        if (!this.dom.panel) {
            this._createPanel();
        }
        this.dom.panel.classList.add('visible');
        if (initialPrompt) {
            this.startNewChat();
            this.addMessage('user', initialPrompt);
            const loadingMsgId = this.addMessage('assistant', '思考中...');
            this.onSubmit(initialPrompt, this.currentMode, this.messages)
                .then(response => this.updateMessage(loadingMsgId, response))
                .catch(error => this.updateMessage(loadingMsgId, `抱歉，请求出错: ${error.message}`));
        } else if (this.messages.length === 0) {
            this.showChatView();
        }
    }

    close() {
        this._saveCurrentSession();
        this.dom.panel.classList.remove('visible');
    }

    setMode(mode) {
        this.currentMode = mode;
        this._renderModeSelector();
        // Maybe update placeholder text based on mode
        const placeholderMap = {
            "Tool Suggestion": "描述您需要的功能...",
            "Point & Edit": "询问关于所选节点的问题...",
            "Generate": "描述您想生成的工作流..."
        };
        this.dom.textarea.placeholder = placeholderMap[mode] || "请输入...";
    }

    addMessage(role, content) {
        const message = {
            id: `msg-${Date.now()}-${Math.random()}`,
            role,
            content,
            mode: this.currentMode,
            timestamp: new Date(),
        };
        this.messages.push(message);

        if (!this.currentSessionId && this.messages.length > 0) {
            this.currentSessionId = `session-${Date.now()}`;
        }
        
        this.renderMessages();
        return message.id;
    }

    updateMessage(id, newContent) {
        const message = this.messages.find(m => m.id === id);
        if (message) {
            message.content = newContent;
            this.renderMessages();
            this._saveCurrentSession();
        }
    }

    renderMessages() {
        if (this.dom.historyButton.classList.contains('active')) {
            return; // Don't render if in history view
        }
        const messagesContainer = this.dom.contentArea.querySelector('.sc-messages');
        if (!messagesContainer) return;

        messagesContainer.innerHTML = '';
        if (this.messages.length === 0) {
            messagesContainer.innerHTML = `
                <div class="sc-empty-state">
                    <i class="fas fa-comments"></i>
                    <p>开始新的对话</p>
                    <p style="font-size: 12px; margin-top: 4px;">您的对话将自动保存到历史记录</p>
                </div>`;
            return;
        }

        this.messages.forEach(msg => {
            const group = document.createElement('div');
            group.className = 'sc-message-group';

            const header = document.createElement('div');
            header.className = 'sc-message-header';
            const modeClass = msg.mode.toLowerCase().replace(/ & /g, '-');
            header.innerHTML = `
                <span class="sc-message-mode ${modeClass}">${msg.mode}</span>
                <span>${new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            `;

            const bubble = document.createElement('div');
            bubble.className = `sc-message-bubble ${msg.role}`;
            bubble.innerHTML = `
                <div class="sc-message-role">${msg.role === 'user' ? '您' : 'AI Assistant'}</div>
                <div>${msg.content.replace(/\n/g, '<br>')}</div>
            `;
            bubble.id = msg.id;

            group.appendChild(header);
            group.appendChild(bubble);
            messagesContainer.appendChild(group);
        });

        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    showChatView() {
        this.dom.historyButton.classList.remove('active');
        this.dom.contentArea.innerHTML = '<div class="sc-chat-view"><div class="sc-messages"></div></div>';
        this.renderMessages();
        // Show input area
        this.dom.panel.querySelector('.sc-input-area').style.display = '';
    }

    toggleHistoryView() {
        const inputArea = this.dom.panel.querySelector('.sc-input-area');
        if (this.dom.historyButton.classList.contains('active')) {
            this.showChatView();
        } else {
            this._saveCurrentSession();
            this.dom.historyButton.classList.add('active');
            this.dom.contentArea.innerHTML = '<div class="sc-history-view"><h3>历史对话</h3><div class="sc-sessions-list"></div></div>';
            this.renderHistory();
            // Hide input area in history view
            inputArea.style.display = 'none';
        }
    }

    renderHistory() {
        const listContainer = this.dom.contentArea.querySelector('.sc-sessions-list');
        if (!listContainer) return;

        listContainer.innerHTML = '';
        if (this.chatSessions.length === 0) {
            listContainer.innerHTML = `
                <div class="sc-empty-state">
                    <i class="fas fa-history"></i>
                    <p>暂无历史记录</p>
                </div>`;
            return;
        }

        this.chatSessions.forEach(session => {
            const item = document.createElement('div');
            item.className = 'sc-session-item';
            if (session.id === this.currentSessionId) {
                item.classList.add('active');
            }
            item.innerHTML = `
                <button class="sc-session-delete" data-id="${session.id}">&times;</button>
                <div class="sc-session-title">${session.title}</div>
                <div class="sc-session-meta">
                    <span>${session.messages.length} 条消息</span>
                    <span>${new Date(session.createdAt).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
            `;
            item.addEventListener('click', (e) => {
                // Prevent loading if delete button was clicked
                if (e.target.closest('.sc-session-delete')) return;
                this.loadSession(session.id);
            });
            item.querySelector('.sc-session-delete').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteSession(session.id);
            });
            listContainer.appendChild(item);
        });
    }

    startNewChat() {
        this._saveCurrentSession();
        this.messages = [];
        this.currentSessionId = null;
        this.showChatView();
    }

    loadSession(sessionId) {
        const session = this.chatSessions.find(s => s.id === sessionId);
        if (session) {
            // Dispatch an event for the main AI chat panel to handle
            window.dispatchEvent(new CustomEvent('load-chat-history', {
                detail: { session }
            }));
            // We can close the sidebar after clicking a history item
            this.close();
        }
    }

    deleteSession(sessionId) {
        this.chatSessions = this.chatSessions.filter(s => s.id !== sessionId);
        if (this.currentSessionId === sessionId) {
            this.startNewChat();
        }
        this._saveSessions();
        this.renderHistory();
    }

    _saveCurrentSession() {
        if (!this.currentSessionId || this.messages.length === 0) {
            return;
        }

        const sessionIndex = this.chatSessions.findIndex(s => s.id === this.currentSessionId);
        const sessionData = {
            id: this.currentSessionId,
            title: this.messages[0].content.slice(0, 40) + '...',
            messages: this.messages,
            createdAt: sessionIndex > -1 ? this.chatSessions[sessionIndex].createdAt : new Date(),
            mode: this.currentMode,
        };

        if (sessionIndex > -1) {
            this.chatSessions[sessionIndex] = sessionData;
        } else {
            this.chatSessions.unshift(sessionData);
        }
        this._saveSessions();
    }

    _saveSessions() {
        try {
            localStorage.setItem('sidebarChatSessions', JSON.stringify(this.chatSessions));
        } catch (e) {
            console.error("Failed to save chat sessions to localStorage", e);
        }
    }

    _loadSessions() {
        try {
            const saved = localStorage.getItem('sidebarChatSessions');
            if (saved) {
                this.chatSessions = JSON.parse(saved);
            }
        } catch (e) {
            console.error("Failed to load chat sessions from localStorage", e);
            this.chatSessions = [];
        }
    }
}

// Expose to global scope if needed, e.g., for calling from other scripts
// window.SidebarChatPanel = SidebarChatPanel;
