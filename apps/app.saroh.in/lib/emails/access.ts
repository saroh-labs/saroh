import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type {
    EmailDetail,
    EmailDetailAsk,
    EmailList,
    EmailSender,
} from "./queries";
import { emailDetailRead, emailListRead, emailSenderRead } from "./queries";
import { readEmailDetail, readEmailList, readEmailSender } from "./service";

/**
 * The Emails area on the server (DEC-259, DEC-303): what `/api/emails/*`
 * answer, to whoever may read messages (`message:read`), as the layout
 * decides. The API checks the same on every call.
 */
export async function mayReadEmails(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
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
