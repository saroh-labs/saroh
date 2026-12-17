"use client";

import type { EmailLook } from "@saroh/email-blocks";
import { RADIUS, readableOnWhite, textOn, tint } from "@saroh/email-blocks";
import { Button } from "@saroh/ui/button";
import { CheckRow } from "@saroh/ui/check-row";
import { ChoiceGroup, RadioCards } from "@saroh/ui/choice-group";
import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { IntentLink } from "@saroh/ui/intent-link";
import { Label } from "@saroh/ui/label";
import { cn } from "@saroh/ui/lib/utils";
import { Segmented } from "@saroh/ui/segmented";
import { Check, TriangleAlert } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useId } from "react";

import {
    contrastLine,
    EMAIL_SWATCHES,
    swatchName,
} from "@/lib/emails/look-form";

/** One titled card of the Look page. */
function LookCard({ title, children }: { title: string; children: ReactNode }) {
    const id = useId();
    return (
        <section
            aria-labelledby={id}
            className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
        >
            <h2 id={id} className="font-semibold">
                {title}
            </h2>
            {children}
        </section>
    );
}

export interface LookFieldsProps {
    look: EmailLook;
    /** The website's colour: "Same as my website". */
    websiteColour: string;
    businessName: string;
    logoUrl: string | null;
    disabled: boolean;
    onChange: (next: EmailLook) => void;
}

/** A button's look in the frame, drawn small: Filled, Outline or Soft. */
function sampleStyle(
    look: EmailLook,
    kind: EmailLook["buttons"],
): CSSProperties {
    const radius = Math.min(RADIUS[look.corners], 12);
    if (kind === "filled") {
        return {
            background: look.colour,
            color: textOn(look.colour),
            borderRadius: radius,
        };
    }
    if (kind === "outline") {
        return {
            border: `1.5px solid ${look.colour}`,
            color: readableOnWhite(look.colour),
            borderRadius: radius,
        };
    }
    return {
        background: tint(look.colour, 0.85),
        color: readableOnWhite(look.colour),
        borderRadius: radius,
    };
}

/**
 * The Look page's settings (EMM4): Logo (from Business, and its size),
 * Colour (the website's, or one picked, with whether words read on it),
 * Buttons and corners, and the footer. Every change waits for Save.
 */
export function LookFields({
    look,
    websiteColour,
    businessName,
    logoUrl,
    disabled,
    onChange,
}: LookFieldsProps) {
    const id = useId();
    const set = (patch: Partial<EmailLook>) => onChange({ ...look, ...patch });
    const setFooter = (patch: Partial<EmailLook["footer"]>) =>
        onChange({ ...look, footer: { ...look.footer, ...patch } });
    const same = look.colour.toUpperCase() === websiteColour.toUpperCase();
    const line = contrastLine(look.colour);

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <LookCard title="Logo">
                <div className="flex flex-wrap items-center gap-3">
                    {logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- the business's own logo, any host
                        <img
                            src={logoUrl}
                            alt=""
                            className="size-12 rounded-md object-contain"
                        />
                    ) : (
                        <span
                            aria-hidden
                            className="flex size-12 items-center justify-center rounded-md text-lg font-semibold"
                            style={{
                                background: look.colour,
                                color: textOn(look.colour),
                            }}
                        >
                            {businessName.trim().charAt(0).toUpperCase()}
                        </span>
                    )}
                    <p
                        data-ph-unmask=""
                        className="min-w-0 flex-1 text-sm text-muted-foreground"
                    >
                        {logoUrl
                            ? "Your logo, from your business details."
                            : "No logo yet, so your first letter shows in your colour."}
                    </p>
                    <Button asChild variant="outline">
                        <IntentLink href="/settings/organization">
                            {logoUrl ? "Change logo" : "Upload logo"}
                        </IntentLink>
                    </Button>
                </div>
                <div className="flex items-center gap-3">
                    <Label
                        htmlFor={`${id}-size`}
                        className="text-sm font-normal text-muted-foreground"
                    >
                        Size
                    </Label>
                    <input
                        id={`${id}-size`}
                        type="range"
                        min={24}
                        max={96}
                        step={4}
                        value={look.logoSize}
                        disabled={disabled}
                        onChange={(e) =>
                            set({ logoSize: Number(e.target.value) })
                        }
                        className="min-w-0 flex-1 accent-foreground"
                    />
                    <span className="w-8 text-right text-sm tabular-nums">
                        {look.logoSize}
                    </span>
                </div>
            </LookCard>

            <LookCard title="Colour">
                <RadioCards<"website" | "pick">
                    label="Colour"
                    value={same ? "website" : "pick"}
                    disabled={disabled}
                    onChange={(v) =>
                        set({
                            colour:
                                v === "website"
                                    ? websiteColour
                                    : (EMAIL_SWATCHES.find(
                                          (s) => s !== websiteColour,
                                      ) ?? EMAIL_SWATCHES[0]),
                        })
                    }
                    options={[
                        { value: "website", label: "Same as my website" },
                        { value: "pick", label: "Pick a colour for emails" },
                    ]}
                />
                <ChoiceGroup<string>
                    label="Email colour"
                    disabled={disabled}
                    choices={EMAIL_SWATCHES.map((hex) => ({
                        value: hex,
                        label: null,
                        ariaLabel: swatchName(hex),
                        tip: swatchName(hex),
                        style: { background: hex },
                    }))}
                    value={
                        EMAIL_SWATCHES.find(
                            (s) => s === look.colour.toUpperCase(),
                        ) ?? null
                    }
                    onChange={(colour) => set({ colour })}
                    className="flex flex-wrap gap-2"
                    itemClassName={(on) =>
                        cn(
                            "size-9 rounded-md border-[3px] border-card ring-[1.5px] coarse:size-11",
                            on
                                ? "ring-foreground"
                                : "ring-border hover:ring-border-strong",
                        )
                    }
                />
                <p
                    className={cn(
                        "flex items-center gap-1.5 text-sm",
                        line.ok
                            ? "text-success-subtle-foreground"
                            : "text-warning-subtle-foreground",
                    )}
                >
                    {line.ok ? (
                        <Check aria-hidden className="size-4" />
                    ) : (
                        <TriangleAlert aria-hidden className="size-4" />
                    )}
                    {line.text}
                </p>
            </LookCard>

            <LookCard title="Buttons">
                <ChoiceGroup<EmailLook["buttons"]>
                    label="Button style"
                    disabled={disabled}
                    choices={(["filled", "outline", "soft"] as const).map(
                        (kind) => ({
                            value: kind,
                            ariaLabel:
                                kind.charAt(0).toUpperCase() + kind.slice(1),
                            label: (
                                <span className="flex flex-col items-center gap-1.5">
                                    <span
                                        data-ph-unmask=""
                                        className="px-2 py-0.5 text-xs font-semibold"
                                        style={sampleStyle(look, kind)}
                                    >
                                        Pay
                                    </span>
                                    <span className="text-sm">
                                        {kind.charAt(0).toUpperCase() +
                                            kind.slice(1)}
                                    </span>
                                </span>
                            ),
                        }),
                    )}
                    value={look.buttons}
                    onChange={(buttons) => set({ buttons })}
                    className="grid grid-cols-3 gap-2"
                    itemClassName={(on) =>
                        cn(
                            "rounded-lg border bg-card px-2 py-3",
                            on
                                ? "border-foreground ring-1 ring-foreground"
                                : "border-border hover:border-border-strong",
                        )
                    }
                />
                <Segmented<EmailLook["corners"]>
                    label="Corners"
                    block
                    disabled={disabled}
                    value={look.corners}
                    onValueChange={(corners) => set({ corners })}
                    options={[
                        { value: "square", label: "Square" },
                        { value: "rounded", label: "Rounded" },
                        { value: "pill", label: "Pill" },
                    ]}
                />
            </LookCard>

            <LookCard title="Footer">
                <Field label="Sign-off" optional>
                    {(control) => (
                        <Input
                            {...control}
                            value={look.footer.signOff}
                            maxLength={80}
                            disabled={disabled}
                            placeholder={`Team ${businessName}`}
                            onChange={(e) =>
                                setFooter({ signOff: e.target.value })
                            }
                        />
                    )}
                </Field>
                <CheckRow
                    checked={look.footer.showAddress}
                    disabled={disabled}
                    onChange={(showAddress) => setFooter({ showAddress })}
                >
                    Your address, from your business details
                </CheckRow>
                <CheckRow
                    checked={look.footer.showWebsite}
                    disabled={disabled}
                    onChange={(showWebsite) => setFooter({ showWebsite })}
                >
                    Website
                </CheckRow>
                <CheckRow
                    checked={look.footer.showSocials}
                    disabled={disabled}
                    onChange={(showSocials) => setFooter({ showSocials })}
                >
                    Instagram and other links from your website
                </CheckRow>
            </LookCard>
        </div>
    );
}
