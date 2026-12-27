"use client";

import Link from "next/link";

import { siteImage } from "../../lib/site-image";
import {
    NavLinks,
    useCurrentPath,
    useShownInPageItems,
} from "../../site-header-menu";
import { chromeActionShows } from "../../site-primary-action";
import type { LookHeaderProps } from "../chrome-types";

/**
 * Ring's header (board 1): a red disc with the name's initial (or the
 * business's own mark), the name's first word in the display face with
 * the rest spaced under it, the menu in small capitals, then the bag,
 * Sign in and the red main button; on a phone the name, Sign in and the
 * menu's round button. Over the opening photo on a page that opens with
 * one (the sheet lifts it there); on any other page, the page's own band.
 */
export function RingHeader({
    name,
    homeHref,
    items: all,
    action,
    logo,
    bag,
    account,
    menu,
    basePath,
    town,
}: LookHeaderProps) {
    const current = useCurrentPath();
    const items = useShownInPageItems(all);
    const [mark = "", ...rest] = name.trim().split(/\s+/);
    return (
        <header data-site-header="" className="rg rg-hd">
            <Link
                href={homeHref}
                aria-label={`${name}, home`}
                title={name}
                className="rg-hd-name"
            >
                {logo ? (
                    // The name beside it says whose it is. Remote media from
                    // any tenant origin: a plain <img>, as every block's.
                    <img
                        src={logo}
                        alt=""
                        width={44}
                        height={44}
                        {...siteImage("above", { src: logo, sizes: "120px" })}
                        data-site-logo=""
                    />
                ) : (
                    <span className="rg-hd-disc" aria-hidden="true">
                        {mark.charAt(0)}
                    </span>
                )}
                <span className="d">
                    {mark}
                    {rest.length > 0 ? (
                        <>
                            <br />
                            <span className="rg-hd-tag">
                                {rest.join(" ")}
                                {town ? (
                                    <span data-site-wordmark-town="">{` · ${town}`}</span>
                                ) : null}
                            </span>
                        </>
                    ) : null}
                </span>
            </Link>
            <nav aria-label="Site" className="rg-hd-nav">
                <NavLinks items={items} current={current} className="rg-ul" />
            </nav>
            <div className="rg-hd-go">
                {bag}
                {account ? <span className="rg-hd-acct">{account}</span> : null}
                {action && chromeActionShows(current, action, basePath) ? (
                    <Link
                        href={action.href}
                        data-site-header-action=""
                        className="rg-btn rg-bv"
                    >
                        {action.label}
                    </Link>
                ) : null}
                {menu}
            </div>
        </header>
    );
}
