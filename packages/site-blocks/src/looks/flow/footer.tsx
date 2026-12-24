import { SOCIAL_LABELS } from "@saroh/block-contract";
import Link from "next/link";

import { CookieChoicesButton } from "../../consent-banner";
import { FooterSessionLinks } from "../../footer-session-links";
import { clockSpaced } from "../../lib/opening-hours";
import { VISIT_US_ID } from "../../look-chrome";
import { Wordmark } from "../../look-wordmark";
import { shownContact } from "../../site-footer-contact";
import type { LookFooterProps } from "../chrome-types";
import { hoursRuns } from "../hours";

/** An address on the board's two lines, split at its middle comma. */
function addressLines(address: string): string[] {
    const parts = address
        .split(/\n|,/)
        .map((p) => p.trim().replace(/\.$/, ""))
        .filter(Boolean);
    const half = Math.ceil(parts.length / 2);
    return [parts.slice(0, half), parts.slice(half)]
        .map((line) => line.join(", "))
        .filter(Boolean);
}

/**
 * Flow's footer (board 14): the name in the italic serif with the
 * business's line under it, then Visit, Hours (said in runs), Follow and
 * Account in four columns (two on a phone), and the copyright under a
 * hairline with the credit, Cookie choices and the policy pages.
 */
export function FlowFooter(props: LookFooterProps) {
    const { name, contact, policies } = props;
    const shown = contact ? shownContact(contact) : null;
    const place = shown?.places.at(0) ?? null;
    const address = place?.address ?? shown?.address ?? null;
    const follow = (shown?.social ?? []).filter(
        (s) => s.network !== "whatsapp",
    );
    return (
        <footer data-site-footer="" data-site-look-footer="flow">
            <div className="fl-foot-top">
                <div>
                    <p className="fl-foot-name" data-site-footer-name="">
                        <Wordmark name={name} dress="flow" />
                    </p>
                    {props.line ? (
                        <p className="fl-foot-line">{props.line}</p>
                    ) : null}
                    {props.block}
                </div>
                <div id={VISIT_US_ID} className="fl-foot-cols">
                    {address ? (
                        <div>
                            <p className="fl-foot-h">Visit</p>
                            <address>
                                {addressLines(address).map((l) => (
                                    <span key={l}>{l}</span>
                                ))}
                            </address>
                        </div>
                    ) : null}
                    {place?.hours?.length ? (
                        <div>
                            <p className="fl-foot-h">Hours</p>
                            <p>
                                {hoursRuns(
                                    place.hours,
                                    undefined,
                                    clockSpaced,
                                ).map((r) => (
                                    <span key={r.days}>
                                        {`${r.days} ${r.hours}`}
                                    </span>
                                ))}
                            </p>
                        </div>
                    ) : null}
                    {follow.length > 0 ? (
                        <div>
                            <p className="fl-foot-h">Follow</p>
                            <p>
                                {follow.map((s) => (
                                    <span key={s.network}>
                                        <a
                                            href={s.url}
                                            target="_blank"
                                            rel="noopener"
                                            className="fl-foot-a"
                                        >
                                            {SOCIAL_LABELS[s.network]}
                                        </a>
                                    </span>
                                ))}
                            </p>
                        </div>
                    ) : null}
                    <FooterSessionLinks
                        session={props.session}
                        basePath={props.basePath}
                        heading={props.words?.account ?? "Account"}
                        headingClassName="fl-foot-h"
                        linkClassName="fl-foot-a"
                        listClassName="fl-foot-list"
                        everyTab
                    />
                </div>
            </div>
            <div className="fl-foot-end">
                <span>{`© ${(props.now ?? new Date()).getFullYear()} ${name}`}</span>
                {props.closing}
                {props.cookieChoices ? <CookieChoicesButton /> : null}
                {policies.map((p) => (
                    <Link key={p.href} href={p.href} className="fl-foot-a">
                        {p.label}
                    </Link>
                ))}
            </div>
            {props.owner ? (
                <div className="fl-foot-owner">{props.owner}</div>
            ) : null}
        </footer>
    );
}
