import "server-only";

import type { EmailLook } from "@saroh/email-blocks";

import type { CrmResult } from "@/lib/api/http";
import { getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    EmailDetail,
    EmailList,
    EmailOverview,
    EmailSender,
    EmailSends,
    EmailStops,
    LookState,
    TestAddress,
} from "./queries";

/**
 * The Emails API (ADR-012): reads need `message:read`, writes
 * `comms:manage`; the API decides both. A 404 is null, a 403 the
 * `forbidden()` interrupt, anything else throws (`getJson`).
 */
const PATH = "/customer-emails";

async function read<T>(path: string): Promise<T | null> {
    const base = await orgBase();
    return base ? getJson<T>(`${base}${PATH}${path}`) : null;
}

export const readEmailList = () => read<EmailList>("");

export const readEmailDetail = (key: string) =>
    read<EmailDetail>(`/${encodeURIComponent(key)}`);

export const readEmailSender = () => read<EmailSender>("/sender");

export const readTestAddresses = () => read<TestAddress[]>("/test-addresses");
export const readEmailSends = (key: string, cursor?: string) =>
    read<EmailSends>(
        `/${encodeURIComponent(key)}/sends${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    );

export const readEmailOverview = () => read<EmailOverview>("/overview");

export const readEmailStops = (key: string) =>
    read<EmailStops>(`/${encodeURIComponent(key)}/stops`);

const SAVE_FAILED = "Couldn't save that. Try again.";

export function patchEmailSender(change: {
    fromName?: string | null;
    replyTo?: string | null;
}): Promise<CrmResult<EmailSender>> {
    return mutate<EmailSender>(`${PATH}/sender`, "PATCH", change, SAVE_FAILED);
}

/** The look's draft, then publishing it: the next sends take it. */
export async function saveLook(
    look: EmailLook,
    revision: number,
): Promise<CrmResult<LookState>> {
    const draft = await mutate<LookState>(
        `${PATH}/look/draft`,
        "PUT",
        { look, revision },
        SAVE_FAILED,
    );
    if (!draft.ok) return draft;
    // An API that answers the PUT with no body publishes what was sent.
    const answered = draft.data as Partial<LookState> | undefined;
    return mutate<LookState>(
        `${PATH}/look/publish`,
        "POST",
        { revision: answered?.revision ?? revision },
        "Saved, but not live yet. Try Save again.",
    );
}

const at = (key: string, message: string) =>
    `${PATH}/${encodeURIComponent(key)}/messages/${encodeURIComponent(message)}`;

/** To the sender, or to `memberUserId` (another member of the business). */
export function sendTestEmail(
    key: string,
    message: string,
    memberUserId?: string,
): Promise<CrmResult<{ sentTo: string }>> {
    return mutate<{ sentTo: string }>(
        `${at(key, message)}/test`,
        "POST",
        memberUserId ? { memberUserId } : {},
        "Couldn't send the test. Try again.",
    );
}

export function resetEmailWording(
    key: string,
    message: string,
): Promise<CrmResult<unknown>> {
    return mutate(
        `${at(key, message)}/reset`,
        "POST",
        {},
        "Couldn't put Saroh's wording back. Try again.",
    );
}
