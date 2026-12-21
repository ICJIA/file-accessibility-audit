#!/usr/bin/env bash
# Is nginx's configuration still loadable? — Forge Scheduler entry point.
#
#   Forge Scheduler command (exactly this, no redirect):
#
#     /home/forge/audit.icjia.app/file-accessibility-audit/scripts/check-nginx-config.sh
#
#   User: root (nginx -t has to read every site's certificate keys).
#   Frequency: hourly (`0 * * * *`). It only sends mail when something
#   changes, so running it often costs nothing.
#
# WHY (2026-12-04 and 2026-12-17). nginx reads every site on this server as
# ONE configuration. A line that does not load, in any site's file, changes
# nothing while nginx is running: a reload is refused and the old copy keeps
# serving. The outage comes later, at the next full restart (a package
# upgrade, a reboot), when nginx cannot start at all and every site is down.
# On 2026-12-17 the broken line sat unnoticed for three hours. This script
# finds it while the site is still up.
#
# What it does: runs `nginx -t`. When the test FAILS it emails the error
# lines; it repeats that once a day while the failure lasts, and sends one
# message when the test passes again. When the test passes and passed last
# time, it prints one line and sends nothing.
#
# The mail goes through Resend with the three values the feedback forms
# already use, read from /etc/environment by name: RESEND_API_KEY,
# REPORT_FROM, REPORT_TO. Nothing else in that file is read. If one of them
# is missing the script still runs, says so, and exits 1 on a failure, so
# Forge's own "job failed" notice is the fallback.
#
# The message holds nginx's own error lines (file paths and directive names),
# the server's host name and the time. No visitor data: `nginx -t` reads
# configuration, not logs.
#
#   --test-mail   send one test message and stop (checks the three values)
#   --dry-run     run the test, print what would be sent, send nothing,
#                 and leave the state file alone
#
# Exit status: 0 the configuration loads; 1 it does not (or --test-mail could
# not send); 2 the script could not run the test at all (not root, or nginx
# is not installed). It sends no mail in that case.
#
# For trying it out without nginx or root (not used on the server):
#   NGINX_CHECK_CMD        the test command           (default: nginx -t)
#   NGINX_CHECK_STATE_DIR  where the state file lives (default: /var/lib/nginx-config-check)
#   NGINX_CHECK_ENV_FILE   where the three values are (default: /etc/environment)
#   NGINX_CHECK_REPEAT_S   seconds between repeats    (default: 86400)
set -uo pipefail

CHECK_CMD="${NGINX_CHECK_CMD:-nginx -t}"
STATE_DIR="${NGINX_CHECK_STATE_DIR:-/var/lib/nginx-config-check}"
ENV_FILE="${NGINX_CHECK_ENV_FILE:-/etc/environment}"
REPEAT_S="${NGINX_CHECK_REPEAT_S:-86400}"
STATE_FILE="$STATE_DIR/state"

MODE="check"
case "${1:-}" in
  "") ;;
  --test-mail) MODE="test-mail" ;;
  --dry-run) MODE="dry-run" ;;
  *)
    echo "check-nginx-config.sh: unknown argument: $1" >&2
    exit 2
    ;;
esac

# One named value from the environment file. Read, never sourced: the file
# holds other secrets, and a line in it must not be able to run as a command.
env_value() {
  local name="$1" line value
  [ -r "$ENV_FILE" ] || return 0
  line=$(grep -E "^(export[[:space:]]+)?${name}=" "$ENV_FILE" | tail -n 1) || return 0
  value="${line#*=}"
  value="${value%\"}"
  value="${value#\"}"
  value="${value%\'}"
  value="${value#\'}"
  printf '%s' "$value"
}

RESEND_KEY="$(env_value RESEND_API_KEY)"
MAIL_FROM="$(env_value REPORT_FROM)"
MAIL_TO="$(env_value REPORT_TO)"
HOST_NAME="$(hostname 2>/dev/null || echo "this server")"
NOW_TEXT="$(date -u '+%Y-%m-%d %H:%M UTC')"
NOW_S="$(date +%s)"

can_mail() {
  [ -n "$RESEND_KEY" ] && [ -n "$MAIL_FROM" ] && [ -n "$MAIL_TO" ] &&
    command -v curl >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1
}

# send_mail <subject> <body>. Prints nothing secret. Returns 0 when Resend
# accepted the message.
send_mail() {
  local subject="$1" body="$2" payload code
  if [ "$MODE" = "dry-run" ]; then
    printf -- '--- would send ---\nSubject: %s\n\n%s\n------------------\n' "$subject" "$body"
    return 0
  fi
  if ! can_mail; then
    echo "check-nginx-config.sh: no mail sent (RESEND_API_KEY, REPORT_FROM and REPORT_TO must all be in $ENV_FILE, and curl and python3 installed)" >&2
    return 1
  fi
  payload=$(
    MAIL_FROM="$MAIL_FROM" MAIL_TO="$MAIL_TO" SUBJECT="$subject" BODY="$body" python3 -c '
import json, os
print(json.dumps({
    "from": "Server check <%s>" % os.environ["MAIL_FROM"],
    "to": [a for a in os.environ["MAIL_TO"].split(",") if a],
    "subject": os.environ["SUBJECT"],
    "text": os.environ["BODY"],
}))'
  ) || return 1
  # The key goes in on stdin (-K -), so it is never in the process list.
  # --max-redirs 0: the key must not follow a redirect to another host.
  code=$(
    printf 'header = "Authorization: Bearer %s"\n' "$RESEND_KEY" |
      curl -sS -K - --max-time 20 --max-redirs 0 -o /dev/null -w '%{http_code}' \
        -H 'Content-Type: application/json' --data-binary "$payload" \
        https://api.resend.com/emails 2>/dev/null
  ) || code="000"
  case "$code" in
    2??) return 0 ;;
    *)
      echo "check-nginx-config.sh: the mail was not accepted (HTTP $code)" >&2
      return 1
      ;;
  esac
}

if [ "$MODE" = "test-mail" ]; then
  if send_mail "TEST: the nginx configuration check can send mail ($HOST_NAME)" \
    "This is a test from scripts/check-nginx-config.sh on $HOST_NAME, sent $NOW_TEXT. Nothing is wrong. A real message is sent when 'nginx -t' fails."; then
    echo "check-nginx-config.sh: test message sent."
    exit 0
  fi
  exit 1
fi

# As any other user `nginx -t` cannot read the sites' certificate keys and
# "fails" on a configuration that is fine: a false alarm by email, every day
# (seen 2026-12-18, with the Scheduler job set to `forge`). So the real test
# runs as root or not at all, and says so without sending anything.
if [ -z "${NGINX_CHECK_CMD:-}" ] && [ "$(id -u)" -ne 0 ]; then
  echo "check-nginx-config.sh: run this as root (sudo, or user 'root' in the Forge Scheduler). Nothing was tested and no mail was sent." >&2
  exit 2
fi

# The test command is split on spaces on purpose ("nginx -t").
# shellcheck disable=SC2086
if ! command -v ${CHECK_CMD%% *} >/dev/null 2>&1; then
  echo "check-nginx-config.sh: cannot find '${CHECK_CMD%% *}'" >&2
  exit 2
fi
# shellcheck disable=SC2086
OUTPUT="$($CHECK_CMD 2>&1)"
STATUS=$?

# What the last run found: "ok" or "failed <time the last mail was sent>".
LAST_STATE="ok"
LAST_MAIL_S=0
if [ -r "$STATE_FILE" ]; then
  read -r LAST_STATE LAST_MAIL_S <"$STATE_FILE" || true
  case "$LAST_STATE" in ok | failed) ;; *) LAST_STATE="ok" ;; esac
  case "$LAST_MAIL_S" in '' | *[!0-9]*) LAST_MAIL_S=0 ;; esac
fi

write_state() {
  [ "$MODE" = "dry-run" ] && return 0
  mkdir -p "$STATE_DIR" 2>/dev/null && printf '%s %s\n' "$1" "$2" >"$STATE_FILE" 2>/dev/null ||
    echo "check-nginx-config.sh: could not write $STATE_FILE (the next run may repeat a message)" >&2
}

if [ "$STATUS" -eq 0 ]; then
  if [ "$LAST_STATE" = "failed" ]; then
    if ! send_mail "FIXED: nginx's configuration loads again ($HOST_NAME)" \
      "'nginx -t' passes again on $HOST_NAME as of $NOW_TEXT. Nothing more to do."; then
      # Not recorded as told, so the next run sends it again (2026-12-21).
      echo "check-nginx-config.sh: nginx's configuration loads ($NOW_TEXT), but the FIXED message was not sent; the next run tries again." >&2
      exit 0
    fi
  fi
  write_state ok 0
  echo "check-nginx-config.sh: nginx's configuration loads ($NOW_TEXT)."
  exit 0
fi

# Only the lines that say what is wrong, and not too many of them.
ERRORS="$(printf '%s\n' "$OUTPUT" | grep -E '\[(emerg|alert|crit|error)\]|test failed' | head -n 20)"
[ -n "$ERRORS" ] || ERRORS="$(printf '%s\n' "$OUTPUT" | head -n 20)"

echo "check-nginx-config.sh: nginx's configuration does NOT load ($NOW_TEXT):" >&2
printf '%s\n' "$ERRORS" >&2

if [ "$LAST_STATE" != "failed" ] || [ $((NOW_S - LAST_MAIL_S)) -ge "$REPEAT_S" ]; then
  BODY="nginx's configuration does not load on $HOST_NAME ($NOW_TEXT).

The sites are probably still up: nginx keeps serving its old copy. But the
next full restart of nginx (a package upgrade, a reboot) will take EVERY site
on this server down until this is fixed.

What nginx said:

$ERRORS

nginx reads every site as one configuration, so the file named above may
belong to a different site than the one you last changed.

To fix: correct the line (keep a copy of the file first), then run
    sudo nginx -t
until it passes. Do not restart nginx before it passes.

This message repeats once a day while the test fails.
docs/runbook.md, section 6.2."
  if send_mail "ACTION NEEDED: nginx's configuration does not load ($HOST_NAME)" "$BODY"; then
    write_state failed "$NOW_S"
  else
    # Not recorded as sent, so the next run tries again.
    write_state failed "$LAST_MAIL_S"
  fi
else
  write_state failed "$LAST_MAIL_S"
fi
exit 1
