import { NOT_ALLOWED, readRoute } from "@/lib/query/route";
import {
    mayReadTemplates,
    templateDetailServer,
} from "@/lib/whatsapp-templates/access";

/** One WhatsApp template (`?id=`). */
export const dynamic = "force-dynamic";
export const GET = readRoute(templateDetailServer, mayReadTemplates);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
