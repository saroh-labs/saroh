"use client";

import { CheckRow } from "@saroh/ui/check-row";
import { Field } from "@saroh/ui/field";
import { Textarea } from "@saroh/ui/textarea";
import { showError, showUndo } from "@saroh/ui/toast";
import { useState } from "react";

import { HELP, Section } from "@/components/services/service-editor/fields";
import { failed, runAction } from "@/lib/api/run-action";
import { setPlanSiteCard } from "@/lib/subscriptions/actions";
import type { PlanSiteCard } from "@/lib/subscriptions/site-card";
import {
    featureLines,
    featuresProblem,
    PLAN_FEATURES_MAX,
} from "@/lib/subscriptions/site-card";
import { useSubscriptionSave } from "@/lib/subscriptions/use-subscriptions";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

/**
 * "On your website" (DEC-318): the short lines the plan's card lists, and
 * "Most members pick this" on one plan of the business. Saved straight onto
 * the plan with Undo, not through the draft, as "Classes it includes" is:
 * it changes no price and no terms.
 */
export function SiteCardSection({
    planId,
    card,
    canEdit,
}: {
    planId: string;
    card: PlanSiteCard;
    canEdit: boolean;
}) {
    const { orgId } = useSubscriptionSave();
    const [saved, setSaved] = useState(card);
    const [text, setText] = useState(card.features.join("\n"));
    const lines = featureLines(text);
    const problem = featuresProblem(lines);

    async function put(next: Partial<PlanSiteCard>, said: string) {
        const before = saved;
        const send = (c: Partial<PlanSiteCard>) =>
            runAction(() => setPlanSiteCard(planId, c, orgId), { quiet: true });
        setSaved({ ...before, ...next });
        const r = await send(next);
        if (!r || failed(r)) {
            setSaved(before);
            showError(SAVE_FAILED);
            return;
        }
        showUndo(`${said} Saved.`, async () => {
            const back = await send(before);
            if (!back || failed(back)) return false;
            setSaved(before);
            setText(before.features.join("\n"));
            return true;
        });
    }

    function leaveLines() {
        if (problem || lines.join("\n") === saved.features.join("\n")) return;
        void put({ features: lines }, "What it includes changed.");
    }

    return (
        <Section title="On your website">
            <Field
                label="What it includes"
                hint={`One short line each, up to ${PLAN_FEATURES_MAX}. Shown as a list on the plan's card.`}
                error={problem ?? undefined}
            >
                <Textarea
                    rows={5}
                    value={text}
                    disabled={!canEdit}
                    placeholder={
                        "e.g. Gym floor, any time\nEverything in Open gym"
                    }
                    onChange={(e) => setText(e.target.value)}
                    onBlur={leaveLines}
                    data-ph-mask=""
                />
            </Field>
            <CheckRow
                className="mt-3 min-h-11"
                checked={saved.highlighted}
                disabled={!canEdit}
                onChange={(on) =>
                    void put(
                        { highlighted: on },
                        on ? "Marked as most picked." : "Mark removed.",
                    )
                }
            >
                Most members pick this
            </CheckRow>
            <p data-ph-unmask="" className={HELP}>
                One plan at a time: marking this one takes the mark off any
                other.
            </p>
        </Section>
    );
}
