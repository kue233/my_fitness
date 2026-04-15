import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../backend/prisma/generated/client/index.js";

// ====== 第1步：加载数据库配置 ======
// 为了保证 Dev 和 Prod 是同一套代码，我们依然让它去读取 backend 里的那个 .env 钥匙
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../backend/.env") });

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ====== 第2步：创建 MCP 服务器实例 ======
// 这就像是我们在写 express()，但是专门给 AI 听的协议
const server = new Server(
  {
    name: "store-assistant-mcp",
    version: "1.0.0",
  },
  { capabilities: { tools: {} } }
);

// ====== 第3步：给 AI 注册工具菜单 (相当于 Swagger/API文档) ======
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "check_inventory",
        description: "查询某个商品的库存剩余量。如果不知道ID，可以只传 productName 进行模糊搜索。",
        inputSchema: {
          type: "object",
          properties: {
            productId: { type: "string" },
            productName: { type: "string" },
          },
        },
      },
      {
        name: "search_products",
        description: "根据名字或描述，搜索库房里的商品列表。这通常是你第一步要调用的工具，以获取 productId！",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string" },
          },
          required: ["query"],
        },
      },
    ],
  };
});

// ====== 第4步：工具的实际执行逻辑 (相当于 GraphQL Resolver) ======
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    // 【工具 1】查库存
    if (request.params.name === "check_inventory") {
      const { productId, productName } = request.params.arguments;
      let product;
      
      if (productId) {
        product = await prisma.product.findUnique({ where: { id: productId }, include: { inventory: true } });
      } else if (productName) {
        // 如果老板没传特定 ID，就用名字去数据库里模糊搜索第一条
        product = await prisma.product.findFirst({
          where: { name: { contains: productName, mode: 'insensitive' } },
          include: { inventory: true }
        });
      }

      if (!product) {
        return { content: [{ type: "text", text: `数据库中未找到符合条件的商品。` }] };
      }
      return { content: [{ type: "text", text: JSON.stringify(product, null, 2) }] };
    }

    // 【工具 2】搜商品
    if (request.params.name === "search_products") {
      const { query } = request.params.arguments;
      const products = await prisma.product.findMany({
        where: {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } }
          ]
        },
        include: { inventory: true }
      });
      return { content: [{ type: "text", text: JSON.stringify(products, null, 2) }] };
    }

    throw new Error(`AI 调用的工具暂不存在: ${request.params.name}`);
  } catch (error) {
    return {
      content: [{ type: "text", text: `执行失败，数据库报错详情：${error.message}` }],
      isError: true,
    };
  }
});

// ====== 第5步：监听启动 ======
// MCP 默认使用 stdio (控制台标准输入输出) 来和上层的 AI 比如 Claude 直接对话
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🚀 Store Assistant MCP Server 已经通过 stdio 成功运行！等待 AI 指令输入...");
}

main().catch((error) => {
  console.error("致命错误:", error);
  process.exit(1);
});
