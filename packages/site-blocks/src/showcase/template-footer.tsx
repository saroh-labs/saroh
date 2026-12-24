import type { SiteLookId } from "@saroh/block-contract";
import { isGymLook } from "@saroh/block-contract";

import type { SiteSession } from "../look-chrome";
import { chromeAction, headerLookOf } from "../look-chrome";
import { SiteHeader } from "../site-chrome";
import { SiteFooter } from "../site-footer";
import { StickyActions } from "../sticky-actions";
import { FIXTURE_NOW } from "./fixtures";
import type { TemplateRender } from "./render";
import { SampleAccountEntry } from "./sample-account";

/**
 * Who a render's chrome is drawn for: a sample with contact details shows
 * the account's links, signed out or, asked (`?signed=1`), signed in.
 */
function sessionOf(
    render: TemplateRender,
    signedIn: boolean,
): SiteSession | null {
    return render.contact
        ? {
              signedIn,
              bookings: render.action?.href === "/book",
              plan: render.plans !== undefined,
          }
        : null;
}

/**
 * A template's footer for its sample business, as the gallery's
 * `/template-renders` and the editor's template preview both draw it.
 */
export function TemplateFooter({
    render,
    look,
    signedIn = false,
}: {
    render: TemplateRender;
    look?: SiteLookId | null;
    signedIn?: boolean;
}) {
    // A gym look's phone bar (DEC-317), on the sample's own day.
    const barLook = isGymLook(look) ? headerLookOf(look, render.chrome) : null;
    return (
        <>
            <SiteFooter
                look={look}
                chrome={render.chrome}
                action={render.action}
                navigation={render.navigation}
                footer={render.footer}
                name={render.name}
                contact={render.contact}
                session={sessionOf(render, signedIn)}
                now={
                    render.contact
                        ? new Date(render.fixtures.now ?? FIXTURE_NOW)
                        : undefined
                }
            />
            {barLook && isGymLook(look) ? (
                <StickyActions
                    look={barLook}
                    dress={look}
                    action={chromeAction(render.action, render.chrome)}
                    today={render.fixtures.today}
                    now={new Date(render.fixtures.now ?? FIXTURE_NOW)}
                />
            ) : null}
        </>
    );
}

/** The same template's header, its look's own (a gym look dressed, DEC-317). */
export function TemplateHeader({
    render,
    look,
    signedIn = false,
}: {
    render: TemplateRender;
    look?: SiteLookId | null;
    signedIn?: boolean;
}) {
    return (
        <SiteHeader
            look={look}
            name={render.name}
            navigation={render.navigation}
            chrome={render.chrome}
            action={render.action}
            shopServes={render.shopServes}
            contact={render.contact}
            session={sessionOf(render, signedIn)}
            account={
                render.contact ? (
                    <SampleAccountEntry
                        businessName={render.name}
                        signedIn={signedIn}
                    />
                ) : undefined
            }
        />
    );
}
