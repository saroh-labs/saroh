/**
 * The Messages area's map (DEC-306): Inbox on its own, then Send, Channels
 * and Settings. WhatsApp only for now (owner, 18 Dec): Website chat shows
 * only while its release switch is on ({@link visibleGroups}).
 */
export type MessagesSectionId =
    | "inbox"
    | "broadcasts"
    | "templates"
    | "automatic"
    | "costs"
    | "channels"
    | "whatsapp"
    | "chat"
    | "opt-in"
    | "quick-replies"
    | "team"
    | "api";

export interface MessagesSection {
    id: MessagesSectionId;
    label: string;
    href: string;
    /** What the section says while it holds nothing. */
    empty: { title: string; description: string };
}

export const MESSAGES_GROUPS: {
    label: string | null;
    sections: MessagesSection[];
}[] = [
    {
        label: null,
        sections: [
            {
                id: "inbox",
                label: "Inbox",
                href: "/messages",
                empty: {
                    title: "No conversations yet",
                    description:
                        "Messages your customers send you on WhatsApp show here, for your whole team to answer.",
                },
            },
        ],
    },
    {
        label: "Send",
        sections: [
            {
                id: "broadcasts",
                label: "Broadcasts",
                href: "/messages/broadcasts",
                empty: {
                    title: "No broadcasts yet",
                    description:
                        "A broadcast sends one approved message to the customers who said yes to WhatsApp.",
                },
            },
            {
                id: "templates",
                label: "Templates",
                href: "/messages/templates",
                empty: {
                    title: "No templates yet",
                    description:
                        "WhatsApp asks for an approved template to start a conversation. Yours show here with Meta's answer.",
                },
            },
            {
                id: "automatic",
                label: "Automatic messages",
                href: "/messages/automatic",
                empty: {
                    title: "No automatic messages yet",
                    description:
                        "Booking and order updates can also go on WhatsApp, to customers who said yes to it.",
                },
            },
            {
                id: "costs",
                label: "Costs",
                href: "/messages/costs",
                empty: {
                    title: "No costs yet",
                    description:
                        "What Meta charges for your WhatsApp messages shows here, as Meta reports it.",
                },
            },
        ],
    },
    {
        label: "Channels",
        sections: [
            {
                id: "channels",
                label: "All channels",
                href: "/messages/channels",
                empty: {
                    title: "No channels yet",
                    description:
                        "Every way your customers reach you shows here, with what each needs.",
                },
            },
            {
                id: "whatsapp",
                label: "WhatsApp",
                href: "/messages/channels/whatsapp",
                empty: {
                    title: "No WhatsApp number connected yet",
                    description:
                        "Your business's own WhatsApp number, connected here, is where your customers' messages come from.",
                },
            },
            {
                id: "chat",
                label: "Website chat",
                href: "/messages/channels/chat",
                empty: {
                    title: "No website chat yet",
                    description:
                        "A chat on your website lets visitors write to you. Their messages land in the same inbox.",
                },
            },
        ],
    },
    {
        label: "Settings",
        sections: [
            {
                id: "opt-in",
                label: "Opt-in and QR",
                href: "/messages/settings/opt-in",
                empty: {
                    title: "No opt-in link yet",
                    description:
                        "A link and QR code customers use to say yes to your WhatsApp messages show here once your number is connected.",
                },
            },
            {
                id: "quick-replies",
                label: "Quick replies",
                href: "/messages/settings/quick-replies",
                empty: {
                    title: "No quick replies yet",
                    description:
                        "Answers your team saves once and types with a slash in any conversation.",
                },
            },
            {
                id: "team",
                label: "Team and alerts",
                href: "/messages/settings/team",
                empty: {
                    title: "No team settings yet",
                    description:
                        "Who gets a new conversation, and when the team hears about one nobody has answered.",
                },
            },
            {
                id: "api",
                label: "API and webhooks",
                href: "/messages/settings/api",
                empty: {
                    title: "No message webhooks yet",
                    description:
                        "Your own software can send messages and hear about new ones through Saroh's API.",
                },
            },
        ],
    },
];

export const MESSAGES_SECTIONS = MESSAGES_GROUPS.flatMap((g) => g.sections);

/** The groups to draw: Website chat left out unless it is released. */
export function visibleGroups(webchat: boolean): typeof MESSAGES_GROUPS {
    return webchat
        ? MESSAGES_GROUPS
        : MESSAGES_GROUPS.map((g) => ({
              ...g,
              sections: g.sections.filter((s) => s.id !== "chat"),
          }));
}

/** Which section the address is; the longest matching address wins. */
export function messagesSectionOf(pathname: string): MessagesSectionId {
    const hit = MESSAGES_SECTIONS.filter(
        (s) =>
            s.href !== "/messages" &&
            (pathname === s.href || pathname.startsWith(`${s.href}/`)),
    )
        .sort((a, b) => b.href.length - a.href.length)
        .at(0);
    return hit?.id ?? "inbox";
}
