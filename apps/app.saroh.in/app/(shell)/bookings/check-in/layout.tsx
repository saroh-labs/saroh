import type { ReactNode } from "react";

import { SiteFacesProvider } from "@/components/sites/looks/site-faces";
import { SITE_FACES } from "@/lib/sites/site-fonts";

/** The merchant faces, so the poster and scan page are in the site's type (DEC-313). */
export default function Layout({ children }: { children: ReactNode }) {
    return <SiteFacesProvider faces={SITE_FACES}>{children}</SiteFacesProvider>;
}
