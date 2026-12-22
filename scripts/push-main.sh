#!/usr/bin/env bash
# Put the current commit on main, once CI has passed on it.
#
#   pnpm push-main
#
# `main` refuses a commit whose "CI passed" check is not green (ruleset
# "require-ci-on-main", 2026-12-22). This pushes the commit to the branch
# ci/next, waits for CI there, and only then pushes the same commit to main.
# It never forces, never pushes a tag, and does not deploy.
set -euo pipefail

sha="$(git rev-parse HEAD)"
git fetch --quiet origin main
if [ "$sha" = "$(git rev-parse origin/main)" ]; then
  echo "push-main: main is already at $(git rev-parse --short HEAD)."
  exit 0
fi
if ! git merge-base --is-ancestor origin/main HEAD; then
  echo "push-main: origin/main has commits this one does not. Pull first; nothing was pushed." >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "push-main: note — uncommitted changes are not included."
fi

# ci/next is a scratch branch that only this script writes, so it may be left
# over from a commit that was amended since. Deleting it first avoids a force.
if git ls-remote --exit-code --heads origin ci/next >/dev/null; then
  git push --quiet origin :refs/heads/ci/next
fi
git push --quiet origin "$sha:refs/heads/ci/next"

run=""
for _ in $(seq 30); do
  run="$(gh run list --workflow CI --branch ci/next --commit "$sha" --limit 1 --json databaseId --jq '.[0].databaseId // empty')"
  [ -n "$run" ] && break
  sleep 2
done
if [ -z "$run" ]; then
  echo "push-main: CI did not start on ci/next. main is unchanged." >&2
  exit 1
fi
echo "push-main: waiting for CI, about 10 minutes: $(gh run view "$run" --json url --jq .url)"
if ! gh run watch "$run" --exit-status --interval 20 >/dev/null; then
  echo "push-main: CI did not pass. main is unchanged. See: gh run view $run --log-failed" >&2
  exit 1
fi

git push origin "$sha:refs/heads/main"
git push --quiet origin :refs/heads/ci/next
echo "push-main: main is now at $(git rev-parse --short "$sha")."
