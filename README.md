# 学生创业项目管理平台 (SEPMP)

这是一个为学生设计的创业项目管理与协同合作平台。

## 功能特性

- **项目管理**: 创建、编辑、禁用/启用项目，展示应用场景、盈利手段、预计成果等。
- **团队招募**: 支持学生申请加入，负责人线下确认资金后线上审核。
- **社交互动**: 点赞、反对、收藏、评论功能，支持 @提及提醒。
- **评论通知**: 项目评论和回复会实时通知负责人及被回复者。
- **智能排序**: 支持按浏览量、新鲜度、参与人数、进度、盈利、入场门槛排序。
- **财务管理**: 记录成员投资、分红，自动计算项目余额。
- **里程碑与工作日志**: 追踪项目进度和成员日常贡献。
- **Excel 批量导入**: 管理员可批量导入学生账号。
- **管理后台**: 管理员/教师可管理所有项目与用户，支持批量操作。
- **Docker 部署**: 支持 Docker Compose 一键部署。

## 技术栈

- **前端**: React, Vite, Tailwind CSS, React Router, Lucide Icons, Axios, XLSX
- **后端**: Node.js, Express, SQLite (better-sqlite3), JWT, Multer, Jimp
- **认证**: JWT + Cookie
- **邮件**: Nodemailer (可选)
- **部署**: Docker, Nginx

## 快速开始

### 本地开发

#### 1. 配置环境

复制 `.env.demo` 为 `.env` 并填写相关信息：

```bash
cp .env.demo .env
```

**注意：** 后端启动前必须设置 `JWT_SECRET` 环境变量，否则程序将无法运行。

#### 2. 启动后端

```bash
cd backend
npm install
node src/index.js
```

后端运行在 `http://localhost:3001`。
默认管理员账号: `admin` / `admin123`
(注：内置数据库中的所有用户密码均已重置为 `admin123`)

#### 2. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端运行在 `http://localhost:5173`。

### Docker 部署

```bash
docker compose up -d
```

- 前端: `http://localhost:8848`
- 后端: `http://localhost:3001`

**项目已内置演示数据**：
- 数据库与配置已预置在 `./data/` 目录下。
- 默认管理员账号: `admin` / `admin123`
- 您可以直接启动并看到脱敏后的演示项目和用户。

## 目录结构

### 后端 (`backend/src/`)

- `db.js`: 数据库架构与初始化 (users, projects, memberships, finances, etc.)
- `index.js`: Express 服务器入口
- `routes/auth.js`: 认证接口 (登录、注册、密码重置)
- `routes/projects.js`: 项目接口 (CRUD、团队、评论、收藏、财务等)
- `routes/users.js`: 用户管理接口
- `routes/operations.js`: 批量操作接口
- `utils/mailer.js`: 邮件发送工具

### 前端 (`frontend/src/`)

- `App.jsx`: 路由配置与导航栏
- `context/AuthContext.jsx`: 全局认证状态管理
- `pages/Home.jsx`: 项目列表首页
- `pages/ProjectDetail.jsx`: 项目详情页
- `pages/CreateProject.jsx`: 创建/编辑项目
- `pages/MyProjects.jsx`: 我的项目 (创建/参与/收藏)
- `pages/AdminDashboard.jsx`: 管理后台
- `pages/Notifications.jsx`: 通知中心
- `pages/Settings.jsx`: 个人设置

## 进阶配置

### 子路径部署 (Subpath Deployment)

如果由于反向代理需求，您需要将项目部署在非根路径（如 `http://domain.com/projecthub/`），请按以下步骤操作：

1. **修改前端构建参数**：
   在 `docker-compose.yml` 中，修改 `frontend` 服务的 `args`：
   ```yaml
   frontend:
     build:
       context: ./frontend
       args:
         - VITE_APP_BASE_PATH=/projecthub/  # 必须以 / 结尾
   ```

2. **重新构建镜像**：
   ```bash
   docker compose up -d --build
   ```

3. **外部 Nginx 配置 (可选)**：
   如果您在宿主机使用 Nginx 代理，请确保将请求转发至容器：
   ```nginx
   location /projecthub/ {
       proxy_pass http://127.0.0.1:8848/projecthub/; # 确保路径一一对应
       proxy_set_header Host $host;
       # ... 其他标准代理头
   }
   ```

### 安全性配置 (Security)

#### 1. JWT 密钥
请务必在 `docker-compose.yml` 或 `./data/.env` 中修改 `JWT_SECRET` 为一个随机的长字符串。

#### 2. Cookie 安全标记 (Secure Flag)
为了方便在本地环境通过 HTTP 或 IP 地址进行测试，后端 `backend/src/routes/auth.js` 中的 Cookie `secure` 标记目前被显式设为 `false`。

**正式上线 (HTTPS) 建议：**
如果您在生产环境配置了 SSL/HTTPS，建议将该值改为 `true`（或根据环境变量动态判断）以增强安全性：
```javascript
// backend/src/routes/auth.js
res.cookie('token', token, {
  httpOnly: true,
  secure: true, // 仅在 HTTPS 下传输
  maxAge: 24 * 60 * 60 * 1000 
});
```

### 邮件服务 (SMTP)

编辑 `./data/.env` 文件，填写您的 SMTP 信息。对于 QQ 邮箱，请使用“授权码”而非登录密码。

## API 路由

### 认证 `/api/auth`

- `POST /login` - 登录
- `POST /logout` - 登出
- `GET /me` - 获取当前用户信息
- `POST /forgot-password` - 请求密码重置
- `POST /reset-password` - 重置密码

### 项目 `/api/projects`

- `GET /` - 获取项目列表
- `GET /:id` - 获取项目详情
- `POST /` - 创建项目
- `PATCH /:id` - 更新项目
- `DELETE /:id` - 删除项目
- `POST /:id/join` - 申请加入
- `POST /:id/favorite` - 收藏/取消收藏
- `POST /:id/interact` - 点赞/反对/评论
- `POST /batch` - 批量操作 (删除/禁用/启用/状态更新)

### 用户 `/api/users`

- `GET /` - 获取用户列表
- `POST /` - 创建用户
- `PUT /:id` - 更新用户
- `DELETE /:id` - 删除用户
- `POST /batch` - 批量操作
- `POST /import` - Excel 批量导入
