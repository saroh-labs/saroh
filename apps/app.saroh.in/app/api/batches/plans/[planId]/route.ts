import { mayReadBatches, planAccessServer } from "@/lib/batches/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** Which classes a membership includes (DEC-315). */
export const dynamic = "force-dynamic";
export const GET = readRoute(planAccessServer, mayReadBatches);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
