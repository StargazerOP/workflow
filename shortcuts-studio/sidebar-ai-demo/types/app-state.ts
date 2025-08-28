export type AgentMode = "Tool Suggestion" | "Point & Edit" | "Generate";

export interface SuggestionItem {
  name: string;
  description: string;
}

export interface ChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant";
  timestamp: Date;
  mode: AgentMode;
}

export interface Connection {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  fromPoint: "left" | "right";
  toPoint: "left" | "right";
}