#!/bin/bash
set -e

echo "=========================================="
echo "  🚀 Starting AI Academy Auto-Deployment  "
echo "=========================================="

# 1. Install Dependencies
apt-get update -y
apt-get install -y git nginx docker.io certbot python3-certbot-nginx
systemctl enable --now docker

curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs
npm install -g pm2

# 2. Clone Repo
mkdir -p /var/www
cd /var/www
rm -rf ai-academy
git clone https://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@github.com/JessieXu0329/ai-academy.git
cd /var/www/ai-academy

# 3. Start PostgreSQL Container
docker rm -f postgres-ai || true
docker run -d \
  --name postgres-ai \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=ai_academy \
  -p 5432:5432 \
  --restart always \
  postgres:15-alpine

sleep 3

# 4. Backend Setup
cd /var/www/ai-academy/backend
cat << 'EOF' > .env
PORT=3000
DATABASE_URL="postgresql://postgres:password@localhost:5432/ai_academy?schema=public"
JWT_SECRET="ai-academy-prod-secret-2026-key"
NODE_ENV=production
EOF

npm install
npx prisma db push
npx prisma generate

pm2 stop ai-academy-backend || true
pm2 start npm --name "ai-academy-backend" -- run dev
pm2 save

# 5. Frontend Setup
cd /var/www/ai-academy/frontend
npm install
npm run build

# 6. Nginx Setup
cat << 'EOF' > /etc/nginx/conf.d/aixt666.conf
server {
    listen 80;
    server_name aixt666.com www.aixt666.com;

    location / {
        root /var/www/ai-academy/frontend/dist;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:3000/uploads/;
    }
}
EOF

nginx -t
systemctl reload nginx

echo "=========================================="
echo "  ✅ Deployment Completed Successfully! "
echo "  Frontend: http://aixt666.com"
echo "  Admin:    http://aixt666.com/admin"
echo "=========================================="
