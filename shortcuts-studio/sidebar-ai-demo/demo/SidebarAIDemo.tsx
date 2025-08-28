"use client";

import { useState } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { ThreeLevelSidebar } from "../components/ThreeLevelSidebar";
import { AgentInputBox } from "../components/AgentInputBox";
import { ChatHistoryPanel } from "../components/ChatHistoryPanel";
import { AgentMode, SuggestionItem, ChatMessage } from "../types/app-state";
import { toast, Toaster } from "sonner";

export function SidebarAIDemo() {
  const [currentMode, setCurrentMode] = useState<AgentMode>("Generate");
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [nextStepPredictionEnabled, setNextStepPredictionEnabled] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatHistoryOpen, setIsChatHistoryOpen] = useState(false);
  const [selectedNodes] = useState<any[]>([]);

  const handleModeChange = (mode: AgentMode) => {
    console.log("模式变更:", mode);
    setCurrentMode(mode);
  };

  const handlePromptSubmit = (prompt: string, mode: AgentMode) => {
    console.log("用户提交的提示词:", prompt, "模式:", mode);

    // 添加用户消息
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      content: prompt,
      role: "user",
      timestamp: new Date(),
      mode,
    };

    setChatMessages(prev => [...prev, userMessage]);

    toast.success("收到您的请求，正在处理中...", {
      description: prompt.length > 50 ? prompt.substring(0, 50) + "..." : prompt,
    });

    // 根据模式处理不同的逻辑
    if (mode === "Tool Suggestion") {
      setTimeout(() => {
        const newSuggestions: SuggestionItem[] = [
          { name: "Suggestion Tool", description: "AI推荐的工具" },
          { name: "PDF Parser", description: "解析PDF文档" },
          { name: "Email Sender", description: "发送邮件通知" },
        ];
        setSuggestions(newSuggestions);

        const aiMessage: ChatMessage = {
          id: `ai-${Date.now()}`,
          content: "我帮你搜索到了可能有用的action，请在左侧侧边栏查看～",
          role: "assistant",
          timestamp: new Date(),
          mode,
        };

        setChatMessages(prev => [...prev, aiMessage]);
        toast.info("AI建议", {
          description: "已为您生成工具建议，请查看左侧侧边栏。",
        });
      }, 2000);
    } else if (mode === "Point & Edit") {
      setTimeout(() => {
        const aiMessage: ChatMessage = {
          id: `ai-${Date.now()}`,
          content: selectedNodes.length > 0 
            ? `你选择的action是：${selectedNodes.map(n => n.name).join(", ")}，我将为你做出解答`
            : "请先选择要编辑的节点，然后再提问。",
          role: "assistant",
          timestamp: new Date(),
          mode,
        };

        setChatMessages(prev => [...prev, aiMessage]);
        toast.info("节点分析", {
          description: "正在分析您选择的节点...",
        });
      }, 1000);
    } else {
      setTimeout(() => {
        const aiMessage: ChatMessage = {
          id: `ai-${Date.now()}`,
          content: "正在帮你生成工作流建议...",
          role: "assistant",
          timestamp: new Date(),
          mode,
        };

        setChatMessages(prev => [...prev, aiMessage]);
        toast.info("生成完成", {
          description: "正在帮你生成工作流建议...",
        });
      }, 2000);
    }

    // 打开聊天历史面板
    setIsChatHistoryOpen(true);
  };

  const handleAddCustomAction = () => {
    toast.info("功能开发中", {
      description: "自定义动作功能即将推出！",
    });
  };

  const handleNewChat = () => {
    setChatMessages([]);
  };

  const handleLoadSession = (messages: ChatMessage[], mode: AgentMode) => {
    setChatMessages(messages);
    setCurrentMode(mode);
  };

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="h-screen flex bg-background">
        <Toaster position="top-right" />
        
        {/* 侧边栏 */}
        <ThreeLevelSidebar
          suggestions={suggestions}
          onAddCustomAction={handleAddCustomAction}
          nextStepPredictionEnabled={nextStepPredictionEnabled}
          onNextStepPredictionToggle={setNextStepPredictionEnabled}
        />

        {/* 主要内容区域 */}
        <div className="flex-1 flex flex-col relative">
          {/* 演示说明 */}
          <div className="p-8 flex-1 flex items-center justify-center">
            <div className="max-w-2xl text-center">
              <h1 className="text-3xl font-bold text-foreground mb-4">
                侧边栏 AI 交互演示
              </h1>
              <p className="text-lg text-muted-foreground mb-8">
                这是一个完整的三级侧边栏和AI问答系统的演示。您可以：
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
                <div className="p-4 border border-border rounded-lg">
                  <h3 className="font-semibold text-foreground mb-2">🗂️ 侧边栏功能</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• 三级树形目录结构</li>
                    <li>• 支持展开/折叠</li>
                    <li>• 拖拽功能项</li>
                    <li>• 完全折叠模式</li>
                  </ul>
                </div>
                
                <div className="p-4 border border-border rounded-lg">
                  <h3 className="font-semibold text-foreground mb-2">🤖 AI 交互</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• Tool Suggestion 模式</li>
                    <li>• Point & Edit 模式</li>
                    <li>• Generate 模式</li>
                    <li>• 聊天历史记录</li>
                  </ul>
                </div>
                
                <div className="p-4 border border-border rounded-lg">
                  <h3 className="font-semibold text-foreground mb-2">🎨 设计特性</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• 深色/浅色主题</li>
                    <li>• 流畅动画效果</li>
                    <li>• 响应式设计</li>
                    <li>• 现代化UI</li>
                  </ul>
                </div>
                
                <div className="p-4 border border-border rounded-lg">
                  <h3 className="font-semibold text-foreground mb-2">⚡ 开始使用</h3>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    <li>• 点击侧边栏分类展开</li>
                    <li>• 底部输入框开始对话</li>
                    <li>• 切换AI模式体验</li>
                    <li>• 查看聊天历史</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* AI 输入框 */}
          <AgentInputBox
            onSubmit={handlePromptSubmit}
            onOpenHistory={() => setIsChatHistoryOpen(true)}
            showHistoryButton={chatMessages.length > 0}
            selectedNodes={selectedNodes}
            currentMode={currentMode}
            onModeChange={handleModeChange}
          />

          {/* 聊天历史面板 */}
          <ChatHistoryPanel
            isOpen={isChatHistoryOpen}
            messages={chatMessages}
            onClose={() => setIsChatHistoryOpen(false)}
            onNewChat={handleNewChat}
            onSubmit={handlePromptSubmit}
            currentMode={currentMode}
            onModeChange={handleModeChange}
            onLoadSession={handleLoadSession}
          />
        </div>
      </div>
    </DndProvider>
  );
}

export default SidebarAIDemo;