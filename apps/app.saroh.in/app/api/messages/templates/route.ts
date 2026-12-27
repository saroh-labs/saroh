import { NOT_ALLOWED, readRoute } from "@/lib/query/route";
import {
    mayReadTemplates,
    templateListServer,
} from "@/lib/whatsapp-templates/access";

/** Messages › Templates (WA3): the business's WhatsApp templates, as Meta last said. */
export const dynamic = "force-dynamic";
export const GET = readRoute(templateListServer, mayReadTemplates);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
