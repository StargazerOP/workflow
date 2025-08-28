// 主要组件导出
export { ThreeLevelSidebar } from "./components/ThreeLevelSidebar";
export { AgentInputBox } from "./components/AgentInputBox"; 
export { ChatHistoryPanel } from "./components/ChatHistoryPanel";
export { getCategoryIcon } from "./components/CategoryIcons";

// 类型定义导出
export type { AgentMode, SuggestionItem, ChatMessage, Connection } from "./types/app-state";
export type { SidebarData } from "./types/sidebar-data";
export { sidebarData } from "./types/sidebar-data";

// 工具函数导出
export { cn } from "./components/utils";

// 演示组件导出
export { SidebarAIDemo } from "./demo/SidebarAIDemo";
export { default as SidebarAIDemoDefault } from "./demo/SidebarAIDemo";