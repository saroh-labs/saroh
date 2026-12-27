import { batchSettingsServer, mayReadBatches } from "@/lib/batches/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** The business's batch settings (DEC-315). */
export const dynamic = "force-dynamic";
export const GET = readRoute(batchSettingsServer, mayReadBatches);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
