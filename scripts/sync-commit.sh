#!/usr/bin/env bash
# The sheet sync's last step (.github/workflows/sync-sheet.yml), kept apart from the workflow so
# tests/sync-commit.test.ts can run it against a throwaway repository (red-team RT-274, RT-081,
# 2026-12-11).
#
# - The snapshot changed: commit it (each snapshot commit marks a real edit — src/data/rules-date.ts),
#   push it to main and start the deploy. If the push is refused because main moved since this run
#   checked it out (someone pushed meanwhile, or another sync run did), start a fresh sync on main's
#   tip instead and end green: that run re-reads the sheet and re-tests against the new code, and
#   finds nothing to commit if the other run already saved this edit. A Re-run would not do: it
#   checks out the same stale commit and is refused again. A push refused while main did NOT move
#   fails red, so this can never start itself in a loop (RT-274).
# - The snapshot did not change: start the deploy anyway if the deployed copy is not this snapshot,
#   so a deploy that failed after an earlier run's commit is tried again (RT-081).
#
# Environment: GITHUB_SHA — the commit this run checked out (set by Actions). GH — the gh command
# (default gh; the tests put a stub first on PATH). META_CHECK — the command comparing the deployed
# copy (default: node scripts/deployed-meta-check.ts; exit 0 same, 1 different, 2 unreadable).
set -euo pipefail
GH="${GH:-gh}"
META_CHECK="${META_CHECK:-node scripts/deployed-meta-check.ts}"

if git diff --quiet -- data/snapshot.json; then
  echo "Snapshot unchanged — nothing to commit."
  set +e
  $META_CHECK
  rc=$?
  set -e
  if [ "$rc" -eq 1 ]; then
    echo "The deployed copy is not this snapshot — starting the deploy again."
    # A push made with GITHUB_TOKEN never triggers the deploy workflow's `on: push` (GitHub's
    # guard against workflow loops); workflow_dispatch is the documented exception.
    $GH workflow run deploy.yml --ref main
  elif [ "$rc" -ne 0 ]; then
    echo "Could not tell whether the deployed copy is this snapshot — not redeploying; the next run asks again."
  fi
  exit 0
fi

git config user.name "sheet-sync bot"
git config user.email "actions@users.noreply.github.com"
git add data/snapshot.json
git commit -m "Rules-sheet snapshot: the sheet's content changed ($(date -u +%F))"
if ! git push origin HEAD:main; then
  if [ "$(git ls-remote origin refs/heads/main | cut -f1)" != "${GITHUB_SHA:-}" ]; then
    echo "main moved during this run — starting a fresh sync on its tip (a Re-run would check out the same stale commit)."
    $GH workflow run sync-sheet.yml --ref main
    exit 0
  fi
  echo "The push was refused and main did not move — failing so the owner is told."
  exit 1
fi
$GH workflow run deploy.yml --ref main
