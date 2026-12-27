# Releasing a feature: AI apps, Share, Ask AI, the API

> **Read when:** turning on AI apps, Share and posts, Ask AI or the API
> and webhooks in production, writing the release commit for one, or
> submitting Saroh to an AI app's directory. Plan:
> `docs/plans/2026-11-13-002-feat-release-visibility-plan.md` (U15).
> Background: `DEPLOY_ROLLBACK_INCIDENT.md`, `MODULE_ROLLOUT.md`,
> `docs/patterns/devops-environments-and-flags.md`.

Every public piece of a feature (its feature page, Integrations entries,
help articles, changelog entry, pricing rows, trade-page lines and the
nav, sitemap and llms lines) reads one saroh.in switch,
`NEXT_PUBLIC_<FEATURE>`, and is built only while it is on. So a release is
one switch and one deploy, after one release commit.

This page names no price, plan limit, date, host or private note: the
repository is public. Values live in the admin console, on the host and in
the operator's notes.

| Feature          | saroh.in switch          | Release check key | App and API switches                                                                      |
| ---------------- | ------------------------ | ----------------- | ----------------------------------------------------------------------------------------- |
| AI apps          | `NEXT_PUBLIC_AI_APPS`    | `ai-apps`         | `API_MCP` flag; `NEXT_PUBLIC_API_AREA` (app)                                              |
| Share and posts  | `NEXT_PUBLIC_SOCIAL`     | `social`          | `SHARE_POSTS` (API env); `NEXT_PUBLIC_SHARE_POSTS` (app)                                  |
| Ask AI           | `NEXT_PUBLIC_ASK_AI`     | `ask-ai`          | Ask AI's own switches (plan 2026-11-13-001)                                               |
| API and webhooks | `NEXT_PUBLIC_DEVELOPERS` | `developers`      | `API_SECRET`, `API_STOREFRONT`, `API_WEBHOOKS` flags; `NEXT_PUBLIC_API_AREA`              |
| Docs site        | `NEXT_PUBLIC_DOCS`       | `docs`            | none: says docs.saroh.in answers                                                          |
| Templates        | `NEXT_PUBLIC_TEMPLATES`  | `templates`       | `SITE_TEMPLATE_CHOICE` flag (DEC-135, DEC-216)                                            |
| Gyms page        | `NEXT_PUBLIC_GYMS_PAGE`  | `gyms-page`       | Check-in, class reminders and batches live first; on saroh.in and saroh.tech              |
| Google Calendar  | none yet                 | none yet          | `GOOGLE_CALENDAR` flag (#1047, #1048), then `GOOGLE_CALENDAR_PUSH` for instant busy times |

## The release check

```bash
pnpm check:feature-release                        # production's switches (runs in prepush and CI)
node scripts/check-feature-release.mjs --feature ai-apps   # as if ai-apps were on
node scripts/check-feature-release.mjs --env dev           # the dev environment's switches
```

It reads repo files only, never the network. For each switch on it fails
when:

- a page, help article or changelog entry gated on it is missing, or the
  changelog entry is still in `WAITING_ENTRIES`;
- a feature-page shot or a help step's shot is a placeholder (not in
  `apps/saroh.in/content/shots.captured.ts`; a drawn chat or panel needs
  none);
- `docs/architecture/MARKETING_CLAIMS.md` §17 has no rows for it, or one
  row is **Not backed**;
- the app's `HELP_ARTICLES` still has an entry that `waitsFor` it;
- `developers` is on while `docs` is off;
- `README.md` has no section for it yet (AI apps, Ask AI, Share, Developers).

Whatever is on, it also fails when a changelog entry, help article or
Resources page behind an off switch carries a future `publishOn` (legal
pages publish by date and are exempt), when an offered AI app
(`liveOnDev: true`) has no help anchor, or when saroh.in's and the app's
lists disagree on which apps are offered.

**Run `--feature <key>` before the release commit, and again on it.** It
must pass before step 2 below.

## 1. Before: the release commit

One commit on the batch branch, for one feature, after the owner's go:

1. **Changelog.** Move the feature's entry from `WAITING_ENTRIES` to
   `CHANGELOG_ENTRIES` in `apps/saroh.in/content/changelog.ts`, with
   `publishOn` set to the release day and its `waitsFor` kept. No earlier
   commit carries that day.
2. **The app's help links.** Drop `waitsFor` from that feature's entries in
   `HELP_ARTICLES` (`apps/app.saroh.in/lib/help/links.ts`), so the command
   menu links them.
3. **Shots.** Every production release retakes all marketing shots for both
   editions (`devops-tooling-and-deploy.md` → "Marketing screenshots are taken
   fresh for every production release"): the `Marketing shots` workflow
   (`.github/workflows/marketing-shots.yml`) runs on the release PR, or start
   it by hand. Download its `marketing-shots` artifact, unzip it at the repo
   root and commit the images on the release batch; the run's summary lists
   each key's age, and `pnpm check:shots` must pass on that commit. A key it
   names as not retaken is taken by hand. A feature release adds its new keys
   to both lists (`shots.config.ts` and `shots.global.ts`, with India's crop),
   or to saroh.tech's `PENDING_SHOTS` with a reason. Read each shot
   against its page's claims (DEV_LEARNINGS, 4 Nov):
    - feature pages: `AI_APPS_SHOTS` (consent, AI activity) and
      `SHARE_SHOTS` (Share sheet, button, card styles, phone, Create post);
      Ask AI's five wait for its screens;
    - help: the 26 pending `help-*` keys (connect Claude, connect ChatGPT,
      other AI apps, Ask AI, share a post, API keys and webhooks) have no
      capture specs yet. Each needs a `HELP_SHOTS` entry, with a `mark`
      where its step names a control.
4. **AI apps offered.** After each app's dev sign-in walk, set its
   `liveOnDev: true` in both `apps/saroh.in/content/integrations.ts` and
   `apps/app.saroh.in/lib/ai-connections/mcp-address.ts` (`AI_APPS`), and
   correct its menu path (`CONNECT_IN`, its page and help) to what the walk
   saw. An app not walked stays off.
5. **Claims.** Re-read the feature's §17 rows against what ships; a row
   that is Not backed is fixed in the code or dropped from the words.
6. **Legal.** For AI apps and Ask AI, the owner-approved clauses (plan
   U12) go in with the same commit, `publishOn` moved to the release day.
7. **README.** Add the feature's section to `README.md` in the same
   commit: "From your AI assistant" (with the MCP address), "Ask AI",
   "Share and posts", or "Build on Saroh" (API keys, webhooks, a link to
   the docs). The README is public the day it merges, so it never names a
   feature before its switch is on. At the Global launch, the headline and
   the opening paragraph name both editions, saroh.in and saroh.tech.
8. **saroh.tech**, when the feature goes live there too: its switch in
   `apps/saroh.tech/wrangler.jsonc` production vars, a help article and a
   changelog entry in `apps/saroh.tech/content/` each tagged
   `feature: "<key>"`; the check holds it (`checkTech`).
9. Run `pnpm prepush`, then the check with `--feature <key>`.

## 2. Release, per feature (owner)

1. **API.** Turn the feature's API flag on in the production admin
   console (table above), or the API env for Share.
2. **The app.** Its switch on in `apps/app.saroh.in/wrangler.jsonc`
   production vars, if not already.
3. **saroh.in.** Add `"NEXT_PUBLIC_<FEATURE>": "on"` to `env.production.vars`
   in `apps/saroh.in/wrangler.jsonc` (the comment there lists each). Merge
   to main with the release.
4. **Deploy.** The owner runs `deploy-frontends` with app `web`,
   environment `production` (and `application` when the app's switch
   changed). Nothing deploys on a schedule.
5. **The catalogue.** `pnpm check:catalogue-live` passes: every switch
   that sells something (Ask AI, the API) is shown on each edition's
   published pricing page with at least one plan including it. A feature
   can be switched on with every plan locked; only this sees it.
6. **Production check.** The feature page, its help articles, its
   Integrations entries, the changelog entry, the home grid and nav count,
   the pricing row and the /for/ pages' new lines show; with the switch off
   they did not. Sign in from each offered AI app once against production,
   and on a paid business make one API key and send one webhook test.
7. **Day 1.** The email to businesses, the social posts and the demo film.

Roll back by removing the switch from production vars and redeploying
`web`; the API flag goes off in the admin console.

### Check-in, batches and visits: one-time commands

The release that adds the `Visit` table is not finished until both commands
below have run on each environment. Without the first, everyone marked Came
before the release shows no visits and no last visit. Run them after the
migrations, in a one-off container from the API's image, never in the serving
API (`SHOWCASE_BUSINESSES.md` → "in a one-off container": snapshot, host
check, temp env file). Dry run, read the counts, `--apply`, then a dry run
that must say nothing is left:

```bash
node apps/api.saroh.in/dist/cli/visits.cli.js            # dry run
node apps/api.saroh.in/dist/cli/visits.cli.js --apply
node apps/api.saroh.in/dist/cli/customer-links.cli.js    # dry run
node apps/api.saroh.in/dist/cli/customer-links.cli.js --apply
```

`packages/database/src/backfill/class-access.cli.ts` is **not** part of this:
it waits for the owner's go (DEC-315) and writes unless `--dry-run` is given.

The API and its migrations go live before the web apps: an older API refuses
the customer page's switch for offers.

### Token billing's switch day (billing map U14)

Three switches on the same day, never one without the others, because the
pricing page and the legal pages must not claim what the old billing path
can't honour:

1. admin.saroh.in › Flags: `SAROH_BILLING_TOKENS` on.
2. admin.saroh.in › Flags: `SAROH_BILLING_TOKEN_CHARGES` on.
3. saroh.in: `"NEXT_PUBLIC_CLAIM_TOKEN_BILLING": "on"` in
   `env.production.vars` of `apps/saroh.in/wrangler.jsonc`, with the new
   pricing page's switch (#1505), and in the same release commit the legal
   pages' token-billing "Last updated" day (`TOKEN_BILLING_TERMS_DAY`,
   `apps/saroh.in/content/resources.ts`) moved to the switch day; then
   `deploy-frontends` with app `web`, environment `production`.

Rolling back turns all three off together.

The launch offer rides on step 1: `GET /public/pricing` serves
`catalog.offer` only while `SAROH_BILLING_TOKENS` is on for everyone and
its last sign-up day (IST) hasn't passed, because the old path charges
list price (review #1, #7). saroh.in and saroh.tech read the catalogue
when they are built, so:

- the `web` deploy in step 3 is what puts the offer on saroh.in; deploy
  `tech` the same day if saroh.tech's catalogue has one;
- **the day after the offer's last sign-up day**, deploy `web` and `tech`
  to production again, or both keep showing an offer checkout no longer
  gives. The app's plan pages read the API and drop it on their own.

## 3. The docs site and /developers

1. Deploy docs.saroh.in: `deploy-frontends` with app `docs`, environment
   `production`. The docs deploy wiring reaches main with the release PR.
2. Once docs.saroh.in answers, add `"NEXT_PUBLIC_DOCS": "on"` and deploy
   `web`. Docs links on saroh.in render only from then.
3. Only then `"NEXT_PUBLIC_DEVELOPERS": "on"`: the check refuses
   `developers` while `docs` is off.

docs.saroh.tech (`docs-global`) goes up at the Global launch step
(`GLOBAL_LAUNCH.md`).

### Messages in the API docs

The docs have no switches, so until Messages is on in production they leave it
out (25 Dec 2026). When it is released: bring back
`apps/docs.saroh.in/content/api/messages.mdx` (from the commit before this
line was added), its line in `_meta.js` and the `message.received` and
`message.status_changed` rows in `webhooks.mdx`; drop `NOT_RELEASED` in
`packages/api-contract/scripts/openapi.ts` and run `pnpm openapi`.

## 4. The pricing catalogue (owner, admin)

The repo holds only words; the lines, allowances and compare group are
catalogue data, entered in admin and published there:

- card lines: "Use Saroh from your AI assistant" and "Share and posts" on
  every plan; "Ask AI" on paying plans; "API keys and webhooks" on paid
  plans;
- the "AI and connections" compare group;
- usage module ids `ask-ai-questions` and `api-requests` (the pricing
  page's rows, dropped while their switch is off), and the module id
  `ask-ai` for Ask AI's line.

Admin can be filled in before release: a row for a switched-off feature is
not shown.

## 5. AI app directories

**Claude first, at the AI apps release.** Submit once all of these are
true:

- Privacy and Terms with the AI apps clauses are published (plan U12);
- the Claude setup page (`/integrations/claude`) is live;
- a public support address is on the listing;
- production sign-in has been tested from Claude and ChatGPT;
- the "Saroh Review" business exists, with a reviewer login that signs in
  by password.

**ChatGPT after Claude's listing**, once the OpenAI organisation is
verified. Gemini app, Gemini Enterprise and Microsoft 365 Copilot are later
work: they need pre-issued client IDs and a client secret at registration.

## Open gaps (block a release until closed)

- **AI activity kept 90 days.** The pages, help and the legal draft say AI
  activity is kept for 90 days, but nothing deletes `McpActivity` rows: the
  daily sweep only ends connections idle for 90 days. Claims row AA8 is Not
  backed, so the check refuses `ai-apps`. Fix: a pruning job, or drop the
  words.
- **The "Add a connector" step needs a drawn panel.** `ai-connect` on the
  AI apps page is another company's form and can't be captured: draw it as
  a panel (as help's drawn panels do), so the step needs no shot.
- **Ask AI** released 6 Dec 2026 (§17.2 read against the built code).
