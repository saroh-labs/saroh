import { SOCIAL_LABELS } from "@saroh/block-contract";
import Link from "next/link";

import { CookieChoicesButton } from "../../consent-banner";
import { FooterSessionLinks } from "../../footer-session-links";
import { clockSpaced } from "../../lib/opening-hours";
import { VISIT_US_ID } from "../../look-chrome";
import { shownContact } from "../../site-footer-contact";
import type { LookFooterProps } from "../chrome-types";
import { hoursRuns } from "../hours";

/**
 * Club's footer (board 14): the name's first word in spaced capitals with
 * the business's line in the italic serif under it, then Visit, Hours
 * (said in runs: "Mon to Fri 5:30 am to 11 pm"), Follow and Members in
 * four columns (two on a phone), and the copyright under a hairline with
 * the credit, Cookie choices and the policy pages.
 */
export function ClubFooter(props: LookFooterProps) {
    const { name, contact, now } = props;
    const shown = contact ? shownContact(contact) : null;
    const place = shown?.places.at(0) ?? null;
    // The address on the board's two lines: the house and road, then the rest.
    const address = (place?.address ?? shown?.address ?? "")
        .replace(/\.\s*$/, "")
        .split(/\s*[,\n]\s*/)
        .filter(Boolean);
    const follow = (shown?.social ?? []).filter(
        (s) => s.network !== "whatsapp",
    );
    return (
        <footer data-site-footer="" data-site-look-footer="club">
            <div className="cl-foot-top">
                <div>
                    <p className="cl-foot-name" data-site-footer-name="">
                        {name.trim().split(/\s+/)[0]}
                    </p>
                    {props.line ? (
                        <p className="cl-foot-line">{props.line}</p>
                    ) : null}
                    {props.block}
                </div>
                <div id={VISIT_US_ID} className="cl-foot-cols">
                    {address.length > 0 ? (
                        <div>
                            <p className="cl-foot-h">Visit</p>
                            <address>
                                {address.slice(0, 2).join(", ")}
                                <br />
                                {address.slice(2).join(", ")}
                            </address>
                        </div>
                    ) : null}
                    {place?.hours?.length ? (
                        <div>
                            <p className="cl-foot-h">Hours</p>
                            <ul>
                                {hoursRuns(
                                    place.hours,
                                    undefined,
                                    clockSpaced,
                                ).map((r) => (
                                    <li key={r.days}>
                                        {`${r.days} ${r.hours}`}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    {follow.length > 0 ? (
                        <div>
                            <p className="cl-foot-h">Follow</p>
                            <ul>
                                {follow.map(({ network, url }) => (
                                    <li key={network}>
                                        <a
                                            href={url}
                                            target="_blank"
                                            rel="noopener"
                                        >
                                            {SOCIAL_LABELS[network]}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ) : null}
                    <FooterSessionLinks
                        session={props.session}
                        basePath={props.basePath}
                        heading="Members"
                        headingClassName="cl-foot-h"
                        linkClassName="cl-foot-a"
                        listClassName="cl-foot-list"
                        everyTab
                    />
                </div>
            </div>
            <div className="cl-foot-end">
                <span>{`© ${(now ?? new Date()).getFullYear()} ${name}`}</span>
                {props.closing}
                {props.cookieChoices ? <CookieChoicesButton /> : null}
                {props.policies.map((p) => (
                    <Link key={p.href} href={p.href}>
                        {p.label}
                    </Link>
                ))}
            </div>
            {props.owner ? (
                <div className="cl-foot-owner">{props.owner}</div>
            ) : null}
        </footer>
    );
}
