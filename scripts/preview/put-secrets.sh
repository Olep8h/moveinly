#!/usr/bin/env bash
# Puts the preview Worker's secrets from `.env.preview` (git-ignored) without printing them:
# DATABASE_URL (the Neon branch preview-d1) and STORAGE_* (that branch's object storage).
# TURNSTILE_SECRET is optional: without it the preview does not check Turnstile.
set -euo pipefail
cd "$(dirname "$0")/../.."
file=.env.preview
[ -f "$file" ] || { echo "No $file: copy the keys from .env.example and fill them for preview-d1." >&2; exit 1; }
put() {
  local key=$1 value
  value=$(grep -E "^${key}=" "$file" | head -1 | cut -d= -f2- || true)
  value=${value%\"}; value=${value#\"}
  if [ -z "$value" ]; then echo "skip $key (not in $file)"; return; fi
  printf '%s' "$value" | pnpm exec wrangler secret put "$key" --env preview >/dev/null
  echo "put $key"
}
for key in DATABASE_URL STORAGE_ENDPOINT STORAGE_ACCESS_KEY_ID STORAGE_SECRET_ACCESS_KEY STORAGE_REGION TURNSTILE_SECRET; do
  put "$key"
done
