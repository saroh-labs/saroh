import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FoundAs, NameResult, SignedInCustomer, SignInApi } from "./api";
import { NameAsk, onScanPage } from "./name-ask";
import { askNameOf, tellFound } from "./name-step";
import { SignInSheet } from "./sign-in-sheet";

const refresh = vi.fn();
let pathname = "/";
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh }),
    usePathname: () => pathname,
}));

afterEach(() => {
    askNameOf(null);
    tellFound(null);
    pathname = "/";
    refresh.mockClear();
});

/**
 * The one question after a first sign-in: "Your name", asked only of
 * a customer who has none. The sign-in hands over and closes as before
 * (the page redraws signed in and takes it away); the site's frame
 * (`NameAsk`) asks.
 */
const NEW: SignedInCustomer = { email: "farah@example.in", name: null };
const NAMED: SignedInCustomer = { email: "farah@example.in", name: "Farah" };
const OFFLINE = "We couldn't reach the business. Try again in a moment.";

function setup(
    input: {
        customer?: SignedInCustomer;
        save?: NameResult | "throws" | "none";
        purpose?: "book" | "sign-in" | "change-email";
        found?: FoundAs;
    } = {},
) {
    const updateName = vi.fn<NonNullable<SignInApi["updateName"]>>();
    if (input.save === "throws") updateName.mockRejectedValue(new Error("x"));
    else {
        updateName.mockResolvedValue(
            input.save === undefined || input.save === "none"
                ? { ok: true, customer: { ...NEW, name: "Farah Khan" } }
                : input.save,
        );
    }
    const api: SignInApi = {
        requestCode: vi
            .fn<SignInApi["requestCode"]>()
            .mockResolvedValue({ ok: true, resendAfterSeconds: 30 }),
        verifyCode: vi.fn<SignInApi["verifyCode"]>().mockResolvedValue({
            ok: true,
            customer: input.customer ?? NEW,
            ...(input.found ? { found: input.found } : {}),
        }),
        ...(input.save === "none" ? {} : { updateName }),
    };
    const onClose = vi.fn();
    const onSignedIn = vi.fn();
    function Page() {
        const [open, setOpen] = useState(true);
        return (
            <>
                <SignInSheet
                    open={open}
                    onClose={() => {
                        onClose();
                        setOpen(false);
                    }}
                    options={{
                        businessName: "Kavi Dental",
                        phone: null,
                        challenge: { required: false, siteKey: null },
                    }}
                    api={api}
                    purpose={input.purpose}
                    onSignedIn={onSignedIn}
                />
                <NameAsk businessName="Kavi Dental" api={api} />
            </>
        );
    }
    render(<Page />);
    return { updateName, onClose, onSignedIn };
}

async function settle(run: () => void) {
    await act(async () => {
        run();
        await Promise.resolve();
    });
}

async function signIn(label = "Email") {
    fireEvent.change(screen.getByLabelText(label), {
        target: { value: "farah@example.in" },
    });
    await settle(() =>
        fireEvent.click(screen.getByRole("button", { name: "Send code" })),
    );
    await settle(() =>
        fireEvent.change(screen.getByLabelText("Code"), {
            target: { value: "123456" },
        }),
    );
}

/** The form a field submits when Enter is pressed in it. */
function formOf(field: HTMLElement): HTMLFormElement {
    const form = field.closest("form");
    if (!form) throw new Error("the field is not in a form");
    return form;
}

const nameField = () => screen.getByLabelText("Your name");
const save = () => screen.getByRole("button", { name: "Save and continue" });

describe("a sign-in that found them (DEC-319)", () => {
    it("says once that the business already had their membership, and Close takes it away", async () => {
        setup({ customer: NAMED, found: "membership" });
        await signIn();
        const line = screen.getByRole("status");
        expect(line.textContent).toContain(
            "We found your membership at Kavi Dental.",
        );
        await settle(() =>
            fireEvent.click(screen.getByRole("button", { name: "Close" })),
        );
        expect(screen.queryByRole("status")).toBeNull();
    });

    it("says nothing for a new customer or a later sign-in", async () => {
        setup({ customer: NAMED });
        await signIn();
        expect(screen.queryByText(/We found your/)).toBeNull();
    });
});

describe("the name after a first sign-in", () => {
    it("signs them in and closes, then asks a customer with no name, focused and labelled", async () => {
        const { onSignedIn, onClose } = setup();
        await signIn();
        expect(onSignedIn).toHaveBeenCalledWith(NEW);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(
            screen.getByRole("dialog", { name: "What's your name?" }),
        ).toBeInTheDocument();
        expect(screen.getAllByRole("dialog")).toHaveLength(1);
        expect(nameField()).toHaveFocus();
        expect(nameField()).toHaveAttribute("autocomplete", "name");
        // Nothing to save until something is typed.
        expect(save()).toBeDisabled();
    });

    it("saves on Enter, reads the page again and goes", async () => {
        const { updateName } = setup();
        await signIn();
        fireEvent.change(nameField(), { target: { value: "  Farah Khan " } });
        // Enter in the field submits its form.
        await settle(() => fireEvent.submit(formOf(nameField())));
        expect(updateName).toHaveBeenCalledWith("Farah Khan");
        expect(refresh).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("never asks over the desk poster's scan page, which has its own Not you?", async () => {
        pathname = "/in";
        setup();
        await signIn();
        expect(
            screen.queryByRole("dialog", { name: "What's your name?" }),
        ).not.toBeInTheDocument();
        expect(onScanPage("/in/tablet")).toBe(true);
        expect(onScanPage("/in/")).toBe(true);
        expect(onScanPage("/inside")).toBe(false);
        expect(onScanPage("/classes/in-person")).toBe(false);
    });

    it("never asks a customer who has a name", async () => {
        const { updateName, onSignedIn } = setup({ customer: NAMED });
        await signIn();
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(onSignedIn).toHaveBeenCalledWith(NAMED);
        expect(updateName).not.toHaveBeenCalled();
    });

    it("asks nothing where the site can't save a name, or on Me's errands", async () => {
        const without = setup({ save: "none" });
        await signIn();
        expect(without.onSignedIn).toHaveBeenCalledWith(NEW);
        expect(screen.queryByRole("dialog")).toBeNull();
        cleanup();
        const errand = setup({ purpose: "change-email" });
        await signIn("New email");
        expect(errand.onSignedIn).toHaveBeenCalledWith(NEW);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("says why a save failed, keeps what was typed, and saves on the next try", async () => {
        const { updateName } = setup({
            save: { ok: false, message: "Enter your name" },
        });
        await signIn();
        fireEvent.change(nameField(), { target: { value: "Farah" } });
        await settle(() => fireEvent.click(save()));
        expect(screen.getByRole("alert")).toHaveTextContent("Enter your name");
        expect(nameField()).toHaveValue("Farah");
        updateName.mockResolvedValue({ ok: true, customer: NAMED });
        await settle(() => fireEvent.click(save()));
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("says so when the site's server can't be reached", async () => {
        setup({ save: "throws" });
        await signIn();
        fireEvent.change(nameField(), { target: { value: "Farah" } });
        await settle(() => fireEvent.click(save()));
        expect(screen.getByRole("alert")).toHaveTextContent(OFFLINE);
    });

    it("closed without a name, the question goes and nothing is saved", async () => {
        const { updateName } = setup();
        await signIn();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(updateName).not.toHaveBeenCalled();
    });
});
