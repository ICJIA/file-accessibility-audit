#!/bin/bash
set -e

# Absolute path of this script, resolved ONCE, before anything can change the
# working directory. The self re-exec after `git pull` used to run
# `bash "$0"`: started as `bash "repo dir/rebuild.sh"` from the parent
# directory, "$0" was relative to a directory this script had already left,
# and the re-exec died with "No such file" (exit 127) after the pull had
# moved HEAD.
_self_dir="$(cd "$(dirname "$0")" && pwd)"
_self="$_self_dir/$(basename "$0")"
cd "$_self_dir"

# The login shell holds everything in /etc/environment. The install and the
# build need none of the mail settings or the service token; they are read again, by name, just
# before the restart ("Load app secrets" below).
unset API_PRIVILEGED_TOKEN RESEND_API_KEY REPORT_FROM REPORT_TO

# ---------------------------------------------------------------------
# ./rebuild.sh --check  (2026-11-24)
#
# Runs ONLY the preflight — are the tools this deploy needs present, and at
# what versions — prints a summary and exits. It pulls nothing, installs
# nothing, builds nothing, restarts nothing, writes no deploy log and does not
# touch a parked build. Exit 0 = the hard requirements are met (warnings may
# still have been printed); non-zero = one is missing.
# ---------------------------------------------------------------------
_check_only=0
for _arg in "$@"; do
  case "$_arg" in
    --check) _check_only=1 ;;
  esac
done
unset _arg

# ---------------------------------------------------------------------
# Deploy log.
#
# 2026-08-18: a deploy died inside `nuxt build` and the only copy of the
# error scrolled away in the operator's terminal — this script logged
# nothing, so the root cause is unknowable. Every run now tees its full
# output to a timestamped file OUTSIDE the checkout (a log inside it
# would dirty the working tree that `git checkout -- .` resets).
#
# The tee starts ONLY in the process that created the log file. The
# re-exec below preserves open fds, so the second half's output already
# flows through the first half's tee — starting another would chain two
# tees onto the same file and double-write every line (verified in a
# harness before this shipped). The path rides the same env-var pattern
# as REBUILD_PRE_PULL_SHA so the guard survives the re-exec.
# ---------------------------------------------------------------------
if [ "$_check_only" -eq 0 ] && [ -z "${REBUILD_LOG_FILE:-}" ]; then
  _log_dir="${REBUILD_LOG_DIR:-$HOME/deploy-logs}"
  mkdir -p "$_log_dir"
  export REBUILD_LOG_FILE="$_log_dir/rebuild-$(date +%Y%m%dT%H%M%S).log"
  # Keep the newest 30 logs; prune older ones so the directory stays small.
  ls -1t "$_log_dir"/rebuild-*.log 2>/dev/null | tail -n +31 | xargs rm -f 2>/dev/null || true
  # …and none older than 30 days: a log can hold lines of the API's own process
  # log, which is kept about 14 days (2026-12-21; data policy § 7).
  find "$_log_dir" -maxdepth 1 -name 'rebuild-*.log' -mtime +30 -delete 2>/dev/null || true
  exec > >(tee -a "$REBUILD_LOG_FILE") 2>&1
  echo "Full deploy log: $REBUILD_LOG_FILE"
fi
# Where this script keeps the small files it must find again on a later run
# (the last-healthy-deploy marker, patches of discarded server-side edits):
# the deploy-log directory — outside the checkout, so neither `git checkout`
# nor `pnpm install` can remove them. Taken from the log path when there is
# one, because that is what survives the re-exec.
if [ -n "${REBUILD_LOG_FILE:-}" ]; then
  _state_dir="$(dirname "$REBUILD_LOG_FILE")"
else
  _state_dir="${REBUILD_LOG_DIR:-$HOME/deploy-logs}"
fi

# ---------------------------------------------------------------------
# Failure banner.
#
# set -e above aborts this script on the first failed command, so a
# broken build can never reach the pm2 restart at the bottom. That
# abort is easy to miss under a wall of compiler output, though — so
# this EXIT trap spells out what happened: whether PM2 was touched,
# and (once git pull has moved HEAD) how to put the source tree back.
#
# The trap prints, and does exactly ONE repair: if a web build was under way
# it puts the parked previous build back in apps/web/.output (see
# _restore_parked_output). It never touches git, node_modules, the database
# or PM2. (The automatic rollback after a failed health gate is NOT done here:
# it runs inline, at the gate, as ordinary checked steps — see
# _rollback_deploy. The trap only reports how it ended.)
#
# INT and TERM are trapped too. Untrapped, a SIGTERM during the build killed
# this script with no banner (exit 143), left the build running as an orphan,
# and left apps/web/.output half-written under the running web process.
#
# 2026-11-12: the banner used to say "the previously deployed version is
# still running" for every failure before the PM2 restart. That is only true
# of the two PM2 parent processes. This deploy works IN the live checkout
# (see "RESIDUAL RISK" above the git pull), so once the pull, the install or
# the build has started, what those processes read from disk is no longer
# the version they were started from. The banner now says which of the two
# situations the operator is in, and what to do about it.
# ---------------------------------------------------------------------
_stage="preflight"
# After the self re-exec HEAD has ALREADY moved, so the commit that was
# deployed before this run can only come from the first half of the run.
# Seeded here — not after the second `git pull` — so a failure anywhere in
# between still knows the checkout changed.
_pre_pull_sha=""
if [ -n "${REBUILD_REEXECED:-}" ] && [ -n "${REBUILD_PRE_PULL_SHA:-}" ]; then
  _pre_pull_sha="$REBUILD_PRE_PULL_SHA"
fi
# Set once the pre-restart database snapshot has been written; printed by
# the failure banners so a restore never starts with "which file?".
_predeploy_snapshot=""
# Where the previous web build is parked while `nuxt build` rewrites
# apps/web/.output (see the build step).
_prev_output_dir="apps/web/node_modules/.cache/rebuild-previous-output"
# 0 = nothing to say, 1 = previous build put back, 2 = .output was never
# touched (the parked copy was identical and was simply dropped).
_output_restored=0
# pid of the long-running command started by _run, while it is running.
_child_pid=""
# Once the web build has FINISHED, the parked previous build is kept under
# this second name until the new version passes its health gate, so an
# automatic rollback can put it back without rebuilding. It has a different
# name on purpose: a directory at $_prev_output_dir means "a build was
# interrupted, .output is half-written" and is restored at the start of the
# next run — which must never happen to a build that completed.
_rollback_output_dir="apps/web/node_modules/.cache/rebuild-rollback-output"
# The commit of the last deploy that passed its health gate, written by this
# script at that point. Automatic rollback uses it to confirm that the commit
# this run started from really is the version that was serving (it is not,
# when an earlier deploy failed and was left as it was).
_last_healthy_file="$_state_dir/last-healthy-commit"
_last_healthy_sha=$(cat "$_last_healthy_file" 2>/dev/null || true)
# Why an automatic rollback was not attempted / which of its steps failed.
_rollback_why=""
_rollback_failed_step=""
_rolled_back_from=""

# Put the parked web build back. The parked directory only ever exists as a
# COMPLETE copy (it is copied under a .tmp name and renamed), and only while
# a web build is in flight or was interrupted — so whenever it exists it is
# the last known-good build. If apps/web/.output is still identical to it,
# nothing was overwritten and the live directory is left exactly as it is.
_restore_parked_output() {
  [ -d "$_prev_output_dir" ] || return 0
  if [ -d apps/web/.output ] && diff -rq "$_prev_output_dir" apps/web/.output > /dev/null 2>&1; then
    rm -rf "$_prev_output_dir"
    _output_restored=2
    return 0
  fi
  rm -rf apps/web/.output
  if mv "$_prev_output_dir" apps/web/.output; then
    _output_restored=1
  fi
}

# Kill a process and everything it started (pnpm → node → workers).
_kill_tree() {
  for _kid in $(pgrep -P "$1" 2>/dev/null || true); do
    _kill_tree "$_kid"
  done
  kill -TERM "$1" 2>/dev/null || true
}

# Run a long command so that a signal can interrupt it. bash does not run a
# trap while a FOREGROUND command is still going — it would sit through the
# rest of the build first — but `wait` returns at once.
_run() {
  "$@" &
  _child_pid=$!
  _run_rc=0
  wait "$_child_pid" || _run_rc=$?
  _child_pid=""
  return "$_run_rc"
}

# INT / TERM: stop whatever _run started, wait until it is really gone (it
# must not keep writing into .output after the previous build is put back),
# then leave through the EXIT trap, which restores and prints the banner.
_on_signal() {
  trap '' INT TERM
  _interrupted_by="$1"
  if [ -n "$_child_pid" ]; then
    _kill_tree "$_child_pid"
    wait "$_child_pid" 2>/dev/null || true
    _child_pid=""
  fi
  exit "$2"
}
# How to get the database back. Printed whenever the new version has been
# started (or may have been) and is not known to be healthy.
_print_restore_hint() {
  echo ""
  if [ -n "$_predeploy_snapshot" ]; then
    echo "  Database snapshot taken just before this restart:"
    echo "      $_predeploy_snapshot"
    echo "  To go back to it (the current database is moved aside, not deleted):"
    echo "      pm2 stop file-audit-api"
    echo "      ./scripts/restore-db.sh \"$_predeploy_snapshot\""
  else
    echo "  No pre-restart database snapshot was taken on this run (first"
    echo "  deploy, or REBUILD_SKIP_DB_SNAPSHOT was set). The nightly snapshots,"
    echo "  if any, are in the backups/ directory beside this checkout; restore"
    echo "  one with ./scripts/restore-db.sh after  pm2 stop file-audit-api"
  fi
  if [ -n "$_pre_pull_sha" ]; then
    echo "  Then put the previous code back and start it:"
    echo "      git reset --hard $_pre_pull_sha"
    echo "      pnpm install --frozen-lockfile && pnpm build"
    echo "      pm2 restart ecosystem.config.cjs --update-env"
  fi
}

# The checkout has been changed but PM2 has not been restarted. $1 = HEAD now.
_print_skew_notice() {
  echo "  PM2 was NOT restarted, so the two long-running processes are still"
  echo "  the previously deployed ones — but the files under them have ALREADY"
  echo "  CHANGED, and they are not isolated from that:"
  if [ -n "$_pre_pull_sha" ] && [ -n "$1" ] && [ "$1" != "$_pre_pull_sha" ]; then
    echo "    - source is now at ${1:0:12} (was ${_pre_pull_sha:0:12}). The API runs"
  else
    echo "    - the source tree was re-installed/re-built in place. The API runs"
  fi
  echo "      from source: every Word/PowerPoint/Excel audit and every"
  echo "      remediation job starts a NEW worker that loads the code on disk"
  echo "      now, and any PM2 auto-restart (crash, memory limit, reboot) boots"
  echo "      it entirely."
  case "$_stage" in
    pnpm-install)
      echo "    - node_modules may be HALF-INSTALLED (the install is what failed)."
      ;;
    build-analyzer|build-api-typecheck)
      echo "    - the web build had not started: apps/web/.output is untouched."
      ;;
    build-web|build)
      if [ "$_output_restored" -eq 1 ]; then
        echo "    - the web build did not finish; the PREVIOUS apps/web/.output was"
        echo "      put back, so the running web process still has a complete build."
      elif [ "$_output_restored" -eq 2 ]; then
        echo "    - apps/web/.output had not been changed yet and was left as it was."
      elif [ -d "$_prev_output_dir" ]; then
        echo "    - apps/web/.output may be INCOMPLETE and could not be put back"
        echo "      automatically. The previous build is parked at"
        echo "      $_prev_output_dir —"
        echo "      rm -rf apps/web/.output && mv \"$_prev_output_dir\" apps/web/.output"
      else
        echo "    - apps/web/.output may be INCOMPLETE (no copy of the previous"
        echo "      build could be kept)."
      fi
      ;;
  esac
  echo ""
  echo "  This is a mixed state. Do one of these now — do not leave it:"
  echo "    a) fix the cause (see the error above) and re-run ./rebuild.sh, or"
  if [ -n "$_pre_pull_sha" ]; then
    echo "    b) put the last deployed version back, then restart onto it:"
    echo "         git reset --hard $_pre_pull_sha"
    echo "         pnpm install --frozen-lockfile && pnpm build"
    echo "         pm2 restart ecosystem.config.cjs --update-env"
  else
    echo "    b) check out the last deployed commit, then:"
    echo "         pnpm install --frozen-lockfile && pnpm build"
    echo "         pm2 restart ecosystem.config.cjs --update-env"
  fi
}

_on_exit() {
  _status=$?
  set +e  # a failure inside the banner must not truncate the banner
  # Give the run lock back, whatever happened (see "One deploy at a time").
  if [ -n "${_lock_dir:-}" ] && [ "$(cat "$_lock_dir/pid" 2>/dev/null)" = "$$" ]; then
    rm -rf "$_lock_dir" 2>/dev/null
  fi
  if [ "$_status" -eq 0 ]; then
    exit 0
  fi
  # --check changed nothing, so there is nothing to report about the state of
  # a deploy: the preflight has already printed what is missing.
  if [ "$_check_only" -eq 1 ]; then
    exit "$_status"
  fi
  # Before PM2 is restarted, a parked build means the web build did not
  # finish: put it back. (After the restart the new build is the live one.)
  case "$_stage" in
    pm2-restart|pm2-restarted|unhealthy|healthy|rolling-back|rolled-back|rollback-failed) ;;
    *) _restore_parked_output ;;
  esac
  echo ""
  echo "======================================================================"
  if [ -n "${_interrupted_by:-}" ]; then
    echo "  INTERRUPTED by SIG${_interrupted_by} — the command that was running was stopped."
  fi
  case "$_stage" in
    pm2-restart)
      echo "  DEPLOY FAILED during PM2 restart (exit $_status)."
      echo "  Process state is uncertain — inspect it with:"
      echo "      pm2 status && pm2 logs --lines 50"
      _print_restore_hint
      ;;
    healthy)
      echo "  The new version IS live and both processes passed their health"
      echo "  checks — but a later check in this script failed unexpectedly"
      echo "  (exit $_status). Read the output above; the site itself is up."
      ;;
    pm2-restarted)
      echo "  PM2 was restarted, but a later step of this script failed"
      echo "  (exit $_status) before the new processes were confirmed healthy."
      echo "  Do not assume the deploy worked — check:"
      echo "      pm2 status && pm2 logs --lines 50"
      echo "      curl -i ${API_HEALTH_URL:-http://127.0.0.1:5103/api/health}"
      _print_restore_hint
      ;;
    unhealthy)
      echo "  DEPLOY FAILED: PM2 restarted the new version, but it is NOT healthy."
      echo "  ${_unhealthy_summary:-A process did not answer its health check.}"
      echo ""
      echo "  The site is running the NEW code, badly or not at all. Look first:"
      echo "      pm2 status && pm2 logs --lines 80"
      echo ""
      if [ -n "$_rollback_why" ]; then
        echo "  It was NOT rolled back automatically: $_rollback_why."
        echo ""
      fi
      echo "  The API applies database migrations when it starts, so a start-up"
      echo "  failure may have left the database part-migrated."
      _print_restore_hint
      ;;
    rolled-back)
      echo "  DEPLOY FAILED AND WAS ROLLED BACK."
      echo "  ${_unhealthy_summary:-The new version did not answer its health check.}"
      echo ""
      echo "  The new version (${_rolled_back_from:0:12}) was started and was not healthy, so"
      echo "  the previous version (${_pre_pull_sha:0:12}) was put back and restarted."
      if [ -n "${_rollback_core_bad:-}" ]; then
        echo ""
        echo "  THE SITE STILL CANNOT CHECK DOCUMENTS. The previous version answers, but"
        echo "  it reports the same kind of fault: not working: $_rollback_core_bad."
        echo "  So the fault is on this SERVER, not in the release. Look there first:"
        echo "      qpdf --version        (nothing? sudo apt install -y qpdf)"
        echo "      curl -s $API_HEALTH_URL"
      else
        echo "  It passes the same checks: the site is up, on the OLD version."
      fi
      echo ""
      echo "  What to do next:"
      echo "    - Find out why the new version failed. Everything this run printed,"
      echo "      and the last PM2 log lines of the failed start, are in:"
      echo "          ${REBUILD_LOG_FILE:-the deploy log}"
      echo "    - This checkout is now at ${_pre_pull_sha:0:12}. origin/main still has the"
      echo "      failed commit, so the next ./rebuild.sh pulls it again. Fix it first."
      echo ""
      echo "  The DATABASE WAS NOT ROLLED BACK. Migrations only go forward: if the"
      echo "  failed version applied one before it stopped, the database is now a"
      echo "  step ahead of the code that is running. Check /status and one saved"
      echo "  report. If the old version cannot work with the database as it is:"
      if [ -n "$_predeploy_snapshot" ]; then
        echo "      pm2 stop file-audit-api"
        echo "      ./scripts/restore-db.sh \"$_predeploy_snapshot\""
        echo "      pm2 start file-audit-api"
        echo "  (that snapshot was taken just before the failed restart; the current"
        echo "  database is moved aside by the restore, not deleted)"
      else
        echo "      no pre-restart snapshot was taken on this run; the nightly ones"
        echo "      are in the backups/ directory beside this checkout — restore one"
        echo "      with ./scripts/restore-db.sh after  pm2 stop file-audit-api"
      fi
      ;;
    rolling-back|rollback-failed)
      echo "  DEPLOY FAILED, AND THE AUTOMATIC ROLLBACK DID NOT FINISH."
      echo "  ${_unhealthy_summary:-The new version did not answer its health check.}"
      echo "  Rollback stopped at: ${_rollback_failed_step:-an unknown step} (exit $_status)"
      echo ""
      echo "  The state of the site is UNCERTAIN. Look first:"
      echo "      pm2 status && pm2 logs --lines 80"
      echo "      git status && git log --oneline -1"
      echo "  Then finish by hand — the steps below put the previous version back."
      _print_restore_hint
      ;;
    preflight|git-pull)
      _head_now=$(git rev-parse HEAD 2>/dev/null)
      echo "  DEPLOY ABORTED during: $_stage (exit $_status)"
      if [ -n "$_pre_pull_sha" ] && [ -n "$_head_now" ] && \
         [ "$_head_now" != "$_pre_pull_sha" ]; then
        _print_skew_notice "$_head_now"
      else
        echo "  PM2 was NOT restarted and this checkout was not changed — the"
        echo "  previously deployed version is still running, untouched."
      fi
      ;;
    *)
      echo "  DEPLOY ABORTED during: $_stage (exit $_status)"
      _print_skew_notice "$(git rev-parse HEAD 2>/dev/null)"
      if [ "$_stage" = "db-snapshot" ]; then
        echo ""
        echo "  The pre-restart database snapshot could not be taken, so the"
        echo "  restart (which runs migrations) was not attempted. Fix the cause"
        echo "  (disk space? see the error above) and re-run. To deploy without a"
        echo "  snapshot, knowingly:  REBUILD_SKIP_DB_SNAPSHOT=1 ./rebuild.sh"
      fi
      ;;
  esac
  if [ -n "${REBUILD_LOG_FILE:-}" ]; then
    echo ""
    echo "  Full output of this run: $REBUILD_LOG_FILE"
  fi
  echo "======================================================================"
  exit "$_status"
}
trap _on_exit EXIT
trap '_on_signal INT 130' INT
trap '_on_signal TERM 143' TERM

# A parked build left by an earlier run means that run was killed in the
# middle of a web build: apps/web/.output is half-written and the parked
# directory is the last complete one. Put it back NOW, before anything else —
# the next build step would otherwise park the half-written directory and,
# on a second failure, "restore" that. (A leftover .tmp is an unfinished
# copy and is only ever discarded.)
[ "$_check_only" -eq 1 ] || rm -rf "$_prev_output_dir.tmp"
# A kept rollback copy from an earlier run is stale by now (that run either
# passed its health gate and was killed before tidying up, or was rolled back
# by hand): the build in apps/web/.output is complete either way.
[ "$_check_only" -eq 1 ] || rm -rf "$_rollback_output_dir" "$_rollback_output_dir.failed"
if [ "$_check_only" -eq 0 ] && [ -d "$_prev_output_dir" ]; then
  _restore_parked_output
  if [ "$_output_restored" -eq 1 ]; then
    echo "NOTE: an earlier run was interrupted during the web build; the last complete"
    echo "      build has been put back in apps/web/.output."
  fi
  _output_restored=0
fi

# ---------------------------------------------------------------------
# Remediation feature flag.
#
# Three ways to set this on a deploy, in priority order:
#
#   1. Pre-set the env var when invoking — wins outright:
#        REMEDIATION_ENABLED=true  ./rebuild.sh   # explicit on
#        REMEDIATION_ENABLED=false ./rebuild.sh   # explicit off
#
#   2. Interactive prompt — only when run from a TTY (typing
#      `./rebuild.sh` at an ssh session). Defaults to YES; hit Enter
#      to accept, or type `n` to deploy audit-only.
#
#   3. Non-interactive default (Forge webhook, CI, anything without a
#      TTY) — falls through to YES so a stock auto-deploy stands up
#      the full pipeline without manual intervention.
#
# This pairs with the auto-detection of REMEDIATION_VERAPDF_PATH
# below, so a fresh deploy on a server with veraPDF installed lights
# up the full pipeline end-to-end with one ./rebuild.sh call.
# ---------------------------------------------------------------------
if [ -n "$REMEDIATION_ENABLED" ]; then
  : # already set by the caller — respect it
elif [ "$_check_only" -eq 0 ] && [ -t 0 ]; then
  # Interactive TTY — ask. Default is yes; hit Enter or type y/yes
  # for on, type n/no for off. Anything else falls through to on.
  echo ""
  printf "Enable remediation feature on this deploy? [Y/n] "
  read -r _ans
  case "$_ans" in
    [nN]|[nN][oO]) REMEDIATION_ENABLED=false ;;
    *)             REMEDIATION_ENABLED=true ;;
  esac
  unset _ans
else
  # Non-interactive (webhook / CI / piped stdin) — default to on.
  REMEDIATION_ENABLED=true
fi
export REMEDIATION_ENABLED

if [ "$REMEDIATION_ENABLED" = "true" ]; then
  echo "Remediation feature: ENABLED"
else
  echo "Remediation feature: disabled (audit-only deploy)"
fi
echo ""

# Check for required system dependencies
echo "Checking system dependencies..."

# Node runtime. PM2 execs whatever `node` (and `pnpm`, which itself needs
# node) resolve on PATH at restart — package.json's "engines": { "node":
# ">=22" } is advisory only and nothing else on this box enforces it, so a
# droplet with a drifted Node install would otherwise deploy silently onto
# an unsupported runtime. Hard-fail like the pnpm check below, unlike the
# qpdf/java checks (which degrade gracefully instead of hard-requiring).
if ! command -v node &> /dev/null; then
  echo "ERROR: node is not installed. Install Node.js 22 or newer."
  exit 1
fi
NODE_VERSION_LINE=$(node --version)
NODE_MAJOR=$(echo "$NODE_VERSION_LINE" | grep -oE '[0-9]+' | head -1)
if [ -z "$NODE_MAJOR" ] || [ "$NODE_MAJOR" -lt 22 ]; then
  echo "ERROR: node ${NODE_VERSION_LINE:-?} found; this app requires Node 22 or"
  echo "  newer (see package.json \"engines\"). Upgrade Node before deploying —"
  echo "  PM2 would otherwise restart the app on an unsupported runtime."
  exit 1
fi

if ! command -v qpdf &> /dev/null; then
  echo "WARNING: qpdf is not installed. Image detection and PDF structure analysis will be limited."
  echo "  Install with: sudo apt-get install qpdf  (Debian/Ubuntu)"
  echo "            or: brew install qpdf           (macOS)"
  echo ""
fi

if ! command -v pnpm &> /dev/null; then
  echo "ERROR: pnpm is not installed. Install with: npm install -g pnpm"
  echo "  (any pnpm from 10 up: the exact version this project is pinned to in"
  echo "  package.json's \"packageManager\" is fetched and used automatically.)"
  exit 1
fi

# Java runtime for OpenDataLoader (PDF auto-remediation feature)
if ! command -v java &> /dev/null; then
  echo "WARNING: java is not installed. PDF auto-remediation will be"
  echo "  unavailable until you install OpenJDK 17:"
  echo "    sudo apt install -y openjdk-17-jre-headless    (Ubuntu/Debian)"
  echo "    brew install openjdk@17                        (macOS)"
  echo ""
else
  JAVA_VERSION_LINE=$(java -version 2>&1 | head -1)
  JAVA_MAJOR=$(echo "$JAVA_VERSION_LINE" | grep -oE '"[0-9]+' | tr -d '"' | head -1)
  if [ -z "$JAVA_MAJOR" ] || [ "$JAVA_MAJOR" -lt 11 ]; then
    echo "WARNING: java ${JAVA_MAJOR:-?} found; PDF remediation needs 11 or"
    echo "  newer. Upgrade with: sudo apt install -y openjdk-17-jre-headless"
    echo ""
  fi
fi

# Confirm qpdf supports --object-streams (used by remediation preprocessing).
# qpdf 12.x reorganized help output, so version-based check is reliable.
# --object-streams=disable shipped in qpdf 10.x.
if command -v qpdf &> /dev/null; then
  QPDF_VERSION_LINE=$(qpdf --version 2>/dev/null | head -1)
  QPDF_MAJOR=$(echo "$QPDF_VERSION_LINE" | grep -oE '[0-9]+' | head -1)
  if [ -z "$QPDF_MAJOR" ] || [ "$QPDF_MAJOR" -lt 10 ]; then
    echo "WARNING: qpdf < 10.x detected — --object-streams=disable may not be supported."
    echo "  PDF remediation will skip the preprocessing step on tagged-input"
    echo "  PDFs, which may cause output corruption on InDesign/Word inputs."
    echo "  Upgrade qpdf to 10.x or newer."
    echo ""
  fi
fi

# veraPDF for PDF/UA-1 conformance reporting (optional but recommended
# for IITAA compliance disclosure on the remediation result page).
# Auto-detects at common install locations if REMEDIATION_VERAPDF_PATH
# isn't already set in the environment.
if [ -z "$REMEDIATION_VERAPDF_PATH" ]; then
  for candidate in \
    /opt/verapdf/verapdf \
    /home/forge/verapdf/verapdf \
    "$HOME/verapdf/verapdf" \
    /usr/local/bin/verapdf; do
    if [ -x "$candidate" ]; then
      REMEDIATION_VERAPDF_PATH="$candidate"
      export REMEDIATION_VERAPDF_PATH
      break
    fi
  done
fi

if [ -n "$REMEDIATION_VERAPDF_PATH" ] && [ -x "$REMEDIATION_VERAPDF_PATH" ]; then
  VERAPDF_VERSION=$("$REMEDIATION_VERAPDF_PATH" --version 2>/dev/null | head -1 || echo "unknown")
  echo "✓ veraPDF found: $REMEDIATION_VERAPDF_PATH ($VERAPDF_VERSION)"
  # v1.97.0: the WCAG second opinion needs the vendored validation profile.
  WCAG_PROFILE="apps/api/resources/verapdf/WCAG-2-2-Machine.xml"
  if [ -f "$WCAG_PROFILE" ]; then
    echo "✓ veraPDF WCAG profile present: $WCAG_PROFILE"
  else
    echo "✗ veraPDF WCAG profile MISSING: $WCAG_PROFILE"
    echo "  The WCAG machine-check panel will report \"Did not run\" until the"
    echo "  file is restored (it ships in the repository — check the checkout)."
  fi
  # Warn if the path isn't persisted in /etc/environment — PM2 won't see
  # it on a fresh server boot otherwise.
  if [ -f /etc/environment ] && ! grep -q '^REMEDIATION_VERAPDF_PATH' /etc/environment 2>/dev/null; then
    echo "  NOTE: this path is set in the current shell only. To persist it"
    echo "  so PM2 inherits it across reboots, run:"
    echo "    echo 'REMEDIATION_VERAPDF_PATH=$REMEDIATION_VERAPDF_PATH' | sudo tee -a /etc/environment"
    echo ""
  fi
elif [ -n "$REMEDIATION_VERAPDF_PATH" ]; then
  echo "WARNING: REMEDIATION_VERAPDF_PATH is set to '$REMEDIATION_VERAPDF_PATH'"
  echo "  but that path is not executable. veraPDF conformance checks will"
  echo "  be skipped. Verify the path or unset the variable."
  echo ""
else
  echo "NOTE: veraPDF not installed. PDF/UA-1 conformance reporting on the"
  echo "  remediation result page will show 'veraPDF check was not run'."
  echo ""
  echo "  To install on this Ubuntu server (one-time, ~30 MB download,"
  echo "  requires OpenJDK 17+ which the Java check above already verifies):"
  echo ""
  echo "    cd /opt"
  echo "    sudo curl -L -o verapdf-installer.zip \\"
  echo "         https://software.verapdf.org/rel/verapdf-installer.zip"
  echo "    sudo unzip verapdf-installer.zip"
  echo "    cd verapdf-greenfield-*"
  echo "    # Text-mode installer. Type 1 to accept license; press Enter for"
  echo "    # each remaining prompt (default install path will be /opt/verapdf)."
  echo "    sudo java -jar verapdf-izpack-installer-*.jar -console"
  echo "    cd /opt && sudo rm -rf verapdf-greenfield-* verapdf-installer.zip"
  echo "    /opt/verapdf/verapdf --version    # verify"
  echo ""
  echo "  Then make the path persistent for PM2 (one-time):"
  echo ""
  echo "    echo 'REMEDIATION_VERAPDF_PATH=/opt/verapdf/verapdf' | sudo tee -a /etc/environment"
  echo "    source /etc/environment"
  echo ""
  echo "  Then re-run ./rebuild.sh — the preflight above will find veraPDF"
  echo "  and the result-page disclaimer card will start showing the actual"
  echo "  PDF/UA-1 verdict for every remediation."
  echo ""
fi

# PM2 (2026-11-24). Nothing checked for it until the restart itself — after
# the pull, the install and the build had already changed the live checkout.
# A missing pm2 now stops the deploy here, before anything has been touched.
if ! command -v pm2 &> /dev/null; then
  echo "ERROR: pm2 is not on PATH. This script restarts the app through PM2"
  echo "  (ecosystem.config.cjs). Install it (npm install -g pm2) or fix PATH."
  exit 1
fi

if [ "$_check_only" -eq 1 ]; then
  echo ""
  echo "Preflight summary (--check: nothing was pulled, installed, built or restarted)"
  echo "  node      $NODE_VERSION_LINE   (needs 22 or newer)"
  echo "  pnpm      $(pnpm --version 2>/dev/null || echo '?')"
  echo "  pm2       $(pm2 --version 2>/dev/null | tail -n 1 || echo '?')"
  if command -v qpdf &> /dev/null; then
    echo "  qpdf      ${QPDF_VERSION_LINE:-?}   (needs 10 or newer)"
  else
    echo "  qpdf      MISSING — PDF structure analysis will be limited"
  fi
  if command -v java &> /dev/null; then
    echo "  java      ${JAVA_VERSION_LINE:-?}   (remediation needs 11 or newer; 17 advised)"
  else
    echo "  java      MISSING — PDF remediation and veraPDF will not run"
  fi
  if [ -n "${REMEDIATION_VERAPDF_PATH:-}" ] && [ -x "${REMEDIATION_VERAPDF_PATH:-}" ]; then
    echo "  veraPDF   $REMEDIATION_VERAPDF_PATH (${VERAPDF_VERSION:-?})"
  else
    echo "  veraPDF   not found — PDF/UA machine checks will report \"Did not run\""
  fi
  if command -v curl &> /dev/null; then
    echo "  curl      present"
  else
    echo "  curl      MISSING — the public smoke checks at the end of a deploy need it"
  fi
  echo "  checkout  $(git rev-parse --short=12 HEAD 2>/dev/null || echo '?') on $(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
  _check_edits=$(git status --short --untracked-files=no 2>/dev/null || true)
  if [ -n "$_check_edits" ]; then
    echo "  local edits to tracked files (a deploy saves a patch of these, then discards them):"
    printf '%s\n' "$_check_edits" | sed 's/^/      /'
  else
    echo "  local edits to tracked files: none"
  fi
  echo "  last deploy that passed its health gate: ${_last_healthy_sha:-not recorded yet}"
  _chk_dump="${PM2_HOME:-$HOME/.pm2}/dump.pm2"
  if [ ! -f "$_chk_dump" ]; then
    echo "  PM2 saved list: none ($_chk_dump) — a reboot would start nothing. A deploy writes it."
  elif [ -f "$_last_healthy_file" ] && [ "$_last_healthy_file" -nt "$_chk_dump" ]; then
    echo "  PM2 saved list: OLDER than the last healthy deploy — a reboot would bring back"
    echo "      older settings. Run 'pm2 save' (a deploy now does this itself)."
  else
    echo "  PM2 saved list: current ($(date -r "$_chk_dump" '+%Y-%m-%d %H:%M' 2>/dev/null || echo 'time unknown'))"
  fi
  echo "  disk free here: $(df -h . 2>/dev/null | awk 'NR==2 {print $4}' || echo '?')"
  echo ""
  echo "Preflight passed: the hard requirements (node 22+, pnpm, pm2) are met."
  echo "Read any WARNING or NOTE lines above — they do not stop a deploy, but"
  echo "each one names a feature that will be limited."
  exit 0
fi

# ---------------------------------------------------------------------
# RESIDUAL RISK — this deploy works in the live checkout (2026-11-12).
#
# From here until `pm2 restart`, the running site and this script share one
# directory, for as long as the install and the build take (minutes):
#
#   - `git pull` replaces the source the API runs from. The API parent
#     process keeps its already-loaded code, but every Office audit and
#     every remediation job spawns a FRESH worker (`node --import tsx …`)
#     that loads whatever is on disk at that moment — new worker code under
#     an old parent.
#   - `pnpm install` relinks node_modules under both running processes.
#   - `nuxt build` rewrites apps/web/.output under the running web process,
#     which loads server chunks lazily and serves hashed assets from it.
#
# The real cure is building in a separate release directory and switching
# to it atomically (blue/green). That changes the paths Forge, PM2 and the
# backup job are configured with, so it is the server owner's change to
# make, not this script's. Nitro's output directory cannot be redirected
# from the environment in this configuration (it is a nuxt.config.ts
# setting), so "build elsewhere, swap in" is not available here either.
#
# What this script does instead:
#   - keeps the window as short as it can (nothing slow happens between the
#     pull and the restart except the install and the build themselves);
#   - parks a copy of the previous web build and puts it back if the new
#     build fails, so a failed deploy does not leave the running web process
#     over a half-written .output;
#   - tells the truth in the failure banner: the tree HAS changed, the
#     processes have NOT been restarted, and how to get out of that state;
#   - if the new version is started and does not pass its health gate, puts
#     the previous commit and the previous web build back and restarts onto
#     them (see _rollback_deploy; ROLLBACK_ON_FAILURE=false turns that off).
#
# Deploy at a quiet time. An audit that fails during a deploy window is
# most likely this, and succeeds on retry.
# ---------------------------------------------------------------------
# ---------------------------------------------------------------------
# One deploy at a time, by the account that owns the checkout (2026-12-04).
#
# Nothing stopped two runs at once (an SSH run and Forge's "Deploy Now", or
# two people). The second saw the first's parked web build, took it for an
# interrupted run, and put it back UNDER the first run's `nuxt build`: the
# site could restart onto an old or half-written web build beside the new
# API, and the version check — which reads the API — would still pass.
#
# And nothing stopped a run as root, which leaves root-owned files in
# node_modules, apps/web/.output and beside the database that the service's
# own account can no longer replace, and starts a second PM2.
#
# The lock is a directory (mkdir either creates it or fails, in one step, on
# every system) holding this run's process id. It is given back by the EXIT
# trap. A lock whose process no longer exists is taken over, with a note.
# The script restarts itself after the pull under the same process id, so
# the second half recognises the lock as its own.
# ---------------------------------------------------------------------
_stage="lock"
_checkout_owner=$(ls -ld . 2>/dev/null | awk '{print $3}')
_me=$(id -un 2>/dev/null || true)
if [ -n "$_checkout_owner" ] && [ -n "$_me" ] && [ "$_me" != "$_checkout_owner" ] \
  && [ "${REBUILD_ALLOW_OTHER_USER:-}" != "1" ]; then
  echo "ERROR: this checkout belongs to '$_checkout_owner' and you are '$_me'."
  echo "  A deploy as another account (above all as root) leaves files the service"
  echo "  cannot replace and starts a second PM2. Nothing has been changed."
  echo "  Run it as $_checkout_owner:   sudo -iu $_checkout_owner   then   cd $(pwd) && ./rebuild.sh"
  exit 1
fi
mkdir -p "$_state_dir" 2>/dev/null || true
_lock_dir="$_state_dir/rebuild.lock.d"
if ! mkdir "$_lock_dir" 2>/dev/null; then
  _lock_pid=$(cat "$_lock_dir/pid" 2>/dev/null || true)
  if [ "$_lock_pid" = "$$" ]; then
    : # ours: the second half of this run, after the script restarted itself
  elif [ -n "$_lock_pid" ] && kill -0 "$_lock_pid" 2>/dev/null; then
    echo "ERROR: another deploy is running (process $_lock_pid, started $(cat "$_lock_dir/started" 2>/dev/null || echo 'at an unknown time'))."
    echo "  Two at once can leave the site on a half-written web build. Nothing has"
    echo "  been changed by THIS run. Wait for the other to finish:   ps -p $_lock_pid"
    _lock_dir=""   # not ours: the EXIT trap must leave it alone
    exit 1
  else
    echo "NOTE: found a deploy lock left by a run that is no longer running (process ${_lock_pid:-unknown}); taking it over."
    rm -rf "$_lock_dir"
    mkdir "$_lock_dir"
  fi
fi
echo "$$" > "$_lock_dir/pid"
date '+%Y-%m-%d %H:%M:%S %Z' > "$_lock_dir/started"
_stage="preflight"

# ---------------------------------------------------------------------
# Database snapshot, before anything changes (2026-11-12; moved 2026-12-04).
#
# MOVED to before the pull. It used to be taken just before the restart,
# minutes after `git pull` had put the new source on disk. In those minutes
# anything that starts a fresh process from that source — a repair worker,
# or PM2 restarting the API after a crash or its memory limit — could run
# the new migrations on the live database, and the "before" snapshot then
# held the migrated database: a failed deploy could not be undone from it.
# A review reproduced it (a version-18 database became 19). The worker no
# longer migrates (db/sqlite.ts), and the snapshot is now taken while the
# old source is still the only source there is.
#
# The API applies its numbered migrations when it boots (db/sqlite.ts →
# runMigrations), against the live database, and some of them are not
# reversible (dropped columns, dropped tables). Until now nothing captured
# the database first: a migration that went wrong on production data had no
# way back except the previous night's backup, minus the day's rows.
#
# This reuses the nightly backup (scripts/backup-db.sh — SQLite's online
# backup, integrity-checked, safe while the old API is still writing) with
# two differences:
#   - it writes to a `pre-deploy/` directory INSIDE the backups directory,
#     so the two sets never rotate each other away (each rotation only ever
#     lists its own directory), and the nightly job's last-backup.json —
#     what /status reports on — is not touched;
#   - it keeps the newest 3 (REBUILD_SNAPSHOT_KEEP), not 5 — and the nightly
#     backup deletes any of them older than 5 days
#     (BACKUP_SET_ASIDE_MAX_AGE_DAYS in scripts/backup-db.sh, 2026-11-30), so
#     a pre-deploy snapshot never outlives the retention the data-retention
#     policy publishes, however long it is until the next deploy.
#
# A failed snapshot ABORTS the deploy: restarting without one is exactly
# the gamble this step removes. First deploy on a new server (no database
# yet) has nothing to snapshot and says so. REBUILD_SKIP_DB_SNAPSHOT=1
# skips the step for the operator who has decided to.
# ---------------------------------------------------------------------
if [ -n "${REBUILD_REEXECED:-}" ] && [ -n "${REBUILD_SNAPSHOT_DONE:-}" ]; then
  # Second half of this run (the script restarted itself after the pull):
  # the snapshot was taken in the first half.
  _predeploy_snapshot="${REBUILD_PREDEPLOY_SNAPSHOT:-}"
else
  _stage="db-snapshot"
  case "${DB_PATH:-}" in
    "")  _db_file="apps/api/data/audit.db" ;;
    /*)  _db_file="$DB_PATH" ;;
    *)   _db_file="apps/api/$DB_PATH" ;;
  esac
  if [ "${REBUILD_SKIP_DB_SNAPSHOT:-}" = "1" ]; then
    echo "Database snapshot: SKIPPED (REBUILD_SKIP_DB_SNAPSHOT=1) — restarting with no way back."
  elif [ ! -f "$_db_file" ]; then
    echo "Database snapshot: nothing to snapshot yet ($_db_file does not exist — first deploy)."
  else
    _snapshot_dir="${BACKUP_DIR:-$(dirname "$(pwd)")/backups}/pre-deploy"
    echo "Snapshotting the database before the pull -> $_snapshot_dir"
    # The snapshot's path is taken from what the backup itself reports (the
    # JSON line backup-db.mjs prints on success) — never from "the newest name
    # in the directory", which is a different file whenever two runs share a
    # second or the clock has stepped backwards.
    _snap_out=$(BACKUP_DIR="$_snapshot_dir" BACKUP_KEEP_COUNT="${REBUILD_SNAPSHOT_KEEP:-3}" \
      bash scripts/backup-db.sh)
    printf '%s\n' "$_snap_out"
    _predeploy_snapshot=$(printf '%s\n' "$_snap_out" | node -e '
      let text = "";
      process.stdin.on("data", (d) => (text += d));
      process.stdin.on("end", () => {
        for (const line of text.split("\n")) {
          if (!line.startsWith("{")) continue;
          try {
            const j = JSON.parse(line);
            if (j.action === "backup" && typeof j.snapshotPath === "string") {
              process.stdout.write(j.snapshotPath);
              return;
            }
          } catch {}
        }
      });
    ')
    if [ -z "$_predeploy_snapshot" ] || [ ! -s "$_predeploy_snapshot" ]; then
      echo "ERROR: the backup did not report a snapshot that exists (got: '${_predeploy_snapshot}')"
      exit 1
    fi
    echo "✓ Snapshot taken before the pull: $_predeploy_snapshot"
  fi
fi
_stage="preflight"

echo "Pulling latest changes..."
_stage="git-pull"
if [ -z "$_pre_pull_sha" ]; then
  _pre_pull_sha=$(git rev-parse HEAD 2>/dev/null || true)
fi
# ---------------------------------------------------------------------
# Server-side edits are discarded here — say so, and keep a copy (2026-11-24).
#
# `git checkout -- .` throws away every uncommitted edit to a tracked file.
# It did that silently: a hot-fix typed on the server, or a config value
# changed in place, vanished on the next deploy with nothing to show it had
# existed. The edits are now listed, and saved as a patch beside the deploy
# logs, BEFORE they are discarded. If the patch cannot be written the deploy
# stops (nothing has been changed yet at this point) rather than discard
# something it could not keep; REBUILD_DISCARD_WITHOUT_PATCH=1 overrides.
# Untracked files are not touched by the checkout and are not listed.
# ---------------------------------------------------------------------
_local_edits=$(git diff --name-only 2>/dev/null || true)
if [ -n "$_local_edits" ]; then
  _discard_patch="$_state_dir/discarded-edits-$(date +%Y%m%dT%H%M%S).patch"
  echo "NOTE: this checkout has uncommitted edits to tracked files. A deploy"
  echo "      discards them (git checkout -- .):"
  git status --short --untracked-files=no 2>/dev/null | sed 's/^/        /' || true
  _patch_saved=0
  if mkdir -p "$_state_dir" 2>/dev/null && git diff --binary > "$_discard_patch" 2>/dev/null; then
    if [ -s "$_discard_patch" ]; then
      _patch_saved=1
    fi
  fi
  if [ "$_patch_saved" -eq 1 ]; then
    echo "      A patch of them was saved first:"
    echo "        $_discard_patch"
    echo "      To put them back later:  git apply \"$_discard_patch\""
  elif [ "${REBUILD_DISCARD_WITHOUT_PATCH:-}" = "1" ]; then
    echo "      WARNING: a patch could NOT be saved to $_discard_patch."
    echo "      Discarding anyway (REBUILD_DISCARD_WITHOUT_PATCH=1)."
  else
    echo "ERROR: could not save a patch of those edits to"
    echo "         $_discard_patch"
    echo "       so they were NOT discarded and the deploy stops here. Nothing has"
    echo "       been changed. Commit or copy the edits, or free disk space, then"
    echo "       re-run. To discard them without a copy, knowingly:"
    echo "         REBUILD_DISCARD_WITHOUT_PATCH=1 ./rebuild.sh"
    exit 1
  fi
  unset _patch_saved
fi
unset _local_edits
git checkout -- .
git pull origin main

# ---------------------------------------------------------------------
# Re-exec after the pull, because that pull may have replaced THIS FILE.
#
# bash reads a script lazily, by byte offset — it does not slurp the whole
# file up front. So when `git pull` rewrites rebuild.sh mid-run, bash keeps
# reading from its saved offset into the NEW contents. Best case it silently
# runs the previous version of the later steps (which is exactly what
# happened on the v1.41.1 deploy: the fixed smoke checks were pulled but the
# OLD ones executed). Worst case the offset lands mid-line and bash executes
# a fragment of a command.
#
# Re-executing once, only when the pull actually moved HEAD, means the rest
# of the deploy always runs the code that was just fetched. The guard env var
# stops this from recursing.
# ---------------------------------------------------------------------
if [ -z "${REBUILD_REEXECED:-}" ]; then
  _post_pull_sha=$(git rev-parse HEAD 2>/dev/null || true)
  if [ -n "$_pre_pull_sha" ] && [ "$_pre_pull_sha" != "$_post_pull_sha" ]; then
    echo "Pull moved HEAD ${_pre_pull_sha:0:12} -> ${_post_pull_sha:0:12}; re-running the updated script..."
    export REBUILD_REEXECED=1
    export REBUILD_PRE_PULL_SHA="$_pre_pull_sha"
    export REBUILD_SNAPSHOT_DONE=1
    export REBUILD_PREDEPLOY_SNAPSHOT="$_predeploy_snapshot"
    exec bash "$_self" "$@"
  fi
fi

# ---------------------------------------------------------------------
# Is this the pnpm the project is pinned to? (2026-11-30)
#
# package.json's "packageManager" names one pnpm version, and the lockfile is
# written by it. A pnpm from 10 up reads that field and fetches and runs the
# pinned version by itself, so on an ordinary server there is nothing to do.
# This check is for the server where that did not happen (a pnpm too old to
# switch, or switching turned off): installing with the wrong major either
# fails half-way or, worse, rewrites what was resolved. Stop here instead,
# before anything is installed, with the one command that fixes it.
# ---------------------------------------------------------------------
_stage="pnpm-version"
_pinned_pnpm=$(node -e '
  const m = /^pnpm@(\d+)\.[\d.]+/.exec(require("./package.json").packageManager || "");
  process.stdout.write(m ? m[0].slice(5) : "");
' 2>/dev/null || true)
_running_pnpm=$(pnpm --version 2>/dev/null || true)
if [ -n "$_pinned_pnpm" ] && [ "${_running_pnpm%%.*}" != "${_pinned_pnpm%%.*}" ]; then
  echo "ERROR: this checkout is pinned to pnpm ${_pinned_pnpm} (package.json \"packageManager\"),"
  echo "  but pnpm ${_running_pnpm:-?} is what runs here. Nothing has been installed or restarted."
  echo "  Fix:  npm install -g pnpm@${_pinned_pnpm%%.*}"
  echo "  then run ./rebuild.sh again."
  exit 1
fi
[ -n "$_pinned_pnpm" ] && echo "pnpm ${_running_pnpm} (pinned: ${_pinned_pnpm})"

echo "Installing dependencies..."
_stage="pnpm-install"
_run pnpm install --frozen-lockfile

# The browser the page audits run (.puppeteerrc.cjs). `pnpm install` downloads
# it only when puppeteer itself changed, so a newer Chrome named there alone
# would never arrive. Does nothing when the build is already here. A failed
# download is a warning: documents are checked without it, and /status says
# that page audits are down.
echo "Checking the browser for page audits..."
pnpm --filter api exec puppeteer browsers install chrome ||
  echo "WARNING: the browser for page audits was not downloaded (docs/runbook.md, Chromium is failing)."

echo "Building..."
# The root `pnpm build` is three steps. They are run one at a time here so
# that this script knows WHICH one failed, and — the point — whether the web
# build ever started: only `nuxt build` touches apps/web/.output, so a failed
# typecheck must leave the live web build alone and must not be reported as
# a web-build failure. If package.json's "build" ever stops being exactly
# these three steps, the whole script is run as one (stage "build") rather
# than silently skipping whatever was added.
_expected_build='pnpm --filter @file-audit/analyzer build && pnpm --filter api build && pnpm --filter web build'
_build_split=0
if grep -qF "\"build\": \"$_expected_build\"" package.json; then
  _build_split=1
  _stage="build-analyzer"
  _run pnpm --filter @file-audit/analyzer build
  _stage="build-api-typecheck"
  _run pnpm --filter api build
  _stage="build-web"
else
  echo "NOTE: package.json \"build\" is not the three steps this script knows; running it whole."
  _stage="build"
fi

# Nuxt's persistent build cache corrupted on 2026-08-17 (two concurrent
# builds → ENOENT .cache/nuxt/.nuxt/manifest.json on every later build,
# 41 PM2 crash-loops). The cache only speeds up incremental rebuilds; a
# deploy wants a cold, reproducible build. Drop it first, every time.
rm -rf apps/web/node_modules/.cache/nuxt

# Park a copy of the web build that is serving traffic right now. `nuxt
# build` empties and rewrites apps/web/.output in place; if it dies part-way
# the running web process is left over a half-written build, and so is any
# PM2 auto-restart of it. The EXIT trap (and the start of the next run, if
# this one is killed outright) puts the parked copy back.
# Copied under a .tmp name and renamed, so the parked directory is never a
# partial copy. Inside node_modules/.cache so git never sees it. A failed
# copy — a full disk — is not a reason to stop: the build will say so more
# clearly.
if [ -d apps/web/.output ]; then
  mkdir -p "$(dirname "$_prev_output_dir")"
  rm -rf "$_prev_output_dir.tmp"
  if cp -a apps/web/.output "$_prev_output_dir.tmp" && mv "$_prev_output_dir.tmp" "$_prev_output_dir"; then
    :
  else
    echo "WARNING: could not park a copy of the current web build; continuing without one."
    rm -rf "$_prev_output_dir.tmp" "$_prev_output_dir"
  fi
fi

# Not piped. A failure ends the script through set -e; the EXIT trap puts
# the parked build back and says which stage failed.
if [ "$_build_split" -eq 1 ]; then
  _run pnpm --filter web build
else
  _run pnpm build
fi
# The build finished, so the parked copy no longer means "a build was
# interrupted". It is kept, under its second name, until the new version has
# passed the health gate below: an automatic rollback puts it back instead of
# rebuilding. If it cannot be kept, it is dropped and a rollback rebuilds.
rm -rf "$_rollback_output_dir"
if [ -d "$_prev_output_dir" ]; then
  mv "$_prev_output_dir" "$_rollback_output_dir" || rm -rf "$_prev_output_dir"
fi

# Load app secrets persisted in /etc/environment so PM2 inherits them even when
# this script runs in a shell that didn't pick them up at login (/etc/environment
# is only applied to fresh login sessions — the gotcha that makes a rotated
# token silently fail to deploy). Extract specific vars BY NAME; never source the
# whole file, so a PATH= line there can't clobber the PATH that resolves pnpm/pm2.
_stage="load-secrets"
if [ -f /etc/environment ]; then
  for _var in API_PRIVILEGED_TOKEN RESEND_API_KEY REPORT_FROM REPORT_TO; do
    _line=$(grep -E "^${_var}=" /etc/environment | tail -n1 || true)
    if [ -n "$_line" ]; then
      _val=${_line#*=}
      _val=${_val#\"}; _val=${_val%\"}   # tolerate optional surrounding quotes
      _val=${_val#\'}; _val=${_val%\'}
      export "${_var}=${_val}"
    fi
  done
  unset _var _line _val
fi
if [ -n "$API_PRIVILEGED_TOKEN" ]; then
  echo "API_PRIVILEGED_TOKEN: set (${#API_PRIVILEGED_TOKEN} chars) — privileged rate-limit tier ON"
else
  echo "API_PRIVILEGED_TOKEN: not set — privileged rate-limit tier OFF (everyone strict)"
fi
if [ -n "${RESEND_API_KEY:-}" ] && [ -n "${REPORT_FROM:-}" ] && [ -n "${REPORT_TO:-}" ]; then
  echo "Report an issue / Request a feature: settings present"
else
  echo "Report an issue / Request a feature: off (needs RESEND_API_KEY, REPORT_FROM, REPORT_TO)"
fi

# ---------------------------------------------------------------------
# The database snapshot was taken BEFORE the pull (see "Database snapshot,
# before anything changes" above). Said again here, where it used to be
# taken, because this is the moment it matters.
# ---------------------------------------------------------------------
if [ -n "$_predeploy_snapshot" ]; then
  echo "Database snapshot taken before the pull: $_predeploy_snapshot"
fi

# ---------------------------------------------------------------------
# Does PM2 still hold the START COMMAND this ecosystem file describes?
# (v1.168.1, 2026-11-12)
#
# `pm2 restart ecosystem.config.cjs` refreshes the environment, but PM2 keeps
# the executable it resolved when each process was first registered and only
# takes the NEW `args`. So when `script` changes in the file — as it did when
# the apps moved from `pnpm start` to `node …` — a plain restart runs the OLD
# program with the NEW arguments. Rehearsed against a real PM2 7.1.2 before
# this shipped: `pnpm .output/server/index.mjs` crash-looped and the web app
# stopped listening.
#
# The cure is to re-register: delete the two processes and start them from
# the file. This block does that, and only when PM2's registered command
# really differs from the file's — an ordinary deploy still restarts in place.
# It runs here, after the build and the snapshot, with the same environment
# the restart would have had, so the outage is the few seconds a restart costs.
#
# Prints "match", "differs" or "unknown". Anything but "differs" takes the
# ordinary restart: a process PM2 has never heard of, or a list this cannot
# read, is not evidence that re-registering is safe or needed.
_pm2_command_state() {
  pm2 jlist 2>/dev/null | node -e '
    const path = require("path");
    let d = "";
    process.stdin.on("data", (c) => (d += c)).on("end", () => {
      try {
        const line = d.split("\n").filter((l) => l.trim().startsWith("[")).pop();
        const list = JSON.parse(line);
        const eco = require(path.resolve("ecosystem.config.cjs"));
        let seen = 0;
        let differs = false;
        for (const app of eco.apps) {
          const p = list.find((x) => x.name === app.name);
          if (!p || !p.pm2_env) continue;
          seen++;
          const exec = path.basename(String(p.pm2_env.pm_exec_path || ""));
          const args = [].concat(p.pm2_env.args || []).join(" ");
          const wantExec = path.basename(String(app.script || ""));
          const wantArgs = [].concat(app.args || []).join(" ");
          if (exec !== wantExec || args !== wantArgs) differs = true;
          // kill_timeout (v1.176.0): how long PM2 waits after SIGTERM before
          // it kills. Like the start command, PM2 takes it only when a
          // process is REGISTERED, so a plain restart keeps the old value and
          // would cut the API off mid-shutdown. 1600 ms is PM2 own default.
          const haveKill = Number(p.pm2_env.kill_timeout ?? 1600);
          const wantKill = Number(app.kill_timeout ?? 1600);
          if (haveKill !== wantKill) differs = true;
        }
        process.stdout.write(seen === 0 ? "unknown" : differs ? "differs" : "match");
      } catch {
        process.stdout.write("unknown");
      }
    });
  ' 2>/dev/null || true
}

_stage="pm2-restart"
if [ "$(_pm2_command_state)" = "differs" ]; then
  echo "PM2 is holding an older start command or shutdown timeout than ecosystem.config.cjs describes."
  echo "Re-registering file-audit-api and file-audit-web from the file (a plain"
  echo "restart would run the old program with the new arguments)..."
  # By name, never `pm2 delete all`: other applications share this PM2.
  pm2 delete file-audit-api file-audit-web
  pm2 start ecosystem.config.cjs
  # Persist, so a reboot resurrects the new command rather than the old one.
  pm2 save
else
  echo "Restarting PM2..."
  # --update-env so rotated secrets (e.g. API_PRIVILEGED_TOKEN) actually
  # refresh; a plain `pm2 restart` reuses the env snapshot from the original
  # `pm2 start`.
  pm2 restart ecosystem.config.cjs --update-env
fi
_stage="pm2-restarted"

echo "PM2 restart issued. Process list:"
pm2 status

# ---------------------------------------------------------------------
# Is the new version actually up? (2026-11-12)
#
# `pm2 restart` returns as soon as the processes are SPAWNED. Until now
# this script then probed the public URL, treated every failure as a
# warning, and ended with "The deploy itself succeeded" and exit 0 — also
# when the API was dead or crash-looping on a failed migration. Forge
# showed a green deploy over a site that was down.
#
# Each process is now asked directly, on loopback (no nginx, no DNS, no
# TLS in the way), with a bounded wait. If either does not answer 200 the
# deploy FAILS: non-zero exit, a banner that says so, and the snapshot to
# restore from. Everything further down (public URL, nginx-intercepted
# static files, veraPDF) stays a warning, as before — those are about
# routing and optional engines, not about whether the app is running.
#
# /api/health is static liveness, but the API only starts listening after
# db/sqlite.ts has opened the database and run every pending migration, so
# a 200 here means the migrations completed.
# ---------------------------------------------------------------------
API_HEALTH_URL="${API_HEALTH_URL:-http://127.0.0.1:5103/api/health}"
WEB_HEALTH_URL="${WEB_HEALTH_URL:-http://127.0.0.1:5102/healthz}"
HEALTH_WAIT_SECONDS="${HEALTH_WAIT_SECONDS:-90}"

# HTTP status of one local URL, or 000. curl when present; otherwise node,
# which this script has already required.
_local_code() {
  _lc=""
  if command -v curl > /dev/null 2>&1; then
    _lc=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$1" 2>/dev/null || true)
  else
    _lc=$(node -e 'fetch(process.argv[1], { signal: AbortSignal.timeout(5000) }).then((r) => console.log(r.status), () => console.log("000"))' "$1" 2>/dev/null || true)
  fi
  [ -n "$_lc" ] || _lc="000"
  printf '%s' "$_lc"
}

# Wait until $2 answers 200, for at most HEALTH_WAIT_SECONDS. $1 = label.
_wait_healthy() {
  _waited=0
  printf "Waiting for %s (%s)" "$1" "$2"
  while :; do
    _hc=$(_local_code "$2")
    if [ "$_hc" = "200" ]; then
      echo " healthy after ~${_waited}s."
      return 0
    fi
    if [ "$_waited" -ge "$HEALTH_WAIT_SECONDS" ]; then
      echo ""
      echo "  ✗ $1 did not answer 200 within ${HEALTH_WAIT_SECONDS}s (last status: $_hc)"
      return 1
    fi
    printf "."
    sleep 2
    _waited=$((_waited + 2))
  done
}

# ---------------------------------------------------------------------
# Automatic rollback (2026-11-24).
#
# Until now a failed health gate ended the script with the NEW version
# running, badly or not at all, and a banner of commands to type. The site
# stayed down for as long as it took someone to read them. This puts the
# previous version back by itself:
#
#   1. keep the evidence — the failed start's last PM2 log lines go into the
#      deploy log before a second restart buries them;
#   2. git reset --hard <the commit this run started from>;
#   3. put the previous web build back (the copy kept since the build step) —
#      no rebuild, so the outage is not extended by a second `nuxt build`;
#      only if no copy was kept is the web app rebuilt from the old commit;
#   4. pnpm install --frozen-lockfile, so node_modules matches the old
#      lockfile again (the API runs from source: its code is step 2);
#   5. restart PM2 the same way the deploy does;
#   6. run the same health gate again.
#
# It is called in an `if`, where bash ignores `set -e` for the whole
# function — so EVERY step is checked by hand and a failed step returns at
# once. It never touches the database: migrations only go forward, and an
# automatic restore could throw away audits recorded since the snapshot. The
# banner names the snapshot and the restore script instead.
#
# It is not attempted when ROLLBACK_ON_FAILURE=false, when this run did not
# move the checkout (there is no earlier commit to return to), or when the
# starting commit is not the one the last healthy deploy recorded (an earlier
# deploy failed and was left in place: the old build and the old source would
# not belong together). In those cases the script ends as it always did.
#
# Returns 0 = rolled back and healthy · 1 = not attempted (_rollback_why says
# why) · 2 = attempted and a step failed (_rollback_failed_step says which).
# ---------------------------------------------------------------------
_rollback_deploy() {
  _rolled_back_from=$(git rev-parse HEAD 2>/dev/null || true)
  if [ "${ROLLBACK_ON_FAILURE:-true}" = "false" ]; then
    _rollback_why="ROLLBACK_ON_FAILURE=false was set"
    return 1
  fi
  if [ -z "$_pre_pull_sha" ] || [ -z "$_rolled_back_from" ] || \
     [ "$_pre_pull_sha" = "$_rolled_back_from" ]; then
    _rollback_why="this run did not move the checkout to a new commit, so there is no earlier version to return to"
    return 1
  fi
  if [ -n "$_last_healthy_sha" ] && [ "$_last_healthy_sha" != "$_pre_pull_sha" ]; then
    _rollback_why="this run started from ${_pre_pull_sha:0:12}, but the last deploy that passed its health gate was ${_last_healthy_sha:0:12} — the kept web build may not belong to the starting commit"
    return 1
  fi

  _stage="rolling-back"
  echo ""
  echo "======================================================================"
  echo "  The new version is NOT healthy. Rolling back automatically"
  echo "  ${_rolled_back_from:0:12} -> ${_pre_pull_sha:0:12}   (ROLLBACK_ON_FAILURE=false turns this off)"
  echo "======================================================================"
  if [ -z "$_last_healthy_sha" ]; then
    echo "NOTE: no earlier run recorded which commit last passed its health gate;"
    echo "      taking the commit this run started from as the last good one."
  fi

  echo ""
  echo "--- last PM2 log lines of the failed start (kept here for later) ---"
  pm2 logs file-audit-api --nostream --lines 80 2>&1 || true
  pm2 logs file-audit-web --nostream --lines 40 2>&1 || true
  echo "--- end of PM2 log lines ---"
  echo ""

  _rollback_failed_step="git reset --hard $_pre_pull_sha"
  echo "Rollback 1/5: source back to ${_pre_pull_sha:0:12}..."
  git reset --hard "$_pre_pull_sha" || return 2

  _rollback_failed_step="putting the previous web build back"
  if [ -d "$_rollback_output_dir" ]; then
    echo "Rollback 2/5: previous web build back in apps/web/.output (no rebuild)..."
    rm -rf "$_rollback_output_dir.failed"
    if [ -d apps/web/.output ]; then
      mv apps/web/.output "$_rollback_output_dir.failed" || return 2
    fi
    if ! mv "$_rollback_output_dir" apps/web/.output; then
      # Do not leave the web app with no build at all.
      [ -d "$_rollback_output_dir.failed" ] && mv "$_rollback_output_dir.failed" apps/web/.output
      return 2
    fi
    rm -rf "$_rollback_output_dir.failed"
    _rollback_rebuild=0
  else
    echo "Rollback 2/5: no copy of the previous web build was kept — it will be rebuilt."
    _rollback_rebuild=1
  fi

  _rollback_failed_step="pnpm install --frozen-lockfile (for the previous commit)"
  echo "Rollback 3/5: dependencies for ${_pre_pull_sha:0:12}..."
  _run env -u API_PRIVILEGED_TOKEN -u RESEND_API_KEY -u REPORT_FROM -u REPORT_TO pnpm install --frozen-lockfile || return 2

  if [ "$_rollback_rebuild" -eq 1 ]; then
    _rollback_failed_step="rebuilding the previous web app (pnpm --filter web build)"
    rm -rf apps/web/node_modules/.cache/nuxt
    _run env -u API_PRIVILEGED_TOKEN -u RESEND_API_KEY -u REPORT_FROM -u REPORT_TO pnpm --filter web build || return 2
  fi

  _rollback_failed_step="restarting PM2 onto the previous version"
  echo "Rollback 4/5: restarting PM2..."
  if [ "$(_pm2_command_state)" = "differs" ]; then
    # The failed version changed the start command; register the old one
    # again. By name, never `pm2 delete all`: other applications share PM2.
    pm2 delete file-audit-api file-audit-web || return 2
    pm2 start ecosystem.config.cjs || return 2
    pm2 save || return 2
  else
    pm2 restart ecosystem.config.cjs --update-env || return 2
  fi

  _rollback_failed_step="the health check of the previous version"
  echo "Rollback 5/5: health gate..."
  _wait_healthy "the API (previous version)" "$API_HEALTH_URL" || return 2
  _wait_healthy "the web app (previous version)" "$WEB_HEALTH_URL" || return 2
  _rollback_failed_step=""
  return 0
}

# Can the version that is running audit? Prints what is not working, or
# nothing. A verdict that cannot be read is not a failure. One second look
# before it says so: a qpdf probe that merely timed out on a busy server must
# not undo a good release.
_core_not_working() {
  command -v curl > /dev/null 2>&1 || return 0
  _cn_try=1
  while :; do
    curl -s -o /dev/null --max-time 90 "${API_HEALTH_URL%/health}/status" 2>/dev/null || true
    _cn_body=$(curl -s --max-time 15 "$API_HEALTH_URL" 2>/dev/null || true)
    _cn_list=$(printf '%s' "$_cn_body" | grep -o '"degraded":\[[^]]*\]' || true)
    _cn_bad=""
    for _cn in database qpdf; do
      case "$_cn_list" in
        *"\"$_cn\""*) _cn_bad="${_cn_bad:+$_cn_bad, }$_cn" ;;
      esac
    done
    if [ -z "$_cn_bad" ] || [ "$_cn_try" -ge 2 ]; then break; fi
    _cn_try=2
    # A failed probe is remembered for a minute (STATUS.ENGINE_PROBE_FAILURE_TTL_MS).
    sleep "${CORE_RECHECK_SECONDS:-65}"
  done
  printf '%s' "$_cn_bad"
}

echo ""
_api_ok=1
_web_ok=1
_wait_healthy "the API" "$API_HEALTH_URL" || _api_ok=0
_wait_healthy "the web app" "$WEB_HEALTH_URL" || _web_ok=0

# ---------------------------------------------------------------------
# "Answers" is not "can audit" (2026-12-04).
#
# Both checks above pass on the first HTTP 200, and /api/health is 200 for
# as long as the process is up. Until something had asked /status, every
# engine read "not yet checked", which does not count against the verdict —
# so a new version on a server that had lost qpdf passed this gate, was
# recorded as the last healthy deploy, and had its rollback build deleted.
# A review reproduced it.
#
# So, once both answer: ask the API for /api/status (that runs the engine
# checks; it can take some seconds the first time), then read the verdict
# from /api/health. If it names the database or qpdf — the two things an
# audit cannot run without — the new version is treated exactly like one
# that did not answer: rolled back. Anything that cannot be read is NOT a
# failure: this check only acts on an established one.
# ---------------------------------------------------------------------
_core_ok=1
_core_bad=""
if [ "$_api_ok" -eq 1 ] && [ "$_web_ok" -eq 1 ] && command -v curl > /dev/null 2>&1; then
  printf "Checking that the new version can audit (database, qpdf)..."
  _core_bad=$(_core_not_working)
  if [ -n "$_core_bad" ]; then
    _core_ok=0
    echo " NO: not working: $_core_bad."
  else
    echo " yes."
  fi
fi

if [ "$_api_ok" -eq 0 ] || [ "$_web_ok" -eq 0 ] || [ "$_core_ok" -eq 0 ]; then
  if [ "$_core_ok" -eq 0 ]; then
    _unhealthy_summary="The new version started but cannot audit: not working: $_core_bad (from $API_HEALTH_URL)."
  elif [ "$_api_ok" -eq 0 ] && [ "$_web_ok" -eq 0 ]; then
    _unhealthy_summary="Neither the API nor the web app answered its local health check."
  elif [ "$_api_ok" -eq 0 ]; then
    _unhealthy_summary="The API did not answer $API_HEALTH_URL (the web app did answer)."
  else
    _unhealthy_summary="The web app did not answer $WEB_HEALTH_URL (the API did answer)."
  fi
  pm2 status || true
  _stage="unhealthy"
  # KEEP EVERYTHING FROM HERE TO THE `exit 1` INSIDE THIS ONE `if` BLOCK. The
  # rollback's `git reset --hard` can replace this very file, and bash reads a
  # script lazily, by byte offset (see the re-exec note after `git pull`). A
  # compound command is parsed whole before it runs, and functions and the
  # EXIT trap are already in memory — so nothing after the reset is read from
  # the changed file as long as the script exits before this block ends.
  # Rehearsed 2026-11-24 with an older rebuild.sh in the previous commit.
  _rollback_rc=0
  _rollback_deploy || _rollback_rc=$?
  case "$_rollback_rc" in
    0)
      _stage="rolled-back"
      # The same question the new version was asked (2026-12-21). If the
      # previous version cannot audit either, the fault is on this server and
      # not in the release: "the site is up" would be false, and this commit
      # must not be recorded as a healthy deploy.
      printf "Checking that the previous version can audit (database, qpdf)..."
      _rollback_core_bad=$(_core_not_working)
      if [ -n "$_rollback_core_bad" ]; then
        echo " NO: not working: $_rollback_core_bad."
      else
        echo " yes."
        # It has just passed the gate: it is the known-good one.
        mkdir -p "$_state_dir" 2>/dev/null || true
        git rev-parse HEAD > "$_last_healthy_file" 2>/dev/null || true
      fi
      ;;
    1) _stage="unhealthy" ;;
    *) _stage="rollback-failed" ;;
  esac
  pm2 status || true
  # Non-zero in every case: the version that was asked for is not running.
  exit 1
fi
_stage="healthy"
# Record which commit is now known-good, for the next run's rollback check,
# and drop the kept copy of the previous web build — it is not needed now.
# Neither is a reason to fail a deploy that is serving.
mkdir -p "$_state_dir" 2>/dev/null || true
git rev-parse HEAD > "$_last_healthy_file" 2>/dev/null || true
rm -rf "$_rollback_output_dir" 2>/dev/null || true

# ---------------------------------------------------------------------
# Save PM2's process list (added 2026-12-04).
#
# `pm2 restart --update-env` changes only what PM2 holds in memory. What
# comes back after a reboot is the file `pm2 save` last wrote, and until
# now this script saved only when it re-registered an app. On 2026-12-04
# that file was four days old and had none of the mail settings, so the
# next reboot would have switched the feedback forms off without a word.
#
# Here, after the health gate and not before it: a version that failed the
# gate must never become the one a reboot brings back. The file's own
# time is checked, because `pm2 save` can print success and write nothing
# (a full disk). The result is printed here and again in the last lines.
# A failed save is a warning: the site is serving.
# ---------------------------------------------------------------------
_pm2_dump="${PM2_HOME:-$HOME/.pm2}/dump.pm2"
_pm2_save_line=""
_pm2_save_ok=0
echo ""
echo "Saving PM2's process list (what a reboot brings back)..."
_pm2_save_out=$(pm2 save 2>&1) || true
if [ -f "$_pm2_dump" ] && [ -n "$(find "$_pm2_dump" -mmin -2 2>/dev/null)" ]; then
  _pm2_save_ok=1
  _pm2_saved_at=$(date -r "$_pm2_dump" '+%Y-%m-%d %H:%M:%S %Z' 2>/dev/null || date '+%Y-%m-%d %H:%M:%S %Z')
  # The apps only. PM2 also lists its own modules (pm2-logrotate); they are
  # saved too, but naming them here reads as a fourth application.
  _pm2_saved_names=$(pm2 jlist 2>/dev/null | node -e '
    let s = "";
    process.stdin.on("data", (d) => (s += d)).on("end", () => {
      try {
        const apps = JSON.parse(s).filter((p) => !(p.pm2_env && p.pm2_env.pmx_module));
        console.log([...new Set(apps.map((p) => p.name))].sort().join(" "));
      } catch {}
    });' 2>/dev/null || true)
  _pm2_save_line="✓ PM2 settings saved: ${_pm2_dump} written ${_pm2_saved_at}${_pm2_saved_names:+ (${_pm2_saved_names})}"
  echo "  $_pm2_save_line"
else
  _pm2_save_line="PM2 settings were NOT saved: ${_pm2_dump} was not written by this run."
  echo "  ✗ $_pm2_save_line"
  [ -n "$_pm2_save_out" ] && printf '%s\n' "$_pm2_save_out" | tail -n 3 | sed 's/^/    /'
  echo "    After a reboot PM2 would start the apps with the settings it last saved."
  echo "    Run 'pm2 save' by hand, then 'ls -l $_pm2_dump'."
fi

# ---------------------------------------------------------------------
# Is PM2 watching the right process? (2026-11-12) — warning only.
#
# ecosystem.config.cjs starts each app as `pnpm start`, so the process PM2
# spawned — the one whose memory it measures for max_memory_restart — is
# the pnpm wrapper, and the server is its child. PM2 samples only the pid
# it spawned (it does not add up children), so the 512M cap may never fire
# for the real server. This compares the pid PM2 reports with the pid that
# is actually listening on the port, and says so when they differ. See the
# note above `restartPolicy` in ecosystem.config.cjs for the fix and why it
# is not applied automatically.
# ---------------------------------------------------------------------
_listener_pid() {
  # $1 = TCP port. Prints the listening pid, or nothing if it cannot tell.
  if command -v ss > /dev/null 2>&1; then
    ss -ltnpH "sport = :$1" 2>/dev/null | grep -oE 'pid=[0-9]+' | head -n 1 | cut -d= -f2
  elif command -v lsof > /dev/null 2>&1; then
    lsof -nP -t -iTCP:"$1" -sTCP:LISTEN 2>/dev/null | head -n 1
  fi
}
_rss_mb() {
  # $1 = pid. Resident memory in MB, or "?".
  _kb=$(ps -o rss= -p "$1" 2>/dev/null | tr -d ' ' || true)
  if [ -n "$_kb" ]; then echo $((_kb / 1024)); else echo "?"; fi
}
_check_supervised_pid() {
  # $1 = PM2 app name, $2 = port
  _pm2_pid=$(pm2 pid "$1" 2>/dev/null | tr -d '[:space:]' || true)
  _real_pid=$(_listener_pid "$2" || true)
  if [ -z "$_pm2_pid" ] || [ "$_pm2_pid" = "0" ] || [ -z "$_real_pid" ]; then
    echo "  - $1: could not compare PM2's pid with the listener on :$2 (skipped)"
    return 0
  fi
  if [ "$_pm2_pid" = "$_real_pid" ]; then
    echo "  ✓ $1: PM2 supervises the listening process itself (pid $_pm2_pid)"
    return 0
  fi
  echo "  ! $1: PM2 watches pid $_pm2_pid ($(_rss_mb "$_pm2_pid") MB), but the process listening"
  echo "    on :$2 is pid $_real_pid ($(_rss_mb "$_real_pid") MB). max_memory_restart is measured on"
  echo "    the first one — the pnpm wrapper — so the memory cap does not protect"
  echo "    the server. Confirm with \`pm2 monit\`; fix: see ecosystem.config.cjs."
  return 1
}
echo ""
echo "PM2 supervision check (warning only):"
_supervision_warn=0
_check_supervised_pid file-audit-api 5103 || _supervision_warn=1
_check_supervised_pid file-audit-web 5102 || _supervision_warn=1

# ---------------------------------------------------------------------
# Post-deploy smoke checks.
#
# Non-fatal by design: both processes have already answered their local
# health checks above, so a failed probe here is about what sits in FRONT
# of them (nginx, DNS, TLS) or beside them (veraPDF) — information, not a
# reason to fail a deploy that is serving.
#
# These exist because two of the paths below have silently 404'd in
# production for months. Nothing in the build catches it: the files are
# correct in .output/public, and every OTHER static asset serves fine —
# nginx intercepts these two specific paths before they ever reach Nuxt.
# ---------------------------------------------------------------------
SMOKE_URL="${SMOKE_URL:-https://audit.icjia.app}"

# One request. Prints the HTTP status, or 000 if there was no response.
#
# Uses --head for HEAD, NEVER `-X HEAD`. With -X HEAD curl still waits for a
# response body, which a HEAD response never sends, so it blocks until
# --max-time and exits non-zero — which on the first version of this script
# printed the real code AND the fallback, producing a nonsense "502000".
#
# `|| true` keeps `set -e` from aborting on a failed probe: by this point both
# processes have answered locally, and a bad public probe is information, not
# a reason to abort.
_http_code() {
  _m=""
  [ "${2:-GET}" = "HEAD" ] && _m="--head"
  _c=$(curl -s $_m -o /dev/null -w '%{http_code}' --max-time 20 "${SMOKE_URL}$1" 2>/dev/null || true)
  [ -n "$_c" ] || _c="000"
  printf '%s' "$_c"
}

# Wait for the PUBLIC route to come back before probing it. The processes are
# already known to be up (local health checks above); nginx can lag them by a
# moment, and probing immediately measures our own impatience: the first
# version of this block reported 502s against a completely healthy deploy.
echo ""
printf "Waiting for %s to answer" "$SMOKE_URL"
_ready=0
_wait_code="000"
_wait_rc=0
_wait_msg=""
# By the clock, not by a count of tries: a request to a port that drops
# packets takes the whole 20 s to fail, and fifteen of those was five minutes.
# A value that is not a whole number of seconds is ignored, not passed to
# `[` (where it printed "integer expression expected" in the middle of a line).
_smoke_wait="${SMOKE_WAIT_SECONDS:-30}"
case "$_smoke_wait" in
  "" | *[!0-9]*) _smoke_wait=30 ;;
esac
_wait_start=$(date +%s)
_curl_err_file="${TMPDIR:-/tmp}/rebuild-curl-err.$$"
while :; do
  # curl's own exit code and message are kept: "000" alone cannot tell a
  # stopped nginx from an expired certificate or a name that does not resolve.
  _wait_rc=0
  _wait_code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "${SMOKE_URL}/healthz" 2> "$_curl_err_file") || _wait_rc=$?
  [ -n "$_wait_code" ] || _wait_code="000"
  if [ "$_wait_code" = "200" ]; then
    _ready=1
    echo " ready."
    break
  fi
  [ $(($(date +%s) - _wait_start)) -lt "$_smoke_wait" ] || break
  printf "."
  sleep 2
done
_waited_s=$(($(date +%s) - _wait_start))
_wait_msg=$(head -n 1 "$_curl_err_file" 2>/dev/null | cut -c1-200 || true)
rm -f "$_curl_err_file" 2>/dev/null || true

# ---------------------------------------------------------------------
# No answer from the public address (added 2026-12-04; reworked the same day
# after a review).
#
# 000 means no HTTP response. With both processes answering locally that is
# something in FRONT of them, never the build. On 2026-12-04 it was nginx,
# stopped for six hours: a nightly security upgrade restarted it together
# with the DNS resolver, it could not look up a hostname in ANOTHER site's
# configuration, and it did not start. A rebuild then printed five failed
# probes, the robots.txt advice and a version mismatch, none of which was
# the fault.
#
# The first version of this box called every 000 "nginx, the firewall or
# DNS". But 000 is also what curl reports for an expired or mismatched
# certificate (exit 60: nginx is fine, visitors get a warning) and for a
# name THIS server cannot look up (exit 6: visitors may be fine). So the box
# now starts from what curl itself said, and only then looks at nginx.
#
# About nginx's error log: this account usually cannot read the current
# error.log, and the rotated error.log.1 it CAN sometimes read may be days
# old. Only [emerg]/[alert]/[crit] lines are shown (the lines that stop
# nginx; ordinary [error] lines carry visitors' addresses), with the file's
# own date, and a file that cannot be read is said to be unreadable.
# ---------------------------------------------------------------------
# The host name alone, whatever the scheme: for the commands printed below.
_public_host="${SMOKE_URL#*://}"
_public_host="${_public_host%%/*}"
_public_down=0
_public_why=""
_nginx_state="not looked at"
if [ "$_ready" -eq 0 ] && [ "$_wait_code" = "000" ]; then
  _public_down=1
  case "$_wait_rc" in
    6)              _public_why="dns" ;;
    7)              _public_why="refused" ;;
    28)             _public_why="timeout" ;;
    35 | 51 | 58 | 59 | 60 | 77 | 83 | 90 | 91) _public_why="tls" ;;
    *)              _public_why="other" ;;
  esac

  _nginx_state="unknown"
  if command -v systemctl >/dev/null 2>&1; then
    _nginx_state=$(systemctl is-active nginx 2>/dev/null || true)
    [ -n "$_nginx_state" ] || _nginx_state="unknown"
  fi

  echo ""
  echo ""
  echo "  ==============================================================="
  echo "  NO ANSWER FROM ${SMOKE_URL}  (waited ${_waited_s}s)"
  echo ""
  echo "  Both processes answered their local health checks a moment ago, so"
  echo "  as far as this script can tell the build and the app are not the"
  echo "  cause: what failed is between a visitor and them."
  echo ""
  echo "  What curl said: ${_wait_msg:-nothing} (exit ${_wait_rc})"
  echo "  nginx.service is: ${_nginx_state}"
  echo ""
  case "$_public_why" in
    tls)
      echo "  THE CERTIFICATE WAS REFUSED. nginx is answering; a visitor's browser"
      echo "  shows a security warning instead of the site. Look at its dates:"
      echo ""
      echo "      echo | openssl s_client -connect ${_public_host}:443 -servername ${_public_host} 2>/dev/null | openssl x509 -noout -dates -subject"
      echo ""
      echo "  If it has expired, renew it in Forge (the site's SSL tab). Renewal"
      echo "  ends by reloading nginx, which fails if any site's configuration"
      echo "  does not load:   sudo nginx -t"
      ;;
    dns)
      echo "  THIS SERVER COULD NOT LOOK UP THE SITE'S NAME. That says nothing"
      echo "  about what visitors see — their lookups do not go through here."
      echo "  Check from this server, then from somewhere else:"
      echo ""
      echo "      getent hosts ${_public_host}"
      echo "      systemctl is-active systemd-resolved"
      ;;
    *)
      case "$_nginx_state" in
        active)
          echo "  nginx is running, so look at what it is listening on and what"
          echo "  answers there:"
          echo ""
          echo "      sudo ss -ltnp | grep -E ':(80|443)\\b'"
          echo "      curl -v ${SMOKE_URL}/healthz"
          echo "      getent hosts ${_public_host}"
          echo ""
          echo "  This request was made ON the server, so it never crossed the"
          echo "  DigitalOcean firewall: that can only be tested from outside."
          ;;
        activating | reloading)
          echo "  systemd is starting nginx again and again and it keeps failing."
          echo "  Starting it by hand will not help until its configuration loads:"
          echo ""
          echo "      sudo nginx -t"
          echo ""
          echo "  nginx reads every site on this server as ONE configuration, so the"
          echo "  line at fault may be in another site's file, not this one's."
          ;;
        unknown)
          echo "  This script could not ask systemd about nginx here. Check that a"
          echo "  web server is listening:   sudo ss -ltnp | grep -E ':(80|443)\\b'"
          ;;
        *)
          echo "  nginx is not running. Start it (running this script again will not):"
          echo ""
          echo "      sudo systemctl start nginx && systemctl is-active nginx"
          echo ""
          echo "  If it will not start, the reason is the last line of:"
          echo ""
          echo "      sudo nginx -t"
          echo ""
          echo "  nginx reads every site on this server as ONE configuration, so the"
          echo "  line at fault may be in another site's file, not this one's."
          ;;
      esac
      ;;
  esac

  # nginx's own account of why it stopped, when this account may read it.
  if [ "$_public_why" != "tls" ] && [ "$_public_why" != "dns" ]; then
    _nginx_log_dir="${NGINX_LOG_DIR:-/var/log/nginx}"
    echo ""
    for _f in "$_nginx_log_dir/error.log" "$_nginx_log_dir/error.log.1"; do
      [ -e "$_f" ] || continue
      if [ ! -r "$_f" ]; then
        echo "  $_f cannot be read by this account. As root:"
        echo "      sudo grep -E '\\[(emerg|alert|crit)\\]' $_f | tail -n 5"
        continue
      fi
      _fatal=$(grep -E '\[(emerg|alert|crit)\]' "$_f" 2>/dev/null | tail -n 3 || true)
      if [ -z "$_fatal" ]; then
        echo "  $_f: no line that stops nginx ([emerg], [alert], [crit])."
        continue
      fi
      _f_when=$(date -r "$_f" '+%Y-%m-%d %H:%M %Z' 2>/dev/null || echo "date unknown")
      _f_old=""
      if [ -z "$(find "$_f" -mmin -180 2>/dev/null)" ]; then
        _f_old="  <- NOT RECENT: probably an earlier failure, not this one"
      fi
      echo "  $_f (last written ${_f_when})${_f_old}:"
      printf '%s\n' "$_fatal" | cut -c1-300 | sed 's/^/    /'
    done
  fi
  echo ""
  echo "  docs/runbook.md § 10, \"…nothing answers at the public address\"."
  echo "  ==============================================================="
elif [ "$_ready" -eq 0 ]; then
  echo ""
  echo "  (the public URL answers ${_wait_code}, not 200, after ${_waited_s}s although"
  echo "   both processes answer locally — look at nginx / DNS / TLS; probing anyway)"
fi

echo ""
if [ "$_public_down" -eq 1 ]; then
  echo "Post-deploy smoke checks against ${SMOKE_URL}: SKIPPED (nothing answers there)."
else
  echo "Post-deploy smoke checks against ${SMOKE_URL} ..."
fi

_probe() {
  # $1 = path, $2 = expected status, $3 = method (GET | HEAD)
  _code=$(_http_code "$1" "${3:-GET}")
  if [ "$_code" = "$2" ]; then
    echo "  ✓ ${3:-GET} $1 -> $_code"
    return 0
  fi
  echo "  ✗ ${3:-GET} $1 -> $_code (expected $2)"
  return 1
}

_smoke_failed=0
_robots_ok=1

if [ "$_public_down" -eq 1 ]; then
  _smoke_failed=1
else
  # The app itself. HEAD is checked explicitly because uptime monitors
  # send it by default and these routes 404'd it before v1.40.3.
  _probe /healthz 200 GET  || _smoke_failed=1
  _probe /status  200 GET  || _smoke_failed=1
  _probe /status  200 HEAD || _smoke_failed=1

  # Static files nginx is known to intercept. See the note below.
  _probe /robots.txt  200 GET || _robots_ok=0
  _probe /favicon.ico 200 GET || _robots_ok=0
fi

if [ "$_robots_ok" -eq 0 ]; then
  cat <<'ROBOTS_HINT'

  ---------------------------------------------------------------
  robots.txt and/or favicon.ico are not being served (see the codes above).

  This is an nginx configuration issue, NOT a build problem — both
  files ARE present in apps/web/.output/public, and every other
  static asset serves correctly.

  Cause: Laravel Forge's default vhost template contains

      location = /favicon.ico { access_log off; log_not_found off; }
      location = /robots.txt  { access_log off; log_not_found off; }

  An exact-match `location =` block outranks the proxy_pass to
  Nuxt, and resolves against the vhost `root` (Forge's default
  /home/forge/<site>/public) — which holds neither file for a Nuxt
  app. So nginx answers 404 itself and never forwards the request.

  Fix: edit the site's nginx config (Forge UI, or
  /etc/nginx/sites-available/<site>), DELETE those two location
  blocks, then:

      sudo nginx -t && sudo service nginx reload

  Impact while broken: the entire robots.txt is missing in
  production, so no Disallow rule is being honoured by crawlers.
  /status, /healthz and /publist are still protected by their
  X-Robots-Tag response headers; /api/ has no such backstop.
  ---------------------------------------------------------------

ROBOTS_HINT
  _smoke_failed=1
fi

# ---------------------------------------------------------------------
# veraPDF engine probe (v1.91.0).
#
# veraPDF powers the PDF/UA machine-check layer — the machine-testable
# subset of the Matterhorn Protocol's 31 checkpoints. Since v1.91.0 a PDF
# report DISCLOSES when veraPDF did not run instead of silently hiding
# the panel, so a deploy that lost the binary (env drift, a removed
# install, a broken JAVA) would otherwise be discovered one apologetic
# report at a time. Make it loud here instead.
#
# /status?format=json carries the engine probe (services/status.ts); the
# first request after a restart spawns the veraPDF JVM, hence the longer
# --max-time. Field order inside the object is not guaranteed, so grab
# the whole {...} block and test for "ok":true inside it.
# ---------------------------------------------------------------------
_status_json=""
if [ "$_public_down" -eq 0 ]; then
  _status_json=$(curl -s --max-time 60 "${SMOKE_URL}/status?format=json" 2>/dev/null || true)
fi
_verapdf_block=$(printf '%s' "$_status_json" | grep -o '"verapdf":{[^}]*}' || true)
if [ "$_public_down" -eq 1 ]; then
  : # nothing answers; the block above has said so
elif printf '%s' "$_verapdf_block" | grep -q '"ok":true'; then
  echo "  ✓ engine verapdf -> ${_verapdf_block}"
else
  echo "  ✗ engine verapdf -> ${_verapdf_block:-no verapdf block in /status?format=json}"
  echo "    PDF reports will show 'PDF/UA-1 machine checks (veraPDF): Did not run'"
  echo "    until REMEDIATION_VERAPDF_PATH (in /etc/environment, then pm2 restart --update-env)"
  echo "    points at a working veraPDF install. See /status for the engine panel."
  _smoke_failed=1
fi

# ---------------------------------------------------------------------
# Which version is live (added 2026-11-25).
#
# Everything above says the site ANSWERS; none of it says WHAT answered.
# The version the public site reports (/status?format=json, read above)
# is compared with the one in this checkout's package.json. A mismatch
# means the processes are still serving an older build — a restart that
# did not take, or a second copy of the app answering on the port.
# ---------------------------------------------------------------------
_live_version=$(printf '%s' "$_status_json" | grep -o '"version":"[^"]*"' | head -n 1 | cut -d'"' -f4 || true)
_repo_version=$(grep -m 1 '"version"' package.json 2>/dev/null | cut -d'"' -f4 || true)
if [ "$_public_down" -eq 1 ]; then
  : # nothing answers; the block above has said so
elif [ -n "$_live_version" ] && [ "$_live_version" = "$_repo_version" ]; then
  echo "  ✓ app version -> v${_live_version} (the live site matches this checkout)"
else
  echo "  ✗ app version -> live: ${_live_version:-not reported}, this checkout: ${_repo_version:-unknown}"
  echo "    The site is answering, but not with the version just built. Check"
  echo "    'pm2 list' for a stale or duplicate process, then run ./rebuild.sh again."
  _smoke_failed=1
fi

echo ""
echo "✓ Deployed: the API and the web app both answer their local health checks."
if [ -n "$_live_version" ]; then
  echo "  Version now live: v${_live_version}"
fi
if [ -n "$_predeploy_snapshot" ]; then
  echo "  Database snapshot (taken before the pull): $_predeploy_snapshot"
fi
if [ "$_pm2_save_ok" -eq 1 ]; then
  echo "  $_pm2_save_line"
else
  echo "WARNING: $_pm2_save_line"
  echo "         Run 'pm2 save' by hand (see above)."
fi
if [ "$_smoke_failed" -eq 0 ]; then
  echo "✓ All post-deploy smoke checks passed."
elif [ "$_public_down" -eq 1 ]; then
  case "$_public_why" in
    dns)
      echo "WARNING: this server could not look up ${_public_host}, so the public"
      echo "         checks were skipped. That does not show what visitors see."
      ;;
    tls)
      echo "WARNING: THE SITE'S CERTIFICATE WAS REFUSED. Visitors get a security"
      echo "         warning instead of ${SMOKE_URL}."
      ;;
    *)
      echo "WARNING: THE SITE IS DOWN FOR VISITORS. Nothing answers at"
      echo "         ${SMOKE_URL} (nginx.service: ${_nginx_state})."
      ;;
  esac
  echo "         The app itself is running; see the box above for what to do."
  echo "         (This script still ends with status 0: the DEPLOY succeeded.)"
else
  echo "WARNING: one or more post-deploy smoke checks failed (see above). Both"
  echo "         processes are running and healthy locally, so these are routing"
  echo "         or configuration problems (nginx, DNS, TLS, veraPDF) — but they"
  echo "         are real, and visitors may be affected until they are fixed."
fi
if [ "$_supervision_warn" -ne 0 ]; then
  echo "WARNING: PM2 is not measuring the server processes' memory (see the"
  echo "         supervision check above)."
fi
