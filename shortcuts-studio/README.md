# Workflow Canvas App

一个功能强大的工作流画布应用，支持拖拽节点、AI智能建议和多种编辑模式。

## 功能特性

- 🗂️ **三级侧边栏** - 支持树形目录结构，带连接线和展开折叠功能
- 🎯 **可拖拽画布** - 从侧边栏拖拽功能项到画布成为节点
- 🤖 **AI Agent输入框** - 支持Tool Suggestion、Point & Edit和Generate三种模式
- 📱 **响应式设计** - 支持侧边栏折叠，显示图标菜单
- 💡 **智能建议系统** - 动态建议，底部滑入动画
- ✏️ **节点编辑** - 多选、双击编辑、参数配置
- 💬 **聊天历史** - 查看AI交互历史
- 🔗 **节点连线** - 支持节点间的箭头连接
- 🔮 **下一步预测** - AI推荐下一个可能的操作

## 技术栈

- **React 18** + **TypeScript**
- **Vite** - 构建工具
- **Tailwind CSS** - 样式框架
- **React DnD** - 拖拽功能
- **Lucide React** - 图标库
- **Sonner** - 通知组件

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动开发服务器

```bash
npm run dev
```

应用将在 `http://localhost:5173` 启动。

### 3. 构建生产版本

```bash
npm run build
```

### 4. 预览生产版本

```bash
npm run preview
```

## 项目结构

```
├── components/              # 组件目录
│   ├── AgentInputBox.tsx   # AI输入框组件
│   ├── CanvasNode.tsx      # 画布节点组件
│   ├── DragCanvas.tsx      # 可拖拽画布
│   ├── ThreeLevelSidebar.tsx # 三级侧边栏
│   └── ui/                 # UI组件库
├── types/                  # TypeScript类型定义
├── styles/                 # 样式文件
└── App.tsx                # 主应用组件
```

## 使用说明

### 侧边栏操作
- 点击左上角按钮可折叠/展开侧边栏
- 点击分类名称前的箭头展开/折叠子项
- 从侧边栏拖拽功能项到画布创建节点

### AI模式切换
- **Tool Suggestion**: AI推荐相关工具
- **Point & Edit**: 选择节点进行编辑
- **Generate**: 生成新的工作流建议

### 画布操作
- 拖拽节点调整位置
- 双击节点打开编辑面板
- 多选节点进行批量操作
- 节点间可创建连接线

### 智能预测
- 在侧边栏左下角开启"下一步预测"功能
- 点击有连线的节点显示推荐操作
- 双击推荐操作可直接采纳

## 开发指南

### 添加新的功能项
在 `types/sidebar-data.ts` 文件中添加新的功能项定义。

### 自定义样式
在 `styles/globals.css` 中修改CSS变量来自定义主题色彩。

### 扩展AI功能
在 `components/AgentInputBox.tsx` 中添加新的AI处理逻辑。

## License

MIT License