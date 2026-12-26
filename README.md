# Saroh: small business software for salons, gyms, clinics and shops

**Your website, online bookings, orders and invoices in one place. Use it
hosted, or run your own copy.**

[Start free in India](https://www.saroh.in) ·
[Start free anywhere else](https://saroh.tech) ·
[Watch the tour](#watch-it) ·
[Run it yourself](setup-instructions.md#running-your-own-copy) ·
[API docs](https://docs.saroh.in/api)

Made for [salons](https://www.saroh.in/for/salons),
[gyms](https://www.saroh.in/for/gyms),
[yoga studios](https://www.saroh.in/for/yoga-studios),
[clinics](https://www.saroh.in/for/clinics),
[shops](https://www.saroh.in/for/shops) and
[home bakers](https://www.saroh.in/for/home-bakers): one login instead of four
tools. Outside India, see
[who it is for on saroh.tech](https://saroh.tech/solutions). Customers' payments
go to the business's own account, and Claude or ChatGPT can work in it through
[Saroh's MCP server](#from-your-ai-assistant).

| The owner's Home                                                                                                                        | The website customers book on                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| ![Home at Rye & Co. (demo bakery): what needs doing today, from late orders to unpaid bills](apps/saroh.in/public/shots/v2/s-home.webp) | ![The site of Pulse Fitness (demo gym): what's on today and Book a free trial](apps/saroh.in/public/shots/v2/g-site.webp) |

> **Where it stands:** live in production and built in the open, full-time.
> Saroh is **source-available**: you can use, modify and self-host it, including
> to run your own business ([licence](#licence)). Running your own copy works
> but has no step-by-step guide yet
> ([what it takes](setup-instructions.md#running-your-own-copy)).

**सारोह** (_saaroh_): _sa_, "with", and _aaroh_, "rising". Let's rise together.

**Jump to:** [two editions](#two-editions) ·
[watch the tour](#watch-it) · [what it does](#what-it-does) ·
[run it on your machine](#try-it) · [how it is built](#how-it-is-built) ·
[licence](#licence)

If Saroh is useful to you, starring the repository helps other small
businesses and developers find it.

Follow along: [Instagram](https://www.instagram.com/sarohlabs) ·
[X](https://x.com/sarohlabs) ·
[YouTube](https://www.youtube.com/@SarohLabs) ·
[LinkedIn](https://www.linkedin.com/company/saroh)

## Two editions

One codebase and one API run two editions. A business picks the one for where
it is, and its prices, money and tax follow that edition.

|                      | India                                                                      | Global                                                                             |
| -------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Start at             | [saroh.in](https://www.saroh.in)                                           | [saroh.tech](https://saroh.tech)                                                   |
| Money                | Rupees                                                                     | The business's own currency: nine of them, from US dollars to rand                 |
| Tax on invoices      | GST invoices, or bills of supply outside GST                               | The business adds its own tax line and number, like VAT 20%                        |
| Customers pay online | Through the business's own Razorpay or Cashfree                            | Through the business's own Stripe account                                          |
| Saroh's own plans    | Free, Grow, Pro and Max, in rupees                                         | Free, Grow, Pro and Max, in dollars                                                |
| Sign in              | Email, Google, or an Indian mobile number                                  | Email or Google                                                                    |
| API and AI apps      | `api.saroh.in`, `mcp.saroh.in`, [docs.saroh.in](https://docs.saroh.in/api) | `api.saroh.tech`, `mcp.saroh.tech`, [docs.saroh.tech](https://docs.saroh.tech/api) |

Everything else in [what it does](#what-it-does) is the same in both, except
where a section says it is one edition's.

## Watch it

https://github.com/user-attachments/assets/196ad18e-6507-4cb5-bdb8-8848e5ef4d00

**A four-minute tour** of the workspace, with
voice-over: a shop's products and orders, a gym's members, memberships and
invoices, a yoga studio's courses and class packs, a team and its roles, and
the same person seeing less as a member of staff. Filmed from the running
product against the showcase seed, so every screen is real. The film is in the
repository too, at
[`docs/demos/tour/saroh-tour.mp4`](docs/demos/tour/saroh-tour.mp4).

**A two-minute look at one product**, a boutique's dress: its page as the team
sees it and as a customer sees it, a quick edit in a sheet and its Undo, the
stock for each size, a new cover photo, and a reply to a review. At
[`docs/demos/tour/saroh-products.mp4`](docs/demos/tour/saroh-products.mp4).

## What it does

Nine parts in one workspace: Dashboard, Products, Orders, Customers, Bookings,
Subscriptions, Billing, Website and Insights. A business turns on the parts it needs; each is a module it can switch on or
off. One login can hold several businesses, and the workspace changes shape
with the one you are in.

### Website

Pages built from blocks — hero, services, booking, enquiry form, gallery, FAQ,
testimonials, rich text — plus posts, and publishing when it is ready. A site
can take a custom domain and verify it, and a draft can be shared as a private
preview link. Photos are made smaller in the browser before they upload, with
the camera's location left behind. Someone can be invited purely to review a site: they read it in
the same editor with the controls hidden, leave notes on sections and posts,
and approve, and see nothing else of the business. Merchant sites carry the
business's own brand, never Saroh's.

### Schedule

Services carry their price, length, capacity and the hours they are open.
People book from the business's own site; a class can be in person or online
with a meeting link sent to whoever books. Bookings can be moved, cancelled, or
marked with how they went, and the business is told when one arrives. The
team works them on a calendar (a day, a week or an agenda, with free times
to book into) or as a list, and only roles that see money get the amounts.

Each person who takes bookings can connect their own **Google Calendar**, on
Grow, Pro and Max: bookings go on it with the customer invited, busy times
there keep those slots off the booking page within seconds, and online
sessions get a Google Meet link with a choice of who can join.

### Courses and class packs

A course is a fixed set of sessions sold as one thing: enrolling someone books
them into every session still to come and invoices them once. Adding a session
later books everyone already on it, and an open course holds its unsold seats
so a walk-in cannot take them.

A class pack is classes bought ahead — ten classes to use within ninety days,
say. Selling one issues its invoice; booking spends a class; cancelling gives
it back; the balance is counted, never stored.

### Sell

A catalogue with variants, SKUs and categories, and stock that knows what is
already promised to an order and warns before it runs low. Products and
customers can be brought in by CSV. Orders move forward only, one confirmed
step at a time, and can be printed. Payment is recorded by hand or taken
online through the business's own provider: Razorpay or Cashfree on saroh.in,
Stripe's checkout on saroh.tech. Discount codes take a percentage
or an amount off, across the shop or limited to one storefront, collection or
product. After delivery a customer can be invited to review what they bought.

### Billing

Invoices run from INV-0001 with no gaps, carry tax and due dates, and are paid
by hand or through a pay link on the business's own provider. In India they are
GST invoices, or bills of supply for a business outside GST; elsewhere the
business writes its own tax line. Overdue is worked out, never stored, and the
money a person owes shows on their contact page.

On saroh.in, plans and the memberships on them: subscriptions renew on their
own, can be paused, resumed, ended at the period's end or cancelled, and each
renewal writes its invoice. Where the business's provider supports it, a
customer can put their plan on UPI Autopay. Subscriptions and autopay are still
to come on saroh.tech.

### Contacts and leads

Everyone the business knows, and where they came from. Leads carry their value
and stage, with a pipeline board to move them along and follow-up tasks so
nothing waits on an enquiry nobody opened. A contact's page gathers their
leads, membership, packs, courses and invoices in one place.

### Team and access

People sign in with email or Google. On saroh.in they can also use an Indian
mobile number, with a code on WhatsApp or SMS.

Owner, admin, member and reviewer, and a business can invent its own role and
tick exactly what it reaches. People are invited by email to one business only.
A role that cannot reach a page is refused it by address, not merely shown a
shorter menu.

### Insights and the rest

Site visits, enquiries and sales over the last 7, 30 or 90 days. Home says what
needs doing today across everything at once. Alongside: notifications, payment
and messaging providers, and the modules themselves.

Messaging a business's customers (with their consent, over the business's own
providers) and automations exist in the API but are not switched on yet.
saroh.in and saroh.tech also have free tools for small businesses
([saroh.in/tools](https://www.saroh.in/tools)). Platform staff
have an admin app for feature flags and the audit log. The
[roadmap](docs/architecture/PRODUCT_ROADMAP.md) tracks what is next.

### From your AI assistant

Connect Claude, ChatGPT or another AI app that speaks MCP to
`https://mcp.saroh.in/mcp` (saroh.tech businesses use `https://mcp.saroh.tech/mcp`), sign in, pick your businesses, and ask in your own words: add a product,
find a free time, move a booking or an order along, look up a customer. It
can do only what you can do in Saroh. Website changes stay a draft until you
publish them. Settings › API and AI apps lists each app you connected and
everything it changed, and disconnects it at any time. Its activity is kept
for 90 days.

### Ask AI

Ask AI sits at the top of every screen. Ask about the business in English (and
on saroh.in in Hinglish or Hindi too), such as how the week went, what's selling or who hasn't
come back, and it answers from the business's own records, saying where each
answer came from with a link to that screen. Ask it to add or change something
and it fills in a card to check: nothing is saved until you confirm, Undo works
the same day, and it never deletes, cancels or refunds. It sees only what your
role lets you see. Owners and admins have it to start, on Grow, Pro and Max, and each
person's conversations are kept for 90 days.

## Build on Saroh

An owner can make API keys in Settings › API and AI apps: a secret key for a
server, limited to what it may do, or a publishable key for a website, which
only reads. Rolling a key keeps the old one working for 24 hours; revoking one
stops it at once. Webhooks send events such as `order.paid` and
`booking.created` to your own address, signed so your server can check they
came from Saroh, and retried if it doesn't answer. The reference is at
[docs.saroh.in](https://docs.saroh.in/api) for India and
[docs.saroh.tech](https://docs.saroh.tech/api) for Global.

## Try it

```bash
pnpm install && cp .env.example .env        # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm install -g portless && portless service install --wildcard   # once per machine
pnpm --filter @saroh/database build && pnpm --filter @saroh/database db:migrate:deploy
pnpm --filter @saroh/database db:seed:showcase && pnpm dev:app
```

Open https://app.saroh.localhost and sign in as `demo@saroh.dev` /
`demo-password-123`. The showcase gives that login a gym, a yoga studio, a
clinic and a shop to look around — the same businesses as the film above.
The password is for a database on your own machine only: seeding any other database (a shared dev one) needs `SEED_PASSWORD`, and the seed refuses the documented one there. Every
step is explained in [setup-instructions.md](setup-instructions.md).

## How it is built

A pnpm + Turborepo monorepo:

- **The websites are Next.js 16 apps** (React 19), running on Cloudflare
  Workers through OpenNext. The ones people use are the merchant workspace
  (`app.saroh.in`, `app.saroh.tech`), sign-in and accounts (`accounts.`), the
  operator console (`admin.`), every merchant's own site (`saroh.app`, or the
  business's domain), and the two marketing sites, saroh.in and saroh.tech,
  with their help pages and free tools. The workspace and console are one
  build each, set to an edition (`packages/edition`).
- **One NestJS API** (`apps/api.saroh.in`), shipped as a Docker image and
  served at both `api.saroh.in` and `api.saroh.tech`. It hosts sign-in
  (**Better Auth**), and it is the only service that reads or writes the
  database.
- **PostgreSQL through Prisma 7.** Each business (an **Organization**) is its
  own tenant. Every query is scoped to it, and PostgreSQL row-level security
  backs that up.
- **Outside services are providers that can be swapped.** Payments go
  through the business's own account, never through Saroh's: Razorpay or
  Cashfree in India, Stripe elsewhere. Google Calendar, messages, sign-in codes
  and files each go through their own provider.

## Find your way around

| You want to…                                 | Go to                                                                                                                       |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Run it on your machine                       | [setup-instructions.md](setup-instructions.md)                                                                              |
| Understand what it is for and who it serves  | [PRODUCT.md](PRODUCT.md)                                                                                                    |
| See how the code is meant to be written      | [docs/patterns/](docs/patterns/README.md)                                                                                   |
| Read the decisions behind the architecture   | [DECISIONS.md](docs/architecture/DECISIONS.md) · [ADRs](docs/architecture/adr/)                                             |
| Check what is built and what is risky        | [CURRENT_STATE.md](docs/architecture/CURRENT_STATE.md) · [RISKS_AND_TECH_DEBT.md](docs/architecture/RISKS_AND_TECH_DEBT.md) |
| Look up an app's URL or an environment value | [ENVIRONMENT.md](docs/architecture/ENVIRONMENT.md)                                                                          |
| Debug something odd                          | [DEV_LEARNINGS.md](docs/architecture/DEV_LEARNINGS.md)                                                                      |
| Work on it with an AI coding agent           | [AGENTS.md](AGENTS.md)                                                                                                      |
| Contribute                                   | [CONTRIBUTING.md](CONTRIBUTING.md) · [CLA.md](CLA.md)                                                                       |

| Folder      | Holds                                                               |
| ----------- | ------------------------------------------------------------------- |
| `apps/`     | The API and the Next.js apps                                        |
| `packages/` | Shared code: auth, database, UI, site blocks, emails and utilities  |
| `tooling/`  | ESLint, Tailwind and TypeScript configuration                       |
| `e2e/`      | Playwright tests against the running stack                          |
| `docs/`     | Architecture, patterns and product docs, plus plans kept as history |

## Licence

Saroh is licensed under the **[Elastic License 2.0](LICENSE.md)**.

| What you want to do                                      | Allowed?              |
| -------------------------------------------------------- | --------------------- |
| Read it, learn from it, take ideas from it               | Yes                   |
| Modify it, self-host it, run your own business on it     | Yes                   |
| Build client work on it, run it inside a company         | Yes                   |
| Offer it to third parties as a hosted or managed service | Not without asking us |

There is no fee and no registration. Keep the licence and copyright notices in
the source, and mark any copy you modify. That is all the licence asks. Sites
built with Saroh carry no Saroh branding, and the licence doesn't change that.
The one restriction, on offering Saroh as a hosted service, keeps the hosted
service from simply being resold. If that is what you want to build,
[get in touch](mailto:mohit@saroh.in).

The [Open Source Definition](https://opensource.org/osd) doesn't allow limits on
how software is used, so Saroh is source-available rather than open source.

Saroh is built full-time. Issues and pull requests are read, and a nudge after
a few days is fair. Your first pull request needs the one-line
agreement in [CLA.md](CLA.md).

## Contact

<mohit@saroh.in>
