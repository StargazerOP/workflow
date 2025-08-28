# 本地部署完整指南

## 第一步：环境准备

确保您的系统已安装：
- **Node.js** (推荐版本 18.0 或以上)
- **npm** 或 **yarn** 包管理器

检查版本：
```bash
node --version
npm --version
```

## 第二步：项目设置

### 1. 创建项目目录
```bash
mkdir workflow-canvas-app
cd workflow-canvas-app
```

### 2. 初始化项目
将所有提供的文件按照以下结构放置：

```
workflow-canvas-app/
├── package.json                 # 项目依赖配置
├── vite.config.ts              # Vite构建配置
├── tsconfig.json               # TypeScript配置
├── tsconfig.node.json          # Node TypeScript配置
├── tailwind.config.js          # Tailwind CSS配置
├── postcss.config.js           # PostCSS配置
├── index.html                  # HTML入口文件
├── main.tsx                    # React入口文件
├── App.tsx                     # 主应用组件
├── README.md                   # 项目说明
├── .gitignore                  # Git忽略文件
├── components/                 # 组件目录（复制所有现有组件）
├── types/                      # 类型定义（复制所有现有类型）
└── styles/                     # 样式文件（复制globals.css）
```

### 3. 安装依赖
```bash
npm install
```

如果遇到依赖冲突，可以尝试：
```bash
npm install --legacy-peer-deps
```

或者清除缓存后重新安装：
```bash
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

**注意**：项目使用了以下核心依赖：
- React 18 + TypeScript
- React DnD (拖拽功能)
- Framer Motion (动画)
- Radix UI (组件库)
- Tailwind CSS (样式)
- Lucide React (图标)
- Sonner (通知)

## 第三步：启动项目

### 开发模式
```bash
npm run dev
```
项目将在 http://localhost:5173 启动

### 构建生产版本
```bash
npm run build
```

### 预览生产版本
```bash
npm run preview
```

## 第四步：验证功能

启动后请测试以下功能：

### ✅ 基础功能检查
- [ ] 侧边栏正常显示三级目录
- [ ] 侧边栏可以折叠/展开
- [ ] 画布区域正常显示
- [ ] AI输入框显示在底部中央

### ✅ 交互功能检查
- [ ] 从侧边栏拖拽项目到画布
- [ ] 画布节点可以移动
- [ ] 双击节点打开编辑面板
- [ ] AI模式可以切换（Generate/Point & Edit/Tool Suggestion）

### ✅ 高级功能检查
- [ ] 节点间可以创建连线
- [ ] 下一步预测功能开关
- [ ] 聊天历史面板
- [ ] 动态建议系统

## 第五步：常见问题解决

### 问题1：依赖安装失败
```bash
# 清除缓存重新安装
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

### 问题2：TypeScript错误
确保所有 `.ts` 和 `.tsx` 文件都正确放置在项目目录中。

### 问题3：样式不生效
检查 `tailwind.config.js` 和 `styles/globals.css` 文件是否正确配置。

### 问题4：拖拽功能不工作
确保 `react-dnd` 和 `react-dnd-html5-backend` 正确安装：
```bash
npm install react-dnd react-dnd-html5-backend
```

## 第六步：开发建议

### 推荐的开发工具
- **VS Code** + TypeScript插件
- **React Developer Tools** 浏览器扩展
- **Tailwind CSS IntelliSense** VS Code插件

### 代码格式化
添加 Prettier 配置（可选）：
```bash
npm install -D prettier eslint-plugin-prettier
```

### 环境变量
如需添加环境变量，创建 `.env.local` 文件：
```env
VITE_API_URL=your_api_url_here
```

## 技术支持

如果在部署过程中遇到问题：

1. 检查 Node.js 版本是否符合要求
2. 确认所有文件都按正确结构放置
3. 查看浏览器开发者工具的控制台错误
4. 参考项目的 `README.md` 文件

## 部署到生产环境

### 构建优化
```bash
npm run build
```

### 部署选项
- **Vercel**: 直接连接Git仓库自动部署
- **Netlify**: 拖拽dist文件夹部署
- **服务器**: 将dist文件夹上传到Web服务器

祝您使用愉快！ 🎉