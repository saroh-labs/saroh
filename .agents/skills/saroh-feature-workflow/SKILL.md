---
name: saroh-feature-workflow
description: Use when starting any new feature, screen or redesign, from first design to release: research, audit, variants on a Design canvas, final designs, marketing pages and emails, then roles, tests, build, reviews, docs and the ready-to-publish check
---

# Saroh feature workflow

Every new feature, screen or redesign goes through these steps in order. Steps 1 to 9 are design, and nothing is coded until the final designs are picked. Steps 10 to 16 are the build and release.

## 1. Canvas first

- One Claude artifacts Design canvas per feature, with the Saroh design system installed.
- Pages: Overview, Research, Current + audit, Variants, Final designs.
- The Overview board holds the goal, the owner's decisions and the rules.

## 2. Research the references (parallel sessions)

- Libraries, always all six:
    - Animate UI: https://animate-ui.com/docs
    - Affect UI: https://www.affectui.com/components
    - React Bits: https://reactbits.dev
    - OpenUI: https://www.openui.com
    - Board UI: https://www.boardui.com/components
    - Beautiful UI: https://www.beautifului.dev
- Mobbin: real apps for the same job, saved to a Mobbin collection named after the feature.
- Output: a Research board per source, with each reference linked, what we take, what we avoid and its licence.

## 3. What we have today

- Map the current screens, components, data and API for the feature.
- List what exists, what's missing and what is data we have but don't show.

## 4. UX design audit of the current feature

- Run the `ux-design-audit` skill, following AUDIT-PLAYBOOK.md and loading all 14 of its skills, on today's screens, desk and phone.
- Run it again on the chosen variants in step 6, and on the built screens before step 16.
- Findings go on the Current + audit page, scored, each with its fix.

## 5. Design 3 to 4 variants, mobile first

- Each variant is drawn from named references, in Saroh's components and tokens.
- Show the references, never only name them (owner, 18 Dec 2026). Each variant has a references board:
    - the actual screens it draws from, as images: the Mobbin screen, or a screenshot of the library component's page;
    - each image linked to its source;
    - a numbered map saying which section of our design takes what from which reference (for example, "2 · Needs you list ← Jobber iOS: to-do list first");
    - the matching number on the section in the design itself.
- Reference images stay on the private canvas. They're never committed to the repo or used on a public page.
- Phone first (390 wide), then desk (1440). Light first, dark for app screens.
- Mark a variant's working controls interactive where it helps to click through.

## 5b. Emails and messages for the feature

- Design every email the feature sends, both to the merchant and to their customers, on the same canvas:
    - subject line and preheader;
    - phone and desk layout;
    - dark-mode safe;
    - business-branded emails follow the branded-emails design on the design canvas;
    - Saroh-branded emails use Saroh's look.
- Also the WhatsApp and SMS templates (within Meta's and DLT's rules), in-app notices and toasts.
- Each edition's version where it differs: ₹/GST and Indian dates on saroh.in, $/tax on saroh.tech.
- The emails go into the interaction audit and the Final designs page like any screen.

## 6. Interaction audit of every variant

- Checklist on each board:
    - every interaction: tap, hover, focus, pressed and disabled states;
    - loading, empty, partial, failed and no-access states;
    - filters and sorting where a list needs them;
    - tables, with their phone layout;
    - charts where numbers over time or across groups read better;
    - confirm, Undo and error copy;
    - 44 px touch targets and keyboard order.
- Gaps are fixed on the board before the review.

## 7. Iterate with the owner

- The owner comments on the canvas, and each round updates the variants in place.
- Repeat until the owner picks one variant per screen.

## 8. Final designs page

- Copy every selected variant into the Final designs page: phone, desk and dark side by side, with its states.
- Record the decision (date, which variant, why) on the Overview board and in DECISIONS.md.

## 9. Marketing pages (new and improved features)

- On the same canvas, design the feature's marketing pages for saroh.in and saroh.tech: a feature page, its /for/ lines, Help and docs entry points.
- An improved feature gets this step too (owner, 20 Dec 2026). When the work changes what a merchant can do or see, redesign the landing pages that sell it (the feature page and the /for/ page of each trade it serves, for example /for/gyms), even where a page already exists. Show the improved screens directly, so a visitor sees the app doing their job and is asked to start using it.
- Every landing page is built from fresh in-app screens of the improved feature, never the old shots.
- Content matches across both editions; edition-specific only where it truly differs (₹/GST vs $/tax, Razorpay vs Stripe, India-only features).
- Pages wait behind their release switch and go live with the app, from the admin console's publish controls.
- Growth-focused copy in Saroh's calm voice:
    - every page leads with the merchant's problem and the outcome;
    - every page has one clear next step (Start free, book a demo, try the tool) to generate leads and sales;
    - only real proof, never invented numbers or quotes.
    - Skills: copywriting, page-cro, form-cro / signup-flow-cro, marketing-psychology, copy-editing.
- Content marketing plan for the launch:
    - SEO and AI-search pages: seo-audit, ai-seo, programmatic-seo for /for/ and use-case pages;
    - guides and blog posts: content-strategy;
    - social and short videos: social-content;
    - an email to existing merchants: email-sequence;
    - the changelog entry and a launch plan: launch-strategy.
- Each piece gets a goal (leads, sign-ups, upgrades) and the PostHog or ad event that measures it.

## 10. Build plan from the final designs

- The plan is written from the Final designs page, one unit per screen or shared piece.
- Reuse first: search @saroh/ui, ui-sdk and the app for each component; extend before creating a new one; a new one goes into @saroh/ui so every screen gains it.
- Every state on the final boards gets built: loading, empty, partial, failed, no access, hover, focus, disabled, filters, charts, tables, phone layout.

## 11. Roles and access, decided up front

- For each screen and action: what Owner, Admin, Staff, Reviewer and a signed-out visitor see and can do; module and plan switches; edition differences.
- API checks on every write; the UI hides or disables, never trusts.

## 12. Tests first

- Before the code: unit tests for logic, API integration specs per role (allowed and refused), browser specs desk + phone for each screen, each with its `// @covers` line.
- Tests are sized to the batch so CI stays within its limits.

## 13. Write the code

- Follow docs/patterns and the AGENTS.md triggers for every area touched; `pnpm prepush` at the end of each unit.

## 14. Review, fix, review again

- Code review (house review skills) and security review on the diff, plus a check that the written guidelines were actually followed (patterns, copy rules, design tokens, accessibility).
- Fix every finding, then run the security review again before the PR into development.
- The second review also covers Help articles, docs and the API reference.

## 15. Docs, Help and guides

- Help articles and guides for the feature (with fresh in-app shots), the docs and API reference for new endpoints and MCP tools, DECISIONS.md and the changelog.

## 16. Ready to publish?

- A final checklist:
    - CI green;
    - the screenshots run clean;
    - every role tested;
    - both editions checked;
    - marketing pages ready behind their switch;
    - Help and docs live on dev;
    - the security review closed;
    - the owner's look at dev, desk and phone.
- Then the release PR into main, and the owner merges.
- Every UI change is screenshotted desk and phone against its final design before it's called done.

## Also, for every feature

- **Check against decisions:** re-read the brief and the DECISIONS.md entries before step 5 and again before step 16, and say where the work follows or departs from them.
- **AI and MCP from day one:** every action the feature adds gets its Ask AI and MCP tool and card (today's goal), or a stated reason it stays app-only.
- **Plans and limits:** whether the feature is in Free, Grow, Pro or Max, any limit row in Admin › Plans, its module switch, and its release switch.
- **Data:**
    - migrations and backfills;
    - demo and showcase businesses seeded with the feature for shots and demos;
    - a rollback plan.
- **Notifications:** the emails, WhatsApp and in-app notices the feature sends, designed on the canvas too.
- **Tracking and errors:** PostHog events for the feature's key steps, and error tracking for its new failure paths.
- **Hindi and phone performance:** Hindi strings where the UI has them; a quick phone speed and accessibility check (Lighthouse) before release.
- **Marketing screenshots:** new shot keys for the feature added to the screenshots run.
- **After release:** watch errors and usage for a day, and put the changelog entry live.
