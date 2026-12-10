import type { RenderedEnquiry } from "@saroh/block-contract";
import { BLOCK_META } from "@saroh/block-contract";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import EnquirySection, { fieldProblems } from "./enquiry";

/*
 * The 5 Dec enquiry layouts (U6): the same form in a frame, each box's
 * problem said under it with a line over Send, the thanks in place of the
 * form, and a choice field that sends the option picked.
 */

const reason = BLOCK_META.enquiry.fixtures.reason as RenderedEnquiry;
const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
});

function type(label: string, value: string) {
    fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), {
        target: { value },
    });
}

describe("enquiry layouts (U6)", () => {
    it("sets name and email side by side, says (needed), and the line beside Send", () => {
        const { container } = render(
            <EnquirySection
                content={{
                    variant: "split",
                    formId: "form_1",
                    replyLine: "We reply within a day.",
                    fields: [
                        { name: "name", label: "Your name", type: "text" },
                        {
                            name: "email",
                            label: "Email",
                            type: "email",
                            required: true,
                        },
                        { name: "message", label: "Message", type: "textarea" },
                    ],
                }}
            />,
        );
        const form = container.querySelector("form");
        expect(form?.className).toContain("sm:grid-cols-2");
        const box = (label: RegExp) =>
            screen.getByLabelText(label).closest("div")?.className ?? "";
        expect(box(/^Your name/)).not.toContain("sm:col-span-full");
        expect(box(/^Email/)).not.toContain("sm:col-span-full");
        expect(box(/^Message/)).toContain("sm:col-span-full");
        expect(form?.textContent).toContain("Email (needed)");
        expect(form?.textContent).not.toContain("*");
        expect(
            container.querySelector("[data-enquiry-reply-line]")?.textContent,
        ).toBe("We reply within a day.");
    });

    it("says each box's problem under it, and sends nothing", async () => {
        const fetch = vi.fn();
        globalThis.fetch = fetch;
        render(<EnquirySection content={reason} />);
        type("Email", "pooja@example");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Send" }));
            await Promise.resolve();
        });
        expect(fetch).not.toHaveBeenCalled();
        const errors = Array.from(
            document.querySelectorAll("[data-field-error]"),
            (e) => e.textContent,
        );
        expect(errors).toEqual([
            "Pick one of the choices.",
            "That email doesn't look right. Check for a missing @ or a typo.",
            "Please fill in message.",
        ]);
        expect(screen.getByLabelText(/^Email/)).toHaveAttribute(
            "aria-invalid",
            "true",
        );
        expect(screen.getByRole("alert").textContent).toBe(
            "3 boxes need a look before this can go. Nothing was sent yet.",
        );
    });

    it("sends the picked choice, then thanks in place of the form", async () => {
        const fetch = vi.fn(() =>
            Promise.resolve(new Response("{}", { status: 201 })),
        );
        globalThis.fetch = fetch;
        render(<EnquirySection content={reason} />);
        // The reason leads the form, as chips that are radio buttons.
        expect(document.querySelector("form fieldset[data-choice-field]")).toBe(
            document.querySelector("form")?.firstElementChild,
        );
        fireEvent.click(screen.getByRole("radio", { name: "A group booking" }));
        type("Email", "pooja@example.com");
        type("Message", "Twelve of us on Saturday.");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Send" }));
            await Promise.resolve();
        });
        const body = JSON.parse(
            (fetch.mock.calls[0] as unknown as [string, { body: string }])[1]
                .body,
        ) as { data: Record<string, string> };
        expect(body.data.about).toBe("A group booking");
        expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
        expect(screen.getByRole("status").textContent).toContain(
            "Your message was sent.",
        );
    });

    it("puts the API's refusal under the box it names", async () => {
        globalThis.fetch = vi.fn(() =>
            Promise.resolve(
                new Response(
                    JSON.stringify({
                        error: {
                            details: {
                                field: "about",
                                reason: "invalid_choice",
                            },
                        },
                    }),
                    { status: 400 },
                ),
            ),
        );
        render(<EnquirySection content={reason} />);
        fireEvent.click(screen.getByRole("radio", { name: "An order" }));
        type("Email", "pooja@example.com");
        type("Message", "Hello");
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Send" }));
            await Promise.resolve();
        });
        expect(
            document.querySelector("fieldset [data-field-error]")?.textContent,
        ).toBe("Pick one of the choices.");
    });

    it("a choice must be one of its options", () => {
        expect(
            fieldProblems(reason.fields, {
                about: "Free text",
                email: "a@b.co",
                message: "x",
            }),
        ).toEqual({ about: "Pick one of the choices." });
    });

    it("split lists the ways to reach beside the form", () => {
        render(
            <EnquirySection
                content={BLOCK_META.enquiry.fixtures.split as RenderedEnquiry}
                reach={{
                    phone: "+441134960000",
                    whatsapp: null,
                    email: "hello@example.com",
                }}
            />,
        );
        expect(
            screen.getByRole("link", { name: "hello@example.com" }),
        ).toHaveAttribute("href", "mailto:hello@example.com");
        expect(document.querySelector("#enquiry form")).not.toBeNull();
    });

    it("the stacked default says each box's problem under it too (DEC-295, board FTB-Enquiry A)", async () => {
        globalThis.fetch = vi.fn(() =>
            Promise.resolve(new Response("{}", { status: 201 })),
        );
        render(
            <EnquirySection
                content={BLOCK_META.enquiry.fixtures.default as RenderedEnquiry}
            />,
        );
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Send" }));
            await Promise.resolve();
        });
        expect(document.querySelector("[data-field-error]")).not.toBeNull();
        expect(globalThis.fetch).not.toHaveBeenCalled();
    });
});
