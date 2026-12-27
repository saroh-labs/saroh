import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AiDraftData, AiLink, PlanItem } from "./index";
import {
    AiCardFailed,
    AiCardNoAccess,
    AiCardSkeleton,
    AiFollowUps,
    AiStatusLine,
    AnswerCard,
    DraftConfirmCard,
    draftWords,
    PlanCard,
    recordHref,
} from "./index";

/**
 * The AI cards (DEC-308): one set for Ask AI and the AI apps. These pin
 * what a card says and lets a person do in each state, not its styling.
 */

const record = {
    kind: "record" as const,
    data: {
        title: "Rahul Verma",
        subtitle: "Cleaning · 30 min",
        person: "Rahul Verma",
        status: { label: "Confirmed", tone: "success" as const },
        fields: [
            { label: "When", value: "Sat 20 Dec, 10:00" },
            { label: "Ref", value: "BK-2041", mono: true },
        ],
        link: { label: "Open booking", href: "/bookings/b1" },
    },
};

const stat = {
    kind: "stat" as const,
    data: {
        title: "Bookings this week",
        period: "15 to 21 Dec",
        figure: "42",
        compare: "6 more than last week",
        bars: [
            { label: "Mon", value: 4 },
            { label: "Tue", value: 5 },
            { label: "Sat", value: 9 },
        ],
        link: { label: "Open bookings", href: "/bookings" },
    },
};

const draft = (over: Partial<AiDraftData> = {}): AiDraftData => ({
    draftId: "d1",
    tool: "move_booking",
    kind: "booking",
    action: "edit",
    status: "drafted",
    targetId: "b1",
    targetName: "Rahul's cleaning",
    fields: [
        {
            field: "when",
            label: "When",
            old: "Fri 19 Dec, 17:30",
            new: "Sat 20 Dec, 10:00",
        },
    ],
    missing: [],
    refusal: null,
    note: "Rahul is told the new time.",
    expiresAt: "2999-01-01T00:00:00Z",
    ...over,
});

describe("answer cards", () => {
    it("a record says who, its state in words, its facts and its screen", () => {
        render(<AnswerCard card={record} />);
        const card = screen.getByRole("region", { name: "Rahul Verma" });
        expect(within(card).getByText("Confirmed")).toBeTruthy();
        expect(within(card).getByText("BK-2041")).toBeTruthy();
        expect(
            within(card)
                .getByRole("link", { name: "Open booking" })
                .getAttribute("href"),
        ).toBe("/bookings/b1");
    });

    it("never links off the app, whatever the data says", () => {
        render(
            <AnswerCard
                card={{
                    ...record,
                    data: {
                        ...record.data,
                        link: { label: "Evil", href: "//evil.example" },
                    },
                }}
            />,
        );
        expect(screen.queryByRole("link")).toBeNull();
    });

    it("a stat draws its figure, the compare line and the busiest bar named", () => {
        render(<AnswerCard card={stat} />);
        expect(screen.getByText("42")).toBeTruthy();
        expect(screen.getByText("6 more than last week")).toBeTruthy();
        expect(
            screen.getByRole("img", { name: /busiest Sat with 9/ }),
        ).toBeTruthy();
    });

    it("a stat still filling in is busy and draws no bars yet", () => {
        render(<AnswerCard card={stat} state="partial" />);
        const card = screen.getByRole("region", {
            name: "Bookings this week, partly loaded",
        });
        expect(card.getAttribute("aria-busy")).toBe("true");
        expect(screen.queryByRole("img")).toBeNull();
    });

    it("draws a product cover only when the host vets it", () => {
        const products = {
            kind: "products" as const,
            data: {
                title: "Best sellers",
                items: [
                    {
                        id: "p1",
                        name: "Sourdough loaf",
                        imageUrl: "https://elsewhere.example/a.jpg",
                        price: "₹180",
                        sold: 12,
                        amount: null,
                        stock: 0,
                        href: "/commerce/products/p1",
                    },
                ],
            },
        };
        const { container, rerender } = render(<AnswerCard card={products} />);
        expect(container.querySelector("img")).toBeNull();
        expect(screen.getByText("SL")).toBeTruthy();
        expect(screen.getByText("Out of stock")).toBeTruthy();
        rerender(<AnswerCard card={products} imageSrc={(u) => u} />);
        expect(container.querySelector("img")?.getAttribute("src")).toBe(
            "https://elsewhere.example/a.jpg",
        );
    });

    it("a table links each row through the host's link, app routes only", () => {
        const Link: AiLink = ({ href, children }) => (
            <a data-host="" href={href}>
                {children}
            </a>
        );
        render(
            <AnswerCard
                link={Link}
                card={{
                    kind: "table",
                    data: {
                        title: "Unpaid bills",
                        columns: ["Bill", "Due"],
                        numeric: [1],
                        rows: [
                            ["INV-1", "₹3,200"],
                            ["INV-2", "₹2,400"],
                        ],
                        hrefs: ["/billing/invoices/1", "https://evil.example"],
                        more: 2,
                    },
                }}
            />,
        );
        const table = screen.getByRole("table", { name: "Unpaid bills" });
        const links = within(table).getAllByRole("link");
        expect(links).toHaveLength(1);
        expect(links[0]?.hasAttribute("data-host")).toBe(true);
        expect(screen.getByText("+2 more")).toBeTruthy();
    });

    it("Book here on free times drafts, and is held while it does", () => {
        let finish: () => void = () => undefined;
        const onBook = vi.fn(
            () =>
                new Promise<void>((r) => {
                    finish = r;
                }),
        );
        render(
            <AnswerCard
                onBook={onBook}
                phone
                card={{
                    kind: "slots",
                    data: {
                        title: "Free times",
                        serviceId: "s1",
                        serviceName: "Cleaning",
                        days: [
                            {
                                label: "Sat 20 Dec",
                                range: "09:30 to 12:30",
                                startsAt: "a",
                            },
                            {
                                label: "Mon 22 Dec",
                                range: "10:00",
                                startsAt: "b",
                            },
                        ],
                    },
                }}
            />,
        );
        const book = screen.getByRole("button", {
            name: "Book Cleaning here, Sat 20 Dec",
        });
        fireEvent.click(book);
        expect(onBook).toHaveBeenCalledWith("s1", "a");
        expect(
            screen.getByRole<HTMLButtonElement>("button", {
                name: /Mon 22 Dec/,
            }).disabled,
        ).toBe(true);
        finish();
    });
});

describe("states every card shares", () => {
    it("loading is busy and says its title at once", () => {
        render(<AiCardSkeleton title="Bookings this week" shape="stat" />);
        const card = screen.getByRole("region", {
            name: "Bookings this week, loading",
        });
        expect(card.getAttribute("aria-busy")).toBe("true");
        expect(within(card).getByText("Bookings this week")).toBeTruthy();
    });

    it("failed is an alert with its state in words and the ways on", () => {
        render(
            <AiCardFailed
                title="10:00 on Saturday was just taken"
                pill="Not booked"
                actions={<button type="button">Pick another time</button>}
            >
                Nothing was saved.
            </AiCardFailed>,
        );
        const alert = screen.getByRole("alert");
        expect(within(alert).getByText("Not booked")).toBeTruthy();
        expect(within(alert).getByText("Nothing was saved.")).toBeTruthy();
    });

    it("no access is calm, never an alert", () => {
        render(
            <AiCardNoAccess title="Takings">
                Your role doesn&apos;t show money. Ask the owner.
            </AiCardNoAccess>,
        );
        expect(screen.queryByRole("alert")).toBeNull();
        expect(screen.getByText("Not yours to see")).toBeTruthy();
    });

    it("the status line ticks done steps and spins the running one", () => {
        render(
            <AiStatusLine
                steps={[
                    { words: "Found Rahul Verma", done: true },
                    { words: "Checking the diary…", done: false },
                ]}
            />,
        );
        const line = screen.getByRole("status");
        expect(within(line).getByText("Checking the diary…")).toBeTruthy();
    });

    it("a follow-up fills the box with its words, never sends", () => {
        const onPick = vi.fn();
        render(
            <AiFollowUps
                items={[{ label: "See Saturday", text: "Show me Saturday" }]}
                onPick={onPick}
            />,
        );
        fireEvent.click(screen.getByRole("button", { name: "See Saturday" }));
        expect(onPick).toHaveBeenCalledWith("Show me Saturday");
    });
});

describe("a write is a confirm card (DEC-308)", () => {
    it("shows old → new and saves nothing until Confirm", () => {
        const onConfirm = vi.fn();
        render(<DraftConfirmCard card={draft()} onConfirm={onConfirm} />);
        const card = screen.getByRole("group", {
            name: "Change booking · Rahul's cleaning, not moved yet",
        });
        expect(within(card).getByText("Fri 19 Dec, 17:30")).toBeTruthy();
        expect(within(card).getByText("Sat 20 Dec, 10:00")).toBeTruthy();
        expect(
            within(card).getByText("Nothing is saved until you confirm."),
        ).toBeTruthy();
        expect(onConfirm).not.toHaveBeenCalled();
        fireEvent.click(
            within(card).getByRole("button", { name: "Move booking" }),
        );
        expect(onConfirm).toHaveBeenCalledWith({});
    });

    it("an AI app's team invite links to Saroh, with no Confirm (owner, 22 Dec)", () => {
        render(
            <DraftConfirmCard
                card={draft({
                    tool: "invite_team_member",
                    kind: "invitation",
                    action: "create",
                    targetId: null,
                    targetName: "priya@example.com",
                    fields: [
                        {
                            field: "email",
                            label: "Email",
                            old: null,
                            new: "priya@example.com",
                        },
                    ],
                    note: null,
                    finishIn: "/settings/people?invite=d1",
                })}
                onConfirm={vi.fn()}
            />,
        );
        const open = screen.getByRole("link", { name: "Open in Saroh" });
        expect(open.getAttribute("href")).toBe("/settings/people?invite=d1");
        expect(screen.queryAllByRole("button")).toEqual([]);
        expect(
            screen.getByText(
                "Nothing is sent until you press Send invite in Saroh.",
            ),
        ).toBeTruthy();
    });

    it("a website change from an AI app: Apply to the draft, opened in the editor", () => {
        const onConfirm = vi.fn();
        render(
            <DraftConfirmCard
                card={draft({
                    tool: "update_page",
                    kind: "website",
                    targetId: "page:s1:p1",
                    targetName: "Rye · Home",
                    fields: [
                        {
                            field: "title",
                            label: "Title",
                            old: "Home",
                            new: "Welcome",
                        },
                    ],
                })}
                onConfirm={onConfirm}
            />,
        );
        const card = screen.getByRole("group", {
            name: "Website change · Rye · Home, not applied yet",
        });
        fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
        expect(onConfirm).toHaveBeenCalledWith({});
        expect(recordHref("website", "page:s1:p1")).toBe("/sites/s1?page=p1");
        expect(recordHref("website", "site:s1")).toBe("/sites/s1");
    });

    it("needs input: Confirm waits for the missing field", () => {
        const onConfirm = vi.fn();
        render(
            <DraftConfirmCard
                card={draft({
                    tool: "create_customer",
                    kind: "customer",
                    action: "create",
                    fields: [],
                    missing: [{ field: "email", label: "Email" }],
                })}
                onConfirm={onConfirm}
            />,
        );
        const add = screen.getByRole<HTMLButtonElement>("button", {
            name: "Add customer",
        });
        expect(add.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText("Email"), {
            target: { value: "priya@example.com" },
        });
        expect(add.disabled).toBe(false);
        fireEvent.click(add);
        expect(onConfirm).toHaveBeenCalledWith({ email: "priya@example.com" });
    });

    it("after Confirm: the receipt, with Undo while the day lasts", () => {
        const onUndo = vi.fn();
        render(
            <DraftConfirmCard
                card={draft({ status: "confirmed", canUndo: true })}
                onConfirm={vi.fn()}
                onUndo={onUndo}
                now={() => new Date("2026-12-20T10:00:00Z")}
            />,
        );
        const done = screen.getByRole("status");
        expect(within(done).getByText("Done · Rahul's cleaning")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        expect(onUndo).toHaveBeenCalled();
        expect(screen.getByRole("link", { name: "Open booking" })).toBeTruthy();
    });

    it("a refusal is said in the card, with nothing to confirm", () => {
        render(
            <DraftConfirmCard
                card={draft({
                    status: "refused",
                    refusal: {
                        reason: "changed",
                        words: "10:00 was just taken. Nothing was saved.",
                        existingId: null,
                    },
                })}
                onConfirm={vi.fn()}
            />,
        );
        expect(screen.getByRole("alert").textContent).toContain("just taken");
        expect(
            screen.queryByRole("button", { name: "Move booking" }),
        ).toBeNull();
    });

    const outcome = (
        over: Partial<NonNullable<AiDraftData["outcome"]>> = {},
    ) => ({
        words: "Done.",
        sent: null,
        skipped: null,
        values: [],
        canRetry: false,
        ...over,
    });

    it("saving: a spinner, and nothing can be pressed", () => {
        render(
            <DraftConfirmCard
                card={draft({ status: "saving" })}
                onConfirm={vi.fn()}
            />,
        );
        const card = screen.getByRole("group", {
            name: "Change booking · Rahul's cleaning, saving",
        });
        expect(within(card).getByText("Saving…")).toBeTruthy();
        for (const b of within(card).getAllByRole<HTMLButtonElement>(
            "button",
        )) {
            expect(b.disabled).toBe(true);
        }
    });

    it("done: the write's own words and the values it gave back (M1, M2)", () => {
        render(
            <DraftConfirmCard
                card={draft({
                    tool: "make_pay_link",
                    action: "create",
                    status: "confirmed",
                    outcome: outcome({
                        words: "The pay link is ready. Copy it and share it with them; Saroh sent nothing.",
                        values: [
                            {
                                label: "Pay link",
                                value: "https://pay.example.com/l/abc",
                                kind: "link",
                            },
                        ],
                    }),
                })}
                onConfirm={vi.fn()}
            />,
        );
        expect(screen.getByText(/The pay link is ready/)).toBeTruthy();
        expect(screen.getByText("https://pay.example.com/l/abc")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    });

    it("done: never 'Sent' when nothing went", () => {
        render(
            <DraftConfirmCard
                card={draft({
                    tool: "send_payment_reminders",
                    kind: "reminder",
                    action: "create",
                    status: "confirmed",
                    outcome: outcome({
                        words: "Sent 0 reminders by email. 2 were reminded lately, so they wait.",
                        sent: 0,
                        skipped: 2,
                    }),
                })}
                onConfirm={vi.fn()}
            />,
        );
        const done = screen.getByRole("status");
        expect(done.textContent).toContain("Sent 0 reminders");
        expect(done.textContent).not.toMatch(/^Sent\./);
    });

    it("payment reminders: counts only the ones that go", () => {
        const row = (id: string, skipped?: true) => ({
            field: `invoice:${id}`,
            label: id,
            old: null,
            new: skipped
                ? "Not sent: reminded today"
                : "Email to a@example.com",
            ...(skipped ? { skipped } : {}),
        });
        const words = (fields: ReturnType<typeof row>[]) =>
            draftWords(
                draft({
                    tool: "send_payment_reminders",
                    kind: "reminder",
                    action: "create",
                    fields,
                }),
            );
        expect(words([row("a"), row("b"), row("c", true)])).toMatchObject({
            confirm: "Send 2 reminders",
            tag: "Remind about 2 unpaid bills",
        });
        expect(words([row("a"), row("b", true)])).toMatchObject({
            confirm: "Send 1 reminder",
            tag: "Remind about 1 unpaid bill",
        });
    });

    it("read back: Undo only where the API says there is one", () => {
        const back = (canUndo?: boolean) => (
            <DraftConfirmCard
                card={draft({
                    status: "confirmed",
                    expiresAt: "2999-01-01T00:00:00.000Z",
                    ...(canUndo === undefined ? {} : { canUndo }),
                })}
                onConfirm={vi.fn()}
                onUndo={vi.fn()}
            />
        );
        const { rerender } = render(back());
        expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
        rerender(back(true));
        expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy();
    });

    it("an Undo that was refused keeps the receipt and says why", () => {
        render(
            <DraftConfirmCard
                card={draft({ status: "confirmed" })}
                result={{
                    outcome: "refused",
                    words: "There's nothing to undo here.",
                    canUndo: false,
                }}
                onConfirm={vi.fn()}
                onUndo={vi.fn()}
            />,
        );
        expect(screen.getByRole("status")).toBeTruthy();
        expect(screen.getByRole("alert").textContent).toContain(
            "nothing to undo",
        );
        expect(screen.queryByText(/Not .* yet/)).toBeNull();
    });

    it("failed: why, and Try again only when nothing was written", () => {
        const onConfirm = vi.fn();
        const { rerender } = render(
            <DraftConfirmCard
                card={draft({
                    status: "failed",
                    outcome: outcome({
                        words: "That time is taken. Nothing was saved, so you can confirm it again once that's fixed.",
                        canRetry: true,
                    }),
                })}
                onConfirm={onConfirm}
            />,
        );
        expect(screen.getByRole("alert").textContent).toContain(
            "That time is taken",
        );
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(onConfirm).toHaveBeenCalled();
        rerender(
            <DraftConfirmCard
                card={draft({
                    draftId: "d2",
                    status: "failed",
                    outcome: outcome({
                        words: "Saroh can't tell whether any of it went through.",
                    }),
                })}
                onConfirm={onConfirm}
            />,
        );
        expect(screen.getByText("Didn't save")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
        expect(
            screen.queryByRole("button", { name: "Move booking" }),
        ).toBeNull();
    });

    it("expired: no longer open, nothing to confirm", () => {
        render(
            <DraftConfirmCard
                card={draft({ status: "expired" })}
                onConfirm={vi.fn()}
            />,
        );
        expect(screen.getByText("No longer open")).toBeTruthy();
        expect(
            screen.queryByRole("button", { name: "Move booking" }),
        ).toBeNull();
    });

    it("Cancel leaves it unsaved, said in words", () => {
        render(<DraftConfirmCard card={draft()} onConfirm={vi.fn()} />);
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.getByText("Not changed")).toBeTruthy();
    });
});

describe("the plan card: several actions, one Confirm", () => {
    const items = (
        over: Partial<Record<string, PlanItem["status"]>> = {},
    ): PlanItem[] => [
        {
            id: "a",
            title: "Book Rahul Verma, cleaning",
            status: over.a ?? "needs",
        },
        { id: "b", title: "Add Priya Raman", status: over.b ?? "ready" },
        { id: "c", title: "Change order ORD-1", status: over.c ?? "ready" },
    ];

    it("counts what is ready, confirms only those, and lets a row go", () => {
        const onConfirm = vi.fn();
        const onRemove = vi.fn();
        render(
            <PlanCard
                title="3 things to do"
                items={items()}
                onConfirm={onConfirm}
                onRemove={onRemove}
            />,
        );
        expect(screen.getByText("2 ready · 1 needs you")).toBeTruthy();
        fireEvent.click(
            screen.getByRole("button", { name: "Confirm 2 ready" }),
        );
        expect(onConfirm).toHaveBeenCalled();
        fireEvent.click(
            screen.getByRole("button", {
                name: "Remove Add Priya Raman from the plan",
            }),
        );
        expect(onRemove).toHaveBeenCalledWith("b");
    });

    it("everything ready: Confirm all", () => {
        render(
            <PlanCard
                title="3 things"
                items={items({ a: "ready" })}
                onConfirm={vi.fn()}
            />,
        );
        expect(
            screen.getByRole("button", { name: "Confirm all 3" }),
        ).toBeTruthy();
    });

    it("running: a progress bar, no Remove, Confirm held", () => {
        render(
            <PlanCard
                title="3 things"
                items={items({ a: "done", b: "running", c: "waiting" })}
                onConfirm={vi.fn()}
                onRemove={vi.fn()}
            />,
        );
        expect(
            screen.getByRole("progressbar", { name: "1 of 3 done" }),
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
    });

    it("ended with a failure: says how many are done and that one needs you", () => {
        render(
            <PlanCard
                title="3 things"
                items={items({ a: "done", b: "failed", c: "done" })}
                onConfirm={vi.fn()}
            />,
        );
        expect(screen.getByText("2 of 3 done")).toBeTruthy();
        expect(screen.getByText("1 needs you before it can go.")).toBeTruthy();
        expect(screen.queryByRole("button", { name: /Confirm/ })).toBeNull();
    });
});
