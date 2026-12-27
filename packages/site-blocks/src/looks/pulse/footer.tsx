import Link from "next/link";

import { CookieChoicesButton } from "../../consent-banner";
import { FooterSessionLinks } from "../../footer-session-links";
import { clockSpaced } from "../../lib/opening-hours";
import { phoneText } from "../../lib/phone";
import { VISIT_US_ID } from "../../look-chrome";
import { shownContact } from "../../site-footer-contact";
import { SocialLinkRow } from "../../social-icons";
import type { LookFooterProps } from "../chrome-types";
import { hoursRuns } from "../hours";

/**
 * Pulse's footer (board 16): the name set large over the business's line,
 * then Studio (the menu), Hours (days that keep the same hours said once)
 * and Say hi (email, phone and the social marks); under a hairline the
 * copyright, the policy pages and the account's links.
 */
export function PulseFooter(props: LookFooterProps) {
    const { name, line, block, contact, navigation, policies } = props;
    const shown = contact ? shownContact(contact) : null;
    const hours = shown?.places.at(0)?.hours;
    const marks = (shown?.social ?? []).filter((s) => s.network !== "whatsapp");
    const sayHi = shown && (!!shown.email || !!shown.phone || marks.length > 0);
    // The board breaks the name after its first word ("Pulse / Dance Studio").
    const [first, ...rest] = name.trim().split(/\s+/);
    // The footer is where "Visit" lands: its own menu leaves that entry out.
    const menu = navigation.filter((item) => !item.href.endsWith("#visit"));
    return (
        <footer
            data-site-footer=""
            data-site-look-footer="pulse"
            className="pz pz-foot"
        >
            <div className="pz-in">
                <div className="pz-foot-top">
                    <div className="pz-foot-lead">
                        <p className="d pz-foot-name" data-site-footer-name="">
                            <span>{first}</span> {rest.join(" ")}
                        </p>
                        {line ? <p className="pz-foot-line">{line}</p> : null}
                        {block}
                    </div>
                    <div id={VISIT_US_ID} className="pz-foot-cols">
                        {menu.length > 0 ? (
                            <nav aria-label="Studio">
                                <p className="lb">Studio</p>
                                {menu.map((item) => (
                                    <Link key={item.href} href={item.href}>
                                        {item.label}
                                    </Link>
                                ))}
                            </nav>
                        ) : null}
                        {hours?.length ? (
                            <div>
                                <p className="lb">Hours</p>
                                {hoursRuns(hours, undefined, clockSpaced).map(
                                    (r) => (
                                        <span key={r.days}>
                                            {`${r.days} `}
                                            <span>{r.hours}</span>
                                        </span>
                                    ),
                                )}
                            </div>
                        ) : null}
                        {sayHi ? (
                            <div className="pz-foot-hi">
                                <p className="lb">Say hi</p>
                                {shown.email ? (
                                    <a href={`mailto:${shown.email}`}>
                                        {shown.email}
                                    </a>
                                ) : null}
                                {shown.phone ? (
                                    <a href={`tel:${shown.phone}`}>
                                        {phoneText(shown.phone)}
                                    </a>
                                ) : null}
                                <SocialLinkRow
                                    links={marks}
                                    ring=""
                                    className="pz-foot-marks"
                                />
                            </div>
                        ) : null}
                    </div>
                </div>
                <div className="pz-foot-end">
                    <span>
                        {`© ${(props.now ?? new Date()).getFullYear()} ${name}`}
                    </span>
                    {props.closing}
                    {props.cookieChoices ? <CookieChoicesButton /> : null}
                    <span className="pz-foot-links">
                        {policies.map((p) => (
                            <Link key={p.href} href={p.href}>
                                {p.label}
                            </Link>
                        ))}
                        <FooterSessionLinks
                            session={props.session}
                            basePath={props.basePath}
                            heading={props.words?.account ?? "Account"}
                            headingClassName="pz-foot-acct"
                            linkClassName="pz-foot-a"
                            listClassName="pz-foot-list"
                            everyTab
                        />
                    </span>
                </div>
                {props.owner ? (
                    <div className="pz-foot-owner">{props.owner}</div>
                ) : null}
            </div>
        </footer>
    );
}
