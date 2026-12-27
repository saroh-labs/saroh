"use client";

import { Badge } from "@saroh/ui/badge";
import { Button } from "@saroh/ui/button";
import { SwitchRow } from "@saroh/ui/check-row";
import { RadioCards } from "@saroh/ui/choice-group";
import { ConfirmDialog } from "@saroh/ui/confirm-dialog";
import { copyText } from "@saroh/ui/copy-button";
import { FailedState } from "@saroh/ui/data-state";
import { Input } from "@saroh/ui/input";
import { IntentLink } from "@saroh/ui/intent-link";
import { Label } from "@saroh/ui/label";
import { couldntLoad } from "@saroh/ui/lib/state-copy";
import { Notice } from "@saroh/ui/notice";
import { Segmented } from "@saroh/ui/segmented";
import { showError, showSuccess, showUndo } from "@saroh/ui/toast";
import { RefreshCw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { PageLoading } from "@/components/shared/page/page-loading";
import { useSiteFaces } from "@/components/sites/looks/site-faces";
import { failed } from "@/lib/api/run-action";
import type { CheckInLook, CheckInRules } from "@/lib/check-in/types";
import {
    useCheckInSettings,
    useNewPoster,
    useSaveCheckIn,
} from "@/lib/check-in/use-check-in";
import { LOOK_LIMITS, mergeLook, RECOMMENDED_LOOK } from "@/lib/check-in/words";

import { CheckInFrame, ReadOnlyLine } from "./check-in-frame";
import { PosterArt, scanLink, tabletLink } from "./poster-art";
import { ScanPagePreview } from "./scan-page-preview";

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

type Poster = CheckInLook["poster"];
type ScanPage = CheckInLook["scanPage"];

const SCAN_ROWS: readonly {
    key: keyof ScanPage;
    title: string;
    note: string;
}[] = [
    {
        key: "greeting",
        title: "Greeting with their first name",
        note: "“Good evening, Kabir.”",
    },
    {
        key: "classToday",
        title: "Their class today",
        note: "Shows it was marked Came, when the scan marked one.",
    },
    {
        key: "daysLeft",
        title: "Days left on their membership",
        note: "Or classes left on a class pack.",
    },
    {
        key: "visitsThisMonth",
        title: "Visits this month",
        note: "A count, for members who like to keep a streak.",
    },
    {
        key: "messageOn",
        title: "A message from you",
        note: "One line under the rest. Change it whenever you like.",
    },
];

/**
 * Bookings › Check-in › What members see (FD-VG2-5-Customise, DEC-313): the
 * desk poster with a live preview, Print and Download, and the page after
 * a scan. Owner and Admin change it; Staff can print the current poster.
 */
export function CheckInMembersScreen() {
    const query = useCheckInSettings();
    const save = useSaveCheckIn();
    const renew = useNewPoster();
    const [renewing, setRenewing] = useState(false);
    const [tab, setTab] = useState<"poster" | "scan">("poster");
    const data = query.data;
    // From the read when it is already there, so nothing flashes.
    const [look, setLook] = useState<CheckInLook | null>(
        data?.settings.look ?? null,
    );
    const ids = useId();
    const faces = useSiteFaces();
    /** What the server last said: anything else on screen is not saved yet. */
    const saved = useRef<CheckInLook | null>(data?.settings.look ?? null);
    useEffect(() => {
        if (!data) return;
        const base = saved.current;
        const fresh = data.settings.look;
        saved.current = fresh;
        setLook((mine) =>
            mine && base ? mergeLook(base, mine, fresh) : fresh,
        );
    }, [data]);

    const frame = (body: React.ReactNode) => (
        <CheckInFrame
            tab="members"
            description="The poster at your desk, and the page members land on after they scan. In your business’s look, never Saroh’s."
        >
            {body}
        </CheckInFrame>
    );
    if (query.isError) {
        return frame(
            <FailedState
                data-ph-unmask=""
                title={couldntLoad("what members see")}
                onRetry={() => void query.refetch()}
            />,
        );
    }
    if (!data || !look) {
        return frame(
            <PageLoading
                bare
                width="full"
                shape="rows"
                rows={6}
                label="Loading what members see"
            />,
        );
    }
    const { settings, origin, business } = data;
    const brand = data.brand ?? null;
    const canEdit = settings.canEdit;
    const kiosk = look.poster.style === "kiosk";
    const link = origin ? scanLink(origin, settings.posterKey) : null;
    const headBad = !look.poster.headline.trim();
    const msgBad = look.scanPage.messageOn && !look.scanPage.message.trim();

    async function store(
        next: CheckInLook,
        said: string | null,
        extra: Partial<CheckInRules> = {},
        /** What Undo puts back: words were typed before this, so not `look`. */
        undoTo: CheckInLook | null = look,
    ) {
        if (!look || !undoTo) return;
        const before = look;
        /** This change off again, and nothing else on the screen. */
        const takeBack = (to: CheckInLook) =>
            setLook((mine) => mine && mergeLook(next, mine, to));
        setLook(next);
        const result = await save.mutateAsync({ look: next, ...extra });
        if (result === undefined || failed(result)) {
            takeBack(before);
            showError(
                result && "error" in result && typeof result.error === "string"
                    ? result.error
                    : SAVE_FAILED,
            );
            return;
        }
        if (said) {
            const rules = Object.fromEntries(
                Object.keys(extra).map((k) => [
                    k,
                    settings[k as keyof CheckInRules],
                ]),
            );
            showUndo(said, async () => {
                // On top of whatever has been saved since.
                const latest = (await query.refetch()).data?.settings.look;
                const now = mergeLook(next, latest ?? next, undoTo);
                takeBack(undoTo);
                const back = await save.mutateAsync({ look: now, ...rules });
                return back !== undefined && !failed(back);
            });
        }
    }
    const poster = (
        p: Partial<Poster>,
        said: string | null,
        extra?: Partial<CheckInRules>,
    ) => void store({ ...look, poster: { ...look.poster, ...p } }, said, extra);
    const page = (p: Partial<ScanPage>, said: string | null) =>
        void store({ ...look, scanPage: { ...look.scanPage, ...p } }, said);
    /** Words save when the field is left, if they changed and are allowed. */
    const saveWords = () => {
        if (!canEdit || headBad || msgBad) return;
        const was = settings.look;
        if (JSON.stringify(was) !== JSON.stringify(look))
            void store(look, "Saved.", {}, was);
    };

    const text = (
        key: "headline" | "howItWorks" | "noPhone",
        label: string,
    ) => {
        const id = `${ids}-${key}`;
        const bad = key === "headline" && headBad;
        return (
            <div className="space-y-1.5">
                <div className="flex justify-between text-sm">
                    <Label htmlFor={id} className="font-medium">
                        {label}
                    </Label>
                    <span className="tabular-nums text-muted-foreground">
                        {look.poster[key].length} / {LOOK_LIMITS[key]}
                    </span>
                </div>
                <Input
                    id={id}
                    value={look.poster[key]}
                    maxLength={LOOK_LIMITS[key]}
                    disabled={!canEdit}
                    aria-invalid={bad || undefined}
                    aria-describedby={bad ? `${id}-err` : undefined}
                    onChange={(e) =>
                        setLook({
                            ...look,
                            poster: { ...look.poster, [key]: e.target.value },
                        })
                    }
                    onBlur={saveWords}
                />
                {bad ? (
                    <p
                        data-ph-unmask=""
                        id={`${id}-err`}
                        className="text-sm text-destructive"
                    >
                        Add a headline, so members know what the code is for.
                    </p>
                ) : null}
            </div>
        );
    };

    const sw = (on: boolean, title: string, note: string, flip: () => void) => (
        <SwitchRow
            key={title}
            size="default"
            className="min-h-16 px-4 py-3"
            checked={on}
            disabled={!canEdit}
            onChange={flip}
        >
            <span className="min-w-0 flex-1 text-base">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">
                    {note}
                </span>
            </span>
        </SwitchRow>
    );

    const posterTab = (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-6">
                <section className="space-y-2">
                    <h2 data-ph-unmask="" className="text-sm font-semibold">
                        Style
                    </h2>
                    <RadioCards
                        label="Style"
                        value={look.poster.style}
                        disabled={!canEdit}
                        onChange={(style) =>
                            poster(
                                { style },
                                `${style === "brand" ? "Brand poster" : style === "plain" ? "Plain sheet" : "Tablet at the desk"} picked.`,
                            )
                        }
                        options={[
                            {
                                value: "brand",
                                label: (
                                    <span className="flex items-center gap-2">
                                        Brand poster
                                        <Badge variant="success" size="sm">
                                            Recommended
                                        </Badge>
                                    </span>
                                ),
                                note: "Bold, with your business’s name large at the top.",
                            },
                            {
                                value: "plain",
                                label: "Plain sheet",
                                note: "Black on white. Prints well on any office printer.",
                            },
                            {
                                value: "kiosk",
                                label: "Tablet at the desk",
                                note: "Shown on a tablet. The code changes every minute.",
                            },
                        ]}
                    />
                    {kiosk ? (
                        settings.kiosk ? (
                            <p
                                data-ph-unmask=""
                                className="text-sm text-muted-foreground"
                            >
                                Uses Tablet at the desk in Check-in settings.
                                Open the link on the tablet once and it stays
                                on.
                            </p>
                        ) : (
                            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3 text-sm">
                                <span
                                    data-ph-unmask=""
                                    className="min-w-0 flex-1"
                                >
                                    Tablet at the desk is off in Check-in
                                    settings.
                                </span>
                                {canEdit ? (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            poster(
                                                {},
                                                "Tablet at the desk on.",
                                                { kiosk: true },
                                            )
                                        }
                                    >
                                        Turn it on
                                    </Button>
                                ) : null}
                            </div>
                        )
                    ) : (
                        <div className="space-y-2 pt-2">
                            <h3
                                data-ph-unmask=""
                                className="text-sm font-semibold"
                            >
                                Paper size
                            </h3>
                            <Segmented
                                label="Paper size"
                                value={look.poster.size}
                                disabled={!canEdit}
                                onValueChange={(size) => poster({ size }, null)}
                                options={[
                                    { value: "A4", label: "A4" },
                                    { value: "A5", label: "A5" },
                                ]}
                            />
                        </div>
                    )}
                </section>
                {kiosk ? null : (
                    <section className="space-y-3">
                        <h2 data-ph-unmask="" className="text-sm font-semibold">
                            Words
                        </h2>
                        {text("headline", "Headline")}
                        {text("howItWorks", "How it works")}
                        {text("noPhone", "No-phone line")}
                        {canEdit &&
                        (look.poster.headline !==
                            RECOMMENDED_LOOK.poster.headline ||
                            look.poster.howItWorks !==
                                RECOMMENDED_LOOK.poster.howItWorks ||
                            look.poster.noPhone !==
                                RECOMMENDED_LOOK.poster.noPhone) ? (
                            <Button
                                variant="ghost"
                                onClick={() =>
                                    poster(
                                        {
                                            headline:
                                                RECOMMENDED_LOOK.poster
                                                    .headline,
                                            howItWorks:
                                                RECOMMENDED_LOOK.poster
                                                    .howItWorks,
                                            noPhone:
                                                RECOMMENDED_LOOK.poster.noPhone,
                                        },
                                        "Back to the recommended words.",
                                    )
                                }
                            >
                                Back to the recommended words
                            </Button>
                        ) : null}
                    </section>
                )}
                {kiosk ? null : (
                    <section className="space-y-2">
                        <h2 data-ph-unmask="" className="text-sm font-semibold">
                            Show on the poster
                        </h2>
                        <div className="divide-y divide-border rounded-xl border border-border bg-card">
                            {sw(look.poster.showLogo, "Name", business, () =>
                                poster(
                                    { showLogo: !look.poster.showLogo },
                                    `Name ${look.poster.showLogo ? "hidden" : "shown"}.`,
                                ),
                            )}
                            {look.poster.style === "brand" && brand?.photoUrl
                                ? sw(
                                      look.poster.showPhoto,
                                      "Photo",
                                      "The top photo from your website",
                                      () =>
                                          poster(
                                              {
                                                  showPhoto:
                                                      !look.poster.showPhoto,
                                              },
                                              `Photo ${look.poster.showPhoto ? "hidden" : "shown"}.`,
                                          ),
                                  )
                                : null}
                            {sw(
                                look.poster.showAddress,
                                "Web address",
                                "For a camera that won’t scan",
                                () =>
                                    poster(
                                        {
                                            showAddress:
                                                !look.poster.showAddress,
                                        },
                                        `Web address ${look.poster.showAddress ? "hidden" : "shown"}.`,
                                    ),
                            )}
                            {sw(
                                look.poster.showNoPhone,
                                "No-phone line",
                                "Tells members the desk can check them in",
                                () =>
                                    poster(
                                        {
                                            showNoPhone:
                                                !look.poster.showNoPhone,
                                        },
                                        `No-phone line ${look.poster.showNoPhone ? "hidden" : "shown"}.`,
                                    ),
                            )}
                        </div>
                    </section>
                )}
                <section className="flex flex-wrap gap-2">
                    {kiosk ? (
                        <>
                            <Button
                                disabled={!origin}
                                onClick={() => {
                                    if (!origin) return;
                                    void copyText(
                                        tabletLink(origin, settings.tabletKey),
                                    ).then((ok) =>
                                        ok
                                            ? showSuccess(
                                                  "Link copied. Open it on the tablet at the desk.",
                                              )
                                            : showError(
                                                  "Couldn't copy. Open it on this screen instead.",
                                              ),
                                    );
                                }}
                            >
                                Copy tablet link
                            </Button>
                            {origin ? (
                                <Button variant="outline" asChild>
                                    <a
                                        href={tabletLink(
                                            origin,
                                            settings.tabletKey,
                                        )}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Open on this screen
                                    </a>
                                </Button>
                            ) : null}
                        </>
                    ) : (
                        <>
                            <Button
                                asChild={!headBad && !!origin}
                                disabled={headBad || !origin}
                            >
                                {headBad || !origin ? (
                                    <span>Print</span>
                                ) : (
                                    <a
                                        href="/bookings/check-in/poster?print=1"
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Print
                                    </a>
                                )}
                            </Button>
                            <Button
                                variant="outline"
                                asChild={!headBad && !!origin}
                                disabled={headBad || !origin}
                            >
                                {headBad || !origin ? (
                                    <span>Download PDF</span>
                                ) : (
                                    <a
                                        href="/bookings/check-in/poster?print=pdf"
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Download PDF
                                    </a>
                                )}
                            </Button>
                        </>
                    )}
                    <Button
                        variant="ghost"
                        disabled={!canEdit}
                        onClick={() => setRenewing(true)}
                    >
                        Print a new poster
                    </Button>
                    <ConfirmDialog
                        open={renewing}
                        onOpenChange={setRenewing}
                        icon={RefreshCw}
                        title="Print a new poster?"
                        description="Every poster printed before this stops working: scanning one says it's an old poster. The tablet link changes too. This can't be undone, so print the new poster and put it up straight away."
                        confirmLabel="Make a new poster"
                        keepLabel="Keep the current poster"
                        onConfirm={async () => {
                            const res = await renew.mutateAsync(null);
                            if (res === undefined || failed(res)) {
                                return {
                                    ok: false,
                                    error:
                                        res && "error" in res
                                            ? String(res.error)
                                            : SAVE_FAILED,
                                };
                            }
                            showSuccess(
                                "New poster made. Print it now: the old ones no longer work.",
                            );
                        }}
                    />
                    <p
                        data-ph-unmask=""
                        className="w-full text-sm text-muted-foreground"
                    >
                        {origin
                            ? "Changes save as you make them. A poster already on the wall keeps working. Print again only if you changed the words."
                            : "Couldn’t load your website’s address, so the poster can’t be printed yet."}
                    </p>
                    {origin ? null : (
                        <Button
                            data-ph-unmask=""
                            variant="outline"
                            size="sm"
                            disabled={query.isFetching}
                            onClick={() => void query.refetch()}
                        >
                            Try again
                        </Button>
                    )}
                </section>
            </div>
            <section
                aria-label="Preview"
                className="min-w-0 space-y-2 rounded-xl bg-muted/50 p-4"
            >
                <div className="flex justify-between text-sm text-muted-foreground">
                    <span data-ph-unmask="">Preview · updates as you type</span>
                    <span data-ph-unmask="">
                        {kiosk
                            ? "Tablet · landscape"
                            : look.poster.size === "A4"
                              ? "A4 · 210 × 297 mm"
                              : "A5 · 148 × 210 mm"}
                    </span>
                </div>
                <PosterArt
                    poster={look.poster}
                    business={business}
                    link={link}
                    origin={origin}
                    brand={brand}
                    faces={faces}
                    className={
                        look.poster.size === "A5" && !kiosk
                            ? "mx-auto max-w-[75%]"
                            : undefined
                    }
                />
            </section>
        </div>
    );

    const scanTab = (
        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
            <div className="min-w-0 space-y-6">
                <div className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
                    <span className="min-w-0 flex-1">
                        <span data-ph-unmask="" className="block font-medium">
                            “You’re in” and the time
                        </span>
                        <span
                            data-ph-unmask=""
                            className="block text-sm text-muted-foreground"
                        >
                            So the desk can see the check-in worked
                        </span>
                    </span>
                    <span
                        data-ph-unmask=""
                        className="text-sm text-muted-foreground"
                    >
                        Always shown
                    </span>
                </div>
                <section className="space-y-2">
                    <h2 data-ph-unmask="" className="text-sm font-semibold">
                        Also show
                    </h2>
                    <div className="divide-y divide-border rounded-xl border border-border bg-card">
                        {SCAN_ROWS.map((r) =>
                            sw(
                                Boolean(look.scanPage[r.key]),
                                r.title,
                                r.note,
                                () => {
                                    const on = !look.scanPage[r.key];
                                    if (
                                        r.key === "messageOn" &&
                                        on &&
                                        !look.scanPage.message.trim()
                                    ) {
                                        setLook({
                                            ...look,
                                            scanPage: {
                                                ...look.scanPage,
                                                messageOn: true,
                                            },
                                        });
                                        return;
                                    }
                                    page(
                                        { [r.key]: on },
                                        `${r.title} ${on ? "shown" : "hidden"}.`,
                                    );
                                },
                            ),
                        )}
                    </div>
                </section>
                {look.scanPage.messageOn ? (
                    <div className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                            <Label
                                htmlFor={`${ids}-msg`}
                                className="font-medium"
                            >
                                Your message
                            </Label>
                            <span className="tabular-nums text-muted-foreground">
                                {look.scanPage.message.length} /{" "}
                                {LOOK_LIMITS.message}
                            </span>
                        </div>
                        <Input
                            id={`${ids}-msg`}
                            value={look.scanPage.message}
                            maxLength={LOOK_LIMITS.message}
                            disabled={!canEdit}
                            aria-invalid={msgBad || undefined}
                            onChange={(e) =>
                                setLook({
                                    ...look,
                                    scanPage: {
                                        ...look.scanPage,
                                        message: e.target.value,
                                    },
                                })
                            }
                            onBlur={saveWords}
                        />
                        {msgBad ? (
                            <p
                                data-ph-unmask=""
                                className="text-sm text-destructive"
                            >
                                Write your message, or turn it off.
                            </p>
                        ) : null}
                    </div>
                ) : null}
                <p data-ph-unmask="" className="text-sm text-muted-foreground">
                    A member whose membership has ended always sees that, with
                    what to do next, whatever you pick here.
                </p>
            </div>
            <ScanPagePreview
                page={look.scanPage}
                business={business}
                brand={brand}
            />
        </div>
    );

    return frame(
        <div className="min-w-0 space-y-5">
            {/* One message at a time: a poster that leads nowhere comes first. */}
            {data.siteLive === false ? (
                <Notice
                    tone="warning"
                    data-ph-unmask=""
                    data-site-unpublished=""
                    action={
                        <Button asChild variant="outline" size="sm">
                            <IntentLink href="/sites">
                                Publish your website
                            </IntentLink>
                        </Button>
                    }
                >
                    Your website isn’t published yet, so the poster’s link finds
                    no page. Publish it for the poster to work.
                </Notice>
            ) : canEdit ? null : (
                <ReadOnlyLine />
            )}
            <Segmented
                label="What members see"
                value={tab}
                onValueChange={setTab}
                options={[
                    { value: "poster", label: "QR poster" },
                    { value: "scan", label: "Page after a scan" },
                ]}
            />
            {tab === "poster" ? posterTab : scanTab}
        </div>,
    );
}
