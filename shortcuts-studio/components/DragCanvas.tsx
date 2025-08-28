"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useDrop } from "react-dnd";
import { CanvasNode } from "./CanvasNode";
import { AgentInputBox } from "./AgentInputBox";
import { ChatHistoryPanel } from "./ChatHistoryPanel";
import { NodeEditPanel } from "./NodeEditPanel";
import { ChatMessage, AgentMode, Connection } from "../types/app-state";

export interface DroppedItem {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  x: number;
  y: number;
  parameters?: {
    param1: string;
    param2: string;
    param3: string;
  };
}

interface DragCanvasProps {
  onPromptSubmit?: (prompt: string, mode: AgentMode) => void;
  currentMode: AgentMode;
  onModeChange: (mode: AgentMode) => void;
  nextStepPredictionEnabled?: boolean;
}

export function DragCanvas({ onPromptSubmit, currentMode, onModeChange, nextStepPredictionEnabled = false }: DragCanvasProps) {
  const [droppedItems, setDroppedItems] = useState<DroppedItem[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatHistoryOpen, setIsChatHistoryOpen] = useState(false);
  const [selectedNodes, setSelectedNodes] = useState<Set<string>>(new Set());
  const [editingNode, setEditingNode] = useState<DroppedItem | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionStart, setConnectionStart] = useState<{ nodeId: string; point: "left" | "right" } | null>(null);
  const [isDraggingConnection, setIsDraggingConnection] = useState(false);
  const [dragConnection, setDragConnection] = useState<{ x: number; y: number } | null>(null);
  
  // Next step prediction state
  const [suggestedNode, setSuggestedNode] = useState<DroppedItem | null>(null);
  const [suggestedConnection, setSuggestedConnection] = useState<Connection | null>(null);
  
  // Canvas zoom and pan state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState({ x: 0, y: 0 });
  
  const canvasRef = useRef<HTMLDivElement>(null);

  const clearSuggestions = useCallback(() => {
    setSuggestedNode(null);
    setSuggestedConnection(null);
  }, []);

  // Clear suggestions when user drags new items or creates new connections
  const handleDropWithClearSuggestions = useCallback((item: { name: string; category: string; subcategory: string }, monitor: any) => {
    clearSuggestions();
    
    const clientOffset = monitor.getClientOffset();
    
    if (clientOffset && canvasRef.current) {
      const canvasRect = canvasRef.current.getBoundingClientRect();
      // Adjust for zoom and pan
      const x = (clientOffset.x - canvasRect.left - pan.x) / zoom;
      const y = (clientOffset.y - canvasRect.top - pan.y) / zoom;
      
      const newItem: DroppedItem = {
        id: `${item.category}-${item.subcategory}-${item.name}-${Date.now()}`,
        name: item.name,
        category: item.category,
        subcategory: item.subcategory,
        x: Math.max(0, x - 75),
        y: Math.max(0, y - 20),
      };
      
      setDroppedItems(prev => [...prev, newItem]);
    }
  }, [clearSuggestions, pan.x, pan.y, zoom]);

  const [{ isOver }, drop] = useDrop(() => ({
    accept: "ACTION_ITEM",
    drop: handleDropWithClearSuggestions,
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
    }),
  }));

  // Zoom controls
  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev * 1.2, 3));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev / 1.2, 0.3));
  }, []);

  const handleResetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Mouse wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setZoom(prev => Math.max(0.3, Math.min(3, prev * delta)));
    }
  }, []);

  // Pan functionality
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) { // Middle mouse or Alt+Left click
      e.preventDefault();
      setIsPanning(true);
      setLastPanPoint({ x: e.clientX, y: e.clientY });
    }
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      const dx = e.clientX - lastPanPoint.x;
      const dy = e.clientY - lastPanPoint.y;
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      setLastPanPoint({ x: e.clientX, y: e.clientY });
    }
    
    // Handle drag connection
    if (isDraggingConnection && connectionStart && canvasRef.current) {
      const canvasRect = canvasRef.current.getBoundingClientRect();
      const x = (e.clientX - canvasRect.left - pan.x) / zoom;
      const y = (e.clientY - canvasRect.top - pan.y) / zoom;
      setDragConnection({ x, y });
    }
  }, [isPanning, lastPanPoint, isDraggingConnection, connectionStart, pan.x, pan.y, zoom]);

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  const handleDeleteNode = useCallback((id: string) => {
    setDroppedItems(prev => prev.filter(item => item.id !== id));
    setSelectedNodes(prev => {
      const newSet = new Set(prev);
      newSet.delete(id);
      return newSet;
    });
    // Remove connections involving this node
    setConnections(prev => prev.filter(conn => conn.fromNodeId !== id && conn.toNodeId !== id));
  }, []);

  // Real-time node moving during drag
  const handleMoveNodeRealtime = useCallback((id: string, x: number, y: number) => {
    setDroppedItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, x: x / zoom, y: y / zoom } : item
      )
    );
  }, [zoom]);

  // Final node positioning after drag end
  const handleMoveNode = useCallback((id: string, x: number, y: number) => {
    setDroppedItems(prev => 
      prev.map(item => 
        item.id === id ? { ...item, x: x / zoom, y: y / zoom } : item
      )
    );
  }, [zoom]);

  const handlePromptSubmit = useCallback((prompt: string, mode: AgentMode) => {
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      content: prompt,
      role: "user",
      timestamp: new Date(),
      mode,
    };

    setChatMessages(prev => [...prev, userMessage]);

    // Generate AI response based on mode
    let aiResponse = "";
    if (mode === "Tool Suggestion") {
      aiResponse = "我帮你搜索到了可能有用的action，请在左侧侧边栏查看～";
    } else if (mode === "Point & Edit") {
      const selectedNodeNames = Array.from(selectedNodes).map(id => {
        const node = droppedItems.find(item => item.id === id);
        return node?.name;
      }).filter(Boolean);
      
      if (selectedNodeNames.length > 0) {
        aiResponse = `你选择的action是：${selectedNodeNames.join(", ")}，我将为你做出解答`;
      } else {
        aiResponse = "请先选择要编辑的节点，然后再提问。";
      }
    } else {
      aiResponse = "正在帮你生成...";
    }

    const aiMessage: ChatMessage = {
      id: `ai-${Date.now()}`,
      content: aiResponse,
      role: "assistant",
      timestamp: new Date(),
      mode,
    };

    setTimeout(() => {
      setChatMessages(prev => [...prev, aiMessage]);
    }, 1000);

    // Open chat history for all modes now
    setIsChatHistoryOpen(true);

    onPromptSubmit?.(prompt, mode);
  }, [selectedNodes, droppedItems, onPromptSubmit]);

  const handleNextStepPrediction = useCallback((nodeId: string) => {
    const clickedNode = droppedItems.find(item => item.id === nodeId);
    if (!clickedNode) return;

    // Check if the clicked node has connections on the left (incoming connections)
    const hasIncomingConnections = connections.some(conn => conn.toNodeId === nodeId);
    
    if (hasIncomingConnections) {
      // Clear any existing suggestion
      setSuggestedNode(null);
      setSuggestedConnection(null);
      
      // Create a suggested action node to the right of the clicked node
      const suggestedAction: DroppedItem = {
        id: `suggested-${Date.now()}`,
        name: "Suggested Action",
        category: "Suggestion",
        subcategory: "AI Generated",
        x: clickedNode.x + 200,
        y: clickedNode.y,
      };
      
      // Create a suggested connection
      const suggestedConn: Connection = {
        id: `suggested-connection-${Date.now()}`,
        fromNodeId: nodeId,
        toNodeId: suggestedAction.id,
        fromPoint: "right",
        toPoint: "left",
      };
      
      setSuggestedNode(suggestedAction);
      setSuggestedConnection(suggestedConn);
    }
  }, [droppedItems, connections]);

  const handleNodeClick = useCallback((nodeId: string) => {
    console.log('handleNodeClick called with:', nodeId, 'currentMode:', currentMode);

    if (currentMode === "Point & Edit") {
      setSelectedNodes(prev => {
        const newSet = new Set(prev);
        if (newSet.has(nodeId)) {
          newSet.delete(nodeId);
        } else {
          newSet.add(nodeId);
        }
        
        console.log('Selected nodes updated:', Array.from(newSet));
        
        return newSet;
      });
    }
    
    // Handle next step prediction
    if (nextStepPredictionEnabled) {
      handleNextStepPrediction(nodeId);
    }
  }, [currentMode, nextStepPredictionEnabled, handleNextStepPrediction]);

  const handleSuggestedNodeDoubleClick = useCallback(() => {
    if (suggestedNode && suggestedConnection) {
      // Accept the suggestion: add to actual nodes and connections
      setDroppedItems(prev => [...prev, suggestedNode]);
      setConnections(prev => [...prev, suggestedConnection]);
      
      // Clear suggestions
      setSuggestedNode(null);
      setSuggestedConnection(null);
    }
  }, [suggestedNode, suggestedConnection]);

  const handleRemoveSelectedNode = useCallback((nodeId: string) => {
    setSelectedNodes(prev => {
      const newSet = new Set(prev);
      newSet.delete(nodeId);
      return newSet;
    });
  }, []);

  const handleNodeDoubleClick = useCallback((node: DroppedItem) => {
    setEditingNode(node);
  }, []);

  const handleAIAssist = useCallback((nodeId: string, content: string) => {
    console.log("AI assist for node:", nodeId, "with content:", content);
    // Implement AI assistance logic here
  }, []);

  const handleNodeParametersSave = useCallback((nodeId: string, parameters: { param1: string; param2: string; param3: string }) => {
    setDroppedItems(prev => 
      prev.map(item => 
        item.id === nodeId ? { ...item, parameters } : item
      )
    );
  }, []);

  const handleNewChat = useCallback(() => {
    setChatMessages([]);
    setSelectedNodes(new Set()); // Clear selections on new chat
  }, []);

  const handleLoadSession = useCallback((messages: ChatMessage[], mode: AgentMode) => {
    console.log("DragCanvas - 加载会话:", messages.length, "条消息, 模式:", mode);
    setChatMessages(messages);
    onModeChange(mode);
    setSelectedNodes(new Set()); // Clear selections when loading session
  }, [onModeChange]);

  const handleConnectionPointClick = useCallback((nodeId: string, point: "left" | "right") => {
    if (!isConnecting) {
      // Clear suggestions when starting new connection
      clearSuggestions();
      // Start connection mode
      setIsConnecting(true);
      setConnectionStart({ nodeId, point });
      setIsDraggingConnection(true);
    } else if (connectionStart && connectionStart.nodeId !== nodeId) {
      // Complete connection
      clearSuggestions();
      const newConnection: Connection = {
        id: `connection-${Date.now()}`,
        fromNodeId: connectionStart.nodeId,
        toNodeId: nodeId,
        fromPoint: connectionStart.point,
        toPoint: point,
      };
      setConnections(prev => [...prev, newConnection]);
      setIsConnecting(false);
      setConnectionStart(null);
      setIsDraggingConnection(false);
      setDragConnection(null);
    } else {
      // Cancel connection
      setIsConnecting(false);
      setConnectionStart(null);
      setIsDraggingConnection(false);
      setDragConnection(null);
    }
  }, [isConnecting, connectionStart, clearSuggestions]);

  // Delete connection on right click
  const handleConnectionRightClick = useCallback((e: React.MouseEvent, connectionId: string) => {
    e.preventDefault();
    setConnections(prev => prev.filter(conn => conn.id !== connectionId));
  }, []);

  // Clear selections when mode changes
  const handleModeChange = useCallback((mode: AgentMode) => {
    // Always clear selections when mode changes
    setSelectedNodes(new Set());
    onModeChange(mode);
  }, [onModeChange]);

  // Close chat history and show input box
  const handleCloseChatHistory = useCallback(() => {
    setIsChatHistoryOpen(false);
  }, []);

  // Cancel connection on canvas click
  const handleCanvasClick = useCallback(() => {
    if (isConnecting) {
      setIsConnecting(false);
      setConnectionStart(null);
      setIsDraggingConnection(false);
      setDragConnection(null);
    }
    if (currentMode === "Point & Edit") {
      setSelectedNodes(new Set());
    }
  }, [isConnecting, currentMode]);

  const isSelectionMode = currentMode === "Point & Edit";
  console.log('Current mode:', currentMode, 'isSelectionMode:', isSelectionMode);
  const showInputBox = !isChatHistoryOpen;
  
  // Get suggested connection path
  const getSuggestedConnectionPath = () => {
    if (!suggestedConnection || !suggestedNode) return "";

    const fromNode = droppedItems.find(item => item.id === suggestedConnection.fromNodeId);
    if (!fromNode) return "";

    const contentOffsetY = 32;
    const contentHeight = 50;
    
    const fromX = fromNode.x + (suggestedConnection.fromPoint === "right" ? 150 : 0);
    const fromY = fromNode.y + contentOffsetY + (contentHeight / 2);
    const toX = suggestedNode.x + (suggestedConnection.toPoint === "right" ? 150 : 0);
    const toY = suggestedNode.y + contentOffsetY + (contentHeight / 2);

    const controlX1 = fromX + 50;
    const controlX2 = toX - 50;

    return `M ${fromX} ${fromY} C ${controlX1} ${fromY}, ${controlX2} ${toY}, ${toX} ${toY}`;
  };

  // Function to get connection line path
  const getConnectionPath = (connection: Connection) => {
    const fromNode = droppedItems.find(item => item.id === connection.fromNodeId);
    const toNode = droppedItems.find(item => item.id === connection.toNodeId);
    
    if (!fromNode || !toNode) return "";

    // Adjust positions for connection points - align to content area (excluding header)
    // Header is approximately 32px height + padding, content area starts around y+32
    const contentOffsetY = 32; // Height of compact header + padding
    const contentHeight = 50; // Approximate height of content area
    
    const fromX = fromNode.x + (connection.fromPoint === "right" ? 150 : 0);
    const fromY = fromNode.y + contentOffsetY + (contentHeight / 2); // Center of content area
    const toX = toNode.x + (connection.toPoint === "right" ? 150 : 0);
    const toY = toNode.y + contentOffsetY + (contentHeight / 2);

    const controlX1 = fromX + 50;
    const controlX2 = toX - 50;

    return `M ${fromX} ${fromY} C ${controlX1} ${fromY}, ${controlX2} ${toY}, ${toX} ${toY}`;
  };

  // Function to get drag connection path
  const getDragConnectionPath = () => {
    if (!connectionStart || !dragConnection) return "";

    const fromNode = droppedItems.find(item => item.id === connectionStart.nodeId);
    if (!fromNode) return "";

    // Use same content area alignment
    const contentOffsetY = 32;
    const contentHeight = 50;
    
    const fromX = fromNode.x + (connectionStart.point === "right" ? 150 : 0);
    const fromY = fromNode.y + contentOffsetY + (contentHeight / 2);
    const toX = dragConnection.x;
    const toY = dragConnection.y;

    const controlX1 = fromX + 50;
    const controlX2 = toX - 50;

    return `M ${fromX} ${fromY} C ${controlX1} ${fromY}, ${controlX2} ${toY}, ${toX} ${toY}`;
  };

  // Get selected nodes as array for AgentInputBox
  const selectedNodesArray = Array.from(selectedNodes).map(id => 
    droppedItems.find(item => item.id === id)
  ).filter((node): node is DroppedItem => node !== undefined);

  return (
    <div className="flex-1 flex flex-col h-full relative">
      {/* Zoom Controls */}
      <div className="absolute top-4 left-4 z-30 flex flex-col gap-1 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 p-1">
        <button
          onClick={handleZoomIn}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-sm font-medium"
          title="放大 (Ctrl+滚轮)"
        >
          +
        </button>
        <button
          onClick={handleResetZoom}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-xs"
          title="重置缩放"
        >
          1:1
        </button>
        <button
          onClick={handleZoomOut}
          className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-sm font-medium"
          title="缩小 (Ctrl+滚轮)"
        >
          −
        </button>
      </div>

      {/* Canvas Area */}
      <div
        ref={(el) => {
          drop(el);
          canvasRef.current = el;
        }}
        id="canvas-area"
        className={cn(
          "flex-1 relative overflow-hidden cursor-grab",
          isOver 
            ? 'bg-blue-50 dark:bg-blue-950/20' 
            : 'bg-gray-50/50 dark:bg-gray-950/50',
          isPanning && "cursor-grabbing"
        )}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleCanvasClick}
      >
        {/* Transformed Content */}
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
            width: `${100 / zoom}%`,
            height: `${100 / zoom}%`,
            backgroundImage: `radial-gradient(circle, #e5e7eb 1px, transparent 1px)`,
            backgroundSize: `${20 / zoom}px ${20 / zoom}px`,
            backgroundPosition: `${10 / zoom}px ${10 / zoom}px`
          }}
          className="absolute inset-0"
        >
          {/* SVG for connections */}
          <svg className="absolute inset-0 pointer-events-none z-10" style={{ width: '100%', height: '100%' }}>
            {/* Existing connections */}
            {connections.map((connection) => {
              const path = getConnectionPath(connection);
              return (
                <g key={connection.id}>
                  <path
                    d={path}
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="none"
                    markerEnd="url(#arrowhead)"
                    onContextMenu={(e) => handleConnectionRightClick(e, connection.id)}
                    style={{ pointerEvents: 'stroke', strokeWidth: Math.max(1 / zoom, 2) }}
                    className="cursor-context-menu"
                  />
                </g>
              );
            })}
            
            {/* Drag connection */}
            {isDraggingConnection && connectionStart && dragConnection && (
              <path
                d={getDragConnectionPath()}
                stroke="#10b981"
                strokeWidth={2}
                fill="none"
                markerEnd="url(#arrowhead-green)"
                strokeDasharray={`${5 / zoom},${5 / zoom}`}
              />
            )}
            
            {/* Suggested connection */}
            {suggestedConnection && suggestedNode && (
              <path
                d={getSuggestedConnectionPath()}
                stroke="#9ca3af"
                strokeWidth={2}
                fill="none"
                markerEnd="url(#arrowhead-gray)"
                strokeDasharray={`${8 / zoom},${4 / zoom}`}
              />
            )}
            
            {/* Arrow marker definitions */}
            <defs>
              <marker
                id="arrowhead"
                markerWidth="10"
                markerHeight="7"
                refX="9"
                refY="3.5"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <polygon
                  points="0 0, 10 3.5, 0 7"
                  fill="#3b82f6"
                />
              </marker>
              <marker
                id="arrowhead-green"
                markerWidth="10"
                markerHeight="7"
                refX="9"
                refY="3.5"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <polygon
                  points="0 0, 10 3.5, 0 7"
                  fill="#10b981"
                />
              </marker>
              <marker
                id="arrowhead-gray"
                markerWidth="10"
                markerHeight="7"
                refX="9"
                refY="3.5"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <polygon
                  points="0 0, 10 3.5, 0 7"
                  fill="#9ca3af"
                />
              </marker>
            </defs>
          </svg>

          {/* Drop Hint */}
          {droppedItems.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                  <svg className="w-8 h-8 text-gray-400 dark:text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <p className="text-muted-foreground">从左侧拖拽动作项到画布</p>
                <p className="text-sm text-muted-foreground mt-1">创建您的工作流</p>
                <div className="mt-4 text-xs text-muted-foreground">
                  <p>💡 Ctrl+滚轮缩放 | Alt+拖拽平移</p>
                </div>
              </div>
            </div>
          )}

          {/* Canvas Nodes */}
          {droppedItems.map((item) => (
            console.log('Rendering node:', item.id, 'isSelectionMode:', isSelectionMode),
            <CanvasNode
              key={item.id}
              item={item}
              onDelete={handleDeleteNode}
              onMove={handleMoveNode}
              onMoveRealtime={handleMoveNodeRealtime}
              onDoubleClick={handleNodeDoubleClick}
              isSelected={selectedNodes.has(item.id)}
              onSelect={handleNodeClick}
              isSelectionMode={isSelectionMode}
              onConnectionPointClick={handleConnectionPointClick}
              isConnecting={isConnecting}
              connectionStart={connectionStart}
              zoom={zoom}
            />
          ))}
          
          {/* Suggested Node */}
          {suggestedNode && (
            <div
              className="absolute bg-gray-100 dark:bg-gray-800 border-2 border-dashed border-gray-400 dark:border-gray-600 rounded-lg shadow-lg min-w-[150px] opacity-70"
              style={{
                left: `${suggestedNode.x}px`,
                top: `${suggestedNode.y}px`,
              }}
              onDoubleClick={handleSuggestedNodeDoubleClick}
            >
              {/* Compact Header */}
              <div className="flex items-center justify-between p-2 bg-gray-200 dark:bg-gray-700 rounded-t-lg border-b border-gray-300 dark:border-gray-600">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-xs font-medium text-gray-600 dark:text-gray-400">
                      {suggestedNode.category}
                    </div>
                    <div className="truncate text-xs text-gray-500 dark:text-gray-500">
                      {suggestedNode.subcategory}
                    </div>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="p-2">
                <div className="font-medium text-gray-600 dark:text-gray-400 mb-1 text-sm">
                  {suggestedNode.name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-500">
                  双击采纳此建议
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Mode Indicators */}
        {isSelectionMode && (
          <div className="absolute top-13 left-20 bg-green-100 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2 z-20">
            <p className="text-sm text-green-700 dark:text-green-300">
              🖱️ 点击节点进行选择 • 已选择 {selectedNodes.size} 个节点
            </p>
            <p className="text-xs text-green-600 dark:text-green-400 mt-1">
              提示：直接点击节点内容区域即可选择
            </p>
          </div>
        )}

        {isConnecting && (
          <div className="absolute top-4 right-4 bg-blue-100 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2 z-20">
            <p className="text-sm text-blue-700 dark:text-blue-300">
              {isDraggingConnection ? "拖拽到目标节点完成连线" : "点击另一个节点的连接点完成连线"}
            </p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
              提示：蓝色=输出端点，绿色=输入端点
            </p>
          </div>
        )}

        {/* Drop Overlay */}
        {isOver && (
          <div className="absolute inset-0 border-2 border-dashed border-blue-400 dark:border-blue-500 rounded-lg pointer-events-none z-10">
            <div className="absolute inset-0 bg-blue-100/20 dark:bg-blue-900/20 rounded-lg" />
          </div>
        )}
      </div>

      {/* Agent Input Box */}
      {showInputBox && (
        <div className="relative z-10">
          <AgentInputBox 
            onSubmit={handlePromptSubmit}
            onOpenHistory={() => setIsChatHistoryOpen(true)}
            showHistoryButton={chatMessages.length > 0}
            selectedNodes={selectedNodesArray}
            onRemoveSelectedNode={handleRemoveSelectedNode}
            currentMode={currentMode}
            onModeChange={onModeChange}
          />
        </div>
      )}

      {/* Chat History Panel */}
      <ChatHistoryPanel
        isOpen={isChatHistoryOpen}
        messages={chatMessages}
        onClose={handleCloseChatHistory}
        onNewChat={handleNewChat}
        onSubmit={handlePromptSubmit}
        currentMode={currentMode}
        onModeChange={onModeChange}
        onLoadSession={handleLoadSession}
      />

      {/* Node Edit Panel */}
      <NodeEditPanel
        isOpen={!!editingNode}
        node={editingNode}
        onClose={() => setEditingNode(null)}
        onAIAssist={handleAIAssist}
        onSave={handleNodeParametersSave}
      />
    </div>
  );
}

function cn(...classes: string[]) {
  return classes.filter(Boolean).join(' ');
}