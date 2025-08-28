"use client";

import { useState, useCallback, useEffect } from "react";
import { X, Sparkles, Save, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { DroppedItem } from "./DragCanvas";

interface NodeEditPanelProps {
  isOpen: boolean;
  node: DroppedItem | null;
  onClose: () => void;
  onAIAssist: (nodeId: string, content: string) => void;
  onSave: (nodeId: string, parameters: { param1: string; param2: string; param3: string }) => void;
}

interface Parameter {
  key: string;
  label: string;
  description: string;
  value: string;
  isAIFilled: boolean;
  isModified: boolean;
}

export function NodeEditPanel({ isOpen, node, onClose, onAIAssist, onSave }: NodeEditPanelProps) {
  const [parameters, setParameters] = useState<Parameter[]>([
    {
      key: "param1",
      label: "参数1", 
      description: "参数1的描述",
      value: "",
      isAIFilled: false,
      isModified: false
    },
    {
      key: "param2",
      label: "参数2",
      description: "参数2的描述", 
      value: "",
      isAIFilled: false,
      isModified: false
    },
    {
      key: "param3",
      label: "参数3",
      description: "参数3的描述",
      value: "",
      isAIFilled: false,
      isModified: false
    }
  ]);

  const [isLoading, setIsLoading] = useState(false);

  // Reset parameters when node changes
  useEffect(() => {
    if (node) {
      setParameters([
        {
          key: "param1",
          label: "参数1", 
          description: "参数1的描述",
          value: node.parameters?.param1 || "",
          isAIFilled: false,
          isModified: false
        },
        {
          key: "param2",
          label: "参数2",
          description: "参数2的描述", 
          value: node.parameters?.param2 || "",
          isAIFilled: false,
          isModified: false
        },
        {
          key: "param3",
          label: "参数3",
          description: "参数3的描述",
          value: node.parameters?.param3 || "",
          isAIFilled: false,
          isModified: false
        }
      ]);
    }
  }, [node]);

  const handleParameterChange = useCallback((key: string, value: string) => {
    setParameters(prev => prev.map(param => 
      param.key === key 
        ? { 
            ...param, 
            value, 
            isModified: param.isAIFilled && value !== param.value,
            isAIFilled: param.isAIFilled && value === param.value ? param.isAIFilled : false
          }
        : param
    ));
  }, []);

  const handleAIFill = useCallback(async () => {
    if (!node) return;
    
    setIsLoading(true);
    
    // Simulate AI response
    setTimeout(() => {
      setParameters(prev => prev.map(param => ({
        ...param,
        value: `${param.label}的内容`,
        isAIFilled: true,
        isModified: false
      })));
      setIsLoading(false);
      
      // Call the AI assist callback
      onAIAssist(node.id, "AI填充了所有参数");
    }, 1500);
  }, [node, onAIAssist]);

  const handleReset = useCallback(() => {
    setParameters(prev => prev.map(param => ({
      ...param,
      value: "",
      isAIFilled: false,
      isModified: false
    })));
  }, []);

  const handleSave = useCallback(() => {
    if (!node) return;
    
    const paramValues = {
      param1: parameters.find(p => p.key === "param1")?.value || "",
      param2: parameters.find(p => p.key === "param2")?.value || "",
      param3: parameters.find(p => p.key === "param3")?.value || ""
    };
    
    onSave(node.id, paramValues);
    onClose();
  }, [node, parameters, onSave, onClose]);

  const getInputBackgroundColor = (param: Parameter) => {
    if (param.isAIFilled && !param.isModified) {
      return "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800";
    }
    return "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700";
  };

  if (!node) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-40"
            onClick={onClose}
          />
          
          {/* Panel */}
          <motion.div
            initial={{ x: "100%", opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed right-4 top-4 bottom-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl z-50 flex flex-col w-96"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                  <span className="text-blue-600 dark:text-blue-400 font-medium text-sm">
                    {node.category.charAt(0)}
                  </span>
                </div>
                <div>
                  <h3 className="font-medium text-foreground">{node.name}</h3>
                  <p className="text-sm text-muted-foreground">{node.category} • {node.subcategory}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-foreground">参数配置</h4>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleReset}
                      className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      title="重置参数"
                    >
                      <RotateCcw className="h-4 w-4 text-gray-500" />
                    </button>
                    <button
                      onClick={handleAIFill}
                      disabled={isLoading}
                      className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg transition-colors"
                    >
                      <Sparkles className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                      {isLoading ? "AI填充中..." : "AI帮助填充"}
                    </button>
                  </div>
                </div>

                {/* Parameters */}
                <div className="space-y-4">
                  {parameters.map((param) => (
                    <div key={param.key} className="space-y-2">
                      <label className="block text-sm font-medium text-foreground">
                        {param.label}
                      </label>
                      <p className="text-xs text-muted-foreground">
                        {param.description}
                      </p>
                      <input
                        type="text"
                        value={param.value}
                        onChange={(e) => handleParameterChange(param.key, e.target.value)}
                        placeholder={`请输入${param.label}`}
                        className={`w-full px-3 py-2 border rounded-lg text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 ${getInputBackgroundColor(param)}`}
                      />
                      {param.isAIFilled && !param.isModified && (
                        <div className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                          <Sparkles className="h-3 w-3" />
                          AI已填充
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Description */}
                <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <h5 className="font-medium text-foreground mb-2">节点说明</h5>
                  <p className="text-sm text-muted-foreground">
                    这是一个 <span className="font-medium">{node.name}</span> 动作节点，
                    属于 <span className="font-medium">{node.category}</span> 分类。
                    配置好参数后，这个节点将在工作流中执行相应的操作。
                  </p>
                </div>

                {/* Usage Tips */}
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                  <h5 className="font-medium text-blue-900 dark:text-blue-100 mb-2">💡 使用提示</h5>
                  <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                    <li>• 点击"AI帮助填充"让AI为您智能配置参数</li>
                    <li>• AI填充的参数会显示蓝色背景</li>
                    <li>• 您可以随时修改AI填充的参数</li>
                    <li>• 修改后的参数会恢复白色背景</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between p-4 border-t border-gray-200 dark:border-gray-700 flex-shrink-0">
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
              >
                <Save className="h-4 w-4" />
                保存配置
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}