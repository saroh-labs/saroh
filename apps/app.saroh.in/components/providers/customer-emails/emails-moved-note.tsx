"use client";

import { Button } from "@saroh/ui/button";
import { IconButton } from "@saroh/ui/icon-button";
import { IntentLink } from "@saroh/ui/intent-link";
import { Notice } from "@saroh/ui/notice";
import { X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const KEY = "saroh:integrations:emails-moved-closed";
const EVENT = "saroh:integrations:emails-moved-closed";

/**
 * Integrations once Emails is on (EMM3): the one note that the customer
 * emails moved there. Closed, it stays closed in this browser for good,
 * kept in browser storage as the card-expiry banner keeps its close
 * (DEC-290); for this visit only where storage refuses.
 */
export function EmailsMovedNote() {
    const [here, setHere] = useState(false);
    const kept = useSyncExternalStore(subscribe, readClosed, () => true);
    if (kept || here) return null;
    return (
        <Notice
            tone="info"
            title="Emails to your customers moved to Emails."
            action={
                <div className="flex items-center gap-1">
                    <Button asChild variant="outline" size="sm">
                        <IntentLink href="/emails">Open Emails</IntentLink>
                    </Button>
                    <IconButton
                        label="Close"
                        icon={<X />}
                        onClick={() => {
                            try {
                                window.localStorage.setItem(KEY, "1");
                                window.dispatchEvent(new Event(EVENT));
                            } catch {
                                setHere(true);
                            }
                        }}
                    />
                </div>
            }
        >
            Your switches came with them. Nothing changed for your customers.
        </Notice>
    );
}

function readClosed(): boolean {
    try {
        return window.localStorage.getItem(KEY) === "1";
    } catch {
        return false;
    }
}

function subscribe(change: () => void) {
    window.addEventListener(EVENT, change);
    window.addEventListener("storage", change);
    return () => {
        window.removeEventListener(EVENT, change);
        window.removeEventListener("storage", change);
    };
}
