import type { AskAiInfoCard } from "@saroh/api-contract";
import { MEDIA } from "@saroh/auth/security-headers";
import type { AiLink } from "@saroh/ui/ai-cards";
import { AnswerCard as SharedAnswerCard } from "@saroh/ui/ai-cards";
import { IntentLink } from "@saroh/ui/intent-link";

/**
 * The cards under an answer (14 Nov; style A, DEC-308): the shared AI
 * cards (`@saroh/ui/ai-cards`), the same ones the AI apps show, drawn with
 * the app's links and only covers on Saroh's own media host.
 */

export { phoneLayout } from "@saroh/ui/ai-cards";

/** Where business media is served from: the CSP's own list, so the two can't drift. */
export const MEDIA_ORIGINS: readonly string[] = MEDIA;

/** A cover on Saroh's media host, else null. */
export function mediaSrc(url: string | null): string | null {
    if (!url) return null;
    try {
        const u = new URL(url);
        return MEDIA_ORIGINS.includes(u.origin) ? u.toString() : null;
    } catch {
        return null;
    }
}

const AppLink: AiLink = ({ href, className, children }) => (
    <IntentLink href={href} className={className}>
        {children}
    </IntentLink>
);

export function AnswerCard({
    card,
    onBook,
    phone = false,
}: {
    card: AskAiInfoCard;
    /** Book here on a free-times card (AF 4); absent, the card has none. */
    onBook?: (serviceId: string, startsAt: string) => Promise<void>;
    phone?: boolean;
}) {
    return (
        <SharedAnswerCard
            card={card}
            onBook={onBook}
            phone={phone}
            link={AppLink}
            imageSrc={mediaSrc}
        />
    );
}
