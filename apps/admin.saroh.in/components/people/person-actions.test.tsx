/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/people-actions", () => ({}));
vi.mock("@/lib/team-actions", () => ({}));

import { InvitationActions } from "./person-actions";

describe("InvitationActions", () => {
    it("offers Resend and Withdraw on an invitation", () => {
        render(
            <InvitationActions
                organizationId="org_1"
                invitationId="inv_1"
                label="a@example.com"
            />,
        );
        expect(screen.getByRole("button", { name: "Resend" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Withdraw" })).toBeTruthy();
    });

    it("offers no Resend on an Owner invitation, which the API refuses", () => {
        render(
            <InvitationActions
                organizationId="org_1"
                invitationId="inv_1"
                label="a@example.com"
                canResend={false}
            />,
        );
        expect(screen.queryByRole("button", { name: "Resend" })).toBeNull();
        expect(screen.getByRole("button", { name: "Withdraw" })).toBeTruthy();
    });
});
