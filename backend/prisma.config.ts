import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js", // 这里配置一键播种 (npx prisma db seed) 所调用的底层脚本
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
