import type { LookId, RenderedEnquiry } from "@saroh/block-contract";

import { phoneText } from "../lib/phone";
import { cn } from "../lib/utils";
import { LookIcon } from "../look-icons";
import type { BusinessReach } from "../reach-links";
import { SocialIcon } from "../social-icons";
import { FeatureIconMark } from "./feature-icon";
import { LAYOUT_SECTION, layoutH2, said } from "./layout-kit";

/** The props every enquiry layout frame takes (U6). */
export interface EnquiryFrameProps {
    content: RenderedEnquiry;
    look?: LookId;
    reach: BusinessReach | null;
    isOwnerPreview?: boolean;
    /** The form, or its thanks once sent. */
    children: React.ReactNode;
}

/** The form's card: the form's own top margin dropped inside it. */
/** Send at the 5 Dec layouts' button size (48px, 16px), as the boards draw it. */
export const LAYOUT_SEND =
    "[&_button[type=submit]]:min-h-12 [&_button[type=submit]]:px-6 [&_button[type=submit]]:text-base";

export const FORM_CARD = `border-site-border bg-site-surface rounded-[calc(var(--site-radius)*1.4)] border p-5 min-[700px]:p-10 [&>form]:mt-0 ${LAYOUT_SEND}`;

/** The heading and its line, as every layout opens. */
export function EnquiryHeading({
    content,
    look,
    line,
}: {
    content: RenderedEnquiry;
    look?: LookId;
    /** The line under the heading; the description when not given. */
    line?: string | null;
}) {
    const lede = line === undefined ? said(content.description) : line;
    return (
        <div className="grid gap-3">
            {said(content.title) ? (
                <h2 data-site-title="" className={layoutH2(look)}>
                    {content.title}
                </h2>
            ) : null}
            {lede ? (
                <p className="text-site-body text-[17px] leading-relaxed">
                    {lede}
                </p>
            ) : null}
        </div>
    );
}

const REACH_ROW =
    "border-site-border text-site-fg hover:bg-site-surface flex min-h-16 flex-wrap items-center gap-x-3 gap-y-1 border-b px-1 text-[17px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-fg";

/**
 * The enquiry's `split` layout (5 Dec board FTB-Enquiry B): the heading,
 * its line and the ways to reach the business (Call, WhatsApp, its email,
 * from the public contact read) on the left, so "can I just call?" is
 * answered before the form; the form on a card on the right. Stacked on a
 * phone, the ways to reach first. Each way has its mark before it and, when
 * the merchant wrote one, a note after it ("Usually within an hour").
 */
export function EnquirySplit({
    content,
    look,
    reach,
    children,
}: EnquiryFrameProps) {
    const ways = [
        reach?.phone
            ? {
                  href: `tel:${reach.phone}`,
                  label: said(content.callLabel) ?? "Call us",
                  // The number, for a screen reader; the row says "Call us".
                  aria: `${said(content.callLabel) ?? "Call us"} ${phoneText(reach.phone)}`,
                  icon: <LookIcon name="call" look={look} size={18} />,
                  note: said(content.callNote),
              }
            : null,
        reach?.whatsapp
            ? {
                  href: reach.whatsapp,
                  label: said(content.whatsappLabel) ?? "WhatsApp",
                  external: true,
                  icon: (
                      <SocialIcon network="whatsapp" className="size-[18px]" />
                  ),
                  note: said(content.whatsappNote),
              }
            : null,
        reach?.email
            ? {
                  href: `mailto:${reach.email}`,
                  label: reach.email,
                  icon: (
                      <FeatureIconMark
                          name="mail"
                          size={18}
                          className="shrink-0"
                      />
                  ),
                  note: null,
              }
            : null,
    ].filter((w) => w !== null);
    return (
        <section
            id="enquiry"
            data-enquiry-split=""
            className={cn(
                LAYOUT_SECTION,
                "text-site-fg grid scroll-mt-20 gap-10 min-[1000px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[1000px]:items-start min-[1000px]:gap-20",
            )}
        >
            <div className="grid content-start gap-6">
                <EnquiryHeading content={content} look={look} />
                {ways.length > 0 ? (
                    <ul className="border-site-border border-t">
                        {ways.map((way) => (
                            <li key={way.href}>
                                <a
                                    href={way.href}
                                    {...("external" in way
                                        ? {
                                              target: "_blank",
                                              rel: "noopener noreferrer",
                                          }
                                        : {})}
                                    {...("aria" in way
                                        ? { "aria-label": way.aria }
                                        : {})}
                                    className={cn(
                                        REACH_ROW,
                                        "[overflow-wrap:anywhere]",
                                    )}
                                >
                                    {way.icon}
                                    <span className="min-w-0">{way.label}</span>
                                    {way.note ? (
                                        <span className="text-site-muted ml-auto text-[14px] font-normal">
                                            {way.note}
                                        </span>
                                    ) : null}
                                </a>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
            <div className={FORM_CARD}>{children}</div>
        </section>
    );
}
