import { batchServer, mayReadBatches } from "@/lib/batches/access";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** One batch: who joined, single classes, waitlist (DEC-315). */
export const dynamic = "force-dynamic";
export const GET = readRoute(batchServer, mayReadBatches);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
