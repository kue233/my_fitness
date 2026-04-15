# Electric Merchant - 项目架构与技术栈总结

目前 `electric_merchant` 是一个使用 **Yarn Workspaces** 搭建的全栈 Monorepo (单体仓库)。整个项目被整齐地切分为了三大核心模块：`frontend` (前端)、`backend` (后端) 和 `mcp-server` (AI 插件)。

下面是各个模块的技术选型和核心设置总结：

## 1. 根目录 (Monorepo 骨架)
- **技术栈**: Yarn Workspaces + Concurrently
- **配置方式**: 根目录的 `package.json` 定义了工作区大纲。通过 `concurrently` 实现了 `yarn dev` 能够一键同时启动前端和后端服务。

---

## 2. 前端 (Frontend)
- **技术栈**: 
  - **核心框架**: React 18
  - **构建工具**: Vite (极速冷启动与热更新)
  - **语言**: TypeScript (严格的类型检查)
  - **路由**: React Router DOM (控制页面跳转)
  - **样式**: TailwindCSS + PostCSS + Autoprefixer
- **配置方式**:
  - `vite.config.ts` 负责项目的构建与本地服务器设置。
  - `tailwind.config.ts` 和 `postcss.config.js` 构成了无需手写基础 CSS 的 Tailwind 配置体系。

---

## 3. 后端 (Backend)
- **技术栈**:
  - **服务器引擎**: Node.js + Express
  - **接口规范**: GraphQL (`@apollo/server` + `graphql-tag`)
  - **实时重启**: Nodemon (用于开发环境监测文件变动自动重启)
- **配置方式**:
  - 主入口为 `src/index.js`，运行 Apollo Server 并挂载到 Express 上。
  - GraphQL 的 Schema 和 Resolver 定义了前端可以抓取的数据结构。
  - 环境配置依赖根目录同级的 `.env` 控制。

---

## 4. 数据库层 (Database - 归属于后端)
- **技术栈**:
  - **ORM 框架**: Prisma (包含 `@prisma/client`)
  - **生产数据库**: Neon Serverless PostgreSQL (部署在美国的高性能云数据库)
  - **驱动引擎**: `@prisma/adapter-pg` +原生 `pg` 库 (用于兼容 Serverless 和连接池)
- **配置方式**:
  - 在 `backend/prisma/schema.prisma` 中定义了数据库表模型（Model），比如 `Product` 和 `Inventory`。
  - 通过 `backend/.env` 里的 `DATABASE_URL` 指定连接的目标是本地 Docker 还是线上的 Neon 云数据库。

---

## 5. AI 模型上下文协议 (MCP Server)
- **技术栈**:
  - **核心协议**: `@modelcontextprotocol/sdk` (Anthropic 官方通信标准)
  - **运行载体**: Node.js 原生 ES Modules 规范 (`"type": "module"`)
  - **数据库联通**: 共用后端的一整套 Prisma 客户端与 `pg` 连接池引擎。
- **配置方式**:
  - 主文件 `mcp-server/index.js` 暴露为标准入站/出站 (stdio) 管道程序。
  - 高度解耦，它跨目录动态加载 `../backend/.env` 以获取数据库秘钥。
  - 在 Windows 宿主机上，通过修改 Claude 桌面版的沙盒配置文件（`claude_desktop_config.json`），将指令指向此脚本。

---

> [!NOTE]
> **总体评价**
> 这是一个标准且极为前沿的 **BFF (Backend for Frontend) + AI Agent** 双向架构。传统的用户不仅可以通过 Frontend 访问 Backend 读取数据，连桌面上的大模型（Claude Desktop）也能通过 MCP 并行且隐秘地直接访问相同的底层数据库。
