// @vitest-environment jsdom
/**
 * The page's actions as FD-VG9-1A-Header places them: Check in first and
 * filled where the business books, New order kept beside Book where it
 * also sells, and Message carrying the unread count.
 */
import type { AnchorHTMLAttributes } from "react";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CustomerDetail } from "@/lib/customer-workspace/detail";

import type { PersonActs } from "./person-all";
import { PersonActions } from "./person-all";

vi.mock("next/navigation", () => ({
    usePathname: () => "/contacts/c1",
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/api/http", () => ({}));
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

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
});
afterEach(() => {
    act(() => root.unmount());
    host.remove();
});

const acts: PersonActs = {
    bookHref: "/bookings/new?contactId=c1",
    orderHref: "/commerce/orders?new=1&contactId=c1",
    canPay: true,
    canSubs: true,
    canCheckIn: true,
    onMessage: vi.fn(),
    unread: 2,
    sellMembership: null,
    onSellPack: null,
};

function draw(
    d: Partial<CustomerDetail>,
    a: Partial<PersonActs> = {},
    onNote: (() => void) | null = vi.fn(),
) {
    act(() =>
        root.render(
            <PersonActions
                d={
                    {
                        contact: { id: "c1", name: "Ananya Rao" },
                        timezone: "Asia/Kolkata",
                        ...d,
                    } as CustomerDetail
                }
                acts={{ ...acts, ...a }}
                removed={false}
                onNote={onNote}
            />,
        ),
    );
    return Array.from(host.querySelectorAll("a, button")).map((b) =>
        b.textContent.trim(),
    );
}

describe("the page's actions", () => {
    it("lead with Check in and keep New order where it books and sells", () => {
        const labels = draw({
            bookings: { from: "contact", past: [], upcoming: [] },
        });
        expect(labels).toEqual([
            "Check in",
            "Book",
            "New order",
            "Take payment",
            "Message2 unread",
        ]);
    });

    it("lead with New order where it only sells", () => {
        const labels = draw({}, { unread: 0 });
        expect(labels).toEqual([
            "New order",
            "Take payment",
            "Message",
            "Add note",
        ]);
    });

    it("grey Take payment for a role that can't", () => {
        draw({}, { canPay: false });
        const take = Array.from(host.querySelectorAll("button")).find(
            (b) => b.textContent === "Take payment",
        );
        expect(take?.disabled).toBe(true);
    });

    it("grey Add note for a role that can't write one", () => {
        const note = () =>
            Array.from(host.querySelectorAll("button")).find(
                (b) => b.textContent === "Add note",
            );
        draw({}, {}, null);
        expect(note()?.disabled).toBe(true);
        draw({});
        expect(note()?.disabled).toBe(false);
    });
});
