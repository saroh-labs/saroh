"use client";

import { Input } from "@saroh/ui/input";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import { initials } from "@/lib/check-in/today-words";
import { findCustomers } from "@/lib/customers/actions";
import type { CustomerSearchResult } from "@/lib/customers/picker";

/**
 * Find someone by name or phone (FD-VG2-3-Today-Flow): the search Check
 * someone in uses, and Link to a customer on an order (DEC-316). The API
 * matches (`GET contacts/search`); a row is a tap target 56px high.
 */
export function PersonSearch({
    open,
    onPick,
    nobody,
}: {
    /** Searches only while shown. */
    open: boolean;
    onPick: (person: CustomerSearchResult) => void;
    /** After "Nobody by that name or number.", e.g. an Add link. */
    nobody?: ReactNode;
}) {
    const [q, setQ] = useState("");
    const [results, setResults] = useState<CustomerSearchResult[] | null>(null);
    const [searchFailed, setSearchFailed] = useState(false);

    useEffect(() => {
        if (!open) return;
        let live = true;
        const t = setTimeout(() => {
            findCustomers(q).then(
                (r) => {
                    if (!live) return;
                    setSearchFailed(!r.ok);
                    setResults(r.ok ? r.results : []);
                },
                () => live && setSearchFailed(true),
            );
        }, 200);
        return () => {
            live = false;
            clearTimeout(t);
        };
    }, [q, open]);

    return (
        <div className="space-y-3">
            <Input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name or phone"
                aria-label="Name or phone"
            />
            {searchFailed ? (
                <p data-ph-unmask="" className="text-sm text-destructive">
                    Couldn’t search. Try again.
                </p>
            ) : results?.length === 0 && q.trim() ? (
                <p className="text-sm text-muted-foreground">
                    Nobody by that name or number. {nobody}
                </p>
            ) : (
                <ul className="divide-y divide-border">
                    {(results ?? []).map((r) => {
                        const name = r.name ?? r.email ?? r.phone ?? "Someone";
                        return (
                            <li key={r.id}>
                                <button
                                    type="button"
                                    onClick={() => onPick(r)}
                                    className="flex min-h-14 w-full items-center gap-3 px-1 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <span
                                        aria-hidden
                                        className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold"
                                    >
                                        {initials(name)}
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block font-medium">
                                            {name}
                                        </span>
                                        <span className="block truncate text-sm text-muted-foreground">
                                            {r.phone ?? r.email ?? ""}
                                        </span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
