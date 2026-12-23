#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="/var/www/tobbee"
BACKUP_DIR="/home/tobbee/backups"
APP_NAME="tobbee"
HEALTH_URL="http://127.0.0.1:3000/"
WRANGLER_CONFIG="$APP_DIR/dist/server/wrangler.json"
WRANGLER="$APP_DIR/node_modules/wrangler/bin/wrangler.js"
PERSIST_DIR="$APP_DIR/.wrangler/state"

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

if [[ ! -f "$WRANGLER_CONFIG" || ! -f "$WRANGLER" ]]; then
  echo "ERROR: Built Wrangler config or local Wrangler installation is missing."
  exit 1
fi

mkdir -p "$BACKUP_DIR"
chmod 750 "$BACKUP_DIR"

git fetch origin main

PREVIOUS_COMMIT=$(git rev-parse HEAD)
TARGET_COMMIT=$(git rev-parse origin/main)

if [[ "$PREVIOUS_COMMIT" != "$TARGET_COMMIT" ]] && ! git merge-base --is-ancestor HEAD origin/main; then
  echo "ERROR: Non-fast-forward update. Manual intervention required."
  exit 1
fi

if [[ "$PREVIOUS_COMMIT" == "$TARGET_COMMIT" ]]; then
  echo "Source is current; running a protected rebuild/restart."
fi

STAMP=$(date +%Y%m%d-%H%M%S)
BACKUP="$BACKUP_DIR/tobbee-$STAMP.bundle"
DB_BACKUP="$BACKUP_DIR/tobbee-d1-$STAMP.sql"
DB_BACKUP_GZ="$DB_BACKUP.gz"

echo "Creating Git rollback bundle..."
git bundle create "$BACKUP" --all
test -s "$BACKUP"

echo "Exporting the live local D1 database before deployment..."
node --import ./scripts/sites-env.mjs "$WRANGLER" d1 export DB \
  --local \
  --config "$WRANGLER_CONFIG" \
  --output "$DB_BACKUP" \
  --skip-confirmation

if [[ ! -s "$DB_BACKUP" ]]; then
  echo "ERROR: D1 export is empty. Deployment cancelled."
  exit 1
fi

gzip -f "$DB_BACKUP"
test -s "$DB_BACKUP_GZ"
chmod 640 "$BACKUP" "$DB_BACKUP_GZ"

echo "Backups created:"
echo "  Git: $BACKUP"
echo "  D1:  $DB_BACKUP_GZ"

rollback() {
  local status=$?
  trap - ERR
  echo "DEPLOYMENT FAILED (exit $status). Restoring previous application version..."

  git reset --hard "$PREVIOUS_COMMIT" || true
  if npm run build; then
    pm2 restart "$APP_NAME" || true
    sleep 5
    if curl -fsS --max-time 15 "$HEALTH_URL" -o /dev/null; then
      echo "Previous application version restored successfully."
    else
      echo "CRITICAL: Previous version health check failed!"
    fi
  else
    echo "CRITICAL: Could not rebuild the previous application version."
  fi

  echo "Database was not modified by this deployment; D1 backup retained at:"
  echo "  $DB_BACKUP_GZ"
  exit "$status"
}
trap rollback ERR

echo "Updating source..."
git merge --ff-only origin/main

echo "Building project..."
npm run build

echo "Restarting application..."
pm2 restart "$APP_NAME"
sleep 5

echo "Checking website..."
curl -fsS --max-time 15 "$HEALTH_URL" -o /dev/null

pm2 save
trap - ERR

echo "========== DEPLOY SUCCESS =========="
echo "Commit: $(git rev-parse --short HEAD)"
echo "Git backup: $BACKUP"
echo "D1 backup: $DB_BACKUP_GZ"
