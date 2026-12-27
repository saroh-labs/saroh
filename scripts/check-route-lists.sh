#!/usr/bin/env bash
# The API's unit specs that read its source from disk (the lists every public
# route must be on, no sleeps in database specs, …). jest's `--changedSince`
# follows imports, so it never picks them for the file that breaks them. They
# take a few seconds together, so the quick gate runs them all every time.
set -euo pipefail
cd "$(dirname "$0")/../apps/api.saroh.in"
{
    printf '%s\n' src/common/merchant-api.spec.ts \
        src/common/public-limit-keys.spec.ts \
        src/modules/organizations/demo-routes.spec.ts
    grep -rlE 'readdirSync|globSync' src --include='*.spec.ts' |
        grep -vE '\.(db|testmode)\.spec\.ts$'
} | sort -u | SKIP_ENV_VALIDATION=1 xargs pnpm exec jest --maxWorkers=4
