# 阶段 1: 构建
FROM node:20 AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

# 接收构建参数并设置为环境变量，供 npm run build 使用
ARG VITE_APP_BASE_PATH=/
ENV VITE_APP_BASE_PATH=$VITE_APP_BASE_PATH

RUN npm run build

# 阶段 2: 运行
FROM nginx:stable-alpine
ARG VITE_APP_BASE_PATH=/
WORKDIR /usr/share/nginx/html
# 复制构建产物到 Nginx 根目录
COPY --from=build /app/dist .
# 如果设置了子路径，则额外创建该子目录并链接/复制代码到其中，以支持正确的资源寻址
RUN if [ "$VITE_APP_BASE_PATH" != "/" ]; then \
    mkdir -p .${VITE_APP_BASE_PATH} && \
    cp -r ./* .${VITE_APP_BASE_PATH}/; \
    fi
# 复制 Nginx 配置文件
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
