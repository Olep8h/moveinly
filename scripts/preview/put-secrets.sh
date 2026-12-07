#!/usr/bin/env bash
# Puts the preview Worker's secrets from `.env.preview` (git-ignored) without printing them:
# DATABASE_URL (the Neon branch preview-d1) and STORAGE_* (that branch's object storage).
# TURNSTILE_SECRET is optional: without it the preview does not check Turnstile.
# ANTHROPIC_API_KEY is optional: without it "Plan from a picture" stays off on the preview.
# OWNER_USER_IDS: the owner's account id in preview-d1 (not production's id); without it /admin/* is 404 for everyone.
set -euo pipefail
cd "$(dirname "$0")/../.."
file=.env.preview
[ -f "$file" ] || { echo "No $file: copy the keys from .env.example and fill them for preview-d1." >&2; exit 1; }
put() {
  local key=$1 value
  # `KEY=value`, also `export KEY=value`; one pair of quotes and a Windows line end are dropped.
  value=$(grep -E "^(export )?${key}=" "$file" | head -1 | cut -d= -f2- | tr -d '\r' || true)
  case $value in \"*\") value=${value:1:${#value}-2} ;; \'*\') value=${value:1:${#value}-2} ;; esac
  if [ -z "$value" ]; then echo "skip $key (not in $file)"; return; fi
  # wrangler prints only its own messages (and asks to create the Worker on first use), never the value.
  printf '%s' "$value" | pnpm exec wrangler secret put "$key" --env preview
}
for key in DATABASE_URL STORAGE_ENDPOINT STORAGE_ACCESS_KEY_ID STORAGE_SECRET_ACCESS_KEY STORAGE_REGION TURNSTILE_SECRET ANTHROPIC_API_KEY OWNER_USER_IDS; do
  put "$key"
done
