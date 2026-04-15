# Electric Merchant 一键部署与复现记录 (部署指南)

该文档用于详细记录当前全栈电商项目的前后端、数据库及 MCP Server 的完整部署流程。后续所有手动点击动作与自动化脚本命令均将更新于此。

## 部署概览架构
1. **数据库层**：Neon Tech (Serverless PostgreSQL)
2. **代码托管**：GitHub
3. **后端**：Google Cloud Run (Node.js/GraphQL)
4. **前端**：Vercel (React/Next.js)
5. **AI Agent**：本地 Claude Desktop (MCP 协议)

---

## 第一步：环境与数据库部署（Neon Tech）
**手动步骤:**
1. 访问并登录 [Neon Console](https://console.neon.tech/app/projects)。
2. 点击 **"New Project"** 创建项目，名称设为 `electric-merchant`，Postgres version 保持默认。
3. 点击 **"Create Project"**。
4. 在 Dashboard 中复制 **"Pooled connection"** （带密码的隐藏 URL），例如：`postgresql://<user>:<password>@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require`

**后续预留脚本动作:**
_(等待提供 Token/URL 后执行)_
- [x] 自动将 URL 写入 `backend/.env`
- [x] 运行脚本同步 Schema: `cd backend && npx prisma db push`
- [x] 运行脚本生成架构: `cd backend && npx prisma generate`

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
- [ ] `git remote add origin <GitHub_URL>`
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

**后续预留脚本动作:**
_(已完成)_
- [x] 确保终端选中对应项目：`gcloud config set project test-project-493016`
- [x] 开启必要 API 并部署后端容器:
  ```bash
  # 这里将容器名字设置为 electric-merchant-backend 以防冲突
  gcloud run deploy electric-merchant-backend \
    --source ./backend \
    --platform managed \
    --region us-central1 \
    --allow-unauthenticated \
    --set-env-vars="DATABASE_URL=<Neon_DB_URL>"
  ```
  > **常见报错处理 (PERMISSION_DENIED)**：如果在部署时遇到弹错提示计算账号 (`-compute@developer.gserviceaccount.com`) 缺权限，是因为近期的 GCP 安全更新中移除了默认计算账号的打包存储桶读写权限。
  > 解决方法：直接给该账号追加赋权即可解决：`gcloud projects add-iam-policy-binding test-project-493016 --member=... --role=roles/storage.admin`。
- [x] 获取部署成功后生成的 Cloud Run Endpoint URL: `https://electric-merchant-backend-773665009608.us-central1.run.app`

### 附录：Gcloud IAM 权限命令详解
为了解决部署时的 `PERMISSION_DENIED` 错误，我们执行了以下命令。它的构成部分如下：

`gcloud projects add-iam-policy-binding <PROJECT_ID> --member=<MEMBER> --role=<ROLE>`

1. **`PROJECT_ID`** (`test-project-493016`):
   - **是什么**: Google Cloud 项目的唯一标识符。
   - **获取方式**: 可以在 Google Cloud Console 顶部的项目选择器中找到，或者通过命令 `gcloud config get-value project` 获取。

2. **`--member`** (`serviceAccount:773665009608-compute@developer.gserviceaccount.com`):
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
   - Environment Variables: 添加 `VITE_GRAPHQL_ENDPOINT`，它的值必须设为**第三步中获取的 Cloud Run URL**。
5. 点击 **Deploy**，等待构建完成。

---

## 第五步：本地 MCP 接入 (Claude Desktop)
**手动与预留脚本步骤:**
_(等待上面所有部分联通后执行)_
- [ ] 将本地全局的 `claude_desktop_config.json` 进行覆盖注入，将其指向到 `mcp-server/index.js`。
- [ ] 在 MCP 配置中注入环境变量（含 Neon 数据库连接字符串），让 Claude 也可以直接查库。
