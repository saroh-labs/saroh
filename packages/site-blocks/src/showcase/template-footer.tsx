import type { SiteLookId } from "@saroh/block-contract";

import { SiteHeader } from "../site-chrome";
import { SiteFooter } from "../site-footer";
import type { TemplateRender } from "./render";

/**
 * A template's footer for its sample business, as the gallery's
 * `/template-renders` and the editor's template preview both draw it.
 */
export function TemplateFooter({
    render,
    look,
}: {
    render: TemplateRender;
    look?: SiteLookId | null;
}) {
    return (
        <SiteFooter
            look={look}
            chrome={render.chrome}
            action={render.action}
            navigation={render.navigation}
            footer={render.footer}
            name={render.name}
        />
    );
}

/** The same template's header, its look's own (a gym look dressed, DEC-317). */
export function TemplateHeader({
    render,
    look,
}: {
    render: TemplateRender;
    look?: SiteLookId | null;
}) {
    return (
        <SiteHeader
            look={look}
            name={render.name}
            navigation={render.navigation}
            chrome={render.chrome}
            action={render.action}
            shopServes={render.shopServes}
        />
    );
}
