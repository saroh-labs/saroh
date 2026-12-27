// @vitest-environment jsdom
/**
 * The customer page's money, membership and note, as the desk reads them:
 * what is left on a part-paid invoice, a payment link that didn't go, a
 * plan with no classes, a request still to answer, a renewal nobody was
 * sent, and a note half written when a chip is tapped.
 */
import type { AnchorHTMLAttributes } from "react";
import { act, createRef, useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CustomerDetail } from "@/lib/customer-workspace/detail";
import type { ChipKey } from "@/lib/customer-workspace/person-chips";
import { renderWithQuery } from "@/lib/query/test-utils";

const calls = vi.hoisted(() => ({
    remind: vi.fn(),
    renew: vi.fn(),
    quote: vi.fn(),
    toast: { showError: vi.fn(), showSuccess: vi.fn(), showUndo: vi.fn() },
}));
vi.mock("next/navigation", () => ({
    usePathname: () => "/contacts/c1",
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
    default: ({
        href,
        children,
        ...props
    }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...props}>
            {children}
        </a>
    ),
}));
vi.mock("@/lib/api/http", () => ({}));
vi.mock("@saroh/ui/toast", async (real) => ({
    ...(await real<object>()),
    ...calls.toast,
}));
vi.mock("@/lib/invoices/link-actions", async (real) => ({
    ...(await real<object>()),
    remindWithLink: calls.remind,
}));
vi.mock("@/lib/subscriptions/actions", async (real) => ({
    ...(await real<object>()),
    renewSubscription: calls.renew,
    renewQuote: calls.quote,
}));

import type { PersonActs } from "./person-all";
import { PersonActions, PersonAll } from "./person-all";

const TIMELINE = {
    timezone: "Asia/Kolkata",
    kinds: null,
    comingUp: [
        {
            id: "booking:b1",
            kind: "bookings",
            at: "2026-12-28T04:00:00Z",
            title: "HIIT class",
            how: "Asked for on the site",
            result: "Waiting for your answer",
            tone: "due",
            ref: { type: "booking", id: "b1" },
        },
    ],
    rows: [],
    next: null,
    failed: [],
};
const invoice = (id: string, over: object = {}) => ({
    id,
    number: `INV-${id}`,
    status: "ISSUED",
    standing: "ISSUED",
    source: "MANUAL",
    kind: "INVOICE",
    planName: null,
    total: "1200.00",
    leftToPay: "700.00",
    currency: "INR",
    dueAt: null,
    ...over,
});
const sub = {
    id: "s1",
    plan: { id: "p1", name: "Monthly" },
    status: "ACTIVE",
    interval: "MONTH",
    price: "1500.00",
    currency: "INR",
    currentPeriodStart: "2026-12-01T00:00:00Z",
    currentPeriodEnd: "2027-01-01T00:00:00Z",
    nextChargeAt: "2027-01-01T00:00:00Z",
    cancelAtPeriodEnd: true,
    pausedAt: null,
    cancelledAt: null,
    unlimitedClasses: null,
};
const customer = (over: object = {}) =>
    ({
        contact: {
            id: "c1",
            name: "Ananya Rao",
            firstName: "Ananya",
            email: "ananya@example.com",
            createdAt: "2026-05-01T00:00:00Z",
        },
        timezone: "Asia/Kolkata",
        money: true,
        stats: { bookings: 3, classesLeft: null },
        bookings: { from: "contact", past: [], upcoming: [] },
        invoices: { from: "contact", rows: [invoice("1")] },
        subscriptions: { from: "contact", rows: [sub] },
        unavailable: [],
        ...over,
    }) as unknown as CustomerDetail;
const acts: PersonActs = {
    bookHref: null,
    orderHref: null,
    canPay: true,
    canSubs: true,
    canCheckIn: true,
    onMessage: null,
    unread: 0,
    sellMembership: null,
    onSellPack: null,
};
const now = new Date("2026-12-26T04:00:00Z");
const noteRef = createRef<HTMLTextAreaElement>();
let unmount: () => void = vi.fn();
let host: HTMLElement;
let setChip: (c: ChipKey) => void;

function Page({ d }: { d: CustomerDetail }) {
    const [chip, set] = useState<ChipKey>("all");
    useEffect(() => {
        setChip = set;
    }, []);
    return (
        <>
            <PersonActions d={d} acts={acts} removed={false} onNote={null} />
            <PersonAll
                d={d}
                acts={acts}
                visitsOn={false}
                canWrite
                removed={false}
                noteRef={noteRef}
                now={now}
                attention={null}
                tabs={[{ key: "lead", label: "Leads", count: 1 }]}
                chip={chip}
                onChip={set}
                chipPanel={<p>their leads</p>}
                onSeeAll={vi.fn()}
            />
        </>
    );
}
const tick = (ms = 30) => act(() => new Promise((r) => setTimeout(r, ms)));
async function draw(d: CustomerDetail) {
    ({ host, unmount } = renderWithQuery(<Page d={d} />));
    await tick();
}
const press = async (name: string) => {
    const b = Array.from(document.body.querySelectorAll("button")).find(
        (x) => x.textContent.trim() === name,
    );
    if (!b) throw new Error(`no button ${name}`);
    act(() => b.click());
    await tick();
};

beforeEach(() => {
    Object.values(calls.toast).forEach((f) => f.mockReset());
    vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.resolve(new Response(JSON.stringify(TIMELINE)))),
    );
});
afterEach(() => {
    unmount();
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
});

describe("the customer page", () => {
    it("says what is left to pay, in Unpaid and in Take payment", async () => {
        await draw(
            customer({
                invoices: { rows: [invoice("1"), invoice("2")] },
            }),
        );
        const unpaid = host.querySelector('[aria-label="Unpaid"]');
        expect(unpaid?.textContent).toContain("₹700");
        expect(unpaid?.textContent).not.toContain("₹1,200");
        await press("Take payment");
        const sheet = document.body.querySelector('[role="dialog"]');
        expect(sheet?.textContent).toContain("INV-2₹700");
        expect(sheet?.textContent).not.toContain("₹1,200");
    });

    it("never says a payment link went to someone who turned email off", async () => {
        calls.remind.mockResolvedValue({
            ok: true,
            data: {
                channels: ["email"],
                email: { to: "ananya@example.com", status: "SUPPRESSED" },
                thread: null,
            },
        });
        await draw(customer());
        await press("Send payment link");
        expect(calls.toast.showSuccess).not.toHaveBeenCalled();
        expect(calls.toast.showError.mock.calls[0]?.[0]).toMatch(/^Not sent/);
    });

    it("offers unlimited classes only on a plan that has them", async () => {
        await draw(customer());
        const card = () =>
            host.querySelector('[aria-label="Membership"]')?.textContent;
        expect(card()).not.toMatch(/unlimited/i);
        unmount();
        await draw(
            customer({
                subscriptions: {
                    rows: [{ ...sub, unlimitedClasses: "CHOSEN" }],
                },
            }),
        );
        expect(card()).toContain("Unlimited in the classes on their plan");
    });

    it("says a renewal's invoice went only when it does", async () => {
        calls.quote.mockResolvedValue({
            ok: true,
            data: {
                kind: "NEXT",
                planName: "Monthly",
                periodStart: "2027-01-01T00:00:00Z",
                periodEnd: "2027-02-01T00:00:00Z",
                nextRenewal: "2027-02-01T00:00:00Z",
                amount: "1500.00",
                currency: "INR",
                timezone: "Asia/Kolkata",
            },
        });
        calls.renew.mockResolvedValue({
            ok: true,
            data: { already: false, invoiceId: "i9", onItsWay: false },
        });
        await draw(customer());
        await press("Renew now");
        await press("Renew");
        const said = String(calls.toast.showSuccess.mock.calls[0]?.[0]);
        expect(said).toContain("Membership renewed.");
        expect(said).not.toContain("on its way");
        expect(said).toContain("wasn't sent");
    });

    it("marks a booking still waiting for the business's answer", async () => {
        await draw(customer());
        expect(
            host.querySelector('[aria-label="Coming up"]')?.textContent,
        ).toContain("waiting for your answer");
    });

    it("keeps a half-written note when a chip is tapped", async () => {
        await draw(customer());
        const box = () =>
            host.querySelector<HTMLTextAreaElement>(
                '[aria-label="Add a note for the team"]',
            );
        const el = box();
        if (!el) throw new Error("no note box");
        act(() => {
            Reflect.set(HTMLTextAreaElement.prototype, "value", "Knee", el);
            el.dispatchEvent(new Event("input", { bubbles: true }));
        });
        for (const chip of ["visits", "lead", "all"] as ChipKey[]) {
            act(() => setChip(chip));
            await tick();
        }
        expect(box()?.value).toBe("Knee");
    });
});
