#!/usr/bin/env bash
set -Eeuo pipefail

# Safe production deploy entrypoint.
# Secrets, database data and WeChat Pay certificates must be provisioned on
# the server separately. This script never creates credentials or deletes data.

APP_DIR="${APP_DIR:-/var/www/ai-academy}"

if [[ ! -d "$APP_DIR/.git" ]]; then
  echo "Repository not found at $APP_DIR" >&2
  exit 1
fi

cd "$APP_DIR"

required_files=(
  ".env"
  "backend/.env"
  "backend/1748722369_20260805_cert/apiclient_key.pem"
  "backend/1748722369_20260805_cert/apiclient_cert.pem"
  "backend/pub_key.pem"
)

for required_file in "${required_files[@]}"; do
  if [[ ! -f "$required_file" ]]; then
    echo "Missing required production file: $required_file" >&2
    exit 1
  fi
done

git pull --ff-only origin main
docker compose config --quiet
docker compose build
docker compose up -d --remove-orphans
docker compose ps

echo "Deployment finished. Verify HTTPS health and both WeChat Pay callbacks."
