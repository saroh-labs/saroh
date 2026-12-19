# ADR-012 — Branded customer emails and the Emails module

**Status:** Accepted — 2026-12-16 (DEC-303, DEC-304); implementation pending
**Amends:** [ADR-011](./ADR-011-customer-accounts-on-merchant-sites.md) §"Email codes go through Saroh's email" (a business that connected its own email service sends its own sign-in codes) · DEC-011 (test sends)
**Builds on:** [ADR-003](./ADR-003-organization-modules.md) (modules) · [ADR-005](./ADR-005-ink-and-saffron-brand.md) (Saroh's brand stays off merchant surfaces) · DEC-057 (a module that's off is never named)

---

## 1. Context

A business's automatic emails to its customers (invoices, receipts, bookings,
orders, memberships, refunds, course and pack notices, enquiry replies, team
replies) are built as inline HTML strings, one per kind, and carry only the
business's name: no logo, colour, address or links. Saroh's own emails each
have their own small wrapper. A business cannot change a word of what its
customers receive, and its sends have no display name or reply-to.

Customer emails go only through the business's own connected email service
(DEC-011, reaffirmed 2026-10-07). Saroh's email sends only a site's sign-in
codes, the email-changed notice and data-request mails, as "‹Business› via
Saroh".

Decided with the owner on 2026-12-16, after designs on the "Branded emails"
canvas page:

- Every email gets one frame: a business's emails in the business's brand,
  never Saroh's; Saroh's emails in Saroh's.
- Editing emails is its own module, **Emails**, with its own menu item, built
  like the Website area, and an editor built like the website editor.
- Email marketing (campaigns, lists, a free layout editor) is a separate Saroh
  tool, planned later.

## 2. Decision

### The frame

One email frame, table-based with inline styles and a plain-text part, renders
every email. A business's frame takes its logo, colour, button style, corners,
font, background and footer (sign-off, address, website, social links) from
its **Look**; with no Look saved, the website's look and the Business details
fill it. Saroh's frame is ink and saffron. Every link, amount and fill-in slot an
email carries today survives the frame. The frame ships before any editing, with
each email's words unchanged.

### The document

Each email kind has a document of blocks (heading, text, image, button,
divider, space, social links, note box, and kind-specific locked blocks such as
the invoice details and the pay button). No stored row means Saroh's default
document, which holds today's words. A business's row keeps a draft and a
published copy with a revision; sends read the published copy only; publishing
changes the next sends, never ones already sent. Text carries **details**
(first name, item, amount due…) as chips, and each kind offers only the details
it has. Locked blocks can be moved and styled, never removed.

The block contract and the renderer live in one package shared by the API
(sends) and the app (previews), so a preview is the email.

### The module

`EMAILS` is a module with no dependency. While it is off, nothing is named in
the menu, emails use the frame with the business's logo and colour, and the
"Emails to your customers" switches stay in Settings › Integrations. When it is
on, Emails sits under Online in the menu, the switches move into its list, and
Integrations keeps only the email service connection. Turning it off keeps
every document.

Reading needs `message:read`; changing needs `comms:manage`.

### Sending

- Business sends gain a display name (default: the business name) and a
  reply-to (default: the business's email), edited in Emails.
- With no email service connected, everything can be edited; nothing reaches
  customers until one is connected, and the screen says so once.
- Sign-in codes: while Saroh sends them, the list says "Sent by Saroh" and the
  words stay Saroh's (the look applies). Once a business connects its own
  service, its codes go through that service with its wording; if that send
  fails, Saroh's email sends the code, so a customer can always sign in. The
  email-changed and data-request mails stay Saroh's.
- A test goes only to the signed-in person's verified email.

## 3. Consequences

- Customers get branded emails without the business doing anything.
- Every send path moves to one renderer once; later editing changes documents,
  not send code.
- A new model pair (templates, look) per business, and a block package to keep
  in step with the editor.
- Business-typed text reaches email HTML: everything is escaped, links are
  http(s) or mailto only, images come from the business's own media.
- Thread replies in Messages keep their plain sentences; editing an email's
  words does not change Messages.

## 4. Not decided here

Version history and restore for emails, editing Saroh's own emails, WhatsApp
templates, and the marketing tool (DEC-304).
