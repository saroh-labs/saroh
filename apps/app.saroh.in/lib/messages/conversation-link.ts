/**
 * "Who is this?" (WA17, DEC-306): who a chat may be. Client-safe types and
 * words; the read is `linkSuggestionsRead` in `queries.ts`.
 * An exact phone is a match; a name is only ever a suggestion.
 */
export interface LinkCandidate {
    contactId: string;
    name: string | null;
    email: string | null;
    phone: string | null;
    /** `typed`: the number a website visitor typed, not checked by anyone. */
    matchedOn: "phone" | "typed" | "name";
}

export interface LinkSuggestions {
    conversation: {
        id: string;
        phone: string | null;
        profileName: string | null;
        contactId: string | null;
    };
    candidates: LinkCandidate[];
}

/** "Who is @rohan.runs?": the handle or number the chat came from. */
export function chatName(c: LinkSuggestions["conversation"]): string {
    // An empty profile name is no name.
    const handle = c.profileName?.trim();
    if (handle) return handle;
    return c.phone ?? "this";
}

/** Why a candidate is offered, in words. */
export function candidateWhy(c: LinkCandidate): string {
    const how =
        c.matchedOn === "phone"
            ? "Same number"
            : c.matchedOn === "typed"
              ? "The number they typed"
              : "Similar name";
    const what = c.phone ?? c.email;
    return what ? `${how} · ${what}` : how;
}
