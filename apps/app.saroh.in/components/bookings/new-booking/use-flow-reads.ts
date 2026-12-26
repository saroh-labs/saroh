"use client";

import { useEffect, useState } from "react";

import { packsFor } from "@/lib/class-packs/actions";
import type { PackPurchase } from "@/lib/class-packs/service";
import { listAvailability, membershipCreditFor } from "@/lib/services/actions";
import type { DeskMembership } from "@/lib/services/service";
import type { PickerSlot } from "@/lib/services/time-picker";
import { PICKER_DAYS } from "@/lib/services/time-picker";

/**
 * Who they'll see, each with when they are next free (BKMNewBookingStep3):
 * the service's free times over the picker's two weeks, read once the
 * step is open. Null until read, for another service, or when the read
 * failed: then nobody is said to have no free time.
 */
export function useNextFree(
    serviceId: string | null,
    open: boolean,
    now: number,
): PickerSlot[] | null {
    const [read, setRead] = useState<{
        serviceId: string;
        slots: PickerSlot[] | null;
    } | null>(null);
    useEffect(() => {
        if (!open || !serviceId) return;
        let live = true;
        const to = now + PICKER_DAYS * 24 * 60 * 60 * 1000;
        listAvailability(
            serviceId,
            new Date(now).toISOString(),
            new Date(to).toISOString(),
        ).then(
            (slots) => {
                if (live) setRead({ serviceId, slots });
            },
            () => {
                if (live) setRead({ serviceId, slots: null });
            },
        );
        return () => {
            live = false;
        };
    }, [open, serviceId, now]);
    return read?.serviceId === serviceId ? read.slots : null;
}

/**
 * The customer's class packs for the service (ADR-007), keyed
 * `contact:service` so a stale read for someone else is never shown;
 * `reload` reads them again (a pack refused at Book). Empty until read.
 * `failed` when they couldn't be read: the flow says so, rather than
 * booking someone who holds a pack as unpaid without a word.
 */
export function useHeldPacks(
    key: string | null,
    reload: number,
): { packs: PackPurchase[]; failed: boolean } {
    const [held, setHeld] = useState<{
        key: string;
        reload: number;
        packs: PackPurchase[] | null;
    } | null>(null);
    useEffect(() => {
        if (!key) return;
        let live = true;
        const [forContact = "", forService = ""] = key.split(":");
        void packsFor(forContact, forService)
            .catch(() => null)
            .then((found) => {
                if (live) setHeld({ key, reload, packs: found });
            });
        return () => {
            live = false;
        };
    }, [key, reload]);
    const now = held?.key === key && held.reload === reload ? held : null;
    return {
        packs: now?.packs ?? [],
        failed: now !== null && now.packs === null,
    };
}

/**
 * The membership this class can come out of for the customer at that time
 * (DEC-315), as the site offers it; null until read, for none, or for a
 * stale read of another customer, class or time.
 */
export function useMembershipCredit(
    read: { serviceId: string; contactId: string; startAt: string } | null,
): DeskMembership | null {
    const key = read
        ? `${read.serviceId}|${read.contactId}|${read.startAt}`
        : null;
    const [held, setHeld] = useState<{
        key: string;
        credit: DeskMembership | null;
    } | null>(null);
    useEffect(() => {
        if (!read || !key) return;
        let live = true;
        void membershipCreditFor(read.serviceId, read.contactId, read.startAt)
            .catch(() => null)
            .then((credit) => {
                if (live) setHeld({ key, credit });
            });
        return () => {
            live = false;
        };
        // `key` names everything `read` holds.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);
    return held?.key === key ? held.credit : null;
}
