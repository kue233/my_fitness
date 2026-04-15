require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') }); // 绝对路径指向 backend/.env
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('./generated/client');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding database...');

  // 清理旧数据（防止主键冲突）
  await prisma.orderItem.deleteMany({});
  await prisma.order.deleteMany({});
  await prisma.inventory.deleteMany({});
  await prisma.product.deleteMany({});
  await prisma.user.deleteMany({});

  // 1. 创建一个测试用户
  const user = await prisma.user.create({
    data: {
      name: '测试买家 Alice',
      email: 'alice@example.com',
    },
  });

  // 2. 创建商品和关联的库存
  const laptop = await prisma.product.create({
    data: {
      name: 'MacBook Pro M3',
      description: '最新的苹果笔记本，带 18GB 统一内存。',
      price: 1999.00,
      inventory: {
        create: {
          quantity: 10,
          status: 'IN_STOCK'
        }
      }
    }
  });

  const phone = await prisma.product.create({
    data: {
      name: 'iPhone 15 Pro',
      description: '钛金属框架的智能手机。',
      price: 999.00,
      inventory: {
        create: {
          quantity: 50,
          status: 'IN_STOCK'
        }
      }
    }
  });

  console.log('Database has been seeded! 🌱');
  console.log('Test User:', user.name);
  console.log('Products:', laptop.name, phone.name);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
