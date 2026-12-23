# TOB_BEE V2 — review and staging only

The user-approved newer archive is the source of the 3D TV, collection, game search,
recordings and community interface. This branch is **not approved for production**.
The live VPS is on D1/Miniflare, and its locally modified `deploy.sh` could not be
read through the restricted manager. Do not replace it, clean it, reset its checkout,
or use the older D1 deploy script for this transition.

## Release gates

1. Complete CI, test staging on loopback with isolated database and no production environment.
2. Compare the hardened VPS-local deploy script and backups/monitoring services with
   GitHub using trusted SSH; retain the exact original and reconcile rather than overwrite.
3. Obtain a verified **consistent snapshot** of the live D1 database using the existing
   verified backup mechanism and SQLite online backup. Do not copy a live SQLite main file
   without its WAL. Keep all existing D1 state and old build unaffected.
4. Confirm which historical source is authoritative if additional old snapshots exist.
   Do not merge unrelated identities or restore archive data automatically.
5. On isolated staging, run `node scripts/import-d1.mjs /private/snapshot.sqlite /private/new.sqlite`.
   It rejects existing targets and unknown schema, checks integrity and retains all old IDs.
   Do not run `db:check` or any new migration on the live D1 storage.
6. Configure secrets only in server-side mode-0600 env file. Explicitly set native database
   location outside the project (suggested `/var/lib/tobbee/native/tobbee.sqlite` with
   directory mode 0700 owned by tobbee). Resolve permanent owner ID using `npm run twitch:owner`.
7. Set up a dedicated systemd oneshot and timer (every 5 minutes, as tobbee, working
   directory in the release, Node 24 absolute path) for `node --env-file=/private/env scripts/validate-sessions.mjs`.
   Run once after activation. Review failures without logging credentials. Active requests
   also revalidate after 55 minutes. Re-login after expiration; no refresh token retained.
8. Redirect www to the canonical HTTPS domain. Disable access logging on exact OAuth callback
   location or use a log format without query strings. Keep Nginx's forged identity header
   stripping, localhost-only application binding and existing firewall.
9. Verify native database backup and restore, including vault key in the same private
   backup directory and separate protected offsite copies of credentials. Reconfigure old
   D1 backup and MCP DB health paths for native SQLite **before** switching. Never expose
   database/vault/.env or individual user rows through MCP or GitHub.
10. Get owner's approval before changing main/PM2/Nginx/production database. Create a Git
    bundle and verified DB backups before switching. Test guest, viewer, owner and Twitch
    revocation with actual accounts. Rollback reactivates old code/config/process and old
    D1 state, not destructive restoration over new data. Writes made after the cutover
    require explicit reconciliation before rollback or re-import.

Production authorization uses `TWITCH_OWNER_ID` numeric only; legacy user identities
are retained as historical IDs and do not receive Twitch privileges. No email or chat
scopes. New proposals and developer keys are private pending moderation.

## Staging checks

Use a separate checkout and explicit new `TOBBEE_DB_PATH`; no production secrets.
`npm run install:ci`, `npm run lint`, `npm test`, `npm run build`.
Launch a loopback-only process on port 3100 using the Vinext CLI, check home 200,
hub 200 guest, catalog 403 and auth disabled. Do not restart production PM2.
