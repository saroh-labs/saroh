"use client";

import type { EmailBrand, EmailLook } from "@saroh/email-blocks";
import { contrast, HEX, INK, textOn, WHITE } from "@saroh/email-blocks";
import { SwitchRow } from "@saroh/ui/check-row";
import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { cn } from "@saroh/ui/lib/utils";
import { Segmented } from "@saroh/ui/segmented";
import { TextLink } from "@saroh/ui/text-link";
import { Check, TriangleAlert } from "lucide-react";
import { useState } from "react";

type SetLook = (next: EmailLook, typing?: boolean) => void;

/** "White words on it read clearly (7.6 : 1)": whether a button's words read on the colour. */
export function contrastLine(colour: string): { ok: boolean; text: string } {
    const words = textOn(colour);
    const ratio = contrast(colour, words);
    const who = words === WHITE ? "White" : "Dark";
    return {
        ok: ratio >= 4.5,
        text:
            ratio >= 4.5
                ? `${who} words on it read clearly (${ratio.toFixed(1)} : 1)`
                : `Words on it are hard to read (${ratio.toFixed(1)} : 1). Pick a darker or lighter colour.`,
    };
}

/** Look, for every email (EME2): colour, buttons, corners, font, background. */
export function LookPanel({
    look,
    base,
    setLook,
}: {
    look: EmailLook;
    /** The look from the website: "Website" and Reset. */
    base: EmailLook;
    setLook: SetLook;
}) {
    const choice =
        look.colour.toUpperCase() === base.colour.toUpperCase()
            ? "website"
            : look.colour.toUpperCase() === INK
              ? "dark"
              : "custom";
    const [hex, setHex] = useState(look.colour);
    const [custom, setCustom] = useState(choice === "custom");
    const line = contrastLine(look.colour);
    const pick = (v: "website" | "dark" | "custom") => {
        setCustom(v === "custom");
        if (v === "custom") return;
        const colour = v === "website" ? base.colour : INK;
        setHex(colour);
        setLook({ ...look, colour });
    };
    return (
        <div className="space-y-6">
            <p data-ph-unmask="" className="text-sm text-muted-foreground">
                One look for every email. Changing it here changes them all.
            </p>
            <div className="space-y-2">
                <div className="flex items-end gap-3">
                    <span
                        aria-hidden
                        className="size-11 shrink-0 rounded-lg border"
                        style={{ background: look.colour }}
                    />
                    <Segmented
                        label="Colour"
                        value={custom ? "custom" : choice}
                        onValueChange={pick}
                        options={[
                            { value: "website", label: "Website" },
                            { value: "dark", label: "Dark" },
                            { value: "custom", label: "Custom" },
                        ]}
                    />
                </div>
                {custom || choice === "custom" ? (
                    <Field
                        label="Colour code"
                        hint="Six digits after #, as in #8A3A2B."
                        error={
                            HEX.test(hex)
                                ? undefined
                                : "Enter # and six digits or letters A to F."
                        }
                    >
                        <Input
                            className="w-32"
                            value={hex}
                            maxLength={7}
                            onChange={(e) => {
                                const v = e.target.value.trim();
                                setHex(v);
                                if (HEX.test(v))
                                    setLook(
                                        { ...look, colour: v.toUpperCase() },
                                        true,
                                    );
                            }}
                        />
                    </Field>
                ) : null}
                <p
                    className={cn(
                        "flex items-center gap-1.5 text-xs",
                        line.ok
                            ? "text-success"
                            : "text-warning-subtle-foreground",
                    )}
                >
                    {line.ok ? (
                        <Check aria-hidden className="size-3.5" />
                    ) : (
                        <TriangleAlert aria-hidden className="size-3.5" />
                    )}
                    {line.text}
                </p>
            </div>
            <Segmented
                label="Buttons"
                block
                value={look.buttons}
                options={[
                    { value: "filled", label: "Filled" },
                    { value: "outline", label: "Outline" },
                    { value: "soft", label: "Soft" },
                ]}
                onValueChange={(buttons) => setLook({ ...look, buttons })}
            />
            <Segmented
                label="Corners"
                block
                value={look.corners}
                options={[
                    { value: "square", label: "Square" },
                    { value: "rounded", label: "Rounded" },
                    { value: "pill", label: "Pill" },
                ]}
                onValueChange={(corners) => setLook({ ...look, corners })}
            />
            <Segmented
                label="Font"
                block
                value={look.font}
                options={[
                    { value: "clean", label: "Clean" },
                    { value: "classic", label: "Classic" },
                ]}
                onValueChange={(font) => setLook({ ...look, font })}
            />
            <Segmented
                label="Background"
                block
                value={look.background}
                options={[
                    { value: "grey", label: "Light grey" },
                    { value: "white", label: "White" },
                    { value: "tint", label: "Tint" },
                ]}
                onValueChange={(background) => setLook({ ...look, background })}
            />
        </div>
    );
}

/** Header, for every email: the logo and its size. */
export function HeaderPanel({
    look,
    brand,
    setLook,
}: {
    look: EmailLook;
    brand: EmailBrand;
    setLook: SetLook;
}) {
    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <p data-ph-unmask="" className="text-sm font-semibold">
                    Logo
                </p>
                <p className="text-sm text-muted-foreground">
                    {brand.logoUrl
                        ? "Your logo, from Business details."
                        : "No logo yet: the email shows your business's first letter in your colour."}{" "}
                    <TextLink data-ph-unmask="" href="/settings/organization">
                        Change it in Business details
                    </TextLink>
                </p>
            </div>
            <Segmented
                label="Logo size"
                block
                value={String(look.logoSize)}
                options={[
                    { value: "32", label: "Small" },
                    { value: "40", label: "Medium" },
                    { value: "56", label: "Large" },
                ]}
                onValueChange={(v) => setLook({ ...look, logoSize: Number(v) })}
            />
        </div>
    );
}

/** Footer, for every email: the sign-off and what's listed under it. */
export function FooterPanel({
    look,
    brand,
    setLook,
}: {
    look: EmailLook;
    brand: EmailBrand;
    setLook: SetLook;
}) {
    const f = look.footer;
    const toggle = (
        key: "showAddress" | "showWebsite" | "showSocials",
        label: string,
    ) => (
        <SwitchRow
            checked={f[key]}
            onChange={(on) => setLook({ ...look, footer: { ...f, [key]: on } })}
        >
            {label}
        </SwitchRow>
    );
    return (
        <div className="space-y-4">
            <Field
                holdsData
                label="Sign-off"
                hint={`Left empty, the email signs off as ${brand.name}.`}
            >
                <Input
                    value={f.signOff}
                    maxLength={80}
                    placeholder={brand.name}
                    onChange={(e) =>
                        setLook(
                            {
                                ...look,
                                footer: { ...f, signOff: e.target.value },
                            },
                            true,
                        )
                    }
                />
            </Field>
            <div>
                {toggle("showAddress", "Address")}
                {toggle("showWebsite", "Website")}
                {toggle("showSocials", "Social links")}
            </div>
            <p className="text-xs text-muted-foreground">
                The address, website and links come from{" "}
                <TextLink data-ph-unmask="" href="/settings/organization">
                    Business details
                </TextLink>
                .
            </p>
        </div>
    );
}
