#!/usr/bin/env bash
# Configure Twitch for the already-running clean V2 release.
# Run as tobbee from an interactive SSH terminal. Secrets are never echoed.
set -Eeuo pipefail
set +x
umask 077
[[ "$(id -un)" == tobbee && -t 0 ]] || { echo "Run interactively as tobbee."; exit 1; }
home="$HOME"
private="$home/.local/share/tobbee-v2"
config="$private/runtime.env"
[[ -f "$private/current-release.txt" && -f "$config" && -f "$private/tobbee.sqlite" ]] || { echo "V2 active release not found. Stop."; exit 1; }
release=$(realpath "$(cat "$private/current-release.txt")")
[[ "$release" == "$home/tobbee-releases/"* && -f "$release/scripts/twitch-owner.mjs" && -f "$release/scripts/validate-sessions.mjs" ]] || { echo "Unexpected release path."; exit 1; }
nodebin=$(realpath "$(command -v node)")
pm2bin=$(command -v pm2)
exec 9>"$private/cutover.lock"
flock -n 9 || { echo "Another release operation is running."; exit 1; }
work=$(mktemp -d "$private/.auth-setup.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
cd "$release"
"$pm2bin" jlist > "$work/pm2.json"
"$nodebin" - "$work/pm2.json" "$release" <<'JS'
const fs=require("node:fs"),a=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
const p=a.find(x=>x.name==="tobbee");
if(!p||p.pm2_env.pm_cwd!==process.argv[3]||p.pm2_env.status!=="online"){
 console.error("V2 PM2 process not active. Stop.");process.exit(1);
}
JS
rm -f "$work/pm2.json"
echo "Open https://dev.twitch.tv/console/apps and select the TOB_BEE app."
echo "The registered OAuth Redirect URL must be exactly:"
echo "https://tobbee.ru/api/auth/twitch/callback"
echo "Client Type: Confidential (if displayed). No secrets in chat."
IFS= read -r -s -p "Twitch Client ID: " client_id; echo
IFS= read -r -s -p "Twitch Client Secret: " client_secret; echo
[[ "$client_id" =~ ^[A-Za-z0-9_-]{10,128}$ && "$client_secret" =~ ^[A-Za-z0-9_-]{10,128}$ ]] || { echo "Invalid credential format. Nothing changed."; exit 1; }
candidate="$work/runtime.env"
grep -vE '^[[:space:]]*(TWITCH_CLIENT_ID|TWITCH_CLIENT_SECRET|TWITCH_OWNER_ID|TWITCH_REDIRECT_URI)=' "$config" > "$candidate" || [[ $? == 1 ]]
printf 'TWITCH_CLIENT_ID=%s\nTWITCH_CLIENT_SECRET=%s\nTWITCH_REDIRECT_URI=https://tobbee.ru/api/auth/twitch/callback\n' "$client_id" "$client_secret" >> "$candidate"
unset client_id client_secret
chmod 600 "$candidate"
# Validate credentials with Twitch and resolve the immutable numeric owner ID.
owner_result=$(env -u TWITCH_CLIENT_ID -u TWITCH_CLIENT_SECRET -u TWITCH_OWNER_ID -u TWITCH_REDIRECT_URI "$nodebin" --env-file="$candidate" scripts/twitch-owner.mjs)
owner=$(printf '%s\n' "$owner_result" | sed -n 's/^Добавьте в .env: TWITCH_OWNER_ID=\([0-9][0-9]*\)$/\1/p')
[[ "$owner" =~ ^[0-9]+$ ]] || { echo "Twitch owner could not be verified. No changes."; exit 1; }
printf 'TWITCH_OWNER_ID=%s\n' "$owner" >> "$candidate"
echo "Twitch credentials verified; owner tob_bee, ID $owner"

# Protect the callback's authorization code and state from Nginx access logs.
# Copy only the existing proxy block; fail closed if the vhost has unexpected syntax.
sudo -v
sudo python3 - <<'PY'
import os, re, shutil, tempfile, subprocess, time
from pathlib import Path
p=Path("/etc/nginx/sites-enabled/tobbee").resolve(strict=True)
if not (p.parent==Path("/etc/nginx/sites-available") or p.parent==Path("/etc/nginx/sites-enabled")) or p.stat().st_uid!=0:
    raise SystemExit("Unexpected Nginx configuration path; aborted.")
old=p.read_text()
marker="# TOBBEE-V2-OAUTH-CALLBACK"
if marker in old:
    if not re.search(r"location\s*=\s*/api/auth/twitch/callback\s*\{[^{}]*access_log\s+off\s*;",old,re.S):
        raise SystemExit("OAuth callback log configuration requires review.")
    subprocess.run(["nginx","-t"],check=True)
else:
    if re.search(r"location\s*=\s*/api/auth/twitch/callback",old):
        raise SystemExit("Existing callback configuration requires review.")
    matches=list(re.finditer(r"(?m)^(?P<indent>[ \t]*)location\s+/\s*\{(?P<body>[^{}]*)\}",old))
    if len(matches)!=1 or not re.search(r"proxy_pass\s+http://127\.0\.0\.1:3000\s*;",matches[0]["body"]):
        raise SystemExit("Unexpected proxy configuration. No Nginx changes made.")
    m=matches[0]; i=m["indent"]
    # Preserve the existing proxy headers, timeouts and buffering configuration.
    body=re.sub(r"(?m)^\s*access_log\s+[^;]*;\s*$","",m["body"])
    extra=(i+marker+"\n"+i+"if ($host = www.tobbee.ru) { return 301 https://tobbee.ru$request_uri; }\n"+
           i+"location = /api/auth/twitch/callback {"+body+"\n"+i+"    access_log off;\n"+i+"}\n\n")
    new=old[:m.start()]+extra+old[m.start():]
    backup_dir=Path("/etc/nginx/tobbee-v2-backups")
    backup_dir.mkdir(mode=0o700,exist_ok=True)
    backup=backup_dir/(p.name+".pre-oauth-"+str(time.time_ns()))
    shutil.copy2(p,backup)
    backup.chmod(0o600)
    def replace(contents):
        fd,name=tempfile.mkstemp(prefix=".tobbee-nginx-",dir=p.parent)
        with os.fdopen(fd,"w") as f: f.write(contents)
        shutil.copymode(p,name);os.replace(name,p)
    try:
        replace(new)
        subprocess.run(["nginx","-t"],check=True)
        subprocess.run(["systemctl","reload","nginx"],check=True)
    except BaseException:
        replace(old)
        subprocess.run(["nginx","-t"],check=False)
        subprocess.run(["systemctl","reload","nginx"],check=False)
        raise
    print("Nginx: canonical HTTPS and callback logging protection enabled.")
PY

# Use system-wide timers, executing ONLY as tobbee; no new root service code.
# Use the release path read from the active PM2 process and fixed private storage.
[[ "$nodebin" =~ ^/[A-Za-z0-9_./-]+$ && "$release" =~ ^/[A-Za-z0-9_./-]+$ && "$private" =~ ^/[A-Za-z0-9_./-]+$ ]] || { echo "Unexpected path."; exit 1; }
for kind in session-validation native-backup; do
  if [[ "$kind" == session-validation ]]; then
    script=validate-sessions.mjs; calendar='*-*-* *:00/5:00'; timeout=240
  else
    script=backup-database.mjs; calendar=hourly; timeout=300
  fi
  name="tobbee-v2-$kind"
  cat > "$work/$name.service" <<UNIT
# Managed by TOB_BEE V2 OAuth setup
[Unit]
Description=TOB_BEE V2 $kind
After=network-online.target
[Service]
Type=oneshot
User=tobbee
Group=tobbee
WorkingDirectory=$release
ExecStart=$nodebin --env-file=$config $release/scripts/$script
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
TimeoutStartSec=$timeout
UNIT
  cat > "$work/$name.timer" <<UNIT
# Managed by TOB_BEE V2 OAuth setup
[Unit]
Description=Schedule TOB_BEE V2 $kind
[Timer]
OnCalendar=$calendar
Persistent=true
[Install]
WantedBy=timers.target
UNIT
  for ext in service timer; do
    target="/etc/systemd/system/$name.$ext"
    if sudo test -e "$target" && ! sudo grep -q '^# Managed by TOB_BEE V2 OAuth setup$' "$target"; then
      echo "Conflicting timer/service: $target. Stop."; exit 1
    fi
    sudo install -m 0644 "$work/$name.$ext" "$target"
  done
done
sudo systemctl daemon-reload
sudo systemctl enable --now tobbee-v2-session-validation.timer tobbee-v2-native-backup.timer
sudo systemctl is-active --quiet tobbee-v2-session-validation.timer
sudo systemctl is-active --quiet tobbee-v2-native-backup.timer
# Back up the current runtime configuration locally. Never publish it.
cp -p "$config" "$work/runtime.previous"
# After switching, restore the previous config if the restart or smoke test fails.
changed=0
rollback() {
  code=$?
  trap - ERR
  if [[ "$changed" == 1 ]]; then
    echo "OAuth activation failed; restoring previous runtime configuration."
    cp -p "$work/runtime.previous" "$config"
    "$pm2bin" restart tobbee || true
    "$pm2bin" save || true
  fi
  exit "$code"
}
trap rollback ERR
changed=1
mv -f "$candidate" "$config"
"$pm2bin" restart tobbee
for ((i=0;i<30;i++)); do
  if curl -fsS --max-time 3 --resolve tobbee.ru:443:127.0.0.1 https://tobbee.ru/api/hub > "$work/hub.json" 2>/dev/null; then break; fi
  sleep 1
done
curl -fsS --max-time 15 --resolve tobbee.ru:443:127.0.0.1 https://tobbee.ru/api/hub > "$work/hub.json"
"$nodebin" - "$work/hub.json" <<'JS'
const fs=require("node:fs"), j=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
if(j.authReady!==true||j.signed!==false||j.admin!==false)throw Error("OAuth not ready or unexpected guest role");
console.log("Guest: OAuth available, no admin permissions.");
JS
curl -sS --max-time 15 --resolve tobbee.ru:443:127.0.0.1 -D "$work/headers" -o /dev/null https://tobbee.ru/api/auth/twitch
env -u TWITCH_CLIENT_ID -u TWITCH_CLIENT_SECRET -u TWITCH_OWNER_ID -u TWITCH_REDIRECT_URI "$nodebin" --env-file="$config" - "$work/headers" <<'JS'
const fs=require("node:fs"), h=fs.readFileSync(process.argv[2],"utf8");
const location=h.match(/^location:\s*([^\r\n]+)/im)?.[1];
const url=new URL(location);
if(!/^HTTP\/\S+ 303\b/m.test(h)||url.origin!=="https://id.twitch.tv"||url.pathname!=="/oauth2/authorize"||
  url.searchParams.get("redirect_uri")!=="https://tobbee.ru/api/auth/twitch/callback"||
  url.searchParams.get("client_id")!==process.env.TWITCH_CLIENT_ID||url.searchParams.get("response_type")!=="code"||
  !/^[0-9a-f]{64}$/.test(url.searchParams.get("state")||"")||
  !/^set-cookie:\s*__Host-tobbee_oauth=[0-9a-f]{64};[^\r\n]*HttpOnly; Secure; SameSite=Lax/im.test(h)) {
 throw Error("Unexpected Twitch redirect or OAuth cookie");
}
console.log("OAuth redirect and protected state cookie verified.");
JS
sudo systemctl start tobbee-v2-session-validation.service
sudo systemctl start tobbee-v2-native-backup.service
"$pm2bin" save
changed=0
trap - ERR
echo "TWITCH AUTH READY — open https://tobbee.ru and click Войти через Twitch."
echo "Verify the owner account and then a regular viewer; secrets stay on the VPS."
