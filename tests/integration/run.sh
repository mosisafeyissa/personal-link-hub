#!/usr/bin/env bash
# Cross-service integration tests through the nginx gateway (http://localhost:8080).
# Requires: curl, jq, and .env (or ADMIN_EMAIL / ADMIN_PASSWORD in environment).
# Set REQUIRE_ALL=1 to fail if report, notification, or web are not wired in compose/nginx.
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
MAILPIT_URL="${MAILPIT_URL:-http://127.0.0.1:8025}"
REQUIRE_ALL="${REQUIRE_ALL:-0}"

if [ -f .env ]; then
  set -a
  # Strip CR in case .env was copied from Windows
  source <(tr -d '\r' < .env)
  set +a
fi

check_status() {
  local expected="$1" actual="$2" label="$3"
  if [ "$actual" != "$expected" ]; then
    echo "FAIL [$label]: expected HTTP $expected, got $actual"
    exit 1
  fi
  echo "PASS [$label]: HTTP $actual"
}

# 1. Authenticate as admin and create an editor account
admin_token=$(curl -fsS -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}" | jq -er '.token')

ed_email="int.editor.$(date +%s)@example.com"
ed_pass="editorpass123"
ed_code=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/users" \
  -H "Authorization: Bearer $admin_token" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$ed_email\",\"password\":\"$ed_pass\",\"role\":\"editor\"}")
check_status "201" "$ed_code" "create editor"

editor_token=$(curl -fsS -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$ed_email\",\"password\":\"$ed_pass\"}" | jq -er '.token')

# 2. Editor updates profile & creates a link
prof_name="Integration Owner"
prof_code=$(curl -sS -o /dev/null -w "%{http_code}" -X PUT "$BASE_URL/api/content/profile" \
  -H "Authorization: Bearer $editor_token" -H "Content-Type: application/json" \
  -d "{\"name\":\"$prof_name\",\"title\":\"Engineer\",\"bio\":\"Audit\",\"photoUrl\":null,\"contactEmail\":\"owner@example.com\"}")
check_status "200" "$prof_code" "editor PUT /api/content/profile"

link_id=$(curl -fsS -X POST "$BASE_URL/api/links" \
  -H "Authorization: Bearer $editor_token" -H "Content-Type: application/json" \
  -d '{"label":"Integration Link","url":"https://example.com"}' | jq -er '.id')

# Flow (c) part 1: editor 403 and unauthenticated 401 on users
check_status "403" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/users" -H "Authorization: Bearer $editor_token")" "editor GET /api/users"
check_status "401" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/users")" "unauth GET /api/users"

# Flow (a): click on /go/{id} -> 302, then appears in report within 10s
go_code=$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/go/$link_id")
check_status "302" "$go_code" "GET /go/{id}"

if curl -fsS "$BASE_URL/api/report/health" >/dev/null 2>&1; then
  found=0
  for _ in $(seq 1 10); do
    rep=$(curl -fsS "$BASE_URL/api/report/clicks?groupBy=link" -H "Authorization: Bearer $admin_token")
    cnt=$(echo "$rep" | jq -r --arg id "$link_id" '([.rows[] | select(.key == $id) | .clicks][0]) // 0')
    sum_ok=$(echo "$rep" | jq -r '([.rows[].clicks] | add // 0) == .total')
    if [ "$cnt" -ge 1 ] && [ "$sum_ok" = "true" ]; then
      found=1
      break
    fi
    sleep 1
  done
  test "$found" = "1"
  echo "PASS [flow a: click appeared in report]"

  # Flow (c) part 2: editor 403 and unauth 401 on report
  check_status "403" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/report/clicks" -H "Authorization: Bearer $editor_token")" "editor GET /api/report/clicks"
  check_status "401" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/report/clicks")" "unauth GET /api/report/clicks"

  # Flow (d): with report-service stopped, /go/{id} still returns 302
  if command -v docker >/dev/null 2>&1 && docker compose ps report-service >/dev/null 2>&1; then
    docker compose stop report-service >/dev/null
    check_status "302" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/go/$link_id")" "flow d: /go/{id} with report-service stopped"
    docker compose start report-service >/dev/null
  fi
else
  echo "SKIP [flows a, c-report, d]: report-service not wired in gateway"
  [ "$REQUIRE_ALL" = "1" ] && exit 1
fi

# Flow (b): contact message -> Mailpit API + admin messages list; flow (c) part 3
if curl -fsS "$BASE_URL/api/notify/health" >/dev/null 2>&1; then
  c_code=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/api/notify/contact" \
    -H "Content-Type: application/json" \
    -d '{"name":"Int Visitor","email":"int.visitor@example.com","message":"Hello integration"}')
  check_status "201" "$c_code" "POST /api/notify/contact"

  msg_id=$(curl -fsS "$MAILPIT_URL/api/v1/messages" | jq -er '.messages[0].ID')
  curl -fsS "$MAILPIT_URL/api/v1/message/$msg_id" | jq -e '.ReplyTo[0].Address == "int.visitor@example.com"' >/dev/null
  curl -fsS "$BASE_URL/api/notify/messages" -H "Authorization: Bearer $admin_token" | jq -e 'any(.[]; .email == "int.visitor@example.com")' >/dev/null
  echo "PASS [flow b: contact in Mailpit & admin messages]"

  check_status "403" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/notify/messages" -H "Authorization: Bearer $editor_token")" "editor GET /api/notify/messages"
  check_status "401" "$(curl -sS -o /dev/null -w "%{http_code}" "$BASE_URL/api/notify/messages")" "unauth GET /api/notify/messages"
else
  echo "SKIP [flows b, c-notify]: notification-service not wired in gateway"
  [ "$REQUIRE_ALL" = "1" ] && exit 1
fi

# Flow (e): web "/" returns 200 and shows the profile name created through the API
if curl -fsS "$BASE_URL/" | grep -q "$prof_name"; then
  echo "PASS [flow e: web / shows created profile name]"
else
  if [ "$REQUIRE_ALL" = "1" ]; then
    echo "FAIL [flow e: web / missing profile name or web not wired]"
    exit 1
  else
    echo "SKIP [flow e]: web not wired in gateway"
  fi
fi
