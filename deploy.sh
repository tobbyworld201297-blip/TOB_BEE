#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="/var/www/tobbee"
BACKUP_DIR="/home/tobbee/backups"
APP_NAME="tobbee"
HEALTH_URL="http://127.0.0.1:3000/"

cd "$APP_DIR"

exec 9>/tmp/tobbee-deploy.lock
flock -n 9 || {
  echo "Deployment already running!"
  exit 1
}

echo "========== TOB_BEE DEPLOY =========="

if [[ -n "$(git status --porcelain)" ]]; then
  echo "ERROR: Working tree is not clean."
  exit 1
fi

git fetch origin main

PREVIOUS_COMMIT=$(git rev-parse HEAD)
TARGET_COMMIT=$(git rev-parse origin/main)

if [[ "$PREVIOUS_COMMIT" == "$TARGET_COMMIT" ]]; then
  echo "Already up to date."
  exit 0
fi

if ! git merge-base --is-ancestor HEAD origin/main; then
  echo "ERROR: Non-fast-forward update. Manual intervention required."
  exit 1
fi

BACKUP="$BACKUP_DIR/tobbee-$(date +%Y%m%d-%H%M%S).bundle"

echo "Creating backup..."
git bundle create "$BACKUP" --all

rollback() {
  echo "DEPLOYMENT FAILED. Rolling back..."

  git reset --hard "$PREVIOUS_COMMIT"
  npm run build
  pm2 restart "$APP_NAME"
  sleep 5

  if curl -fsS --max-time 15 "$HEALTH_URL" -o /dev/null; then
    echo "Previous version restored successfully."
  else
    echo "CRITICAL: Rollback health check failed!"
  fi
}

echo "Updating source..."
git merge --ff-only origin/main

echo "Building project..."
if ! npm run build; then
  rollback
  exit 1
fi

echo "Restarting application..."
if ! pm2 restart "$APP_NAME"; then
  rollback
  exit 1
fi

sleep 5

echo "Checking website..."
if ! curl -fsS --max-time 15 "$HEALTH_URL" -o /dev/null; then
  rollback
  exit 1
fi

pm2 save

echo "========== DEPLOY SUCCESS =========="
echo "Commit: $(git rev-parse --short HEAD)"
echo "Backup: $BACKUP"
