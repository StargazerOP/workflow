//页面问答入口

document.addEventListener('DOMContentLoaded', () => {
    const agentContainer = document.getElementById('agent-container');
    const chatHistoryPanel = document.getElementById('chat-history-panel');
    const closeChatBtn = document.getElementById('close-chat-btn');
    const agentInputBox = document.getElementById('agent-input-box');
    const aiModeSelector = document.getElementById('ai-mode-selector');
    const historyBtn = document.getElementById('history-btn');
    const aiInput = document.getElementById('ai-input');
    const aiSubmitBtn = document.getElementById('ai-submit-btn');
    const charCounter = document.getElementById('char-counter');
    const selectedNodesContainer = document.getElementById('selected-nodes-container');
    const selectedNodesList = document.getElementById('selected-nodes-list');
    const chatContent = document.getElementById('chat-content');

    let currentAiMode = 'Tool Suggestion';
    let chatHistory = [];

    // --- Chat History Functions ---

    const renderChatHistory = () => {
        chatContent.innerHTML = '';
        chatHistory.forEach(msg => {
            const msgElement = document.createElement('div');
            msgElement.classList.add('message', msg.role);
            msgElement.textContent = msg.content;
            chatContent.appendChild(msgElement);
        });
        chatContent.scrollTop = chatContent.scrollHeight;
    };

    const saveChatHistory = () => {
        localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
    };

    const loadChatHistory = () => {
        const savedHistory = localStorage.getItem('chatHistory');
        if (savedHistory) {
            chatHistory = JSON.parse(savedHistory);
            renderChatHistory();
        }
    };

    const addMessageToHistory = (role, content) => {
        chatHistory.push({ role, content });
        renderChatHistory();
        saveChatHistory();
    };

    // --- Utility Functions ---

    const adjustTextareaHeight = () => {
        aiInput.style.height = 'auto';
        aiInput.style.height = `${aiInput.scrollHeight}px`;
    };

    const updateSubmitButtonState = () => {
        const hasText = aiInput.value.trim().length > 0;
        aiSubmitBtn.disabled = !hasText;
    };

    const updateCharCounter = () => {
        const count = aiInput.value.length;
        charCounter.textContent = `${count}/2000`;
    };

    // --- Event Listeners ---

    aiInput.addEventListener('input', () => {
        adjustTextareaHeight();
        updateSubmitButtonState();
        updateCharCounter();
    });

    aiModeSelector.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            aiModeSelector.querySelector('.active').classList.remove('active');
            e.target.classList.add('active');
            currentAiMode = e.target.dataset.mode;
            console.log(`AI Mode changed to: ${currentAiMode}`);
        }
    });

    if (historyBtn) {
        historyBtn.addEventListener('click', () => {
            if (chatHistoryPanel) {
                chatHistoryPanel.classList.toggle('hidden');
            }
        });
    }

    if (closeChatBtn) {
        closeChatBtn.addEventListener('click', () => {
            if (chatHistoryPanel) {
                chatHistoryPanel.classList.add('hidden');
            }
        });
    }

    aiSubmitBtn.addEventListener('click', async () => {
        const message = aiInput.value.trim();
        if (message) {
            addMessageToHistory('user', message);
            aiInput.value = '';
            adjustTextareaHeight();
            updateSubmitButtonState();
            updateCharCounter();

            const selectedNodeElements = selectedNodesList.querySelectorAll('.selected-node-tag');
            const nodeIds = Array.from(selectedNodeElements).map(el => el.dataset.nodeId);

            try {
                const response = await fetch('/ai_analysis', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        input: message,
                        mode: currentAiMode,
                        selected_node_ids: nodeIds,
                        workflow_data: window.workflowData || {},
                    }),
                });

                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }

                const data = await response.json();
                addMessageToHistory('bot', data.response);

            } catch (error) {
                console.error('Error fetching AI response:', error);
                addMessageToHistory('bot', '抱歉，我无法连接到AI服务。');
            }
        }
    });

    aiInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            aiSubmitBtn.click();
        }
    });

    // --- Initialization ---
    
    loadChatHistory();
    console.log('AI Agent script loaded.');
});

// Function to get next step prediction
async function predictNextStep(lastNodeId) {
    console.log("[Debug] predictNextStep called with lastNodeId:", lastNodeId);
    if (!lastNodeId) {
        console.log("[Debug] No last node to predict from. Exiting.");
        return;
    }

    const lastNode = window.workflowData.nodes[lastNodeId];
    if (!lastNode) {
        console.error("[Debug] Last node not found in workflow data:", lastNodeId);
        return;
    }

    console.log("[Debug] Last node for prediction:", lastNode);

    try {
        const response = await fetch('/predict_next_step', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ 
                last_node_name: lastNode.name,
                workflow_data: window.workflowData 
            }),
        });

        console.log("[Debug] Fetch response status:", response.status);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("[Debug] Received prediction data from backend:", data);

        const predictedToolIds = data.predictions;

        if (predictedToolIds && predictedToolIds.length > 0) {
            console.log("[Debug] Predicted tool IDs:", predictedToolIds);
            const predictedTools = predictedToolIds.map(toolId => {
                // Assuming allToolboxItems is globally available from toolbox.js
                return window.allToolboxItems.find(item => item.id === toolId);
            }).filter(Boolean); // Filter out any undefined tools

            console.log("[Debug] Found full tool objects for prediction:", predictedTools);

            if (predictedTools.length > 0) {
                console.log("[Debug] Calling workflowRenderer.renderPredictedNodes...");
                window.workflowRenderer.renderPredictedNodes(predictedTools, lastNode);
            } else {
                console.log("[Debug] No valid tool objects found for the predicted IDs.");
            }
        } else {
            console.log("[Debug] No predictions returned from backend.");
        }
    } catch (error) {
        console.error('Error fetching next step prediction:', error);
    }
}
