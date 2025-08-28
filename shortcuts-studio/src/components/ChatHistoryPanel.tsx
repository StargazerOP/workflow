"use client";

import { useState, useRef, useEffect } from "react";
import { X, Plus, MessageSquare, Send, Sparkles, Clock, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ChatMessage, AgentMode } from "../types/app-state";
import { cn } from "./ui/utils";

interface ChatSession {
  id: string;
  title:string;
  messages: ChatMessage[];
  createdAt: Date;
  mode: AgentMode['mode'];
}

interface ChatHistoryPanelProps {
  isOpen: boolean;
  messages: ChatMessage[];
  onClose: () => void;
  onNewChat: () => void;
  onSubmit?: (prompt: string, mode: AgentMode) => void;
  currentMode: AgentMode;
  onModeChange: (mode: AgentMode) => void;
  onLoadSession?: (messages: ChatMessage[], mode: AgentMode['mode']) => void;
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
  const [input, setInput] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const modes: { key: AgentMode['mode']; label: string; color: string }[] = [
    { key: "Tool Suggestion", label: "Tool Suggestion", color: "text-blue-600 dark:text-blue-400" },
    { key: "Point & Edit", label: "Point & Edit", color: "text-green-600 dark:text-green-400" },
    { key: "Generate", label: "Generate", color: "text-purple-600 dark:text-purple-400" },
  ];

  // Save current session when messages change and there are messages
  useEffect(() => {
    if (messages.length > 0 && !currentSessionId) {
      // This is a new session, auto-generate an ID
      const newSessionId = `session-${Date.now()}`;
      setCurrentSessionId(newSessionId);
    }
  }, [messages, currentSessionId]);

  const handleSubmit = () => {
    if (input.trim()) {
      console.log("ChatHistoryPanel 提交 - 模式:", currentMode, "输入:", input.trim());
      onSubmit?.(input.trim(), currentMode);
      setInput("");
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    
    // Auto-resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  };

  const saveCurrentSession = () => {
    // Save current session if it has messages and is not already saved
    if (messages.length > 0) {
      const sessionExists = chatSessions.some(session => session.id === currentSessionId);
      
      if (!sessionExists) {
        const newSession: ChatSession = {
          id: currentSessionId || `session-${Date.now()}`,
          title: messages[0]?.content.slice(0, 30) + "..." || "新对话",
          messages: [...messages],
          createdAt: new Date(),
          mode: messages[0]?.mode || currentMode.mode
        };
        setChatSessions(prev => [newSession, ...prev]);
      } else {
        // Update existing session
        setChatSessions(prev => prev.map(session => 
          session.id === currentSessionId 
            ? { ...session, messages: [...messages] }
            : session
        ));
      }
    }
  };

  const handleNewChat = () => {
    saveCurrentSession();
    setCurrentSessionId(null);
    onNewChat();
    setShowHistory(false);
  };

  const handleLoadSession = (session: ChatSession) => {
    console.log("加载历史会话:", session.title, "消息数量:", session.messages.length);
    
    // Save current session before loading new one
    if (messages.length > 0 && currentSessionId) {
      const sessionExists = chatSessions.some(s => s.id === currentSessionId);
      if (!sessionExists) {
        const currentSession: ChatSession = {
          id: currentSessionId,
          title: messages[0]?.content.slice(0, 30) + "..." || "新对话",
          messages: [...messages],
          createdAt: new Date(),
          mode: messages[0]?.mode || currentMode.mode
        };
        setChatSessions(prev => [currentSession, ...prev]);
      }
    }

    // Load the selected session
    setCurrentSessionId(session.id);
    if (session.mode === 'Point & Edit') {
      onModeChange({ mode: 'Point & Edit', nodetag: '' });
    } else {
      onModeChange({ mode: session.mode });
    }
    onLoadSession?.(session.messages, session.mode);
    setShowHistory(false);
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChatSessions(prev => prev.filter(s => s.id !== sessionId));
    
    // If deleting current session, clear it
    if (sessionId === currentSessionId) {
      setCurrentSessionId(null);
      onNewChat();
    }
  };

  const getModeColor = (mode: AgentMode['mode']) => {
    switch (mode) {
      case "Tool Suggestion":
        return "text-blue-600 dark:text-blue-400";
      case "Point & Edit":
        return "text-green-600 dark:text-green-400";
      case "Generate":
        return "text-purple-600 dark:text-purple-400";
      default:
        return "text-gray-600 dark:text-gray-400";
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return "今天";
    if (diffInDays === 1) return "昨天";
    if (diffInDays < 7) return `${diffInDays}天前`;
    return date.toLocaleDateString();
  };

  // Get suggestions based on current mode
  const getSuggestions = () => {
    if (currentMode.mode === "Tool Suggestion") {
      return [
        "我需要处理PDF文档",
        "自动发送邮件通知",
        "数据格式转换"
      ];
    } else if (currentMode.mode === "Point & Edit") {
      return [
        "如何配置这个节点？",
        "参数应该怎么填？",
        "连接到哪个节点？"
      ];
    } else {
      return [
        "创建一个文件处理流程",
        "设置通知提醒",
        "批量处理图片"
      ];
    }
  };

  const suggestions = getSuggestions();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: "100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed right-4 top-4 bottom-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-50 flex flex-col w-96"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">和Agent讨论！</span>
              {currentSessionId && (
                <span className="text-xs text-muted-foreground">#{currentSessionId.slice(-6)}</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  saveCurrentSession();
                  setShowHistory(!showHistory);
                }}
                className={cn(
                  "p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors",
                  showHistory && "bg-gray-100 dark:bg-gray-800"
                )}
                title="历史记录"
              >
                <Clock className="h-4 w-4" />
              </button>
              <button
                onClick={handleNewChat}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                title="新对话"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  saveCurrentSession();
                  onClose();
                }}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-hidden flex flex-col">
            {showHistory ? (
              /* History View */
              <div className="flex-1 overflow-y-auto p-4">
                <h3 className="text-sm font-medium mb-3">历史对话</h3>
                {chatSessions.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>暂无历史记录</p>
                    <p className="text-xs mt-1">开始对话后会自动保存</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {chatSessions.map((session) => (
                      <div
                        key={session.id}
                        onClick={() => handleLoadSession(session)}
                        className={cn(
                          "p-3 rounded-lg border hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors group",
                          session.id === currentSessionId 
                            ? "border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-950/30"
                            : "border-gray-200 dark:border-gray-700"
                        )}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className={cn("text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700", getModeColor(session.mode))}>
                                {session.mode}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDate(session.createdAt)}
                              </span>
                              {session.id === currentSessionId && (
                                <span className="text-xs text-blue-600 dark:text-blue-400">当前</span>
                              )}
                            </div>
                            <p className="text-sm truncate text-foreground">
                              {session.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {session.messages.length} 条消息 • {formatTime(session.createdAt)}
                            </p>
                          </div>
                          <button
                            onClick={(e) => handleDeleteSession(session.id, e)}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded transition-all"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Chat View */
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.length === 0 ? (
                    <div className="text-center text-muted-foreground py-8">
                      <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>开始新的对话</p>
                      <p className="text-xs mt-1">您的对话将自动保存到历史记录</p>
                    </div>
                  ) : (
                    messages.map((message) => (
                      <div key={message.id} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className={cn("text-xs font-medium", getModeColor(message.mode))}>
                            {message.mode}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatTime(message.timestamp)}
                          </span>
                        </div>
                        <div
                          className={cn(
                            "p-3 rounded-lg text-sm",
                            message.role === "user"
                              ? "bg-blue-50 dark:bg-blue-950/30 ml-8"
                              : "bg-gray-50 dark:bg-gray-800 mr-8"
                          )}
                        >
                          <div className="font-medium text-xs mb-1 opacity-60">
                            {message.role === "user" ? "您" : "AI Assistant"}
                          </div>
                          <div>{message.content}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Integrated Input Box */}
                <div className="border-t border-gray-200 dark:border-gray-700 p-4 flex-shrink-0">
                  {/* Mode Selection */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-blue-500 dark:text-blue-400" />
                      <span className="text-xs font-medium text-blue-600 dark:text-blue-400">AI Agent</span>
                    </div>
                    
                    <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-full p-1">
                      {modes.map((mode) => (
                        <button
                          key={mode.key}
                          onClick={() => {
                            if (mode.key === 'Point & Edit') {
                              onModeChange({ mode: 'Point & Edit', nodetag: currentMode.mode === 'Point & Edit' ? currentMode.nodetag : '' });
                            } else {
                              onModeChange({ mode: mode.key });
                            }
                          }}
                          className={cn(
                            "px-2 py-1 text-xs font-medium rounded-full transition-all duration-200",
                            currentMode.mode === mode.key
                              ? "bg-white dark:bg-gray-700 shadow-sm " + mode.color
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Input Area */}
                  <div className="relative">
                    <textarea
                      ref={textareaRef}
                      value={input}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      onFocus={() => setIsFocused(true)}
                      onBlur={() => setIsFocused(false)}
                      placeholder={
                        currentMode.mode === "Tool Suggestion" 
                          ? "描述您需要的功能..."
                          : currentMode.mode === "Point & Edit"
                          ? "询问节点配置..."
                          : "描述您的需求..."
                      }
                      className="w-full resize-none bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 text-sm min-h-[40px] max-h-[100px] focus:outline-none focus:border-blue-500 dark:focus:border-blue-400"
                      rows={1}
                    />
                  </div>

                  {/* Action Bar */}
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-xs text-muted-foreground">
                      {input.length}/2000
                    </span>

                    <button
                      onClick={handleSubmit}
                      disabled={!input.trim()}
                      className={cn(
                        "flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium text-sm transition-all duration-200",
                        input.trim()
                          ? "bg-blue-600 hover:bg-blue-700 text-white"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed"
                      )}
                    >
                      <Send className="h-3 w-3" />
                      发送
                    </button>
                  </div>

                  {/* Quick Suggestions */}
                  {!input && (
                    <div className="flex gap-1 mt-2">
                      {suggestions.slice(0, 2).map((suggestion, index) => (
                        <button
                          key={index}
                          onClick={() => setInput(suggestion)}
                          className="px-2 py-1 text-xs bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-muted-foreground hover:text-foreground hover:border-gray-300 dark:hover:border-gray-600 transition-colors whitespace-nowrap flex-shrink-0"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
