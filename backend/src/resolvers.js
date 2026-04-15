const prisma = require('./db');

const resolvers = {
  Query: {
    hello: () => "Hello from Cloud Run Backend! 🚀",

    // 查询所有产品（附带库存信息）
    products: async () => {
      return await prisma.product.findMany({
        include: { inventory: true }
      });
    },

    // 按 ID 查询单个产品
    product: async (_, { id }) => {
      return await prisma.product.findUnique({
        where: { id },
        include: { inventory: true }
      });
    },

    // 查询所有用户
    users: async () => {
      return await prisma.user.findMany();
    },

    // 单个用户
    user: async (_, { id }) => {
      return await prisma.user.findUnique({ where: { id } });
    },

    // 查询用户的订单
    orders: async (_, { userId }) => {
      return await prisma.order.findMany({
        where: { userId },
        include: {
          orderItems: { include: { product: true } }
        }
      });
    },

    // 检查某个产品的库存（MCP Agent 后期可以用这个）
    checkInventory: async (_, { productId }) => {
      return await prisma.inventory.findUnique({
        where: { productId }
      });
    }
  },

  Mutation: {
    // 智能库存同步：下单操作
    createOrder: async (_, { userId, items }) => {
      // 使用 Prisma 的 interactive transaction (互动事务) 保证 ACID 特性
      // 即：要么库存扣减和订单创建同时成功，要么同时失败
      return await prisma.$transaction(async (tx) => {
        let totalAmount = 0;
        const orderItemsData = [];

        for (const item of items) {
          // 查找产品及当前库存
          const product = await tx.product.findUnique({
            where: { id: item.productId },
            include: { inventory: true }
          });

          if (!product) throw new Error(`Product ${item.productId} not found`);
          if (!product.inventory || product.inventory.quantity < item.quantity) {
            throw new Error(`Insufficient inventory for ${product.name}`);
          }

          // 计算扣减后的库存和状态
          const newQuantity = product.inventory.quantity - item.quantity;
          const newStatus = newQuantity === 0 ? 'OUT_OF_STOCK' : 'IN_STOCK';

          // 更新真实库存表
          await tx.inventory.update({
            where: { productId: product.id },
            data: {
              quantity: newQuantity,
              status: newStatus,
              updatedAt: new Date()
            }
          });

          // 累加总价
          const priceAtTime = Number(product.price);
          totalAmount += priceAtTime * item.quantity;

          // 记录购买详情
          orderItemsData.push({
            productId: product.id,
            quantity: item.quantity,
            priceAtTime
          });
        }

        // 插入 Order 和 OrderItem 数据
        const order = await tx.order.create({
          data: {
            userId,
            totalAmount,
            status: 'PAID', // 演示环境默认先标记为已支付
            orderItems: {
              create: orderItemsData
            }
          },
          include: {
            orderItems: { include: { product: true } }
          }
        });

        return order;
      });
    },

    // 进货/修改库存数量
    updateInventory: async (_, { productId, quantityChange }) => {
      const inventory = await tx.inventory.findUnique({ where: { productId } });
      if (!inventory) throw new Error("Inventory not found");

      const newQuantity = inventory.quantity + quantityChange;
      const status = newQuantity <= 0 ? 'OUT_OF_STOCK' : 'IN_STOCK';

      return await prisma.inventory.update({
        where: { productId },
        data: {
          quantity: Math.max(0, newQuantity),
          status,
          updatedAt: new Date()
        }
      });
    }
  },

  // Field Resolvers: 处理 GraphQL Schema 到 Prisma 字段的映射
  Order: {
    // Schema 中叫 items，Prisma 库里叫 orderItems
    items: (parent) => parent.orderItems,
    // 如果 include 里面没查出 user，就根据 userId 补查一次
    user: async (parent) => {
      if (parent.user) return parent.user;
      return await prisma.user.findUnique({ where: { id: parent.userId } });
    }
  },
  OrderItem: {
    // 确保价格是一个可读的浮点数（因为 Prisma 可能将 Decimal 返回为对象）
    priceAtTime: (parent) => Number(parent.priceAtTime)
  },
  Product: {
    price: (parent) => Number(parent.price)
  }
};

module.exports = resolvers;
