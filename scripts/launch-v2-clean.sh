#!/usr/bin/env bash
# One-time clean V2 cutover, retaining the existing release for rollback.
# Run as the existing tobbee user, never root. The SHA must match the reviewed release.
set -Eeuo pipefail
umask 077
export PATH="$PATH"
[[ "$(id -un)" == tobbee ]] || { echo "Run as tobbee, not root."; exit 1; }
[[ $# == 1 && "$1" =~ ^[0-9a-f]{40}$ ]] || { echo "Usage: launch-v2-clean.sh <reviewed SHA>"; exit 1; }
sha=$1
app=/var/www/tobbee
root="$HOME/tobbee-releases"
release="$root/$sha"
private="$HOME/.local/share/tobbee-v2"
data="$private/tobbee.sqlite"
config="$private/runtime.env"
backups="$HOME/backups/native-v2"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
rollback="$HOME/backups/v2-cutover-$stamp"
mkdir -p -m 700 "$root" "$private" "$backups" "$rollback"
chmod 700 "$root" "$private" "$backups" "$rollback"
exec 9>"$private/cutover.lock"
flock -n 9 || { echo "Another cutover is running"; exit 1; }
[[ ! -e "$release" && ! -e "$data" && ! -e "$config" ]] || { echo "A V2 release or DB already exists. Refusing to overwrite. Inspect before retrying."; exit 1; }
# The rollback path must be the current old app, not an unrelated process.
nodebin=$(command -v node)
pm2bin=$(command -v pm2)
node -e 'if(Number(process.versions.node.split(".")[0])<24)process.exit(1)'
cd "$app"
git cat-file -e "$sha^{commit}"
git merge-base --is-ancestor HEAD "$sha"
git status --porcelain > "$rollback/original-status.txt"
git rev-parse HEAD > "$rollback/old-commit.txt"
git diff -- deploy.sh > "$rollback/deploy.patch"
cp -p deploy.sh "$rollback/deploy.sh.original"
git bundle create "$rollback/source.bundle" --all
git bundle verify "$rollback/source.bundle" >/dev/null
# Keep the old source, old D1 and old PM2 config untouched while building.
git worktree add --detach "$release" "$sha"
cd "$release"
npm run install:ci
npm run lint
npm test
npm run build
# No legacy rows are imported: owner explicitly requested a clean database.
printf 'TOBBEE_DB_PATH=%s\nTOBBEE_BACKUP_DIR=%s\nTWITCH_CLIENT_ID=\nTWITCH_CLIENT_SECRET=\nTWITCH_OWNER_ID=\nTWITCH_REDIRECT_URI=https://tobbee.ru/api/auth/twitch/callback\n' "$data" "$backups" > "$config"
chmod 600 "$config"
"$nodebin" --env-file="$config" scripts/check-database.mjs
"$nodebin" --env-file="$config" scripts/backup-database.mjs
smoke() {
  local port="$1"
  for ((i=0;i<30;i++)); do
    if curl -fsS --max-time 3 "http://127.0.0.1:$port/" -o /dev/null; then break; fi
    sleep 1
  done
  curl -fsS --max-time 15 "http://127.0.0.1:$port/" -o /dev/null
  curl -fsS --max-time 15 -H 'oai-authenticated-user-id: forged' "http://127.0.0.1:$port/api/hub" |
    "$nodebin" -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>{const j=JSON.parse(s);if(j.signed!==false||j.admin!==false||j.authReady!==false||!j.data?.games?.length)process.exit(1);console.log("Guest, collection and forged-header check OK")})'
  [[ "$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/catalog?q=portal")" == 403 ]]
  [[ "$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/api/auth/twitch")" == 303 ]]
}
# Use a private, loopback-only process for all checks before the old site is changed.
preview=
cleanup_preview() { if [[ -n "$preview" ]]; then kill "$preview" 2>/dev/null || true; wait "$preview" 2>/dev/null || true; fi; }
trap cleanup_preview EXIT
if ss -lntH 'sport = :3100' | grep -q .; then echo "3100 already occupied; no cutover"; exit 1; fi
"$nodebin" --env-file="$config" node_modules/vinext/dist/cli.js start -H 127.0.0.1 -p 3100 > "$rollback/staging.log" 2>&1 &
preview=$!
smoke 3100
kill -0 "$preview"
cleanup_preview
preview=
# Read PM2 state into the private rollback directory. Do not print process environments.
"$pm2bin" jlist > "$rollback/old-processes.json"
"$nodebin" - "$rollback/old-processes.json" "$app" <<'JS'
const fs=require("node:fs"),a=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
if(a.length!==1||a[0].name!=="tobbee"||a[0].pm2_env.pm_cwd!==process.argv[3]||a[0].pm2_env.status!=="online"){
 console.error("Unexpected PM2 configuration; stop before changing production.");process.exit(1);
}
JS
"$pm2bin" save >/dev/null
cp -p "$HOME/.pm2/dump.pm2" "$rollback/dump.pm2"
chmod 600 "$rollback/dump.pm2"
# Secure auth remains disabled for this first release; secrets will be set locally later.
# Point the standard PM2 name at the reviewed release, so existing Nginx keeps working.
cutover_started=0
rollback_now() {
  code=$?
  trap - ERR
  if [[ "$cutover_started" == 1 ]]; then
    echo "V2 failed health check: restoring previous PM2 process."
    "$pm2bin" delete tobbee >/dev/null 2>&1 || true
    cp -p "$rollback/dump.pm2" "$HOME/.pm2/dump.pm2"
    "$pm2bin" resurrect
    curl -fsS --retry 10 --retry-connrefused --retry-delay 1 --max-time 10 http://127.0.0.1:3000/ -o /dev/null || echo "Check old process manually."
  fi
  exit "$code"
}
trap rollback_now ERR
cutover_started=1
"$pm2bin" delete tobbee
"$pm2bin" start "$nodebin" --name tobbee --interpreter none --cwd "$release" -- --env-file="$config" "$release/node_modules/vinext/dist/cli.js" start -H 127.0.0.1 -p 3000
smoke 3000
# Verify TLS and proxy as served by the real local Nginx, without bypassing certificate checks.
curl -fsS --max-time 15 --resolve tobbee.ru:443:127.0.0.1 https://tobbee.ru/ -o /dev/null
curl -fsS --max-time 15 --resolve tobbee.ru:443:127.0.0.1 https://tobbee.ru/api/hub |
  "$nodebin" -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>{const j=JSON.parse(s);if(j.signed!==false||j.admin!==false||!j.data?.games?.length)process.exit(1)})'
"$pm2bin" save
cutover_started=0
trap - ERR
printf '%s\n' "$release" > "$private/current-release.txt"
printf '%s\n' "$rollback" > "$private/rollback-dir.txt"
echo "DEPLOY SUCCESS: $sha"
echo "https://tobbee.ru — V2, clean SQLite, Twitch disabled until configuration"
echo "Old source and D1 preserved. Rollback files: $rollback"
echo "Native backup and auth validation scheduling still required before public sign-in."
