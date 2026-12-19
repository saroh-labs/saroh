"use client";

import { Label } from "@saroh/ui/label";
import { useId } from "react";

/**
 * The logo's size in every email (24 to 96 px, as the Look saves it): one
 * slider on the Look page and in the editor's Look panel, so a size set in
 * one always reads in the other.
 */
export function LogoSize({
    value,
    disabled,
    onChange,
}: {
    value: number;
    disabled?: boolean;
    onChange: (size: number) => void;
}) {
    const id = useId();
    return (
        <div className="flex items-center gap-3">
            <Label
                htmlFor={id}
                className="text-sm font-normal text-muted-foreground"
            >
                Size
            </Label>
            <input
                id={id}
                type="range"
                min={24}
                max={96}
                step={4}
                value={value}
                disabled={disabled}
                aria-valuetext={`${value} pixels`}
                onChange={(e) => onChange(Number(e.target.value))}
                className="min-h-11 min-w-0 flex-1 accent-foreground"
            />
            <span className="w-8 text-right text-sm tabular-nums">{value}</span>
        </div>
    );
}
