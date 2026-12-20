import {
    linkSuggestionsServer,
    mayReadLinkSuggestions,
} from "@/lib/messages/conversation-link-server";
import { NOT_ALLOWED, readRoute } from "@/lib/query/route";

/** "Who is this?" (WA17): who a chat may be; never linked by a name. */
export const dynamic = "force-dynamic";
export const GET = readRoute(linkSuggestionsServer, mayReadLinkSuggestions);
export const { POST, PUT, PATCH, DELETE, HEAD, OPTIONS } = NOT_ALLOWED;
