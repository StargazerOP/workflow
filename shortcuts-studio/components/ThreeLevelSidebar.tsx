"use client";

import { useState, useEffect } from "react";
import { useDrag } from "react-dnd";
import { ChevronDown, ChevronRight, Plus, PanelLeftClose, PanelLeft, Lightbulb } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { sidebarData, SidebarData } from "../types/sidebar-data";
import { SuggestionItem } from "../types/app-state";
import { getCategoryIcon } from "./CategoryIcons";
import { cn } from "./ui/utils";

interface ExpandedState {
  [category: string]: {
    isExpanded: boolean;
    subcategories: {
      [subcategory: string]: boolean;
    };
  };
}

interface DraggableActionItemProps {
  item: string;
  category: string;
  subcategory?: string;
}

function DraggableActionItem({ item, category, subcategory }: DraggableActionItemProps) {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: "ACTION_ITEM",
    item: { name: item, category, subcategory: subcategory || "" },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  }));

  return (
    <div
      ref={drag}
      className={cn(
        "relative cursor-grab active:cursor-grabbing",
        isDragging && "opacity-50"
      )}
    >
      <button
        className={cn(
          "w-full flex items-center px-2 py-1.5 text-left rounded-md transition-all duration-200 text-sm",
          "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          isDragging ? "bg-sidebar-accent" : ""
        )}
      >
        <span className="truncate">{item}</span>
      </button>
    </div>
  );
}

interface ThreeLevelSidebarProps {
  suggestions: SuggestionItem[];
  onAddCustomAction?: () => void;
  nextStepPredictionEnabled?: boolean;
  onNextStepPredictionToggle?: (enabled: boolean) => void;
}

export function ThreeLevelSidebar({ 
  suggestions, 
  onAddCustomAction,
  nextStepPredictionEnabled = false,
  onNextStepPredictionToggle
}: ThreeLevelSidebarProps) {
  const [expandedState, setExpandedState] = useState<ExpandedState>({});
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionsAnimated, setSuggestionsAnimated] = useState(false);

  useEffect(() => {
    if (suggestions.length > 0 && !showSuggestions) {
      setShowSuggestions(true);
      setSuggestionsAnimated(false); // Reset animation state
      if (isCollapsed) {
        setIsCollapsed(false);
      }
      // Auto expand suggestions
      setExpandedState(prev => ({
        ...prev,
        "Suggestion": {
          isExpanded: true,
          subcategories: {}
        }
      }));
      // Set animation as played after a brief delay
      setTimeout(() => setSuggestionsAnimated(true), 100);
    }
  }, [suggestions, showSuggestions, isCollapsed]);

  const toggleCategory = (category: string) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setExpandedState(prev => ({
        ...prev,
        [category]: {
          isExpanded: true,
          subcategories: prev[category]?.subcategories || {}
        }
      }));
    } else {
      setExpandedState(prev => ({
        ...prev,
        [category]: {
          isExpanded: !prev[category]?.isExpanded,
          subcategories: prev[category]?.subcategories || {}
        }
      }));
    }
  };

  const toggleSubcategory = (category: string, subcategory: string) => {
    setExpandedState(prev => ({
      ...prev,
      [category]: {
        isExpanded: prev[category]?.isExpanded || false,
        subcategories: {
          ...prev[category]?.subcategories,
          [subcategory]: !prev[category]?.subcategories?.[subcategory]
        }
      }
    }));
  };

  const isCategoryExpanded = (category: string) => {
    return expandedState[category]?.isExpanded || false;
  };

  const isSubcategoryExpanded = (category: string, subcategory: string) => {
    return expandedState[category]?.subcategories?.[subcategory] || false;
  };

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed);
  };

  // Create combined data with suggestions
  const combinedData = showSuggestions 
    ? { "Suggestion": suggestions.reduce((acc, item) => ({ ...acc, [item.name]: [item.name] }), {}), ...sidebarData }
    : sidebarData;

  // if (isCollapsed) {
  //   return (
  //     <div className="w-16 h-full bg-sidebar border-r border-sidebar-border overflow-y-auto flex flex-col">
  //       <div className="p-2 space-y-2">
  //         {Object.keys(combinedData).map((category) => {
  //           const IconComponent = getCategoryIcon(category);
  //           return (
  //             <button
  //               key={category}
  //               onClick={() => toggleCategory(category)}
  //               className="w-12 h-12 flex items-center justify-center rounded-lg hover:bg-sidebar-accent transition-colors group"
  //               title={category}
  //             >
  //               <IconComponent className="h-5 w-5 text-sidebar-foreground/60 group-hover:text-sidebar-foreground" />
  //             </button>
  //           );
  //         })}
  //       </div>
        
  //       <div className="mt-auto p-2 space-y-2">
  //         {/* Next Step Prediction Toggle - Collapsed */}
  //         <button
  //           onClick={() => onNextStepPredictionToggle?.(!nextStepPredictionEnabled)}
  //           className={cn(
  //             "w-12 h-12 flex items-center justify-center rounded-lg transition-colors",
  //             nextStepPredictionEnabled 
  //               ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
  //               : "hover:bg-sidebar-accent text-sidebar-foreground/60 hover:text-sidebar-foreground"
  //           )}
  //           title={`下一步预测: ${nextStepPredictionEnabled ? '开启' : '关闭'}`}
  //         >
  //           <Lightbulb className="h-5 w-5" />
  //         </button>
          
  //         <button
  //           onClick={toggleCollapse}
  //           className="w-12 h-12 flex items-center justify-center rounded-lg hover:bg-sidebar-accent transition-colors"
  //           title="展开侧边栏"
  //         >
  //           <PanelLeft className="h-5 w-5 text-sidebar-foreground/60" />
  //         </button>
  //       </div>
  //     </div>
  //   );
  // }


  if (isCollapsed) {
  return (
    <div className="w-16 h-full bg-sidebar border-r border-sidebar-border overflow-y-auto flex flex-col">
      {/* TOP 控件区（折叠开关、预测） */}
      <div className="p-2 space-y-2">
        {/* 展开按钮依然在顶部 */}
        <button
          onClick={toggleCollapse}
          className="w-12 h-12 flex items-center justify-center rounded-lg hover:bg-sidebar-accent transition-colors"
          title="展开侧边栏"
        >
          <PanelLeft className="h-5 w-5 text-sidebar-foreground/60" />
        </button>


      </div>

      {/* 菜单icon栏 */}
      <div className="p-2 space-y-2 flex-1">
        {Object.keys(combinedData).map((category) => {
          const IconComponent = getCategoryIcon(category);
          return (
            <button
              key={category}
              onClick={() => toggleCategory(category)}
              className="w-12 h-12 flex items-center justify-center rounded-lg hover:bg-sidebar-accent transition-colors group"
              title={category}
            >
              <IconComponent className="h-5 w-5 text-sidebar-foreground/60 group-hover:text-sidebar-foreground" />
            </button>
          );
        })}
        
      </div>

      <div className="mt-auto p-2 space-y-2">
        {/* Next Step Prediction Toggle */}
        <button
          onClick={() => onNextStepPredictionToggle?.(!nextStepPredictionEnabled)}
          className={cn(
            "w-12 h-12 flex items-center justify-center rounded-lg transition-colors",
            nextStepPredictionEnabled 
              ? "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
              : "hover:bg-sidebar-accent text-sidebar-foreground/60 hover:text-sidebar-foreground"
          )}
          title={`下一步预测: ${nextStepPredictionEnabled ? '开启' : '关闭'}`}
        >
          <Lightbulb className="h-5 w-5" />
        </button>
        </div>
      
    </div>
  );
}

  
  return (
    <div className="w-72 h-full bg-sidebar border-r border-sidebar-border overflow-y-auto flex flex-col">
      <div className="flex-1 bg-[rgba(0,0,0,0)] p-[14px]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sidebar-foreground font-medium">Actions</h2>
          <button
            onClick={toggleCollapse}
            className="p-1 hover:bg-sidebar-accent rounded transition-colors"
            title="折叠侧边栏"
          >
            <PanelLeftClose className="h-4 w-4 text-sidebar-foreground/60" />
          </button>
        </div>
        
        {/* Drag Instructions */}
        <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
          <p className="text-xs text-blue-700 dark:text-blue-300">
            💡 拖拽动作项到右侧画布创建工作流
          </p>
        </div>
        
        <div className="space-y-0.5">
          {Object.entries(combinedData).map(([category, subcategories], categoryIndex) => {
            const IconComponent = getCategoryIcon(category);
            const isSuggestion = category === "Suggestion";
            
            // Only apply enter animation to new Suggestion category and only once
            if (isSuggestion && showSuggestions && !suggestionsAnimated) {
              return (
                <motion.div
                  key={category}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  {/* Level 1 - Category */}
                  <button
                    onClick={() => toggleCategory(category)}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 h-12 text-left rounded-md transition-all duration-200",
                      "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      "bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
                    )}
                  >
                    {isCategoryExpanded(category) ? (
                      <ChevronDown className="h-5 w-5 flex-shrink-0 text-sidebar-foreground/60" />
                    ) : (
                      <ChevronRight className="h-5 w-5 flex-shrink-0 text-sidebar-foreground/60" />
                    )}
                    <IconComponent className="h-5 w-5 flex-shrink-0 text-sidebar-foreground/60" />
                    <span className="truncate font-medium">{category}</span>
                  </button>

                  {/* Level 2 - Direct items for Suggestion (no animation) */}
                  {isCategoryExpanded(category) && (
                    <div className="ml-4 relative">
                      <div className="ml-6">
                        {suggestions.map((item) => (
                          <div key={item.name} className="relative">
                            <div className="ml-6">
                              <DraggableActionItem
                                item={item.name}
                                category={category}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            }

            // Regular categories (no animation) and Suggestion after initial animation
            return (
              <div key={category}>
                {/* Level 1 - Category */}
                <button
                  onClick={() => toggleCategory(category)}
                  className={cn(
                    "w-full flex items-center gap-2 px-2 py-1.5 h-12 text-left rounded-md transition-all duration-200",
                    "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    isSuggestion && "bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800"
                  )}
                >
                  {isCategoryExpanded(category) ? (
                    <ChevronDown className="h-5 w-5 flex-shrink-0 text-sidebar-foreground/60" />
                  ) : (
                    <ChevronRight className="h-5 w-5 flex-shrink-0 text-sidebar-foreground/60" />
                  )}
                  <IconComponent className="h-5 w-5 flex-shrink-0 text-sidebar-foreground/60" />
                  <span className="truncate font-medium">{category}</span>
                </button>

                {/* Level 2 - Content */}
                {isCategoryExpanded(category) && (
                  <div className="ml-4 relative">
                    {isSuggestion ? (
                      // Direct items for suggestions (no subcategories, no animation)
                      <div className="ml-6">
                        {suggestions.map((item) => (
                          <div key={item.name} className="relative">
                            <div className="ml-6">
                              <DraggableActionItem
                                item={item.name}
                                category={category}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>

                        
                        {/* Main vertical line for this category 树状结构那个竖线 */}
                        
                        <div className="absolute left-2 top-0 bottom-0 w-px bg-gray-300" />
                        
                        {Object.entries(subcategories).map(([subcategory, items], subcategoryIndex) => {
                          const isLastSubcategory = subcategoryIndex === Object.entries(subcategories).length - 1;
                          
                          return (
                            <div key={subcategory} className="relative">
                              {/* Horizontal branch line */}
                              <div className="absolute left-2 top-[18px] w-4 h-px bg-gray-300" />
                              
                              {/* Vertical continuation line (skip for last item) */}
                              {!isLastSubcategory && (
                                <div className="absolute left-2 top-[18px] bottom-0 w-px bg-gray-300" />
                              )}
                              
                              <div className="ml-6">
                                <button
                                  onClick={() => toggleSubcategory(category, subcategory)}
                                  className={cn(
                                    "w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-md transition-all duration-200",
                                    "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground text-sm"
                                  )}
                                >
                                  {isSubcategoryExpanded(category, subcategory) ? (
                                    <ChevronDown className="h-3.5 w-3.5 flex-shrink-0 text-sidebar-foreground/50" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-sidebar-foreground/50" />
                                  )}
                                  <span className="truncate">{subcategory}</span>
                                </button>

                                {/* Level 3 - Items (no animation) */}
                                {isSubcategoryExpanded(category, subcategory) && (
                                  <div className="ml-4 relative">
                                    {/* Vertical line for expanded subcategory */}
                                    <div className="absolute left-2 top-0 bottom-0 w-px bg-gray-400" />
                                    
                                    {items.map((item, itemIndex) => {
                                      const isLastItem = itemIndex === items.length - 1;
                                      
                                      return (
                                        <div key={item} className="relative">
                                          {/* Horizontal branch line */}
                                          <div className="absolute left-2 top-[12px] w-4 h-px bg-gray-400" />
                                          
                                          {/* Vertical continuation line (skip for last item) */}
                                          {!isLastItem && (
                                            <div className="absolute left-2 top-[12px] bottom-0 w-px bg-gray-400" />
                                          )}
                                          
                                          <div className="ml-6">
                                            <DraggableActionItem
                                              item={item}
                                              category={category}
                                              subcategory={subcategory}
                                            />
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="p-4 border-t border-sidebar-border space-y-3">
        {/* Next Step Prediction Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-sidebar-foreground/60" />
            <span className="text-sm text-sidebar-foreground/80">下一步预测</span>
          </div>
          <button
            onClick={() => onNextStepPredictionToggle?.(!nextStepPredictionEnabled)}
            className={cn(
              "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
              nextStepPredictionEnabled 
                ? "bg-blue-600 dark:bg-blue-500" 
                : "bg-gray-200 dark:bg-gray-700"
            )}
          >
            <span
              className={cn(
                "inline-block h-3 w-3 transform rounded-full bg-white transition-transform",
                nextStepPredictionEnabled ? "translate-x-5" : "translate-x-1"
              )}
            />
          </button>
        </div>

        {/* Add Custom Action Button */}
        <button
          onClick={onAddCustomAction}
          className="w-full flex items-center justify-center gap-2 p-2 rounded-lg border-2 border-dashed border-sidebar-border hover:border-sidebar-foreground/30 hover:bg-sidebar-accent transition-colors group"
          title="添加自定义动作"
        >
          <Plus className="h-4 w-4 text-sidebar-foreground/60 group-hover:text-sidebar-foreground" />
          <span className="text-sm text-sidebar-foreground/60 group-hover:text-sidebar-foreground">
            添加自定义动作
          </span>
        </button>
      </div>
    </div>
  );
}