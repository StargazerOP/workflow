# 项目依赖说明

## 核心依赖 (Runtime Dependencies)

### React 相关
- **react** (^18.2.0) - React 核心库
- **react-dom** (^18.2.0) - React DOM 渲染

### 拖拽功能
- **react-dnd** (^16.0.1) - React 拖拽库核心
- **react-dnd-html5-backend** (^16.0.1) - HTML5 拖拽后端

### 动画
- **framer-motion** (^10.16.16) - 高性能动画库，用于侧边栏动画效果

### UI 组件库 (Radix UI)
- **@radix-ui/react-accordion** - 折叠面板组件
- **@radix-ui/react-alert-dialog** - 警告对话框组件
- **@radix-ui/react-aspect-ratio** - 宽高比组件
- **@radix-ui/react-avatar** - 头像组件
- **@radix-ui/react-checkbox** - 复选框组件
- **@radix-ui/react-collapsible** - 可折叠组件
- **@radix-ui/react-context-menu** - 右键菜单组件
- **@radix-ui/react-dialog** - 对话框组件
- **@radix-ui/react-dropdown-menu** - 下拉菜单组件
- **@radix-ui/react-hover-card** - 悬停卡片组件
- **@radix-ui/react-label** - 标签组件
- **@radix-ui/react-menubar** - 菜单栏组件
- **@radix-ui/react-navigation-menu** - 导航菜单组件
- **@radix-ui/react-popover** - 弹出框组件
- **@radix-ui/react-progress** - 进度条组件
- **@radix-ui/react-radio-group** - 单选组件组
- **@radix-ui/react-scroll-area** - 滚动区域组件
- **@radix-ui/react-select** - 选择器组件
- **@radix-ui/react-separator** - 分隔符组件
- **@radix-ui/react-slider** - 滑块组件
- **@radix-ui/react-switch** - 开关组件
- **@radix-ui/react-tabs** - 标签页组件
- **@radix-ui/react-toggle** - 切换按钮组件
- **@radix-ui/react-toggle-group** - 切换按钮组组件
- **@radix-ui/react-tooltip** - 工具提示组件
- **@radix-ui/react-slot** - 插槽组件 (Radix 内部依赖)

### 图标和样式
- **lucide-react** (^0.263.1) - 图标库，提供所有界面图标
- **clsx** (^2.1.0) - 条件样式类工具
- **tailwind-merge** (^2.2.0) - Tailwind CSS 类合并工具
- **class-variance-authority** (^0.7.0) - 组件变体管理

### 通知和交互
- **sonner** (^1.4.41) - Toast 通知组件

### 特殊功能组件
- **vaul** (^0.9.0) - 抽屉组件库
- **cmdk** (^0.2.0) - 命令面板组件
- **embla-carousel-react** (^8.0.0) - 轮播组件
- **recharts** (^2.12.0) - 图表库
- **react-resizable-panels** (^2.0.0) - 可调整大小面板
- **input-otp** (^1.2.4) - OTP 输入组件
- **react-day-picker** (^8.10.0) - 日期选择器
- **date-fns** (^3.6.0) - 日期处理工具库

## 开发依赖 (Dev Dependencies)

### TypeScript 支持
- **@types/react** (^18.2.15) - React TypeScript 类型定义
- **@types/react-dom** (^18.2.7) - React DOM TypeScript 类型定义
- **typescript** (^5.0.2) - TypeScript 编译器

### 构建工具
- **vite** (^4.4.5) - 前端构建工具
- **@vitejs/plugin-react** (^4.0.3) - Vite React 插件

### 样式处理
- **tailwindcss** (^3.3.0) - Tailwind CSS 框架
- **autoprefixer** (^10.4.14) - CSS 自动前缀工具
- **postcss** (^8.4.27) - CSS 后处理器

### 代码质量
- **eslint** (^8.45.0) - JavaScript/TypeScript 代码检查工具
- **@typescript-eslint/eslint-plugin** (^6.0.0) - TypeScript ESLint 插件
- **@typescript-eslint/parser** (^6.0.0) - TypeScript ESLint 解析器
- **eslint-plugin-react-hooks** (^4.6.0) - React Hooks ESLint 规则
- **eslint-plugin-react-refresh** (^0.4.3) - React 快速刷新 ESLint 支持

## 依赖使用说明

### 关键依赖的作用

1. **React DnD** - 实现从侧边栏拖拽功能项到画布的核心功能
2. **Framer Motion** - 提供侧边栏展开/折叠动画和建议项滑入动画
3. **Radix UI** - 提供无障碍的 UI 组件基础，确保组件的可访问性
4. **Lucide React** - 提供统一的图标系统
5. **Sonner** - 处理所有通知消息，如 AI 响应状态提示

### 可选依赖

以下依赖虽然在 package.json 中列出，但在当前版本中可能未被直接使用：
- recharts, react-day-picker, date-fns (为未来功能预留)
- 部分 Radix UI 组件 (ShadCN UI 组件库的基础)

### 版本兼容性

所有依赖版本都经过测试，确保相互兼容。如果遇到版本冲突：

1. 优先使用 `npm install --legacy-peer-deps`
2. 如仍有问题，可以固定具体版本号
3. 关键依赖 (react-dnd, framer-motion) 不建议随意升级