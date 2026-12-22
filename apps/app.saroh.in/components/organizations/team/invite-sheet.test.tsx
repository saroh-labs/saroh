// @vitest-environment jsdom
/**
 * An invite Claude or ChatGPT prepared (owner, 22 Dec) opens Team's invite
 * sheet filled in, says which app prepared it and what the role can do,
 * and only Send invite sends it, closing the app's draft. A draft that
 * isn't waiting opens the plain sheet with one notice.
 */
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Role, RoleCatalogue } from "@/lib/organizations/roles";

import { InviteSheet } from "./invite-sheet";
import { roleBook } from "./role-book";
import type { PreparedInvite } from "./use-prepared-invite";
import {
    NOT_WAITING,
    NOT_YOUR_ROLE,
    OTHER_BUSINESS,
    usePreparedInvite,
} from "./use-prepared-invite";

const actions = vi.hoisted(() => ({
    inviteMember: vi.fn(),
    readPreparedInvite: vi.fn(),
}));
const toast = vi.hoisted(() => ({ showInfo: vi.fn() }));
let search = new URLSearchParams();

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
    useSearchParams: () => search,
}));
vi.mock("@/lib/organizations/member-actions", () => actions);
vi.mock("@saroh/ui/toast", () => toast);
vi.mock("@/lib/query/org", () => ({ useOrgIdOrNull: () => "org1" }));
vi.mock("@/lib/settings/use-settings", () => ({
    useSettingsSave: () => ({ orgId: "org1", saved: vi.fn() }),
}));
// The hold's ten seconds are tested with it; here Send runs at once.
vi.mock("@/components/shared/undo/use-hold", () => ({
    useHold: () => ({
        send: (
            _key: string,
            o: { run: () => Promise<{ ok: boolean }>; onSent: () => void },
        ) => void o.run().then((r) => r.ok && o.onSent()),
    }),
}));

const CATALOGUE: RoleCatalogue = {
    groups: ["sell"],
    capabilities: [
        { action: "order:read", group: "sell", label: "See orders" },
        { action: "product:write", group: "sell", label: "Change products" },
    ],
};
const role = (key: string, label: string, acts: string[]): Role => ({
    key,
    label,
    actions: acts,
    ringTone: "neutral",
    system: true,
    members: 0,
});
const book = roleBook({
    roles: [
        role("ADMIN", "Admin", ["order:read", "product:write"]),
        role("MEMBER", "Member", ["order:read"]),
    ],
    organizationName: "Rye Bakery",
    catalogue: CATALOGUE,
    myActions: null,
});
const PREPARED: PreparedInvite = {
    draftId: "d1",
    email: "priya@example.com",
    role: "MEMBER",
    appName: "Claude",
};

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    vi.clearAllMocks();
});

afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
});

function Sheet({
    prepared,
    onPreparedDone = vi.fn(),
}: {
    prepared: PreparedInvite | null;
    onPreparedDone?: () => void;
}) {
    return (
        <InviteSheet
            open
            onOpenChange={vi.fn()}
            organizationName="Rye Bakery"
            sites={[]}
            book={book}
            members={[]}
            invitations={[]}
            seatReason={null}
            diaryPeople={[]}
            prepared={prepared}
            onPreparedDone={onPreparedDone}
            onSent={vi.fn()}
        />
    );
}

const emailInput = () =>
    document.querySelector<HTMLInputElement>('input[type="email"]');

describe("Team's invite sheet from an AI app's invite", () => {
    it("starts filled in, says who prepared it and what the role can do", () => {
        act(() => root.render(<Sheet prepared={PREPARED} />));
        expect(emailInput()?.value).toBe("priya@example.com");
        const text = document.body.textContent;
        expect(text).toContain(
            "Claude prepared this invite. Check it, then send.",
        );
        expect(text).toContain("What a Member can do");
        expect(text).toContain("See orders");
    });

    it("says An AI app when the app's name isn't known", () => {
        act(() =>
            root.render(<Sheet prepared={{ ...PREPARED, appName: null }} />),
        );
        expect(document.body.textContent).toContain(
            "An AI app prepared this invite.",
        );
    });

    it("an ordinary invite says neither", () => {
        act(() => root.render(<Sheet prepared={null} />));
        expect(emailInput()?.value).toBe("");
        expect(document.body.textContent).not.toContain("prepared this invite");
        expect(document.body.textContent).not.toContain("What a Member can do");
    });

    it("Send invite sends through the normal invite, naming the draft to close", async () => {
        actions.inviteMember.mockResolvedValue({ ok: true, data: {} });
        const done = vi.fn();
        act(() =>
            root.render(<Sheet prepared={PREPARED} onPreparedDone={done} />),
        );
        const form = document.querySelector("form");
        await act(async () => {
            form?.dispatchEvent(
                new Event("submit", { bubbles: true, cancelable: true }),
            );
            await Promise.resolve();
        });
        expect(actions.inviteMember).toHaveBeenCalledWith(
            { email: "priya@example.com", role: "MEMBER" },
            "org1",
            "d1",
        );
        expect(done).toHaveBeenCalled();
    });
});

describe("usePreparedInvite", () => {
    function Probe({
        open,
        enabled = true,
    }: {
        open: () => void;
        enabled?: boolean;
    }) {
        const [prepared] = usePreparedInvite(enabled, open);
        return <p data-email={prepared?.email ?? ""} />;
    }

    it("reads the draft once, takes it out of the address and opens the sheet", async () => {
        search = new URLSearchParams("invite=d1");
        window.history.replaceState(null, "", "/settings/people?invite=d1");
        actions.readPreparedInvite.mockResolvedValue({
            email: "priya@example.com",
            role: "MEMBER",
            appName: "Claude",
        });
        const open = vi.fn();
        await act(async () => {
            root.render(<Probe open={open} />);
            await Promise.resolve();
        });
        expect(actions.readPreparedInvite).toHaveBeenCalledTimes(1);
        expect(actions.readPreparedInvite).toHaveBeenCalledWith("d1", "org1");
        expect(window.location.search).toBe("");
        expect(open).toHaveBeenCalled();
        expect(host.querySelector("p")?.dataset.email).toBe(
            "priya@example.com",
        );
        expect(toast.showInfo).not.toHaveBeenCalled();
    });

    it("a draft that isn't waiting says so and opens nothing", async () => {
        search = new URLSearchParams("invite=gone");
        actions.readPreparedInvite.mockResolvedValue(null);
        const open = vi.fn();
        await act(async () => {
            root.render(<Probe open={open} />);
            await Promise.resolve();
        });
        expect(toast.showInfo).toHaveBeenCalledWith(NOT_WAITING);
        // No empty sheet: an email typed there could go to the wrong place.
        expect(open).not.toHaveBeenCalled();
    });

    it("a link for another business says to switch, reads nothing and keeps the link", async () => {
        search = new URLSearchParams("invite=d2&business=org2");
        window.history.replaceState(
            null,
            "",
            "/settings/people?invite=d2&business=org2",
        );
        const open = vi.fn();
        await act(async () => {
            root.render(<Probe open={open} />);
            await Promise.resolve();
        });
        expect(toast.showInfo).toHaveBeenCalledWith(OTHER_BUSINESS);
        expect(actions.readPreparedInvite).not.toHaveBeenCalled();
        expect(open).not.toHaveBeenCalled();
        expect(window.location.search).toBe("?invite=d2&business=org2");
    });

    it("a role that can't send it is told why, with or without invite rights", async () => {
        const open = vi.fn();
        // No invite rights at all: nothing is read.
        search = new URLSearchParams("invite=d3&business=org1");
        window.history.replaceState(
            null,
            "",
            "/settings/people?invite=d3&business=org1",
        );
        await act(async () => {
            root.render(<Probe open={open} enabled={false} />);
            await Promise.resolve();
        });
        expect(toast.showInfo).toHaveBeenLastCalledWith(NOT_YOUR_ROLE);
        expect(actions.readPreparedInvite).not.toHaveBeenCalled();
        expect(window.location.search).toBe("");
        // A custom role with invite rights: the API says it's the role.
        search = new URLSearchParams("invite=d4");
        actions.readPreparedInvite.mockResolvedValue("role");
        await act(async () => {
            root.render(<Probe open={open} />);
            await Promise.resolve();
        });
        expect(toast.showInfo).toHaveBeenLastCalledWith(NOT_YOUR_ROLE);
        expect(open).not.toHaveBeenCalled();
    });
});
