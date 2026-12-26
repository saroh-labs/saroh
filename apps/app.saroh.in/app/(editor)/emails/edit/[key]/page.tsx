import { notFound } from "next/navigation";

import { EmailEditor } from "@/components/emails/editor/email-editor";
import { readEmail, readEmailSender } from "@/lib/email-editor/service";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import { requireSession } from "@/lib/session";

export const metadata = { title: "Editing · Emails" };

/**
 * The email editor (ADR-012, DEC-303, U12): one email of the business,
 * read whole (its messages, Saroh's words, the drafts, the Look), then
 * edited in the browser; saves and Publish go through Server Actions.
 * Like the site editor, not a React Query route: the editor holds the
 * draft, and each save answers with the email as the API now has it.
 * `?message=` opens one of a row's messages (Reminder, Payment received).
 */
export default async function EmailEditorPage({
    params,
    searchParams,
}: {
    params: Promise<{ key: string }>;
    searchParams: Promise<{ message?: string }>;
}) {
    const [{ key }, { message }] = await Promise.all([params, searchParams]);
    await requireSession();
    const [organization, email, sender] = await Promise.all([
        activeOrganizationOnce(),
        readEmail(key),
        readEmailSender(),
    ]);
    if (!organization || !email || email.messages.length === 0) notFound();
    const name = sender?.fromName ?? email.look.brand.name;
    return (
        <EmailEditor
            orgId={organization.id}
            initial={email}
            initialMessage={message ?? email.messages[0].key}
            from={
                sender?.replyTo
                    ? `${name} · replies to ${sender.replyTo}`
                    : name
            }
        />
    );
}
