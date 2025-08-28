# 侧边栏 AI 交互组件演示

这个文件夹包含了完整的三级侧边栏设计和AI问答组件的独立实现，可以作为单独的模块使用。

## 包含的功能

### 🗂️ 三级侧边栏
- 树形目录结构，带连接线
- 支持展开/折叠功能
- 侧边栏完全折叠模式（仅显示图标）
- 拖拽功能项支持
- 动态建议系统集成

### 🤖 AI 交互系统
- 三种模式：Tool Suggestion、Point & Edit、Generate
- 智能输入框，支持模式切换
- 聊天历史记录面板
- 实时反馈和通知系统

### 🎨 设计特性
- 响应式设计，支持深色/浅色主题
- 流畅的动画效果
- 现代化的UI设计
- 完整的无障碍支持

## 文件结构

```
sidebar-ai-demo/
├── components/           # 组件文件
├── types/               # TypeScript类型定义
├── styles/              # 样式文件
├── demo/                # 演示文件
└── README.md            # 使用说明
```

## 快速开始

1. 查看 `demo/SidebarAIDemo.tsx` 了解基本用法
2. 所有组件都是独立的，可以单独导入使用
3. 支持完整的 TypeScript 类型检查

## 依赖要求

- React 18+
- TypeScript
- Tailwind CSS
- Framer Motion
- Lucide React
- Sonner (通知)
- React DnD (拖拽功能)