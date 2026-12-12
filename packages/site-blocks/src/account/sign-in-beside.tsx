import type { LookId } from "@saroh/block-contract";

import { siteImage } from "../lib/site-image";
import type { SignInApi, SignInOptions } from "./api";
import { LOOK_ACCOUNT_TITLE } from "./look-account";
import { signInTitle } from "./look-account-words";
import { LookSignIn } from "./look-sign-in";

/**
 * The `beside` sign-in page (KTD-8; the 5 Dec sign-in board B): the form
 * beside the site's own photograph, so the page reads as the business, not
 * a login wall. The form is today's (`LookSignIn`), and signing in goes
 * back to the page that sent them (`sign-in-return.ts`).
 *
 * On a phone the photograph drops and the form leads; with no photograph
 * (the site has no share image) the form stands alone. The photograph says
 * nothing a reader needs, so it carries no alt text.
 */
export function SignInBeside({
    look,
    businessName,
    photo,
    options,
    api,
    lead,
}: {
    look?: LookId;
    businessName: string;
    /** The site's own photograph (its share image), or none. */
    photo: string | null;
    options: SignInOptions;
    api: SignInApi;
    lead: string;
}) {
    return (
        <div
            data-sign-in-beside=""
            className={
                photo
                    ? "min-[900px]:grid min-[900px]:grid-cols-2 min-[900px]:items-stretch min-[900px]:gap-12"
                    : undefined
            }
        >
            <div className="flex flex-col justify-center min-[900px]:py-10">
                <h1
                    className={
                        look
                            ? `m-0 [text-wrap:balance] ${LOOK_ACCOUNT_TITLE[look]}`
                            : "font-site-heading text-site-fg m-0 text-[calc(2rem*var(--site-heading-scale,1))] font-semibold leading-tight tracking-[-0.02em] [text-wrap:balance] min-[700px]:text-[calc(2.75rem*var(--site-heading-scale,1))]"
                    }
                >
                    {signInTitle(businessName)}
                </h1>
                <div className="mt-6">
                    <LookSignIn
                        look={look}
                        options={options}
                        api={api}
                        lead={lead}
                    />
                </div>
            </div>
            {photo ? (
                // The site's own photograph on its own origin: a plain <img>, as every block's.
                <img
                    src={photo}
                    alt=""
                    // Beside the form on a desk only: half the page.
                    {...siteImage("above", { src: photo, sizes: "50vw" })}
                    data-sign-in-photo=""
                    className="rounded-site-s hidden h-full min-h-[420px] w-full object-cover min-[900px]:block"
                />
            ) : null}
        </div>
    );
}
