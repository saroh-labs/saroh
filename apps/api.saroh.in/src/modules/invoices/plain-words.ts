import { SECRET_LINK_SLOT } from "../communications/transactional";

// Kept apart from invoice-reminder-sample: its unit spec must not load the database client.
/** The email's HTML as the words a person reads, the link named. */
export function plainWords(html: string): string {
    return (
        html
            .split(SECRET_LINK_SLOT)
            .join("[their own link]")
            .replace(/<a [^>]*>[^<]*<\/a>/g, "[their own link]")
            .replace(/<br\s*\/?>/g, " ")
            .replace(/<\/p>\s*/g, "\n")
            // A space, never nothing: a tag can't be rebuilt from what is left,
            // and the lines are trimmed below.
            .replace(/<[^>]+>/g, " ")
            .replace(/&#39;/g, "'")
            .replace(/&quot;/g, '"')
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&amp;/g, "&")
            .split("\n")
            .map((line) => line.replace(/\s+/g, " ").trim())
            .filter(Boolean)
            .join("\n")
    );
}
