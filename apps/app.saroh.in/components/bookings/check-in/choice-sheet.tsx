"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { RadioCards } from "@saroh/ui/choice-group";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from "@saroh/ui/sheet";
import { Minus, Plus } from "lucide-react";

import type { CheckInRules } from "@/lib/check-in/types";
import type { ChoiceKey } from "@/lib/check-in/words";
import { CHOICES, isRecommended } from "@/lib/check-in/words";

/**
 * One setting's sheet (FD-VG2-5-Settings): its options with our pick
 * tagged Recommended, the class window's steppers under "A scan also
 * marks the class", and Back to recommended. Staff read it, dimmed.
 */
export function ChoiceSheet({
    which,
    rules,
    canEdit,
    onPick,
    onClose,
}: {
    which: ChoiceKey | null;
    rules: CheckInRules;
    canEdit: boolean;
    onPick: (change: Partial<CheckInRules>, said: string) => void;
    onClose: () => void;
}) {
    const sheet = which ? CHOICES[which] : null;
    const value = which ? String(rules[which]) : null;
    const step = (key: "windowBefore" | "windowAfter", by: number) => {
        const [min, max] = key === "windowBefore" ? [15, 120] : [0, 30];
        const next = Math.min(max, Math.max(min, rules[key] + by));
        if (next !== rules[key]) onPick({ [key]: next }, "Window changed.");
    };
    return (
        <Sheet open={which !== null} onOpenChange={(o) => !o && onClose()}>
            <SheetContent side="right" className="w-full sm:max-w-md">
                {sheet && which ? (
                    <>
                        <SheetHeader>
                            <SheetTitle>{sheet.title}</SheetTitle>
                            <SheetDescription>{sheet.intro}</SheetDescription>
                        </SheetHeader>
                        <div className="space-y-5 px-4 py-2">
                            {canEdit ? null : (
                                <p
                                    data-ph-unmask=""
                                    className="text-sm text-muted-foreground"
                                >
                                    Only the owner or an admin can change this.
                                </p>
                            )}
                            <RadioCards
                                label={sheet.title}
                                value={value}
                                disabled={!canEdit}
                                onChange={(v) => {
                                    const o = sheet.options.find(
                                        (x) => x.value === v,
                                    );
                                    onPick(
                                        { [which]: v },
                                        `${o?.title ?? "Changed"}.`,
                                    );
                                }}
                                options={sheet.options.map((o) => ({
                                    value: o.value,
                                    label: (
                                        <span className="flex flex-wrap items-center gap-2">
                                            {o.title}
                                            {o.value === sheet.recommended ? (
                                                <Badge
                                                    variant="success"
                                                    size="sm"
                                                >
                                                    Recommended
                                                </Badge>
                                            ) : null}
                                        </span>
                                    ),
                                    note: o.note,
                                }))}
                            />
                            {which === "marks" && rules.marks === "HOUR" ? (
                                <div className="space-y-3">
                                    <Stepper
                                        label="Class starts within"
                                        hint="15 to 120 min"
                                        value={rules.windowBefore}
                                        min={15}
                                        max={120}
                                        disabled={!canEdit}
                                        onStep={(d) =>
                                            step("windowBefore", d * 15)
                                        }
                                    />
                                    <Stepper
                                        label="Or started up to"
                                        hint="0 to 30 min ago"
                                        value={rules.windowAfter}
                                        min={0}
                                        max={30}
                                        disabled={!canEdit}
                                        onStep={(d) =>
                                            step("windowAfter", d * 5)
                                        }
                                    />
                                    <p
                                        data-ph-unmask=""
                                        className="text-sm text-muted-foreground"
                                    >
                                        Two classes in the window? The earlier
                                        one is marked, and the desk can move it.
                                    </p>
                                </div>
                            ) : null}
                        </div>
                        <SheetFooter className="flex-row flex-wrap justify-between gap-2">
                            {canEdit && !isRecommended(which, rules) ? (
                                <Button
                                    variant="ghost"
                                    onClick={() =>
                                        onPick(
                                            which === "marks"
                                                ? {
                                                      marks: "HOUR",
                                                      windowBefore: 60,
                                                      windowAfter: 15,
                                                  }
                                                : which === "whoMarks"
                                                  ? {
                                                        whoMarks: "STAFF",
                                                        byHand: true,
                                                    }
                                                  : {
                                                        [which]:
                                                            sheet.recommended,
                                                    },
                                            "Back to recommended.",
                                        )
                                    }
                                >
                                    Back to recommended
                                </Button>
                            ) : (
                                <span />
                            )}
                            <Button onClick={onClose}>Done</Button>
                        </SheetFooter>
                    </>
                ) : null}
            </SheetContent>
        </Sheet>
    );
}

function Stepper({
    label,
    hint,
    value,
    min,
    max,
    disabled,
    onStep,
}: {
    label: string;
    hint: string;
    value: number;
    min: number;
    max: number;
    disabled: boolean;
    onStep: (direction: 1 | -1) => void;
}) {
    return (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <div className="min-w-0 text-sm">
                <p className="font-medium">{label}</p>
                <p className="text-muted-foreground">{hint}</p>
            </div>
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="icon"
                    aria-label={`${label}: less`}
                    disabled={disabled || value <= min}
                    onClick={() => onStep(-1)}
                >
                    <Minus aria-hidden />
                </Button>
                <span
                    className="w-14 text-center text-sm tabular-nums"
                    aria-live="polite"
                >
                    {value} min
                </span>
                <Button
                    variant="outline"
                    size="icon"
                    aria-label={`${label}: more`}
                    disabled={disabled || value >= max}
                    onClick={() => onStep(1)}
                >
                    <Plus aria-hidden />
                </Button>
            </div>
        </div>
    );
}
