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
  if grep -qx DATABASE_URL_MIGRATIONS <<<"$secret_names"; then
    pass "GitHub secret DATABASE_URL_MIGRATIONS exists"
  else
    fail "GitHub secret DATABASE_URL_MIGRATIONS is missing"
  fi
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

# Section 3 asks for the health only once. So the API is woken first, or a healthy
# deployment with a sleeping API can fail there. This address asks no database.
info "Waking the API; this can take up to a minute on the free plan"
http_status "${ORIGIN_BASE}/api/health/live" >/dev/null

echo "2. Website (on Vercel)"
# The commit of the website. No page: a page costs a render, and Vercel answers a
# script with a challenge there. That answer has the header `x-vercel-mitigated`.
version_url="https://${WEB_DOMAIN}/version.txt"
web_answer="$(curl --silent --include --max-time 30 "$version_url" 2>/dev/null | tr -d '\r')"
web_headers="${web_answer%%$'\n\n'*}"
web_body="${web_answer#*$'\n\n'}"
web_commit=""
if grep -qi '^x-vercel-mitigated:' <<<"$web_headers"; then
  fail "${version_url} was stopped by the firewall of Vercel (the rule 'Version file and robots.txt' must let it through: apply infra/vercel/firewall.tf)"
elif grep -qE '^HTTP/[0-9.]+ 200' <<<"$web_headers" && [[ "$web_body" =~ ^[0-9a-f]{40}$ ]]; then
  web_commit="$web_body"
  pass "Website serves commit $web_commit"
else
  fail "${version_url} did not answer with a commit (look at the newest deployment in Vercel, DEPLOY.md step 10)"
fi
# A challenge comes from Vercel too, so only an answer of our site counts.
if [[ -z "$web_commit" ]]; then
  info "Skipped the security headers and Vercel: the website named no commit"
else
  if grep -qi '^content-security-policy:' <<<"$web_headers"; then
    pass "Website sends security headers"
  else
    fail "Website is missing the Content-Security-Policy header"
  fi
  if grep -qi '^server: vercel' <<<"$web_headers"; then
    pass "Website is served by Vercel"
  else
    fail "Website is not served by Vercel (check its DNS record: infra/cloudflare/dns.tf)"
  fi
fi

echo "3. API (through Cloudflare)"
# Without --retry: each try is a database query.
health_body="$(curl --silent --include --max-time 90 "${API_BASE}/health" 2>/dev/null || true)"
if grep -qi '^cf-mitigated: challenge' <<<"$health_body"; then
  fail "${API_BASE}/health was answered with a Cloudflare bot challenge (see 'Bot Fight Mode' in DEPLOY.md)"
elif grep -q '"database":"up"' <<<"$health_body"; then
  pass "${API_BASE}/health answers and the database is up"
elif grep -q '"database":"down"' <<<"$health_body"; then
  fail "${API_BASE}/health answers but the database is down (check DATABASE_URL in Render)"
else
  fail "${API_BASE}/health did not answer (check the Cloudflare DNS record and the Transform Rule)"
fi

api_commit="$(sed -nE 's/.*"commit":"([0-9a-f]{40})".*/\1/p' <<<"$health_body")"
if [[ -z "$web_commit" ]]; then
  info "Skipped the comparison of the commits: the website named none"
elif [[ -z "$api_commit" ]]; then
  fail "${API_BASE}/health names no commit, so it cannot be compared with the website"
elif problem="$(node "$(dirname "$0")/compare-commits.mjs" "$web_commit" "$api_commit")"; then
  pass "Website and API belong together (the API runs commit $api_commit)"
else
  fail "${problem:-The commits of the website and the API could not be compared}"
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
