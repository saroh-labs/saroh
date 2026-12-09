import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { NameResult, SignedInCustomer, SignInApi } from "./api";
import { SignInSheet } from "./sign-in-sheet";

/**
 * The one question after a first sign-in: "Your name", asked only of
 * a customer who has none, saved before the flow that opened the sheet
 * goes on.
 */
const NEW: SignedInCustomer = { email: "farah@example.in", name: null };
const NAMED: SignedInCustomer = { email: "farah@example.in", name: "Farah" };
const OFFLINE = "We couldn't reach the business. Try again in a moment.";

function setup(
    input: {
        customer?: SignedInCustomer;
        save?: NameResult | "throws" | "none";
        purpose?: "book" | "sign-in" | "change-email";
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
        }),
        ...(input.save === "none" ? {} : { updateName }),
    };
    const onClose = vi.fn();
    const onSignedIn = vi.fn();
    render(
        <SignInSheet
            open
            onClose={onClose}
            options={{
                businessName: "Kavi Dental",
                phone: null,
                challenge: { required: false, siteKey: null },
            }}
            api={api}
            purpose={input.purpose}
            onSignedIn={onSignedIn}
        />,
    );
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

describe("SignInSheet: the name after a first sign-in", () => {
    it("asks a customer with no name, focused and labelled, before handing them over", async () => {
        const { onSignedIn, onClose } = setup();
        await signIn();
        expect(
            screen.getByRole("dialog", { name: "What's your name?" }),
        ).toBeInTheDocument();
        expect(nameField()).toHaveFocus();
        expect(nameField()).toHaveAttribute("autocomplete", "name");
        // Nothing to save until something is typed.
        expect(save()).toBeDisabled();
        expect(screen.queryByLabelText("Code")).toBeNull();
        expect(onSignedIn).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });

    it("saves on Enter and hands over the customer with their name", async () => {
        const { updateName, onSignedIn, onClose } = setup();
        await signIn();
        fireEvent.change(nameField(), { target: { value: "  Farah Khan " } });
        // Enter in the field submits its form.
        await settle(() => fireEvent.submit(formOf(nameField())));
        expect(updateName).toHaveBeenCalledWith("Farah Khan");
        expect(onSignedIn).toHaveBeenCalledWith({
            ...NEW,
            name: "Farah Khan",
        });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("never asks a customer who has a name", async () => {
        const { updateName, onSignedIn } = setup({ customer: NAMED });
        await signIn();
        expect(screen.queryByLabelText("Your name")).toBeNull();
        expect(onSignedIn).toHaveBeenCalledWith(NAMED);
        expect(updateName).not.toHaveBeenCalled();
    });

    it("asks nothing where the site can't save a name, or on Me's errands", async () => {
        const without = setup({ save: "none" });
        await signIn();
        expect(without.onSignedIn).toHaveBeenCalledWith(NEW);
        cleanup();
        const errand = setup({ purpose: "change-email" });
        await signIn("New email");
        expect(errand.onSignedIn).toHaveBeenCalledWith(NEW);
    });

    it("says why a save failed, keeps what was typed, and saves on the next try", async () => {
        const { updateName, onSignedIn } = setup({
            save: { ok: false, message: "Enter your name" },
        });
        await signIn();
        fireEvent.change(nameField(), { target: { value: "Farah" } });
        await settle(() => fireEvent.click(save()));
        expect(screen.getByRole("alert")).toHaveTextContent("Enter your name");
        expect(nameField()).toHaveValue("Farah");
        expect(onSignedIn).not.toHaveBeenCalled();
        updateName.mockResolvedValue({ ok: true, customer: NAMED });
        await settle(() => fireEvent.click(save()));
        expect(onSignedIn).toHaveBeenCalledWith(NAMED);
    });

    it("says so when the site's server can't be reached", async () => {
        setup({ save: "throws" });
        await signIn();
        fireEvent.change(nameField(), { target: { value: "Farah" } });
        await settle(() => fireEvent.click(save()));
        expect(screen.getByRole("alert")).toHaveTextContent(OFFLINE);
    });

    it("closed without a name, they are still signed in: the caller is told", async () => {
        const { onSignedIn, onClose, updateName } = setup();
        await signIn();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onSignedIn).toHaveBeenCalledWith(NEW);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(updateName).not.toHaveBeenCalled();
    });
});
