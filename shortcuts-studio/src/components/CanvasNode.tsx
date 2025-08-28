"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useDrag } from "react-dnd";
import { MoreHorizontal, X, GripVertical } from "lucide-react";
import type { DroppedItem } from "./DragCanvas";

interface CanvasNodeProps {
  item: DroppedItem;
  onDelete: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onMoveRealtime?: (id: string, x: number, y: number) => void;
  onDoubleClick: (item: DroppedItem) => void;
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  isSelectionMode?: boolean;
  onConnectionPointClick?: (nodeId: string, point: "left" | "right") => void;
  isConnecting?: boolean;
  connectionStart?: { nodeId: string; point: "left" | "right" } | null;
  zoom?: number;
}

export function CanvasNode({ 
  item, 
  onDelete, 
  onMove, 
  onMoveRealtime,
  onDoubleClick,
  isSelected = false,
  onSelect,
  isSelectionMode = false,
  onConnectionPointClick,
  isConnecting = false,
  connectionStart,
  zoom = 1
}: CanvasNodeProps) {
  const [isDraggingHandle, setIsDraggingHandle] = useState(false);
  const dragHandleRef = useRef<HTMLDivElement>(null);

  const [{ isDragging }, drag, preview] = useDrag({
    type: "CANVAS_NODE",
    item: () => ({ id: item.id, x: item.x * zoom, y: item.y * zoom }),
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
    end: (draggedItem, monitor) => {
      const clientOffset = monitor.getClientOffset();
      
      if (clientOffset) {
        const canvasRect = document.getElementById('canvas-area')?.getBoundingClientRect();
        if (canvasRect) {
          // Get current pan and zoom from DragCanvas
          const canvasElement = document.getElementById('canvas-area');
          const transform = canvasElement?.children[0]?.getAttribute('style');
          let panX = 0, panY = 0, currentZoom = 1;
          
          if (transform) {
            const translateMatch = transform.match(/translate\(([^,]+)px,\s*([^)]+)px\)/);
            const scaleMatch = transform.match(/scale\(([^)]+)\)/);
            
            if (translateMatch) {
              panX = parseFloat(translateMatch[1]);
              panY = parseFloat(translateMatch[2]);
            }
            if (scaleMatch) {
              currentZoom = parseFloat(scaleMatch[1]);
            }
          }
          
          const x = (clientOffset.x - canvasRect.left - panX) / currentZoom;
          const y = (clientOffset.y - canvasRect.top - panY) / currentZoom;
          
          onMove(item.id, 
            Math.max(0, x - 75),
            Math.max(0, y - 20)
          );
        }
      }
      setIsDraggingHandle(false);
    },
    canDrag: () => isDraggingHandle,
  });

  // Only allow dragging from the handle
  useEffect(() => {
    if (dragHandleRef.current) {
      drag(dragHandleRef.current);
    }
  }, [drag]);

  // Track mouse movement for real-time updates
  useEffect(() => {
    if (!isDragging || !onMoveRealtime) return;

    const handleMouseMove = (e: MouseEvent) => {
      const canvasRect = document.getElementById('canvas-area')?.getBoundingClientRect();
      if (canvasRect) {
        // Get current pan and zoom from DragCanvas
        const canvasElement = document.getElementById('canvas-area');
        const transform = canvasElement?.children[0]?.getAttribute('style');
        let panX = 0, panY = 0, currentZoom = 1;
        
        if (transform) {
          const translateMatch = transform.match(/translate\(([^,]+)px,\s*([^)]+)px\)/);
          const scaleMatch = transform.match(/scale\(([^)]+)\)/);
          
          if (translateMatch) {
            panX = parseFloat(translateMatch[1]);
            panY = parseFloat(translateMatch[2]);
          }
          if (scaleMatch) {
            currentZoom = parseFloat(scaleMatch[1]);
          }
        }
        
        const x = (e.clientX - canvasRect.left - panX) / currentZoom;
        const y = (e.clientY - canvasRect.top - panY) / currentZoom;
        
        onMoveRealtime(item.id, 
          Math.max(0, x - 75),
          Math.max(0, y - 20)
        );
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
    };
  }, [isDragging, item.id, onMoveRealtime]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSelectionMode) {
      onSelect?.(item.id);
    }
  }, [isSelectionMode, onSelect, item.id]);

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onDoubleClick(item);
  }, [onDoubleClick, item]);

  const handleDelete = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(item.id);
  }, [onDelete, item.id]);

  const handleConnectionPointClick = useCallback((e: React.MouseEvent, point: "left" | "right") => {
    e.stopPropagation();
    onConnectionPointClick?.(item.id, point);
  }, [onConnectionPointClick, item.id]);

  const handleDragHandleMouseDown = useCallback(() => {
    setIsDraggingHandle(true);
  }, []);

  const handleDragHandleMouseUp = useCallback(() => {
    setIsDraggingHandle(false);
  }, []);

  return (
    <div
      ref={preview}
      className={cn(
        "absolute bg-white dark:bg-gray-800 border-2 rounded-lg shadow-lg transition-all duration-200 min-w-[150px] group",
        isSelected && isSelectionMode
          ? "border-green-500 dark:border-green-400 ring-2 ring-green-500/20 dark:ring-green-400/20" 
          : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600",
        isSelectionMode && "cursor-pointer",
        isDragging && "opacity-50 rotate-2 scale-105"
      )}
      style={{
        left: `${item.x}px`,
        top: `${item.y}px`,
        zIndex: isDragging ? 1000 : isSelected ? 100 : 1,
      }}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded-t-lg border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Drag Handle - Only draggable area */}
          <div
            ref={dragHandleRef}
            onMouseDown={handleDragHandleMouseDown}
            onMouseUp={handleDragHandleMouseUp}
            className="cursor-move p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            title="拖拽移动节点"
          >
            <GripVertical className="h-3 w-3 text-gray-400" />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="truncate text-xs font-medium text-gray-700 dark:text-gray-300">
              {item.category}
            </div>
            <div className="truncate text-xs text-gray-500 dark:text-gray-400">
              {item.subcategory}
            </div>
          </div>
        </div>

        <button
          onClick={handleDelete}
          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-colors"
        >
          <X className="h-3 w-3 text-gray-400 hover:text-red-500" />
        </button>
      </div>

      {/* Content */}
      <div className="p-2">
        <div className="font-medium text-foreground mb-1 text-sm">{item.name}</div>
        <div className="text-xs text-muted-foreground">
          动作项的说明/参数
        </div>
      </div>

      {/* Connection Points - Aligned to content area center */}
      <button
        onClick={(e) => handleConnectionPointClick(e, "right")}
        className={cn(
          "absolute -right-1 w-3 h-3 rounded-full transition-all duration-200 border-2 border-white dark:border-gray-800",
          isConnecting 
            ? "opacity-100 bg-blue-500 hover:bg-blue-600 shadow-lg scale-110" 
            : "opacity-0 group-hover:opacity-100 bg-blue-500 hover:bg-blue-600",
          connectionStart?.nodeId === item.id && connectionStart?.point === "right" && "bg-yellow-500"
        )}
        style={{
          top: `${32 + 25}px`, // Header height (32px) + half content height (25px)
          transform: 'translateY(-50%)'
        }}
        title="输出端点"
      />
      <button
        onClick={(e) => handleConnectionPointClick(e, "left")}
        className={cn(
          "absolute -left-1 w-3 h-3 rounded-full transition-all duration-200 border-2 border-white dark:border-gray-800",
          isConnecting 
            ? "opacity-100 bg-green-500 hover:bg-green-600 shadow-lg scale-110" 
            : "opacity-0 group-hover:opacity-100 bg-green-500 hover:bg-green-600",
          connectionStart?.nodeId === item.id && connectionStart?.point === "left" && "bg-yellow-500"
        )}
        style={{
          top: `${32 + 25}px`, // Header height (32px) + half content height (25px)
          transform: 'translateY(-50%)'
        }}
        title="输入端点"
      />
    </div>
  );
}

function cn(...classes: string[]) {
  return classes.filter(Boolean).join(' ');
}