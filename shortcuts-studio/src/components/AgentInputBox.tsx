"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Sparkles, MessageSquare, X } from "lucide-react";
import { AgentMode } from "../types/app-state";
import { DroppedItem } from "./DragCanvas";
import { cn } from "./ui/utils";

interface AgentInputBoxProps {
  onSubmit?: (prompt: string, mode: AgentMode) => void;
  onOpenHistory?: () => void;
  showHistoryButton?: boolean;
  selectedNodes?: DroppedItem[];
  onRemoveSelectedNode?: (nodeId: string) => void;
  currentMode: AgentMode;
  onModeChange: (mode: AgentMode) => void;
}

export function AgentInputBox({ 
  onSubmit, 
  onOpenHistory, 
  showHistoryButton = false,
  selectedNodes = [],
  onRemoveSelectedNode,
  currentMode,
  onModeChange
}: AgentInputBoxProps) {
  const [input, setInput] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const modes: { key: AgentMode['mode']; label: string; color: string }[] = [
    { key: "Tool Suggestion", label: "Tool Suggestion", color: "text-blue-600 dark:text-blue-400" },
    { key: "Point & Edit", label: "Point & Edit", color: "text-green-600 dark:text-green-400" },
    { key: "Generate", label: "Generate", color: "text-purple-600 dark:text-purple-400" },
  ];

  const handleSubmit = () => {
    if (input.trim()) {
      console.log("AgentInputBox 提交 - 模式:", currentMode, "输入:", input.trim());
      onSubmit?.(input.trim(), currentMode);
      setInput("");
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  };

  const handleModeChange = (mode: AgentMode['mode']) => {
    console.log("AgentInputBox 模式变更:", mode);
    if (mode === 'Point & Edit') {
      // In this component, we don't have enough info to create the full Point & Edit object.
      // The parent component should handle this transition logic.
      // We can pass a basic object and let the parent fill in the details.
      onModeChange({ mode: 'Point & Edit', nodetag: '' }); // Pass a placeholder
    } else {
      onModeChange({ mode });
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

  // Get suggestions based on selected mode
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
    <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 w-full max-w-2xl px-6">
      <div className="relative">
        {/* Main Input Container */}
        <div
          className={cn(
            "relative bg-white dark:bg-gray-900 rounded-3xl shadow-lg border transition-all duration-200",
            isFocused 
              ? "border-blue-500 dark:border-blue-400 shadow-xl ring-4 ring-blue-500/10 dark:ring-blue-400/10" 
              : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
          )}
        >
          {/* Top Bar with AI Indicator and Mode Selection */}
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-500 dark:text-blue-400" />
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">AI Agent</span>
              {/* <span className="text-xs text-muted-foreground">当前模式: {currentMode}</span> */}
            </div>
            
            <div className="flex items-center gap-1">
              {/* Mode Selection */}
              <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-full p-1">
                {modes.map((mode) => (
                  <button
                    key={mode.key}
                    onClick={() => handleModeChange(mode.key)}
                    className={cn(
                      "px-3 py-1 text-xs font-medium rounded-full transition-all duration-200",
                      currentMode.mode === mode.key
                        ? "bg-white dark:bg-gray-700 shadow-sm " + mode.color
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {/* History Button */}
              {showHistoryButton && (
                <button
                  onClick={onOpenHistory}
                  className="ml-2 p-2 text-muted-foreground hover:text-foreground hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
                >
                  <MessageSquare className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Selected Nodes Display (Point & Edit mode only) */}
          {currentMode.mode === "Point & Edit" && selectedNodes.length > 0 && (
            <div className="px-4 pt-3 pb-2 border-b border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-1 mb-2">
                <span className="text-xs text-green-600 dark:text-green-400 font-medium">已选择的节点:</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {selectedNodes.map((node) => (
                  <div
                    key={node.id}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300 text-xs rounded-full border border-green-200 dark:border-green-800"
                  >
                    <span className="truncate max-w-20">{node.name}</span>
                    <button
                      onClick={() => onRemoveSelectedNode?.(node.id)}
                      className="hover:bg-green-100 dark:hover:bg-green-900/50 rounded-full p-0.5 transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Input Area */}
          <div className="p-4">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder={
                currentMode.mode === "Tool Suggestion" 
                  ? "描述您需要的功能，AI将为您推荐合适的工具..."
                  : currentMode.mode === "Point & Edit"
                  ? selectedNodes.length > 0 
                    ? "询问如何配置或使用选中的节点..."
                    : "先选择节点，然后询问如何配置或使用..."
                  : "描述您想要创建的工作流..."
              }
              className="w-full resize-none bg-transparent border-none outline-none text-foreground placeholder-muted-foreground text-sm leading-relaxed min-h-[20px] max-h-[100px]"
              rows={1}
            />
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-between px-4 pb-4">
            <span className="text-xs text-muted-foreground">
              {input.length}/2000
            </span>

            <button
              onClick={handleSubmit}
              disabled={!input.trim() || (currentMode.mode === "Point & Edit" && selectedNodes.length === 0)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm transition-all duration-200",
                input.trim() && (currentMode.mode !== "Point & Edit" || selectedNodes.length > 0)
                  ? "bg-blue-600 hover:bg-blue-700 text-white shadow-md hover:shadow-lg transform hover:scale-105"
                  : "bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed"
              )}
            >
              <Send className="h-4 w-4" />
              发送
            </button>
          </div>
        </div>

        {/* Suggestions (when empty) */}
        {!input && (
          <div className="absolute -top-14 left-1/2 transform -translate-x-1/2 flex gap-7">
            {suggestions.slice(0, 2).map((suggestion, index) => (
              <button
                key={index}
                onClick={() => setInput(suggestion)}
                className="px-4 py-2 text-sm bg-gradient-to-r to-indigo-50 dark:from-gray-800 dark:to-gray-700 border border-blue-200 dark:border-gray-600 rounded-xl text-gray-700 dark:text-gray-300 hover:text-blue-700 dark:hover:text-blue-300 hover:border-blue-300 dark:hover:border-blue-500 hover:shadow-lg hover:scale-105 transition-all duration-200 whitespace-nowrap font-medium"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
