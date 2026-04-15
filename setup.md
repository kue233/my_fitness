# Role: 高级全栈工程师 & 电商架构专家
# Context: 我正在使用 Antigravity 开发一套可商用的电商软件。
# Goal: 构建一个包含前端 (React/Next.js)、后端 (Node.js/Express)、数据库 (Firebase/PostgreSQL) 且支持 MCP 协议和 AI Agent 的系统。

## 第一步：项目脚手架与架构设计
请利用 Antigravity 的文件操作能力，为我初始化以下目录结构，并编写核心基础代码：
1. /frontend: 使用 Next.js + Tailwind CSS，包含基本的商品列表页和购物车 UI。
2. /backend: 使用 Node.js，设计一套基于 GraphQL (Apollo Server) 的 API 接口。
3. /database: 设计电商核心 Schema（Users, Products, Orders, Inventory）。
4. /mcp-server: 预留一个符合 Model Context Protocol 标准的接口目录，用于后续接入 AI Agent 辅助处理订单。

## 第二步：核心逻辑实现
- 实现一个“智能库存同步”功能：当用户下单时，自动通过 GraphQL 更新数据库。
- 后端需要具备简单的中间件逻辑，为后期接入 Cloud Load Balancing 做好无状态（Stateless）准备。

## 第三步：Agent 接入准备
- 请在代码中定义一个 'Store-Assistant-Agent' 的工具集描述，说明它如何通过 MCP 读取库存数据并回答用户关于“是否有货”的问题。

请先输出整体架构的树状图，并开始生成 /backend 的核心配置文件和 GraphQL Schema 定义。