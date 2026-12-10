import type { LookId, RenderedPerson } from "@saroh/block-contract";
import { resolveVariant } from "@saroh/block-contract";

import { withElement } from "../element-theme";
import { siteImage } from "../lib/site-image";
import { cn } from "../lib/utils";
import type { LookProps } from "../look-context";
import { LookIcon } from "../look-icons";
import { CtaButton } from "./cta";
import { LAYOUT_SECTION, layoutH2 } from "./layout-kit";
import { FrontCta } from "./look-front";
import { InitialsArch } from "./no-photo";
import { PersonStatement } from "./person-statement";

/**
 * `person` v1 — one practitioner (industry templates U2): a photo, their
 * name, what they do, their qualifications and a few lines about them.
 *
 * A static block: everything it draws was typed by the merchant, so it reads
 * nothing live and has no loading or failed state.
 *
 * DEC-295 (10 Dec 2026) moved every layout to its board (FTT-People A–C),
 * in Classic and every look alike:
 *
 * - `default`: the photo beside the words, 5:7 from the tablet width up,
 *   above them on a phone. What they do, then the name at the section
 *   heading size, the lines, the qualifications as a ticked list under
 *   their label, the button.
 * - `portrait`: a 320px column with the portrait and the qualifications
 *   under it; beside it the name set large, the role and the words.
 * - `team`: the block's person and `people` three across on a desk (two on
 *   a phone), each in an arch 1:1.1, the name, what they do in the body
 *   face, a line.
 *
 * A person with no photo shows their initials in an arch on the accent
 * (`InitialsArch`), never an empty frame; the name is always text. The name
 * is the section's heading (`h2`), or the page's `h1` when `asTitle` says
 * this person opens the page. Drawn from `--site-*` only (gate G2).
 */
function said(value: string | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed === undefined || trimmed === "" ? null : trimmed;
}

/** One qualification, as a title and an optional line under it. */
interface Credential {
    title: string;
    detail: string | null;
}

/** The qualifications with something in them, lines and rows alike. */
export function credentialsOf(
    credentials: RenderedPerson["credentials"],
): Credential[] {
    return (credentials ?? []).flatMap((c) => {
        if (typeof c === "string") {
            const title = said(c);
            return title ? [{ title, detail: null }] : [];
        }
        const title = said(c.title);
        return title ? [{ title, detail: said(c.detail) }] : [];
    });
}

/** The label the qualifications go under when a look shows one. */
export const PERSON_CREDENTIALS_LABEL = "Qualifications";

type PersonImage = RenderedPerson["image"];

/** A person's own photo, filling the box its caller shapes. */
function PersonPhoto({
    image,
    src,
    sizes,
    className,
}: {
    image: PersonImage;
    src: string;
    sizes: string;
    className: string;
}) {
    return (
        // A merchant's own photo, a plain <img> as every block's.
        <img
            src={src}
            alt={image?.alt ?? ""}
            width={image?.width}
            height={image?.height}
            {...withElement(
                "image",
                image,
                siteImage("below", {
                    src,
                    width: image?.width,
                    placeholder: image?.placeholder,
                    widths: image?.widths,
                    sizes,
                }),
            )}
            className={cn("bg-site-surface w-full object-cover", className)}
        />
    );
}

/** The person's photo, or their initials in the arch, in one shape. */
function Face({
    name,
    image,
    sizes,
    shape,
    type,
    arched = false,
}: {
    name: string;
    image: PersonImage;
    sizes: string;
    /** The box both draw in (`aspect-[4/5]`). */
    shape: string;
    /** The initials' size. */
    type: string;
    /** The photo takes the arch's round top too (the team's tiles). */
    arched?: boolean;
}) {
    const src = said(image?.src);
    return src ? (
        <PersonPhoto
            image={image}
            src={src}
            sizes={sizes}
            className={cn(
                shape,
                arched
                    ? "rounded-b-sm rounded-t-full"
                    : "rounded-[var(--site-radius-photo,var(--site-radius))]",
            )}
        />
    ) : (
        <InitialsArch name={name} className={cn(shape, type)} />
    );
}

/** The qualifications as a ticked list under their label (board A, B). */
function Credentials({
    content,
    className,
    labelled = false,
}: {
    content: RenderedPerson;
    className?: string;
    /** Say "Qualifications" over them when the owner wrote no label. */
    labelled?: boolean;
}) {
    const credentials = credentialsOf(content.credentials);
    if (credentials.length === 0) return null;
    const label =
        said(content.credentialsLabel) ??
        (labelled ? PERSON_CREDENTIALS_LABEL : null);
    return (
        <div className={className}>
            {label ? (
                <p className="text-site-fg text-[17px] font-semibold leading-snug">
                    {label}
                </p>
            ) : null}
            <ul
                aria-label={label ?? PERSON_CREDENTIALS_LABEL}
                className={cn("grid gap-2", label && "mt-3")}
            >
                {credentials.map((c, i) => (
                    <li
                        key={i}
                        className="text-site-body flex gap-2.5 text-[length:var(--site-body-size,17px)] leading-snug"
                    >
                        <span className="text-site-fg mt-px">
                            <LookIcon name="check" size={20} />
                        </span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                            {c.title}
                            {c.detail ? (
                                <span className="text-site-muted block text-[15px]">
                                    {c.detail}
                                </span>
                            ) : null}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function PersonSection({
    content,
    look: siteLook,
}: LookProps & {
    content: RenderedPerson;
}) {
    const name = said(content.name);
    if (!name) return null;
    const look = resolveVariant("person", content);
    if (look === "team") {
        return <TeamGrid content={content} siteLook={siteLook} />;
    }
    if (look === "statement") {
        return (
            <PersonStatement content={content} look={siteLook !== undefined} />
        );
    }
    if (look === "portrait") {
        return <PortraitColumn content={content} siteLook={siteLook} />;
    }
    const role = said(content.role);
    const bio = said(content.bio);
    const Name = content.asTitle ? "h1" : "h2";

    return (
        <section className={cn("text-site-fg", LAYOUT_SECTION)}>
            <div className="grid items-center gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-12 lg:gap-20">
                <Face
                    name={name}
                    image={content.image}
                    sizes="(min-width: 768px) 40vw, 100vw"
                    shape="aspect-[7/6] md:aspect-[4/5]"
                    type="text-[calc(6rem*var(--site-heading-scale))] md:text-[calc(clamp(6rem,8vw,10rem)*var(--site-heading-scale))]"
                />
                <div className="min-w-0">
                    {role ? (
                        <p className="text-site-muted text-[17px] leading-snug">
                            {role}
                        </p>
                    ) : null}
                    <Name className={cn(layoutH2(siteLook), role && "mt-1.5")}>
                        {name}
                    </Name>
                    {bio ? (
                        <p className="text-site-body mt-5 max-w-[var(--site-measure,54ch)] whitespace-pre-line text-[17px] leading-relaxed [overflow-wrap:anywhere] md:text-[19px]">
                            {bio}
                        </p>
                    ) : null}
                    <Credentials content={content} className="mt-7" />
                    {content.cta ? (
                        <div className="mt-9 max-sm:[&>*]:w-full">
                            <PersonCta content={content} siteLook={siteLook} />
                        </div>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/** The person's button: the look's under a look, Classic's otherwise. */
function PersonCta({
    content,
    siteLook,
}: {
    content: RenderedPerson;
    siteLook?: LookId;
}) {
    if (!content.cta) return null;
    return siteLook ? (
        <FrontCta content={content.cta} look={siteLook} />
    ) : (
        <CtaButton content={content.cta} />
    );
}

/**
 * The `portrait` layout (board FTT-People B), a person's own page opening:
 * a 320px column with the 4:5 portrait (or the initials' arch) and, under
 * it, the qualifications; beside it the name set large, the role and the
 * words. On a phone the portrait comes first.
 */
function PortraitColumn({
    content,
    siteLook,
}: {
    content: RenderedPerson;
    siteLook?: LookId;
}) {
    const name = said(content.name) ?? "";
    const role = said(content.role);
    const bio = said(content.bio);
    const Name = content.asTitle ? "h1" : "h2";

    return (
        <section className={cn("text-site-fg", LAYOUT_SECTION)}>
            <div className="grid items-start gap-8 md:grid-cols-[320px_minmax(0,1fr)] md:gap-12 lg:gap-20">
                <div className="min-w-0 max-w-[320px]">
                    <Face
                        name={name}
                        image={content.image}
                        sizes="320px"
                        shape="aspect-[4/5]"
                        type="text-[calc(7.5rem*var(--site-heading-scale))]"
                    />
                    <Credentials content={content} className="mt-7" labelled />
                </div>
                <div className="min-w-0 md:pt-6">
                    <Name className="font-site-heading text-site-fg text-[calc(clamp(2.75rem,4vw_+_1rem,4.5rem)*var(--site-heading-scale))] font-semibold leading-[1.02] tracking-[-0.02em] [overflow-wrap:anywhere]">
                        {name}
                    </Name>
                    {role ? (
                        <p className="text-site-muted mt-3 text-[18px] md:text-[20px]">
                            {role}
                        </p>
                    ) : null}
                    {bio ? (
                        <p className="text-site-body mt-8 max-w-[var(--site-measure,52ch)] whitespace-pre-line text-[18px] leading-[1.65] [overflow-wrap:anywhere] md:text-[20px]">
                            {bio}
                        </p>
                    ) : null}
                    {content.cta ? (
                        <div className="mt-9 max-sm:[&>*]:w-full">
                            <PersonCta content={content} siteLook={siteLook} />
                        </div>
                    ) : null}
                </div>
            </div>
        </section>
    );
}

/**
 * The `team` layout (board FTT-People C): the block's own person first,
 * then `people`, three across on a desk and two on a phone, left aligned
 * under the section heading. Each has an arch 1:1.1 (their photo, or
 * their initials on the accent), their name, what they do and a line.
 */
function TeamGrid({
    content,
    siteLook,
}: {
    content: RenderedPerson;
    siteLook?: LookId;
}) {
    const members = [
        {
            image: content.image,
            name: content.name,
            role: content.role,
            bio: content.bio,
        },
        ...(content.people ?? []),
    ].filter((m) => said(m.name) !== null);
    const title = said(content.title);
    const Title = content.asTitle ? "h1" : "h2";

    return (
        <section className={cn("text-site-fg", LAYOUT_SECTION)}>
            {title ? (
                <Title data-site-title="" className={layoutH2(siteLook)}>
                    {title}
                </Title>
            ) : null}
            <ul
                className={cn(
                    "grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-8",
                    title && "mt-7 md:mt-14",
                )}
            >
                {members.map((m, i) => {
                    const name = said(m.name) ?? "";
                    const role = said(m.role);
                    const bio = said(m.bio);
                    return (
                        <li key={i} className="min-w-0">
                            <Face
                                name={name}
                                image={m.image}
                                sizes="(min-width: 768px) 33vw, 50vw"
                                shape="aspect-[1/1.1]"
                                type="text-[calc(3.5rem*var(--site-heading-scale))] md:text-[calc(6rem*var(--site-heading-scale))]"
                                arched
                            />
                            <h3 className="font-site-heading mt-3.5 text-[calc(1.3125rem*var(--site-heading-scale))] font-semibold leading-tight [overflow-wrap:anywhere] md:mt-6 md:text-[calc(1.75rem*var(--site-heading-scale))]">
                                {name}
                            </h3>
                            {role ? (
                                <p className="font-site-body mt-0.5 text-[15px] font-semibold leading-snug md:mt-1 md:text-[17px]">
                                    {role}
                                </p>
                            ) : null}
                            {bio ? (
                                <p className="text-site-muted mt-1 whitespace-pre-line text-[15px] leading-relaxed [overflow-wrap:anywhere] [text-wrap:pretty] md:mt-2 md:text-[17px]">
                                    {bio}
                                </p>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
