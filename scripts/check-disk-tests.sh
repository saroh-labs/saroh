#!/usr/bin/env bash
# Runs every vitest spec that scans the source tree from disk. `vitest
# --changed` follows imports, so it never picks these for the file that
# breaks them: a server module calling a client one passed the quick gate
# (27 Dec 2026). A spec is found by its own `readdirSync` or `globSync`.
set -uo pipefail
cd "$(dirname "$0")/.."

specs=$(git grep -lE --untracked 'readdirSync|globSync' -- \
    'packages/*.test.ts' 'packages/*.test.tsx' 'apps/*.test.ts' 'apps/*.test.tsx')
[ -n "$specs" ] || { echo "No disk-scanning specs found: the search is broken."; exit 1; }

failed=0
log=$(mktemp "${TMPDIR:-/tmp}/disk-tests.XXXXXX")
trap 'rm -f "$log"' EXIT
for dir in $(echo "$specs" | cut -d/ -f1,2 | sort -u); do
    files=$(echo "$specs" | command grep "^$dir/" | sed "s|^$dir/||")
    echo "== $dir"
    # Paths such as app/[domain]/x.test.ts go in quoted, one per line.
    (cd "$dir" && echo "$files" | tr '\n' '\0' |
        SKIP_ENV_VALIDATION=1 xargs -0 pnpm exec vitest run --maxWorkers=4) 2>&1 | tee -a "$log"
    [ "${PIPESTATUS[0]}" = 0 ] || failed=1
done
# The quick gate shows only a failed step's last lines: name the failures there.
[ $failed = 0 ] || { echo "== Failed:"; grep -aE 'FAIL |Error: Test timed out|AssertionError' "$log" | sort -u | tail -30; }
exit $failed
