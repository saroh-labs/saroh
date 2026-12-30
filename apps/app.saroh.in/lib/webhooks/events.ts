import type { WebhookEndpointView, WebhookEvent } from "@saroh/api-contract";
import { WEBHOOK_AUTO_OFF_AFTER } from "@saroh/api-contract";

/**
 * Notifications to your systems (webhooks): each event in the merchant's
 * words, and the read it needs, as the API checks it on subscribe and on
 * every send (`outbound-webhooks/emitter.ts`). The picker offers only the
 * events the person may read.
 */
export const EVENT_WORDS: Record<
    WebhookEvent,
    { label: string; read: string }
> = {
    "booking.created": { label: "New booking", read: "booking:read" },
    "booking.confirmed": { label: "Booking confirmed", read: "booking:read" },
    "booking.moved": { label: "Booking moved", read: "booking:read" },
    "booking.cancelled": { label: "Booking cancelled", read: "booking:read" },
    "order.created": { label: "New order", read: "order:read" },
    "order.paid": { label: "Order paid", read: "order:read" },
    "order.refunded": { label: "Order refunded in full", read: "order:read" },
    "order.status_changed": {
        label: "Order status changed",
        read: "order:read",
    },
    "customer.created": { label: "New customer", read: "contact:read" },
    "enquiry.received": { label: "New enquiry", read: "lead:read" },
    "message.received": { label: "New message", read: "message:read" },
    "message.status_changed": {
        label: "Message delivered or read",
        read: "message:read",
    },
};

/** Events of the Messages module: offered only while it is on (DEC-057). */
export const MESSAGE_EVENTS: readonly WebhookEvent[] = [
    "message.received",
    "message.status_changed",
];

/** What "Send a test" sends, in the log. */
const PING_LABEL = "Test message";

export function eventLabel(event: string): string {
    const words: Partial<Record<string, { label: string }>> = EVENT_WORDS;
    return words[event]?.label ?? PING_LABEL;
}

/** The events this person may subscribe to, in the picker's order. */
export function eventsFor(may: (action: string) => boolean): WebhookEvent[] {
    return (Object.keys(EVENT_WORDS) as WebhookEvent[]).filter((e) =>
        may(EVENT_WORDS[e].read),
    );
}

export type EndpointState = "working" | "off" | "turned-off";

/** Working, switched off by a person, or turned off by Saroh after failures. */
export function endpointState(endpoint: WebhookEndpointView): EndpointState {
    if (endpoint.enabled) return "working";
    // Saroh switches off only at the limit; fewer failures means a person did.
    return endpoint.disabledAt &&
        endpoint.failureStreak >= WEBHOOK_AUTO_OFF_AFTER
        ? "turned-off"
        : "off";
}

/** An address as its row shows it: the host and path, no scheme. */
export function addressLine(url: string): string {
    return url.replace(/^https:\/\//i, "").replace(/\/$/, "");
}
