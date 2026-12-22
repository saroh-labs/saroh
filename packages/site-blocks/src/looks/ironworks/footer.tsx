import type { GymLookId } from "@saroh/block-contract";
import { mapLinkOrNull, SOCIAL_LABELS } from "@saroh/block-contract";
import Link from "next/link";
import type { ReactNode } from "react";

import { CookieChoicesButton } from "../../consent-banner";
import { FooterSessionLinks } from "../../footer-session-links";
import { phoneText } from "../../lib/phone";
import { VISIT_US_ID } from "../../look-chrome";
import { Wordmark, wordmarkTown } from "../../look-wordmark";
import { addressDirectionsHref, shownContact } from "../../site-footer-contact";
import type { LookFooterProps } from "../chrome-types";
import { cx, IRON, LOOK_KITS } from "../kit";

/**
 * Ironworks' footer (board 14): the name set huge with its line under it,
 * then Visit (the address a line a row, each to the map, the phone and
 * the email), Train (the site's menu) and Account (Sign in or the
 * account, then the social links) as three ruled-off lists, and the
 * copyright under a hairline with the credit, Cookie choices and the
 * policy pages.
 */
export function IronworksFooter(props: LookFooterProps) {
    return <ColumnsFooter {...props} dress="ironworks" />;
}

/**
 * The same footer under another look's class names and sheet, for a look
 * whose board draws these columns too (Ring's is Ironworks' in its own
 * dress): one component, not a copy (DEC-195).
 */
export function ColumnsFooter({
    dress,
    lead,
    ...facts
}: LookFooterProps & {
    dress: GymLookId;
    /** The name and line as the look's board sets them; absent, the pilot's. */
    lead?: ReactNode;
}) {
    const { name, line, block, contact, session, basePath } = facts;
    const { navigation, policies, words, now } = facts;
    const { closing, cookieChoices, owner } = facts;
    const kit = LOOK_KITS[dress] ?? IRON;
    const shown = contact ? shownContact(contact) : null;
    const place = shown?.places.at(0) ?? null;
    const address = place?.address ?? shown?.address ?? null;
    const map = address
        ? (mapLinkOrNull(place?.mapUrl) ?? addressDirectionsHref(address))
        : null;
    // The menu less its way to Visit: that column stands beside this one.
    const train = navigation.filter((item) => !item.href.endsWith("#visit"));
    const follow = (shown?.social ?? []).filter(
        (s) => s.network !== "whatsapp",
    );
    return (
        <footer
            data-site-footer=""
            data-site-look-footer={dress}
            className={cx(kit, "iw iw-foot")}
        >
            <div className={cx(kit, "iw-foot-grid")}>
                <div className={cx(kit, "iw-foot-lead")}>
                    {lead ?? (
                        <>
                            <p className="d" data-site-footer-name="">
                                <Wordmark
                                    name={name}
                                    dress={dress}
                                    town={wordmarkTown(dress, contact)}
                                />
                            </p>
                            {line ? <p className="mk">{line}</p> : null}
                        </>
                    )}
                    {block}
                </div>
                <div id={VISIT_US_ID}>
                    {address || shown?.phone || shown?.email ? (
                        <>
                            <span className="lb">
                                {words?.visit ?? "Visit"}
                            </span>
                            <ul>
                                {address && map
                                    ? address
                                          .split("\n")
                                          .map((l) => l.trim())
                                          .filter(Boolean)
                                          .map((l) => (
                                              <li key={l}>
                                                  <a
                                                      href={map}
                                                      target="_blank"
                                                      rel="noopener noreferrer"
                                                      className={cx(
                                                          kit,
                                                          "iw-ul",
                                                      )}
                                                  >
                                                      {l}
                                                  </a>
                                              </li>
                                          ))
                                    : null}
                                {shown?.phone ? (
                                    <li>
                                        <a
                                            href={`tel:${shown.phone.replace(/[^\d+]/g, "")}`}
                                            className={cx(kit, "iw-ul")}
                                        >
                                            {phoneText(shown.phone)}
                                        </a>
                                    </li>
                                ) : null}
                                {shown?.email ? (
                                    <li>
                                        <a
                                            href={`mailto:${shown.email}`}
                                            className={cx(kit, "iw-ul")}
                                        >
                                            {shown.email}
                                        </a>
                                    </li>
                                ) : null}
                            </ul>
                        </>
                    ) : null}
                </div>
                {train.length > 0 ? (
                    <nav aria-label="Train">
                        <span className="lb">Train</span>
                        <ul>
                            {train.map((item) => (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className={cx(kit, "iw-ul")}
                                    >
                                        {item.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                ) : null}
                <div>
                    <FooterSessionLinks
                        session={session}
                        basePath={basePath}
                        heading={words?.account ?? "Account"}
                        headingClassName="lb"
                        linkClassName={cx(kit, "iw-ul")}
                        listClassName={cx(kit, "iw-foot-list")}
                    />
                    {follow.length > 0 ? (
                        <ul
                            aria-label="Follow"
                            className={
                                session ? cx(kit, "iw-foot-more") : undefined
                            }
                        >
                            {follow.map((s) => (
                                <li key={s.network}>
                                    <a
                                        href={s.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={cx(kit, "iw-ul")}
                                    >
                                        {SOCIAL_LABELS[s.network]}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
            </div>
            <div className={cx(kit, "iw-foot-end mk")}>
                <span>{`© ${(now ?? new Date()).getFullYear()} ${name}`}</span>
                {closing}
                {cookieChoices ? <CookieChoicesButton /> : null}
                {policies.map((p) => (
                    <Link
                        key={p.href}
                        href={p.href}
                        className={cx(kit, "iw-ul")}
                    >
                        {p.label}
                    </Link>
                ))}
            </div>
            {owner ? (
                <div className={cx(kit, "iw-foot-owner mk")}>{owner}</div>
            ) : null}
        </footer>
    );
}
