"use client";

import type { LookId } from "@saroh/block-contract";

import { timeWords } from "../lib/clock";
import { serviceShort } from "./look-steps";
import { bookStyles } from "./look-styles";
import type { LookStep } from "./look-words";
import { momentText } from "./look-words";
import type { BookingPageData, BookingStart } from "./model";
import { dateIn, dateText, servicePickPrice } from "./model";
import type { Phrase } from "./sentence-picker";
import { SentencePicker } from "./sentence-picker";
import type { BookingFlowEngine } from "./use-booking-flow";

/**
 * What is chosen so far, over a step: board C's chips on a phone (U11).
 * The parked frames' own (DEC-172, U10) stay beside them: Folio's
 * sentence (each phrase a list to change it) and Quiet's line ("Private
 * session · with Meera · Thu 22 Oct, 8 am"). On a desk, the steps already
 * answered sit above the one being asked (`AnsweredSoFar`).
 */

export interface ChosenProps {
    frame: "panel" | "page" | "sheets";
    flow: BookingFlowEngine;
    page: BookingPageData;
    view: LookStep | null;
    /** The service asks who takes it. */
    who: boolean;
    personName: string | null;
    /** Go to a step (its button, a phrase, Change). */
    go: (step: LookStep) => void;
}

export function ChosenSoFar({
    frame,
    flow,
    page,
    who,
    personName,
    go,
}: ChosenProps) {
    const { times, words, pick } = flow;
    const { service, zone } = times;
    const chosen = flow.chosenStart;
    const people = times.days?.staff ?? [];
    const whenShort = chosen ? momentText(chosen.startAt, zone) : null;
    const price = words.price ?? "";
    const line = service ? (
        <p className="text-site-body text-[14.5px] font-medium [overflow-wrap:anywhere]">
            {[
                service.name,
                who
                    ? personName
                        ? `with ${personName}`
                        : "anyone free"
                    : null,
                whenShort ?? "When",
            ]
                .filter(Boolean)
                .join(" · ")}
        </p>
    ) : null;
    const chips = service ? (
        <ul className="flex flex-wrap gap-2" aria-label="Chosen so far">
            {[
                service.name,
                who ? (personName ?? "Anyone free") : null,
                whenShort,
            ]
                .filter((x): x is string => !!x)
                .map((chip) => (
                    <li
                        key={chip}
                        // A long service name wraps inside its chip, never widening the page.
                        className="bg-site-surface border-site-border rounded-site-s border px-3 py-1.5 text-[13.5px] font-semibold [overflow-wrap:anywhere]"
                    >
                        {chip}
                    </li>
                ))}
        </ul>
    ) : null;
    const phrases: Phrase[] = [
        {
            kind: service?.kind === "class" ? "class" : "what",
            before: "I'd like",
            value: service?.name ?? null,
            placeholder: "a class or a session",
            options: page.services.map((x) => ({
                id: x.id,
                label: x.name,
                sub: [serviceShort(x), servicePickPrice(x)]
                    .filter(Boolean)
                    .join(" · "),
            })),
            selected: times.serviceId,
            onPick: (id) => pick.service(id),
        },
        ...(who
            ? [
                  {
                      kind: "who",
                      before: "with",
                      value: personName ?? "anyone free",
                      placeholder: "anyone free",
                      options: [
                          { id: "", label: "Anyone free" },
                          ...people.map((p) => ({ id: p.id, label: p.name })),
                      ],
                      selected: times.person ?? "",
                      onPick: (id: string) => pick.person(id || null),
                      onOpenStep: () => go("who"),
                  } satisfies Phrase,
              ]
            : []),
        {
            kind: "time",
            before: "on",
            value: chosen
                ? `${dateText(dateIn(chosen.startAt, zone), true)} at ${timeWords(chosen.startAt, zone)}`
                : null,
            placeholder: "a day and time",
            options: service ? startOptions() : [],
            selected: chosen?.startAt ?? null,
            onPick: (startAt) => {
                const next = startsShown().find((x) => x.startAt === startAt);
                if (next) pick.start(next);
            },
            onOpenStep: () => go("when"),
        },
    ];
    function startsShown(): BookingStart[] {
        return times.isClass
            ? times.sessions.slice(0, times.sessionsShown)
            : (times.day?.starts ?? []);
    }
    function startOptions() {
        return startsShown()
            .filter(
                (x) => !x.own && (!times.isClass || (x.placesLeft ?? 0) > 0),
            )
            .map((x) => ({
                id: x.startAt,
                label: times.isClass
                    ? momentText(x.startAt, zone)
                    : timeWords(x.startAt, zone),
            }));
    }
    return frame === "panel" ? (
        <SentencePicker
            phrases={phrases}
            announce={[service?.name, price].filter(Boolean).join(" · ")}
        />
    ) : frame === "page" ? (
        line
    ) : (
        chips
    );
}

/**
 * On a desk (board C `.ans`): the steps answered, each a hairline row with
 * Change, above the one being asked — What; then Who; then When.
 */
export function AnsweredSoFar({
    look,
    flow,
    view,
    who,
    personName,
    go,
}: Pick<ChosenProps, "flow" | "view" | "who" | "personName" | "go"> & {
    look?: LookId;
}) {
    const { service, zone } = flow.times;
    const chosen = flow.chosenStart;
    const link = bookStyles(look).link;
    if (!service || !view || view === "what") return null;
    const order: LookStep[] = ["what", "who", "when", "details", "pay"];
    const before = (step: LookStep) =>
        order.indexOf(step) < order.indexOf(view);
    const rows: [LookStep, string, string][] = [
        ["what", "What", service.name],
        ...(who && before("who")
            ? [
                  ["who", "Who", personName ?? "Anyone free"] as [
                      LookStep,
                      string,
                      string,
                  ],
              ]
            : []),
        ...(chosen && before("when")
            ? [
                  ["when", "When", momentText(chosen.startAt, zone)] as [
                      LookStep,
                      string,
                      string,
                  ],
              ]
            : []),
    ];
    return (
        <div className="border-site-border border-t">
            {rows.map(([step, title, value]) => (
                <div
                    key={step}
                    className="border-site-border flex min-h-[60px] items-center justify-between gap-4 border-b py-2 text-[16px]"
                >
                    <p className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="text-site-muted inline-block w-[72px]">
                            {title}
                        </span>
                        <span className="font-semibold">{value}</span>
                    </p>
                    <button
                        type="button"
                        onClick={() => go(step)}
                        aria-label={`Change ${title.toLowerCase()}, ${value}`}
                        className={link}
                    >
                        Change
                    </button>
                </div>
            ))}
        </div>
    );
}
