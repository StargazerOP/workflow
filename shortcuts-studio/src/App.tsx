import { useState } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { ThreeLevelSidebar } from "./components/ThreeLevelSidebar";
import { DragCanvas } from "./components/DragCanvas";
import { AgentMode, SuggestionItem } from "./types/app-state";
import { toast } from "sonner@2.0.3";

export default function App() {
  const [currentMode, setCurrentMode] =
    useState<AgentMode>("Generate");
  const [suggestions, setSuggestions] = useState<
    SuggestionItem[]
  >([]);
  const [
    nextStepPredictionEnabled,
    setNextStepPredictionEnabled,
  ] = useState(false);

  const handleModeChange = (mode: AgentMode) => {
    console.log("App.tsx - 模式变更:", mode);
    setCurrentMode(mode);
  };

  const handlePromptSubmit = (
    prompt: string,
    mode: AgentMode,
  ) => {
    console.log(
      "App.tsx - 用户提交的提示词:",
      prompt,
      "模式:",
      mode,
      "当前状态模式:",
      currentMode,
    );

    toast.success("收到您的请求，正在处理中...", {
      description:
        prompt.length > 50
          ? prompt.substring(0, 50) + "..."
          : prompt,
    });

    // Handle different modes
    if (mode === "Tool Suggestion") {
      // Simulate AI suggestion response
      setTimeout(() => {
        const newSuggestions: SuggestionItem[] = [
          {
            name: "Suggestion Tool",
            description: "AI推荐的工具",
          },
          { name: "PDF Parser", description: "解析PDF文档" },
          { name: "Email Sender", description: "发送邮件通知" },
        ];
        setSuggestions(newSuggestions);

        toast.info("AI建议", {
          description: "已为您生成工具建议，请查看左侧侧边栏。",
        });
      }, 2000);
    } else if (mode === "Point & Edit") {
      setTimeout(() => {
        toast.info("节点分析", {
          description: "正在分析您选择的节点...",
        });
      }, 1000);
    } else {
      // Generate mode
      setTimeout(() => {
        toast.info("生成完成", {
          description: "正在帮你生成工作流建议...",
        });
      }, 2000);
    }
  };

  const handleAddCustomAction = () => {
    toast.info("功能开发中", {
      description: "自定义动作功能即将推出！",
    });
  };

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="h-screen flex bg-background">
        {/* Sidebar */}
        <ThreeLevelSidebar
          suggestions={suggestions}
          onAddCustomAction={handleAddCustomAction}
          nextStepPredictionEnabled={nextStepPredictionEnabled}
          onNextStepPredictionToggle={
            setNextStepPredictionEnabled
          }
        />

        {/* Main Canvas Area */}
        <DragCanvas
          onPromptSubmit={handlePromptSubmit}
          currentMode={currentMode}
          onModeChange={handleModeChange}
          nextStepPredictionEnabled={nextStepPredictionEnabled}
        />
      </div>
    </DndProvider>
  );
}