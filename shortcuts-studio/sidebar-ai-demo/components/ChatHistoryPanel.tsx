"use client";

import { useState } from "react";
import { X, MessageSquare, Plus, RotateCcw, Send } from "lucide-react";
import { ChatMessage, AgentMode } from "../types/app-state";
import { cn } from "./utils";

interface ChatSession {
  id: string;
  name: string;
  messages: ChatMessage[];
  lastMode: AgentMode;
  timestamp: Date;
}

interface ChatHistoryPanelProps {
  isOpen: boolean;
  messages: ChatMessage[];
  onClose: () => void;
  onNewChat: () => void;
  onSubmit: (prompt: string, mode: AgentMode) => void;
  currentMode: AgentMode;
  onModeChange: (mode: AgentMode) => void;
  onLoadSession?: (messages: ChatMessage[], mode: AgentMode) => void;
}

export function ChatHistoryPanel({
  isOpen,
  messages,
  onClose,
  onNewChat,
  onSubmit,
  currentMode,
  onModeChange,
  onLoadSession
}: ChatHistoryPanelProps) {
  const [sessions] = useState<ChatSession[]>([
    {
      id: "session-1",
      name: "文件处理流程设计",
      messages: [
        {
          id: "msg-1",
          content: "我需要创建一个自动处理PDF文档的流程",
          role: "user",
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
          mode: "Tool Suggestion"
        },
        {
          id: "msg-2", 
          content: "我帮你搜索到了可能有用的action，请在左侧侧边栏查看～",
          role: "assistant",
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
          mode: "Tool Suggestion"
        }
      ],
      lastMode: "Tool Suggestion",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000)
    },
    {
      id: "session-2",
      name: "邮件通知配置",
      messages: [
        {
          id: "msg-3",
          content: "邮件发送器的参数应该怎么配置？",
          role: "user", 
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
          mode: "Point & Edit"
        }
      ],
      lastMode: "Point & Edit",
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000)
    }
  ]);

  const [quickInput, setQuickInput] = useState("");

  const handleQuickSubmit = () => {
    if (quickInput.trim()) {
      onSubmit(quickInput.trim(), currentMode);
      setQuickInput("");
    }
  };

  const handleSessionLoad = (session: ChatSession) => {
    onLoadSession?.(session.messages, session.lastMode);
    onClose();
  };

  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = diff / (1000 * 60 * 60);
    
    if (hours < 24) {
      return `${Math.floor(hours)}小时前`;
    } else {
      return `${Math.floor(hours / 24)}天前`;
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/20 dark:bg-black/40" 
        onClick={onClose}
      />
      
      {/* Panel */}
      <div className="relative ml-auto w-96 h-full bg-white dark:bg-gray-900 shadow-xl border-l border-gray-200 dark:border-gray-700 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-medium text-foreground">聊天历史</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onNewChat}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              title="新建对话"
            >
              <Plus className="h-4 w-4 text-muted-foreground" />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Current Chat */}
        <div className="flex-1 flex flex-col">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>还没有对话记录</p>
                <p className="text-sm mt-2">开始与 AI 对话吧！</p>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-3",
                    message.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  {message.role === "assistant" && (
                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                      <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                  )}
                  
                  <div className={cn(
                    "max-w-[280px] rounded-2xl px-4 py-2",
                    message.role === "user"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 dark:bg-gray-800 text-foreground"
                  )}>
                    <p className="text-sm leading-relaxed">{message.content}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className={cn(
                        "text-xs opacity-70",
                        message.role === "user" ? "text-blue-100" : "text-muted-foreground"
                      )}>
                        {message.timestamp.toLocaleTimeString([], { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </span>
                      <span className={cn(
                        "text-xs px-2 py-0.5 rounded-full",
                        message.role === "user" ? "bg-blue-500/30" : "bg-gray-200 dark:bg-gray-700"
                      )}>
                        {message.mode}
                      </span>
                    </div>
                  </div>
                  
                  {message.role === "user" && (
                    <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-foreground">U</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Quick Input */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700">
            <div className="flex gap-2">
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="快速发送消息..."
                className="flex-1 px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleQuickSubmit();
                  }
                }}
              />
              <button
                onClick={handleQuickSubmit}
                disabled={!quickInput.trim()}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 text-white rounded-lg transition-colors"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Session History */}
        {sessions.length > 0 && (
          <div className="border-t border-gray-200 dark:border-gray-700">
            <div className="p-4">
              <h3 className="text-sm font-medium text-foreground mb-3">历史会话</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {sessions.map((session) => (
                  <button
                    key={session.id}
                    onClick={() => handleSessionLoad(session)}
                    className="w-full text-left p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                          {session.name}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {session.messages.length} 条消息 • {formatTime(session.timestamp)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <span className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 text-muted-foreground rounded-full">
                          {session.lastMode}
                        </span>
                        <RotateCcw className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}