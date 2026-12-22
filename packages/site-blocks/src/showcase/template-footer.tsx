import type { SiteLookId } from "@saroh/block-contract";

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
