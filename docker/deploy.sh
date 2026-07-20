#!/bin/bash

echo "=================================================="
echo "🚀 开始部署 AI 学堂 项目到生产服务器..."
echo "=================================================="

# 1. 确保 Docker 运行中
systemctl start docker

# 2. 构建并启动容器
docker compose down
docker compose up -d --build

# 3. 数据种播 (自动推送 Seed 初始数据)
echo "正在初始化数据库播种数据..."
sleep 5
docker exec -it ai_academy_backend npx ts-node prisma/seed.ts

echo "=================================================="
echo "✅ 部署完成！"
echo "🌐 访问地址: http://212.64.14.85"
echo "=================================================="
