#!/usr/bin/env bash
# Nightly SQLite backup — cron/Forge-Scheduler entry point.
#
#   Forge Scheduler command (exactly this, no redirect — Forge captures the
#   job's output itself, and the /status page + last-backup.json carry the
#   durable record):
#
#     /home/forge/audit.icjia.app/file-accessibility-audit/scripts/backup-db.sh
#
#   Frequency: nightly. Runs as the `forge` user.
#
# The real work is apps/api/scripts/backup-db.mjs (SQLite online backup —
# WAL-safe, integrity-checked, self-rotating; see its header and
# apps/api/src/__tests__/backup.test.ts). This wrapper exists because cron's
# PATH is minimal: it resolves the repo from its own location (never cwd),
# finds node explicitly, and pins the working directory to apps/api so a
# relative DB_PATH resolves exactly as it does under PM2.
#
# Environment (optional):
#   BACKUP_DIR         destination directory. Default: a `backups/` directory
#                      BESIDE the repository checkout (on the server:
#                      /home/forge/audit.icjia.app/backups) — easy to find in
#                      the site folder, but outside the git working tree so a
#                      `git clean -xdf` cannot delete the backups together
#                      with the database, and outside any web root.
#                      services/status.ts derives the same default for the
#                      /status backup row; change one, change both.
#   BACKUP_KEEP_COUNT  how many snapshots to retain (default: 5 — the newest
#                      five are kept, older ones deleted; disk use stays
#                      bounded, and the DO droplet's own backups cover
#                      anything older)
#   DB_PATH            source DB override (same semantics as the API)
#   BACKUP_SET_ASIDE_MAX_AGE_DAYS
#                      age limit, in days, for the OTHER copies of the
#                      database (default: 5 — see "Other copies" below)
#
# Besides the database snapshot, one copy of the report-seal key is kept in
# the same directory (see the note above that step, below).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(dirname "$SCRIPT_DIR")"
API_DIR="$REPO_DIR/apps/api"
DEST="${BACKUP_DIR:-$(dirname "$REPO_DIR")/backups}"
KEEP="${BACKUP_KEEP_COUNT:-5}"

NODE_BIN="$(command -v node || true)"
if [ -z "$NODE_BIN" ]; then
  for candidate in /usr/local/bin/node /usr/bin/node "$HOME/.nvm/current/bin/node"; do
    if [ -x "$candidate" ]; then
      NODE_BIN="$candidate"
      break
    fi
  done
fi
if [ -z "$NODE_BIN" ]; then
  echo "backup-db.sh: node not found on PATH or in standard locations" >&2
  exit 1
fi

cd "$API_DIR"
echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] backup-db: starting (dest=$DEST keep=$KEEP snapshots)"
"$NODE_BIN" "$API_DIR/scripts/backup-db.mjs" --dest "$DEST" --keep "$KEEP"

# The report-seal key (2026-11-24). apps/api/src/services/reportSeal.ts keeps
# a 32-byte secret in `report-seal.key` beside the database; every audit
# result is sealed with it, and POST /api/reports refuses a result whose seal
# does not verify. The snapshot above is the database and nothing else, so a
# restore onto a new disk came back without the key: the API then made a new
# one, and every result issued before that (an audit still open in someone's
# browser) could no longer be saved — "run the audit again". Reports already
# saved are not affected; the seal is checked only when a report is saved.
#
# One copy is kept beside the snapshots, mode 0600, replaced on each run (the
# key does not change, so it is not rotated). It is a server-only secret and
# is NOT part of a snapshot file. Nothing is copied when the deployment
# supplies REPORT_SEAL_SECRET instead of a key file. A failed copy is a
# warning, never a failed backup: the database snapshot above already
# succeeded and must be reported as such.
#
# Every line printed here starts with "[" — rebuild.sh reads this script's
# output for the JSON line the core prints, which starts with "{".
case "${DB_PATH:-}" in
  "") DATA_DIR="$API_DIR/data" ;;
  /*) DATA_DIR="$(dirname "$DB_PATH")" ;;
  *) DATA_DIR="$(dirname "$API_DIR/$DB_PATH")" ;;
esac
SEAL_KEY="$DATA_DIR/report-seal.key"
if [ -f "$SEAL_KEY" ]; then
  if (umask 077 && cp "$SEAL_KEY" "$DEST/report-seal.key.tmp" && chmod 600 "$DEST/report-seal.key.tmp" && mv -f "$DEST/report-seal.key.tmp" "$DEST/report-seal.key"); then
    echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] backup-db: report-seal key copied beside the snapshots (mode 0600)"
  else
    rm -f "$DEST/report-seal.key.tmp" 2>/dev/null || true
    echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] backup-db: WARNING — could not copy the report-seal key to $DEST" >&2
  fi
fi
# ---------------------------------------------------------------------
# Other copies of the database get an AGE limit (data-retention review,
# 2026-11-30).
#
# Three things besides the nightly snapshots are whole copies of the
# database, and none of them had any limit in time:
#   - backups/pre-deploy/        rebuild.sh's snapshot before each restart.
#                                Rotated by COUNT (newest 3), so with no
#                                further deploy the same three stayed for ever;
#   - <db>.pre-restore-<stamp>*  what restore-db.sh sets aside;
#   - <db>.bak-<stamp>           what clear-fleet-data.sh makes first.
# A row the retention sweep deleted from the live database lived on in those
# copies, outside every period the data-retention policy publishes. The
# nightly run now deletes any of them older than
# BACKUP_SET_ASIDE_MAX_AGE_DAYS (default 5 — the same reach the 5 nightly
# snapshots have), so "about 5 more days, then gone everywhere" is true of
# every copy. Only files of those exact shapes are touched.
#
# Skipped when this script is being run BY rebuild.sh to write a pre-deploy
# snapshot (its destination is the pre-deploy directory itself).
# ---------------------------------------------------------------------
MAX_AGE_DAYS="${BACKUP_SET_ASIDE_MAX_AGE_DAYS:-5}"
case "$MAX_AGE_DAYS" in
  ''|*[!0-9]*) MAX_AGE_DAYS=5 ;;
esac
if [ "$(basename "$DEST")" != "pre-deploy" ] && [ "$MAX_AGE_DAYS" -gt 0 ]; then
  MAX_AGE_MIN=$((MAX_AGE_DAYS * 1440))
  pruned=0
  prune_old() { # prune_old <directory> <find name tests...>
    local dir="$1"
    shift
    [ -d "$dir" ] || return 0
    while IFS= read -r -d '' old; do
      if rm -f -- "$old"; then
        pruned=$((pruned + 1))
        echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] backup-db: deleted a database copy older than ${MAX_AGE_DAYS} days: $old"
      fi
    done < <(find "$dir" -maxdepth 1 -type f \( "$@" \) -mmin "+$MAX_AGE_MIN" -print0 2>/dev/null)
  }
  prune_old "$DEST/pre-deploy" -name 'audit-*.db.gz'
  DB_NAME="$(basename "${DB_PATH:-audit.db}")"
  prune_old "$DATA_DIR" -name "$DB_NAME.pre-restore-*" -o -name "$DB_NAME.bak-*"
  echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] backup-db: other database copies older than ${MAX_AGE_DAYS} days deleted: $pruned"
fi

echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] backup-db: done"
