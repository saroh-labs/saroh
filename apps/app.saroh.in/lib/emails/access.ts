import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type {
    EmailDetail,
    EmailDetailAsk,
    EmailList,
    EmailOverview,
    EmailSender,
    EmailSends,
    EmailSendsAsk,
    EmailStops,
    EmailStopsAsk,
    TestAddress,
} from "./queries";
import {
    emailDetailRead,
    emailListRead,
    emailOverviewRead,
    emailSenderRead,
    emailSendsRead,
    emailStopsRead,
    emailTestAddressesRead,
} from "./queries";
import {
    readEmailDetail,
    readEmailList,
    readEmailOverview,
    readEmailSender,
    readEmailSends,
    readEmailStops,
    readTestAddresses,
} from "./service";

/**
 * The Emails area on the server (DEC-259, DEC-303): what `/api/emails/*`
 * answer, to whoever may read messages (`message:read`), as the layout
 * decides. The API checks the same on every call.
 */
export async function mayReadEmails(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

/** Who may send a test, and so see who it can go to (`comms:manage`). */
export async function maySendEmailTests(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "comms:manage");
}

type NoAsk = Parameters<typeof emailListRead.options>[1];

export const emailListServer: ServerRead<NoAsk, EmailList> = {
    read: emailListRead,
    service: readEmailList,
};

export const emailDetailServer: ServerRead<EmailDetailAsk, EmailDetail> = {
    read: emailDetailRead,
    service: ({ key }) => readEmailDetail(key),
};

export const emailSenderServer: ServerRead<NoAsk, EmailSender> = {
    read: emailSenderRead,
    service: readEmailSender,
};

export const emailTestAddressesServer: ServerRead<NoAsk, TestAddress[]> = {
    read: emailTestAddressesRead,
    service: readTestAddresses,
};

export const emailSendsServer: ServerRead<EmailSendsAsk, EmailSends> = {
    read: emailSendsRead,
    service: ({ key, cursor }) => readEmailSends(key, cursor),
};

export const emailOverviewServer: ServerRead<NoAsk, EmailOverview> = {
    read: emailOverviewRead,
    service: readEmailOverview,
};

export const emailStopsServer: ServerRead<EmailStopsAsk, EmailStops> = {
    read: emailStopsRead,
    service: ({ key }) => readEmailStops(key),
};
