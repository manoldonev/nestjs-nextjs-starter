#!/usr/bin/env bash
# Checks a deployed copy of this app from the outside. Prints PASS/FAIL lines.
#
# Usage: yarn deploy:check
# Reads WEB_DOMAIN, NEXT_PUBLIC_API_URL and RENDER_ORIGIN_URL from the
# environment, or from the GitHub repository variables when gh is logged in.

set -uo pipefail

failures=0
pass() { printf '  PASS  %s\n' "$1"; }
fail() { printf '  FAIL  %s\n' "$1"; failures=$((failures + 1)); }
info() { printf '  ....  %s\n' "$1"; }

have_gh=false
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  have_gh=true
fi

read_setting() {
  local name="$1"
  if [[ -n "${!name:-}" ]]; then
    printf '%s' "${!name}"
  elif [[ "$have_gh" == true ]]; then
    gh variable get "$name" 2>/dev/null || true
  fi
}

# Render's free plan sleeps after 15 idle minutes; waking takes about a minute.
http_status() {
  curl --silent --output /dev/null --write-out '%{http_code}' \
    --max-time 90 --retry 2 --retry-delay 5 "$@" 2>/dev/null || true
}

echo "1. Settings"
WEB_DOMAIN="$(read_setting WEB_DOMAIN)"
NEXT_PUBLIC_API_URL="$(read_setting NEXT_PUBLIC_API_URL)"
RENDER_ORIGIN_URL="$(read_setting RENDER_ORIGIN_URL)"
for name in WEB_DOMAIN NEXT_PUBLIC_API_URL RENDER_ORIGIN_URL; do
  if [[ -n "${!name}" ]]; then
    pass "$name is set"
  else
    fail "$name is missing (set it as a GitHub repository variable, see DEPLOY.md)"
  fi
done

if [[ "$have_gh" == true ]]; then
  secret_names="$(gh secret list --json name --jq '.[].name' 2>/dev/null || true)"
  for name in DATABASE_URL_MIGRATIONS CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID; do
    if grep -qx "$name" <<<"$secret_names"; then
      pass "GitHub secret $name exists"
    else
      fail "GitHub secret $name is missing"
    fi
  done
else
  info "GitHub CLI not logged in: skipped the GitHub secrets check (run 'gh auth login')"
fi

if [[ $failures -gt 0 ]]; then
  echo
  echo "RESULT: FAIL ($failures problem(s)). Fix the settings above, then run again."
  exit 1
fi

API_BASE="${NEXT_PUBLIC_API_URL%/}"
ORIGIN_BASE="${RENDER_ORIGIN_URL%/}"

echo "2. Website (through Cloudflare)"
web_headers="$(curl --silent --show-error --max-time 30 --head "https://${WEB_DOMAIN}/" 2>/dev/null || true)"
if grep -qiE '^HTTP/[0-9.]+ 200' <<<"$web_headers"; then
  pass "https://${WEB_DOMAIN}/ answers"
else
  fail "https://${WEB_DOMAIN}/ did not answer with 200"
fi
if grep -qi '^content-security-policy:' <<<"$web_headers"; then
  pass "Website sends security headers"
else
  fail "Website is missing the Content-Security-Policy header"
fi
if grep -qi '^server: cloudflare' <<<"$web_headers"; then
  pass "Website is served by Cloudflare"
else
  fail "Website does not look like it is behind Cloudflare"
fi

echo "3. API (through Cloudflare)"
info "Waking the API; this can take up to a minute on the free plan"
http_status "${ORIGIN_BASE}/api/health/live" >/dev/null
health_body="$(curl --silent --include --max-time 90 --retry 2 --retry-delay 5 "${API_BASE}/health" 2>/dev/null || true)"
if grep -qi '^cf-mitigated: challenge' <<<"$health_body"; then
  fail "${API_BASE}/health was answered with a Cloudflare bot challenge (see 'Bot Fight Mode' in DEPLOY.md)"
elif grep -q '"database":"up"' <<<"$health_body"; then
  pass "${API_BASE}/health answers and the database is up"
elif grep -q '"database":"down"' <<<"$health_body"; then
  fail "${API_BASE}/health answers but the database is down (check DATABASE_URL in Render)"
else
  fail "${API_BASE}/health did not answer (check the Cloudflare DNS record and the Transform Rule)"
fi

docs_status="$(http_status "${API_BASE}/docs")"
if [[ "$docs_status" == "200" ]]; then
  fail "API docs are public at ${API_BASE}/docs (protect them with Cloudflare Access or set ENABLE_SWAGGER=false)"
else
  pass "API docs are not public (HTTP $docs_status)"
fi

echo "4. Origin lock (direct to Render, skipping Cloudflare)"
origin_status="$(http_status "${ORIGIN_BASE}/api/health")"
if [[ "$origin_status" == "403" ]]; then
  pass "Direct request to the Render URL is refused (HTTP 403)"
else
  fail "Direct request to the Render URL was not refused (HTTP $origin_status, expected 403)"
fi

echo
if [[ $failures -eq 0 ]]; then
  echo "RESULT: PASS. Everything is deployed and locked down."
else
  echo "RESULT: FAIL ($failures problem(s)). See the FAIL lines above and DEPLOY.md."
  exit 1
fi
