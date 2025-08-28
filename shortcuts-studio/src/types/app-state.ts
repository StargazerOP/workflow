export type AgentMode =
  | { mode: "Tool Suggestion" }
  | { mode: "Point & Edit"; nodetag: string }
  | { mode: "Generate" };

export interface ChatMessage {
  id: string;
  content: string;
  role: "user" | "assistant";
  timestamp: Date;
  mode: AgentMode['mode'];
}

export interface Connection {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  fromPoint: "right" | "left";
  toPoint: "right" | "left";
}

export interface SuggestionItem {
  name: string;
  description?: string;
}
