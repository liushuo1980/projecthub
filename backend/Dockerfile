FROM node:20-slim

# 安装构建更好的 sqlite3 所需的依赖
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 复制依赖文件并安装
COPY package*.json ./
RUN npm install --omit=dev

# 复制源代码
COPY . .

# 创建上传目录以防不存在
RUN mkdir -p uploads/projects uploads/avatars

# 暴露端口
EXPOSE 3001

# 启动命令
CMD ["node", "src/index.js"]
