# Electric Merchant 一键部署与复现记录 (部署指南)

该文档用于详细记录当前全栈电商项目的前后端、数据库及 MCP Server 的完整部署流程。后续所有手动点击动作与自动化脚本命令均将更新于此。

## 部署概览架构
1. **数据库层**：Neon Tech (Serverless PostgreSQL)
2. **代码托管**：GitHub
3. **后端**：Google Cloud Run (Node.js/GraphQL)
4. **前端**：Vercel (React/Next.js)
5. **AI Agent**：本地 Claude Desktop (MCP 协议)

---

## 第零步：重命名项目（使用模板时必做）

本模板中所有 Workspace 名称默认为 `template-backend` / `template-frontend`。**如果你要基于此模板创建自己的项目，请先修改以下文件中的 `"name"` 字段**：

| 文件 | 改什么 | 示例 |
|---|---|---|
| `backend/package.json` | `"name": "template-backend"` → 你的名字 | `"my-shop-backend"` |
| `frontend/package.json` | `"name": "template-frontend"` → 你的名字 | `"my-shop-frontend"` |
| `package.json`（根目录） | scripts 里所有 `template-backend` / `template-frontend` | 与上面保持一致 |
| `Dockerfile` | `yarn workspace template-backend ...` | 与上面保持一致 |

修改后运行 `yarn install` 更新 lockfile。

> 如果不修改也能正常运行，但建议改成有意义的名称以便区分。

---

## 第一步：环境与数据库部署（Neon Tech）

### 1.1 前提：你需要先有的文件

在开始任何 Neon 相关操作之前，请确认以下文件已存在于项目中：

**根目录（monorepo 级别）：**

| 文件 | 作用 | 是否提交到 Git |
|---|---|---|
| `package.json` | 定义 Yarn Workspaces（含 `frontend`、`backend`、`mcp-server`） | ✅ 是 |
| `.yarnrc.yml` | Yarn 配置（`nodeLinker: node-modules`） | ✅ 是 |
| `yarn.lock` | 锁定所有依赖版本 | ✅ 是 |

**backend 目录：**

| 文件 | 作用 | 是否提交到 Git |
|---|---|---|
| `backend/prisma/schema.prisma` | 定义数据库表结构（Model） | ✅ 是 |
| `backend/prisma/seed.js` | 初始种子数据脚本 | ✅ 是 |
| `backend/prisma.config.ts` | Prisma 配置，指向 schema 和读取 `DATABASE_URL` | ✅ 是 |
| `backend/.env.example` | 环境变量模板，列出所有必填项但不含真实值 | ✅ 是 |
| `backend/.env` | 含真实 `DATABASE_URL` 的本地环境变量 | ❌ 否（已在 `.gitignore`） |

---

### 1.2 本地开发（Local）

**目标**：在本地连接 Neon 数据库，完成 Schema 同步和开发调试。

> ⚠️ **重要**：本项目是 Yarn Workspaces monorepo。所有 Prisma 命令必须在**项目根目录**通过 `yarn workspace template-backend exec prisma ...` 执行，**不能**在 `backend/` 子目录里直接用 `npx prisma`（会导致 `node_modules/node_modules` 双重路径报错）。
>
> 其中 `template-backend` 是 `backend/package.json` 中的 `"name"` 字段。如果你在第零步修改了该名称，这里的命令也需要同步替换。

**步骤：**

1. 访问并登录 [Neon Console](https://console.neon.tech/app/projects)。
2. 点击 **"New Project"**，名称设为 `electric-merchant`，Postgres version 保持默认，点击 **"Create Project"**。
3. 进入项目 Dashboard，选择 **"Connection string"** → **"Pooled connection"**，复制完整 URL，格式如下：
   ```
   postgresql://<user>:<password>@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
4. 复制 `backend/.env.example` 为 `backend/.env`，填入真实值：
   ```env
   PORT=4000
   DATABASE_URL="postgresql://<user>:<password>@ep-xxx....neon.tech/neondb?sslmode=require"
   JWT_SECRET=any_local_secret_string
   ```
5. **在项目根目录**安装所有依赖（首次 clone 或 lockfile 变动时必须执行）：
   ```bash
   yarn install
   ```
6. 将 `schema.prisma` 中定义的表结构同步到 Neon（**本地开发推荐 `db push`，无需 migration 文件**）：
   ```bash
   yarn workspace template-backend exec prisma db push
   ```
7. 生成 Prisma Client（让后端代码可以调用数据库的类型安全方法）：
   ```bash
   yarn workspace template-backend exec prisma generate
   ```
8. （可选）填充种子数据：
   ```bash
   yarn workspace template-backend exec prisma db seed
   ```
9. 启动后端开发服务器，验证数据库连接：
   ```bash
   yarn dev:backend
   # 访问 http://localhost:4000/graphql 确认 GraphQL Playground 正常
   ```

---

### 1.3 线上部署（Production / Cloud Run）

**目标**：Google Cloud Run 上的后端容器能连接到 Neon 数据库。

**你需要准备的：**

| 需要的东西 | 在哪里获取 |
|---|---|
| Neon `DATABASE_URL`（Pooled） | Neon Console → Connection string → Pooled |
| Google Cloud Project ID | GCP Console 顶部项目选择器 |

**注意事项：**
- **不需要再建新的 Neon 项目**——线上和本地可以连接同一个 Neon 数据库。
  - 如需隔离，可在 Neon 里新建一个 `production` Branch，用其 URL 作为生产环境的 `DATABASE_URL`。
- **线上部署不使用 `.env` 文件**，而是通过 Cloud Run 的 `--set-env-vars` 注入环境变量（详见第三步）。
- **不需要在线上再跑 `prisma db push`**——Schema 已在本地开发阶段推送到 Neon，线上容器直接复用已有表结构。

---

### 1.4 查看数据库内容（本地 & 线上）

当你需要检查数据库中当前有哪些数据（例如确认 seed 是否成功、排查前端无数据渲染等问题），以下是所有可用方法：

#### 方法一：Prisma Studio（推荐本地开发使用）

Prisma Studio 是一个内置的可视化数据库管理 GUI，无需额外安装。

```bash
# 在项目根目录执行（连接的是 backend/.env 中 DATABASE_URL 指向的数据库）
yarn workspace template-backend exec prisma studio
```

> 执行后会自动打开浏览器 `http://localhost:5555`，你可以：
> - 📋 浏览所有表（Users, Products, Inventory, Orders, OrderItems）
> - ✏️ 直接在 GUI 中新增 / 编辑 / 删除行
> - 🔍 筛选和搜索数据

**适用范围**：Prisma Studio 读取的是 `backend/.env` 文件中的 `DATABASE_URL` 变量（通过 `backend/prisma.config.ts` → `env("DATABASE_URL")` 加载）。该 URL 指向哪个数据库，Studio 就连哪个。如果 `DATABASE_URL` 填的是 Neon 线上 URL（如 `...aws.neon.tech/neondb...`），那 Studio 看到的就是线上数据。

#### 方法二：Neon Console（线上 Web GUI）

Neon 自带一个在线 SQL Editor，无需本地安装任何工具。

1. 登录 [Neon Console](https://console.neon.tech/app/projects)
2. 进入你的项目（如 `electric-merchant`）
3. 左侧导航栏点击 **"Tables"** → 可以直接浏览每张表的数据
4. 或者点击 **"SQL Editor"** → 运行任意 SQL：
   ```sql
   -- 查看所有商品
   SELECT * FROM products;

   -- 查看商品和库存（联表查询）
   SELECT p.name, p.price, i.quantity, i.status
   FROM products p
   JOIN inventory i ON p.id = i.product_id;

   -- 查看所有用户
   SELECT * FROM users;
   ```

**适用范围**：直接看线上 Neon 中的真实数据，无需本地环境。

#### 方法三：命令行 psql（高级用户）

如果你本地安装了 PostgreSQL 客户端（`psql`），可以直接连接 Neon：

```bash
# 直接用完整连接字符串
psql "postgresql://<user>:<password>@ep-xxx.us-east-1.aws.neon.tech/neondb?sslmode=require"
```

连接后常用命令：
```sql
\dt           -- 列出所有表
\d products   -- 查看某张表的结构
SELECT * FROM products;   -- 查询数据
\q            -- 退出
```

#### 方法四：通过 GraphQL Playground 间接查看

启动后端后访问 `http://localhost:4000/graphql`，在 Playground 中执行 Query 也可以验证数据是否存在：

```graphql
query {
  products {
    id
    name
    price
    inventory {
      quantity
      status
    }
  }
}
```

#### 快速对照表

| 场景 | 推荐方法 | 需要什么 |
|---|---|---|
| 本地开发调试，可视化查看 | Prisma Studio | `yarn workspace ... exec prisma studio` |
| 不想开本地环境，远程看线上数据 | Neon Console (Tables / SQL Editor) | 浏览器登录 Neon |
| 需要复杂 SQL 查询 / 批量操作 | psql 命令行 | 本地安装 PostgreSQL 客户端 |
| 只想验证 API 是否返回数据 | GraphQL Playground | 后端服务运行中 |

---

### 1.5 数据库同步策略（Schema 与 Data 的流向）

> ⚠️ 本项目本地和线上**连接同一个 Neon 数据库实例**（除非你在 Neon 中创建了 Branch 做隔离）。因此所谓"同步"分为两个维度：

#### A. Schema（表结构）同步

```
开发顺序：代码 → Neon 数据库
```

| 步骤 | 动作 | 命令 |
|---|---|---|
| 1 | 修改 `backend/prisma/schema.prisma` 文件 | 编辑器修改 |
| 2 | 将 schema 变更推送到 Neon 数据库 | `yarn workspace template-backend exec prisma db push` |
| 3 | 重新生成 Prisma Client（代码层面的类型同步） | `yarn workspace template-backend exec prisma generate` |

> **流向**：`schema.prisma`（本地代码） **→** Neon 数据库（远程）
>
> **绝不要反过来**手动在 Neon SQL Editor 中改表结构，否则会导致 schema.prisma 和真实数据库不一致。

#### B. Data（数据）同步

```
开发顺序：Seed 脚本 → Neon 数据库
```

##### 情况①：数据库为空，需要初始化数据

运行 seed 脚本向 Neon 注入种子数据：

```bash
yarn workspace template-backend exec prisma db seed
```

> 这会执行 `backend/prisma/seed.js`，创建测试用户（Alice）、商品（MacBook Pro M3 / iPhone 15 Pro）及其库存。

##### 情况②：数据库已有数据，但想**重置**

```bash
# ⚠️ 危险操作：删除所有表并重新创建 + 重新 seed
yarn workspace template-backend exec prisma migrate reset
```

> 这会：1) 删除所有表 → 2) 重新应用所有 migrations → 3) 执行 seed 脚本。适用于开发环境彻底重来。

##### 情况③：将线上数据导出到本地（备份）

```bash
# 使用 pg_dump 导出 Neon 数据
pg_dump "postgresql://<user>:<password>@ep-xxx.neon.tech/neondb?sslmode=require" > backup.sql

# 导入到本地 Postgres（如果你有本地数据库的话）
psql "postgresql://merchant_user:merchant_password@localhost:5432/electric_merchant" < backup.sql
```

#### 完整生命周期（应该先有什么，后有什么）

```
┌──────────────────────────────────────────────────────────────┐
│                     正确的初始化顺序                          │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  1. schema.prisma    ← 先有表结构定义（已在代码仓库中）       │
│          ↓                                                   │
│  2. prisma db push   ← 把表结构推送到 Neon（创建真实的表）    │
│          ↓                                                   │
│  3. prisma generate  ← 生成 Prisma Client（代码可以调用了）   │
│          ↓                                                   │
│  4. prisma db seed   ← 填充初始数据（商品、用户等）           │
│          ↓                                                   │
│  5. yarn dev         ← 启动后端，前端就能查询到数据了         │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

> **总结**：先有 Schema（步骤 1-3），后有 Data（步骤 4），最后启动服务（步骤 5）。
> 
> 当前你的问题（"没有数据 render"）最可能的原因是 **步骤 4 未执行**——表结构已经推送到 Neon，但里面没有数据。

---

### 1.6 使用本地 Docker 数据库开发

> 上面所有步骤默认连接的是 Neon 线上数据库。如果你想在**本地**跑一个完全独立的 PostgreSQL（不依赖网络、不影响线上数据），可以用项目中已有的 `docker-compose.yml`。

#### 前提：安装 Docker Desktop

- 下载安装 [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- 安装后确保 Docker Desktop 正在运行（系统托盘有鲸鱼图标）

#### 第一步：启动本地数据库容器

```bash
# 在项目根目录执行
docker compose up -d
#        ↑          ↑
#        |          └── -d = detached，后台运行，不占用终端
#        └── 读取项目根目录的 docker-compose.yml，启动里面定义的 postgres 服务
```

> 执行后会创建一个名为 `electric_merchant_db` 的容器，运行 PostgreSQL 15，监听本地 `5432` 端口。

#### 第二步：修改 `backend/.env` 中的 DATABASE_URL

将 `DATABASE_URL` 从 Neon 线上地址改为本地 Docker 地址：

```env
# ---- 注释掉线上 Neon ----
# DATABASE_URL="postgresql://neondb_owner:npg_YLO2oJ3mvrbB@ep-damp-moon-am7wwkr6.c-5.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"

# ---- 启用本地 Docker ----
DATABASE_URL="postgresql://merchant_user:merchant_password@localhost:5432/electric_merchant"
```

#### DATABASE_URL 每一段的含义

```
postgresql://merchant_user:merchant_password@localhost:5432/electric_merchant
│            │              │                 │         │    │
│            │              │                 │         │    └─ 数据库名
│            │              │                 │         │       → docker-compose.yml 中 POSTGRES_DB 的值
│            │              │                 │         │
│            │              │                 │         └─ 端口号
│            │              │                 │            → docker-compose.yml 中 ports "5432:5432" 的左侧（宿主机端口）
│            │              │                 │
│            │              │                 └─ 主机地址
│            │              │                    → localhost 因为 Docker 容器映射到了本机
│            │              │                    → 如果是 Neon 线上，这里就是 ep-xxx.aws.neon.tech
│            │              │
│            │              └─ 密码
│            │                 → docker-compose.yml 中 POSTGRES_PASSWORD 的值
│            │
│            └─ 用户名
│               → docker-compose.yml 中 POSTGRES_USER 的值
│
└─ 协议
   → postgresql:// 表示用 PostgreSQL 协议连接
```

**对照 `docker-compose.yml` 中的配置：**

| docker-compose.yml 字段 | 值 | 对应 URL 中的部分 |
|---|---|---|
| `POSTGRES_USER` | `merchant_user` | `://merchant_user:` |
| `POSTGRES_PASSWORD` | `merchant_password` | `:merchant_password@` |
| `ports: "5432:5432"` | 宿主机端口 `5432` | `@localhost:5432/` |
| `POSTGRES_DB` | `electric_merchant` | `/electric_merchant` |

> ⚠️ 本地 Docker 不需要 `?sslmode=require`，因为是本机连接，无需 SSL 加密。而 Neon 线上必须要，因为走的是公网。

#### 第三步：初始化本地数据库（推送表结构 + 填充数据）

本地 Docker 容器启动后，里面的数据库是**全空的**（没有表、没有数据）。需要依次执行以下三条命令：

```bash
# ① 推送表结构：读取 schema.prisma，在本地数据库中创建对应的表
#    做了什么：创建 users、products、inventory、orders、order_items 五张表
#    相当于执行了 database/schema.sql 中那些 CREATE TABLE 语句
#    注意：只创建表结构，不写入任何数据
yarn workspace template-backend exec prisma db push

# ② 生成 Prisma Client：根据 schema.prisma 生成 TypeScript/JS 的类型定义和查询方法
#    做了什么：在 backend/prisma/generated/client/ 目录下生成代码
#    为什么需要：后端代码 (src/index.js) 通过 import 这些生成的代码来操作数据库
#    如果跳过这步：后端代码运行时会报 "PrismaClient is not generated" 错误
yarn workspace template-backend exec prisma generate

# ③ 填充种子数据：执行 backend/prisma/seed.js 脚本，向数据库写入初始测试数据
#    做了什么：
#      - 先清空所有表（deleteMany），防止重复运行时主键冲突
#      - 创建 1 个测试用户：测试买家 Alice (alice@example.com)
#      - 创建 2 个商品 + 对应库存：
#        · MacBook Pro M3 — $1999.00 — 库存 10
#        · iPhone 15 Pro  — $999.00  — 库存 50
#    执行后前端就能查询到并渲染这些数据了
yarn workspace template-backend exec prisma db seed
```

#### 第四步：重启开发服务器

```bash
# 先 Ctrl+C 停掉当前的 yarn dev，然后重新启动
yarn dev
```

> 重启后后端会用新的 `DATABASE_URL` 连接本地 Docker 数据库。

#### 本地 vs 线上切换速查

| 我想连接… | `backend/.env` 中 `DATABASE_URL` 改成 | 额外操作 |
|---|---|---|
| **线上 Neon** | `postgresql://neondb_owner:...@...neon.tech/neondb?sslmode=require...` | 无（表和数据已在线上） |
| **本地 Docker** | `postgresql://merchant_user:merchant_password@localhost:5432/electric_merchant` | 需要先 `docker compose up -d`，首次还需要跑 db push + seed |

#### 常用 Docker 命令

```bash
docker compose up -d      # 启动容器（后台运行）
docker compose down        # 停止并删除容器（数据保留在 volume 中）
docker compose down -v     # 停止并删除容器 + 删除数据（彻底重来）
docker ps                  # 查看正在运行的容器
docker logs electric_merchant_db  # 查看数据库容器的日志
```

---

## 第二步：代码托管推送到 GitHub
**手动步骤 (初始化):**
1. 访问 [GitHub 新建仓库](https://github.com/new)。
2. 创建一个名为 `electric-merchant` 的新仓库。
3. 获取仓库 URL（例如：`https://github.com/YourUsername/electric-merchant.git`）。

**后续预留脚本动作:**
_(等待提供 GitHub Repo URL 后执行)_
- [ ] `git init`
- [ ] `git add .`
- [ ] `git commit -m "Initial commit for Electric Merchant"`
- [ ] `git branch -M main`
- [ ] `git remote add origin <YOUR_GITHUB_REPO_URL>`
- [ ] `git push -u origin main`

---

## 第三步：后端部署到 Google Cloud Run
**关于命名的冲突（注意）：** Google Cloud Run 的服务名（如下方的 `electric-merchant-backend`）是**按 Project (项目) 隔离的**。只要你在控制台新建了一个独有的 Google Cloud Project，服务名就不会同你的其他项目冲突。如果你打算和其它应用共用同一个 Project，为了绝对安全，我们已将部署名称加上了前缀 `electric-merchant-backend` 避免重名。

**手动步骤 (Gcloud 安装与配置):**
1. 访问 [Google Cloud Console](https://console.cloud.google.com/)。
2. 确保在有结算权限（Billing Enabled）的账号下创建一个新 Project。当前版本下在左上角的button里有new project。（**请记住或复制好这个新建项目的 Project ID**）
3. **在 Windows 系统上安装 `gcloud` CLI**：
   - 访问并下载谷歌官方安装程序：[GoogleCloudSDKInstaller.exe](https://dl.google.com/dl/cloudsdk/channels/rapid/GoogleCloudSDKInstaller.exe)。
   - 下载后双击运行完成安装，确保勾选 "Start Google Cloud SDK Shell"。
   - 在弹出的终端里输入 `gcloud init`，跟着提示能在网页登录授权，然后选好你在第 2 步建的 Project。

**脚本动作:**
- [ ] 确保终端选中对应项目：`gcloud config set project <YOUR_GCP_PROJECT_ID>`
- [ ] 开启必要 API 并部署后端容器:
  ```bash
  # 这里将容器名字设置为 electric-merchant-backend 以防冲突
  gcloud run deploy electric-merchant-backend \
    --source ./backend \
    --platform managed \
    --region us-central1 \
    --allow-unauthenticated \
    --set-env-vars="DATABASE_URL=<YOUR_NEON_DATABASE_URL>"
  ```
  > **常见报错处理 (PERMISSION_DENIED)**：如果在部署时遇到弹错提示计算账号 (`-compute@developer.gserviceaccount.com`) 缺权限，是因为近期的 GCP 安全更新中移除了默认计算账号的打包存储桶读写权限。
  > 解决方法：直接给该账号追加赋权即可解决：`gcloud projects add-iam-policy-binding <YOUR_GCP_PROJECT_ID> --member=serviceAccount:<YOUR_PROJECT_NUMBER>-compute@developer.gserviceaccount.com --role=roles/storage.admin`。
- [ ] 获取部署成功后生成的 Cloud Run Endpoint URL（格式如 `https://electric-merchant-backend-<ID>.us-central1.run.app`）

### 附录：Gcloud IAM 权限命令详解
为了解决部署时的 `PERMISSION_DENIED` 错误，我们执行了以下命令。它的构成部分如下：

`gcloud projects add-iam-policy-binding <PROJECT_ID> --member=<MEMBER> --role=<ROLE>`

1. **`PROJECT_ID`** (`<YOUR_GCP_PROJECT_ID>`):
   - **是什么**: Google Cloud 项目的唯一标识符。
   - **获取方式**: 可以在 Google Cloud Console 顶部的项目选择器中找到，或者通过命令 `gcloud config get-value project` 获取。

2. **`--member`** (`serviceAccount:<YOUR_PROJECT_NUMBER>-compute@developer.gserviceaccount.com`):
   - **是什么**: 指定要授予权限的主体。在这里是一个 **Service Account (服务账号)**。
   - **获取方式**: 在部署失败的报错信息中会直接给出这个账号的名称（通常包含项目编号 `-compute@developer.gserviceaccount.com`）。你也可以在 Google Cloud Console 的 **IAM & Admin > Service Accounts** 页面查看。前面的 `serviceAccount:` 缀表示主体类型。

3. **`--role`** (`roles/storage.admin`):
   - **是什么**: 授予主体的具体权限集（角色）。`roles/storage.admin` 允许对 Cloud Storage 桶进行完全管理。
   - **获取方式**: 根据报错提示（如提示缺少存储桶权限）查阅 [Google Cloud IAM 角色文档](https://cloud.google.com/iam/docs/understanding-roles)。常用的角色包括 `roles/storage.admin` (存储管理), `roles/run.admin` (Cloud Run 管理) 等。


---

## 第四步：前端独立部署到 Vercel
**手动步骤:**
1. 访问 [Vercel Dashboard](https://vercel.com/dashboard)。
2. 点击 **"Add New..." -> "Project"**。
3. 从 GitHub 导入刚刚推送的 `electric-merchant` 仓库。
4. **核心配置**:
   - Framework Preset: Vite / Next.js
   - Root Directory: `frontend`
   - Environment Variables: 添加 `VITE_API_URL`，它的值必须设为**第三步中获取的 Cloud Run URL + `/graphql`**，例如：`https://electric-merchant-backend-<ID>.us-central1.run.app/graphql`。
5. 点击 **Deploy**，等待构建完成。

---

## 第五步：本地 MCP 接入 (Claude Desktop)
**手动与预留脚本步骤:**
_(等待上面所有部分联通后执行)_
- [ ] 将本地全局的 `claude_desktop_config.json` 进行覆盖注入，将其指向到 `mcp-server/index.js`。
- [ ] 在 MCP 配置中注入环境变量（含 Neon 数据库连接字符串），让 Claude 也可以直接查库。
