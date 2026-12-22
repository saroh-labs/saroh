import { NOT_ALLOWED, readRoute } from "@/lib/query/route";
import {
    mayReadTemplates,
    templateLibraryServer,
} from "@/lib/whatsapp-templates/access";

/** Meta's ready-made utility templates. */
export const dynamic = "force-dynamic";
export const GET = readRoute(templateLibraryServer, mayReadTemplates);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
