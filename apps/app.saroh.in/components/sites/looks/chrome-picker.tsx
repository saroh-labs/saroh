"use client";

import type {
    ChromeAction,
    ChromeFooter,
    ChromeHeader,
    ChromeMainAction,
    ChromeWord,
    SiteChrome,
    SiteLookId,
} from "@saroh/block-contract";
import {
    ANNOUNCEMENT_MAX,
    CHROME_ACTIONS,
    CHROME_FOOTERS,
    CHROME_HEADERS,
    CHROME_WORD_MAX,
    CHROME_WORDS,
    lookFrame,
} from "@saroh/block-contract";
import {
    CHROME_WORD_DEFAULTS,
    ChromeFixturePreview,
    SITE_PRIMARY_ACTIONS,
} from "@saroh/site-blocks";
import { SwitchRow } from "@saroh/ui/check-row";
import { Input } from "@saroh/ui/input";
import { Label } from "@saroh/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@saroh/ui/toggle-group";
import { useId } from "react";

import type { SiteStyle } from "@/lib/sites/style";
import { withChrome } from "@/lib/sites/style";
import type { BrandChoice } from "./brand-choice-cards";
import { BrandChoiceCards, BrandRow } from "./brand-choice-cards";
import { lookName } from "./look-picker";

export const HEADER_NAMES: Record<ChromeHeader, string> = {
    split: "Name on the left",
    centred: "Name in the middle",
    announcement: "With a notice",
    minimal: "Menu button only",
    overPhoto: "Over your photo",
};

/** The header's main action (KTD-12); "Automatic" is today's rule. */
export const ACTION_NAMES: Record<ChromeAction, string> = {
    auto: "Automatic",
    book: "Booking",
    shop: "Shop",
    contact: "Contact",
};

const CHIP =
    "h-8 rounded-full border border-border bg-card px-3 text-[12.5px] font-medium text-muted-foreground hover:text-foreground active:bg-accent-active data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background coarse:h-11";

export const FOOTER_NAMES: Record<ChromeFooter, string> = {
    columns: "Columns",
    band: "Name set large",
    line: "One line",
    address: "Address set large",
};

/** Each word's box, in the order the page shows them. */
const WORD_LABELS: Record<ChromeWord, string> = {
    action: "Main button",
    visitUs: "Visit us link",
    hours: "Hours heading",
    visit: "Address heading",
    talk: "Contact heading",
    directions: "Directions link",
    call: "Call link",
    whatsapp: "WhatsApp link",
    pages: "Pages heading",
    email: "Email link",
    account: "Your account heading",
};

/** The main button's own words depend on what the site offers. */
const ACTION_WORDS = Object.values(SITE_PRIMARY_ACTIONS).map((a) => a.label);
const ACTION_DEFAULT = `${ACTION_WORDS.slice(0, -1).join(", ")} or ${ACTION_WORDS.at(-1)}`;

const placeholderOf = (word: ChromeWord) =>
    word === "action" ? ACTION_DEFAULT : CHROME_WORD_DEFAULTS[word];

/** "Name on the left, Columns", or the look's own. */
export function chromeLine(style: SiteStyle): string {
    const own = `${lookName(style.look)}’s own`;
    const { header, footer, words } = style.chrome ?? {};
    const parts = [
        header ? HEADER_NAMES[header] : null,
        footer ? FOOTER_NAMES[footer] : null,
    ];
    const line =
        parts[0] || parts[1] ? parts.map((p) => p ?? own).join(", ") : own;
    return words ? `${line}, your words` : line;
}

/**
 * Brand's "Header and footer" (layout-library plan U9, KTD-6): the
 * header's and the footer's layouts, pictured with sample words in the
 * site's colours and look, and the words they show. Free on every plan.
 *
 * Nothing is stored until the owner picks: "<look>'s own" is no `chrome`
 * at all, and an empty box is the word the page already shows (its
 * placeholder), so opening this and leaving changes nothing.
 */
export function ChromePicker({
    style,
    onChange,
    variables,
}: {
    style: SiteStyle;
    onChange: (next: SiteStyle) => void;
    variables?: Record<string, string>;
}) {
    const ids = useId();
    const chrome: SiteChrome = style.chrome ?? {};
    const look: SiteLookId | undefined = style.look;
    const own = `${lookName(look)}’s own`;
    const set = (next: SiteChrome) => onChange(withChrome(style, next));

    const headers: BrandChoice<ChromeHeader>[] = [
        {
            id: null,
            label: own,
            picture: (
                <ChromeFixturePreview part="header" look={lookFrame(look)} />
            ),
        },
        ...CHROME_HEADERS.map((id) => ({
            id,
            label: HEADER_NAMES[id],
            picture: (
                <ChromeFixturePreview
                    part="header"
                    look={lookFrame(look)}
                    chrome={{
                        header: id,
                        ...(id === "announcement"
                            ? {
                                  announcement: {
                                      text:
                                          chrome.announcement?.text ??
                                          "Your notice goes here",
                                  },
                              }
                            : {}),
                    }}
                />
            ),
        })),
    ];
    const footers: BrandChoice<ChromeFooter>[] = [
        {
            id: null,
            label: own,
            picture: (
                <ChromeFixturePreview part="footer" look={lookFrame(look)} />
            ),
        },
        ...CHROME_FOOTERS.map((id) => ({
            id,
            label: FOOTER_NAMES[id],
            recommended: id === "columns",
            picture: (
                <ChromeFixturePreview
                    part="footer"
                    look={lookFrame(look)}
                    chrome={{ footer: id }}
                />
            ),
        })),
    ];

    return (
        <div className="space-y-4" data-chrome-picker="">
            <BrandChoiceCards
                heading="Header"
                name="header"
                value={chrome.header ?? null}
                choices={headers}
                variables={variables}
                look={look}
                onPick={(header) =>
                    set({ ...chrome, header: header ?? undefined })
                }
            />
            {chrome.header === "announcement" ? (
                <div className="space-y-1">
                    <Label
                        htmlFor={`${ids}-notice`}
                        className="text-xs font-medium"
                    >
                        Notice at the top of every page
                    </Label>
                    <Input
                        id={`${ids}-notice`}
                        data-chrome-notice=""
                        maxLength={ANNOUNCEMENT_MAX}
                        placeholder="Open late on Fridays"
                        value={chrome.announcement?.text ?? ""}
                        onChange={(e) =>
                            set({
                                ...chrome,
                                announcement: {
                                    ...chrome.announcement,
                                    text: e.target.value,
                                },
                            })
                        }
                    />
                </div>
            ) : null}
            <div className="space-y-1.5" data-chrome-action="">
                <p id={`${ids}-action`} className="text-xs font-medium">
                    Main button leads to
                </p>
                <ToggleGroup
                    type="single"
                    value={chrome.action ?? "auto"}
                    onValueChange={(next) => {
                        if (!next) return;
                        set({
                            ...chrome,
                            action:
                                next === "auto"
                                    ? undefined
                                    : (next as ChromeMainAction),
                        });
                    }}
                    aria-labelledby={`${ids}-action`}
                    aria-describedby={`${ids}-action-note`}
                    className="w-fit flex-wrap justify-start gap-1.5"
                >
                    {CHROME_ACTIONS.map((id) => (
                        <ToggleGroupItem
                            key={id}
                            value={id}
                            data-chrome-action-choice={id}
                            className={CHIP}
                        >
                            {ACTION_NAMES[id]}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <p
                    id={`${ids}-action-note`}
                    className="text-xs text-muted-foreground"
                >
                    If your site doesn’t offer it, the automatic one shows.
                </p>
            </div>
            <BrandChoiceCards
                heading="Footer"
                name="footer"
                value={chrome.footer ?? null}
                choices={footers}
                variables={variables}
                look={look}
                height={96}
                onPick={(footer) =>
                    set({ ...chrome, footer: footer ?? undefined })
                }
            />
            {/* Only the columns footer has a place for the button (owner, 10 Dec). */}
            {!chrome.footer || chrome.footer === "columns" ? (
                <SwitchRow
                    checked={chrome.footerAction !== false}
                    onChange={(on) =>
                        set({
                            ...chrome,
                            footerAction: on ? undefined : false,
                        })
                    }
                    className="justify-between"
                >
                    Show the main button in the footer
                </SwitchRow>
            ) : null}
            <div className="space-y-2" data-chrome-words="">
                <p className="text-sm font-semibold">Words</p>
                <p className="text-xs text-muted-foreground">
                    Leave a box empty to keep the words shown in it.
                </p>
                {CHROME_WORDS.map((word) => (
                    <div key={word} className="space-y-1">
                        <Label
                            htmlFor={`${ids}-${word}`}
                            className="text-xs font-medium"
                        >
                            {WORD_LABELS[word]}
                        </Label>
                        <Input
                            id={`${ids}-${word}`}
                            data-chrome-word={word}
                            maxLength={CHROME_WORD_MAX}
                            placeholder={placeholderOf(word)}
                            value={chrome.words?.[word] ?? ""}
                            onChange={(e) =>
                                set({
                                    ...chrome,
                                    words: {
                                        ...chrome.words,
                                        [word]: e.target.value,
                                    },
                                })
                            }
                        />
                    </div>
                ))}
            </div>
        </div>
    );
}

/** The Brand panel's row: opens `ChromePicker`. */
export function ChromeRow(props: {
    style: SiteStyle;
    onChange: (next: SiteStyle) => void;
    variables?: Record<string, string>;
}) {
    return (
        <BrandRow
            title="Header and footer"
            name="chrome"
            line={chromeLine(props.style)}
        >
            <ChromePicker {...props} />
        </BrandRow>
    );
}
