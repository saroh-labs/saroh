"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { FailedState } from "@saroh/ui/data-state";
import { couldntLoad } from "@saroh/ui/lib/state-copy";

import { SwitchRow } from "@saroh/ui/check-row";
import { IntentLink as Link } from "@saroh/ui/intent-link";
import { showError, showRefusal, showUndo } from "@saroh/ui/toast";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { failed } from "@/lib/api/run-action";
import type { CheckInRules } from "@/lib/check-in/types";
import {
    useCheckInSettings,
    useSaveCheckIn,
} from "@/lib/check-in/use-check-in";
import type { ChoiceKey } from "@/lib/check-in/words";
import {
    allRecommended,
    CHOICES,
    flipWay,
    isRecommended,
    RECOMMENDED_RULES,
    summaryOf,
    valueOf,
    WAYS,
} from "@/lib/check-in/words";

import { PageLoading } from "@/components/shared/page/page-loading";

import { CheckInFrame, ReadOnlyLine } from "./check-in-frame";
import { ChoiceSheet } from "./choice-sheet";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

function rulesOf(v: CheckInRules): CheckInRules {
    return {
        poster: v.poster,
        ownCode: v.ownCode,
        byHand: v.byHand,
        kiosk: v.kiosk,
        marks: v.marks,
        windowBefore: v.windowBefore,
        windowAfter: v.windowAfter,
        whoMarks: v.whoMarks,
        credits: v.credits,
        memberEmail: v.memberEmail,
        ownerNotice: v.ownerNotice,
        ended: v.ended,
    };
}

/**
 * Bookings › Check-in › Settings (FD-VG2-5-Settings, DEC-312): how members
 * check in and what a check-in does. Every change saves as it is made,
 * with Undo; Owner and Admin change, Staff read.
 */
export function CheckInSettingsScreen() {
    const query = useCheckInSettings();
    const save = useSaveCheckIn();
    const [rules, setRules] = useState<CheckInRules | null>(null);
    const [sheet, setSheet] = useState<ChoiceKey | null>(null);
    const data = query.data?.settings;
    useEffect(() => {
        // The server's answer is the truth whenever it lands.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (data) setRules(rulesOf(data));
    }, [data]);

    const frame = (body: React.ReactNode) => (
        <CheckInFrame
            tab="settings"
            description="How members check in, and what a check-in does. Each change saves as you make it."
        >
            {body}
        </CheckInFrame>
    );
    if (query.isError) {
        return frame(
            <FailedState
                title={couldntLoad("check-in settings")}
                onRetry={() => void query.refetch()}
            />,
        );
    }
    if (!data || !rules)
        return frame(
            <PageLoading
                bare
                width="full"
                shape="rows"
                rows={6}
                label="Loading check-in settings"
            />,
        );
    const canEdit = data.canEdit;

    async function change(next: Partial<CheckInRules>, said: string) {
        if (!rules) return;
        const before = rules;
        setRules({ ...before, ...next });
        const result = await save.mutateAsync({ ...next });
        if (result === undefined || failed(result)) {
            setRules(before);
            const error =
                result && "error" in result && typeof result.error === "string"
                    ? result.error
                    : SAVE_FAILED;
            showError(error);
            return;
        }
        showUndo(`${said} Saved.`, async () => {
            setRules(before);
            const back = await save.mutateAsync(rulesOf(before));
            return back !== undefined && !failed(back);
        });
    }

    const row = (key: ChoiceKey, openable = true) => {
        const rec = isRecommended(key, rules);
        const body = (
            <>
                <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                        {CHOICES[key].title}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                        {valueOf(key, rules)}
                    </span>
                </span>
                <Badge variant={rec ? "success" : "neutral"} size="sm">
                    {rec ? "Recommended" : "Changed"}
                </Badge>
                {openable ? (
                    <ChevronRight aria-hidden className="size-4 shrink-0" />
                ) : null}
            </>
        );
        return openable ? (
            <button
                key={key}
                type="button"
                onClick={() => setSheet(key)}
                aria-label={`${CHOICES[key].title}: ${valueOf(key, rules)}. Open`}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                {body}
            </button>
        ) : (
            <div
                key={key}
                className="flex min-h-16 items-center gap-3 px-4 py-3"
            >
                {body}
            </div>
        );
    };

    const waysOn = WAYS.filter((w) => rules[w.key]).length;

    return frame(
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-6">
                {canEdit ? null : <ReadOnlyLine />}
                <section aria-labelledby="ways-title" className="space-y-2">
                    <div className="flex items-baseline justify-between">
                        <h2
                            data-ph-unmask=""
                            id="ways-title"
                            className="text-sm font-semibold"
                        >
                            Ways to check in
                        </h2>
                        <span className="text-sm text-muted-foreground">
                            {waysOn} of {WAYS.length} on
                        </span>
                    </div>
                    <div className="divide-y divide-border rounded-xl border border-border bg-card">
                        {WAYS.map((w) => (
                            <SwitchRow
                                key={w.key}
                                size="default"
                                className="min-h-16 px-4 py-3"
                                checked={rules[w.key]}
                                disabled={!canEdit}
                                onChange={() => {
                                    const flip = flipWay(rules, w.key);
                                    if ("refusal" in flip) {
                                        showRefusal(flip.refusal);
                                        return;
                                    }
                                    void change(
                                        flip.change,
                                        `${w.title} ${rules[w.key] ? "off" : "on"}.`,
                                    );
                                }}
                            >
                                {/* One block, so the words stack and the switch sits at the end (the board). */}
                                <span className="min-w-0 flex-1 text-base">
                                    <span className="block font-medium">
                                        {w.title}
                                    </span>
                                    <span className="block text-sm text-muted-foreground">
                                        {w.note}
                                    </span>
                                </span>
                            </SwitchRow>
                        ))}
                    </div>
                    <p
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        Keep at least one on. You can turn on as many as you
                        like.
                    </p>
                </section>
                <section aria-labelledby="does-title" className="space-y-2">
                    <h2
                        data-ph-unmask=""
                        id="does-title"
                        className="text-sm font-semibold"
                    >
                        What a check-in does
                    </h2>
                    <div className="divide-y divide-border rounded-xl border border-border bg-card">
                        {(["marks", "whoMarks", "credits"] as const).map((k) =>
                            row(k),
                        )}
                    </div>
                </section>
                <section aria-labelledby="msg-title" className="space-y-2">
                    <h2
                        data-ph-unmask=""
                        id="msg-title"
                        className="text-sm font-semibold"
                    >
                        Messages and ended memberships
                    </h2>
                    <div className="divide-y divide-border rounded-xl border border-border bg-card">
                        {row("memberEmail", false)}
                        {row("ownerNotice", false)}
                        {row("ended")}
                    </div>
                </section>
                {canEdit && !allRecommended(rules) ? (
                    <Button
                        variant="outline"
                        onClick={() =>
                            void change(
                                RECOMMENDED_RULES,
                                "Back to the recommended setup.",
                            )
                        }
                    >
                        Back to the recommended setup
                    </Button>
                ) : null}
                <Link
                    href="/bookings/check-in/members"
                    className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <span className="min-w-0 flex-1">
                        <span data-ph-unmask="" className="block font-medium">
                            What members see
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            The QR poster and the page they land on after a scan
                        </span>
                    </span>
                    <ChevronRight aria-hidden className="size-4 shrink-0" />
                </Link>
            </div>
            <aside className="h-fit space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
                <h2 data-ph-unmask="" className="font-semibold">
                    In short
                </h2>
                <p>{summaryOf(rules)}</p>
                {allRecommended(rules) ? (
                    <Badge variant="success" size="sm">
                        All recommended
                    </Badge>
                ) : null}
                <p
                    data-ph-unmask=""
                    className="border-t border-border pt-3 text-muted-foreground"
                >
                    Members only ever see the business’s own look. Saroh’s name
                    never shows on the poster or the scan page.
                </p>
            </aside>
            <ChoiceSheet
                which={sheet}
                rules={rules}
                canEdit={canEdit}
                onClose={() => setSheet(null)}
                onPick={(next, said) => {
                    if (
                        next.whoMarks === "SCAN" &&
                        !rules.poster &&
                        !rules.kiosk
                    ) {
                        showRefusal(
                            "Turn on another way to check in first. Right now staff checking in by hand is the only one.",
                        );
                        return;
                    }
                    void change(
                        next.whoMarks === "SCAN"
                            ? { ...next, byHand: false }
                            : next,
                        said,
                    );
                }}
            />
        </div>,
    );
}
