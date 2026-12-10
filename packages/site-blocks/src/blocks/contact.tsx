import type { RenderedContact } from "@saroh/block-contract";
import { ctaHref, isSafeHref } from "@saroh/block-contract";
import { EditableText } from "../editable-text";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { LookIcon } from "../look-icons";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";

/**
 * `contact` v1 — where to find the business and how to reach it (#255).
 *
 * Links are built here from the values the contract validated, by the same
 * `ctaHref` a call or WhatsApp button uses, so a number behaves identically in
 * both places. `mapUrl` is checked again rather than trusted: a snapshot is
 * immutable and may predate today's rules, and no link beats a script. Without
 * one, the map link is a search for the address.
 *
 * Drawn from `--site-*` only; gate G2 fails the build otherwise.
 */
function mapHref(content: RenderedContact): string | null {
    const url = content.mapUrl?.trim();
    if (url && /^https?:\/\//i.test(url) && isSafeHref(url)) return url;
    const address = content.address?.trim();
    if (!address) return null;
    // Lines split and trimmed rather than /\s*\n\s*/, which is quadratic
    // on a long run of spaces (CodeQL js/polynomial-redos). Not exploitable:
    // the address is the merchant's own, capped at 500 characters by the
    // contract (~0.3 ms the old way), but this is linear whatever its length.
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        address
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .join(", "),
    )}`;
}

const noPage = () => undefined;

export default function ContactSection({
    content,
}: LookProps & {
    content: RenderedContact;
}) {
    const channels = [
        content.phone
            ? {
                  label: "Call",
                  icon: "call" as const,
                  value: content.phone,
                  href: ctaHref(
                      { kind: "call", number: content.phone },
                      noPage,
                  ),
              }
            : null,
        content.email
            ? {
                  label: "Email",
                  icon: "mail" as const,
                  value: content.email,
                  href: ctaHref(
                      { kind: "email", address: content.email },
                      noPage,
                  ),
              }
            : null,
        content.whatsapp
            ? {
                  label: "WhatsApp",
                  icon: "chat" as const,
                  value: content.whatsapp,
                  href: ctaHref(
                      { kind: "whatsapp", number: content.whatsapp },
                      noPage,
                  ),
              }
            : null,
    ].filter((c) => c !== null);
    const map = mapHref(content);
    const mapLink = map ? (
        <a
            href={map}
            target="_blank"
            rel="noopener noreferrer"
            className="text-site-fg focus-visible:ring-site-accent mt-2 inline-block text-sm font-medium underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2"
        >
            Open in maps
        </a>
    ) : null;

    // Board FTB-VisitUs D (DEC-295): the heading at the section size, then
    // a card for each way to talk (its mark, the way in the heading face,
    // the number or address under it), then where and when.
    return (
        <section
            className={cn(LAYOUT_SECTION, "text-site-fg grid gap-8 md:gap-10")}
        >
            {content.heading || content.intro ? (
                <div className="grid gap-3">
                    {content.heading ? (
                        <h2 data-site-title="" className={layoutH2()}>
                            <EditableText field="heading">
                                {content.heading}
                            </EditableText>
                        </h2>
                    ) : null}
                    {content.intro ? (
                        <p className="text-site-body max-w-[54ch] text-[17px] leading-relaxed md:text-[18px]">
                            <EditableText field="intro">
                                {content.intro}
                            </EditableText>
                        </p>
                    ) : null}
                </div>
            ) : null}

            {channels.length > 0 ? (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                    {channels.map((c) => {
                        const inner = (
                            <>
                                <LookIcon name={c.icon} size={28} />
                                <span className="font-site-heading text-[calc(1.5rem*var(--site-heading-scale))] leading-tight md:text-[calc(1.625rem*var(--site-heading-scale))]">
                                    {c.label}
                                </span>
                                <span className="text-site-muted break-words text-[16px]">
                                    {c.value}
                                </span>
                            </>
                        );
                        const card =
                            "border-site-border bg-site-surface grid h-full content-start gap-3.5 rounded-[var(--site-radius)] border p-6 md:p-8";
                        return (
                            <li key={c.label} className="min-w-0">
                                {c.href ? (
                                    <a
                                        href={c.href}
                                        // Only WhatsApp leaves the site.
                                        {...(c.label === "WhatsApp"
                                            ? {
                                                  target: "_blank",
                                                  rel: "noopener noreferrer",
                                              }
                                            : {})}
                                        className={cn(
                                            card,
                                            "text-site-fg focus-visible:ring-site-accent transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 motion-reduce:transition-none",
                                        )}
                                    >
                                        {inner}
                                    </a>
                                ) : (
                                    <div className={card}>{inner}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            ) : null}

            {content.address || content.hours || map ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                    {content.address ? (
                        <div>
                            <h3 className="text-site-fg text-[16px] font-semibold">
                                Address
                            </h3>
                            <address className="text-site-body mt-1 whitespace-pre-line not-italic leading-relaxed">
                                {content.address}
                            </address>
                            {mapLink}
                        </div>
                    ) : mapLink ? (
                        // A map link with no address still earns its
                        // place: a merchant who pinned the shop but left
                        // the address out should not lose the pin.
                        <div>
                            <h3 className="text-site-fg text-[16px] font-semibold">
                                Location
                            </h3>
                            {mapLink}
                        </div>
                    ) : null}
                    {content.hours ? (
                        <div>
                            <h3 className="text-site-fg text-[16px] font-semibold">
                                Opening hours
                            </h3>
                            <p className="text-site-body mt-1 whitespace-pre-line leading-relaxed">
                                {content.hours}
                            </p>
                        </div>
                    ) : null}
                </div>
            ) : null}
        </section>
    );
}
