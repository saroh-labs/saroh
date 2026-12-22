import { NextResponse } from "next/server";

import { getInboxMedia } from "@/lib/messages/inbox-server";

/**
 * A photo or file a customer sent on WhatsApp (WA2): streamed from Meta
 * through the API, never stored. A route handler because it answers a
 * file; the session is attached server-side and the business is the active
 * one, never one the browser names. Nothing is cached.
 */
export const dynamic = "force-dynamic";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ messageId: string }> },
) {
    const { messageId } = await params;
    if (!/^[\w-]{1,64}$/.test(messageId)) {
        return NextResponse.json(
            { error: "Not found" },
            { status: 404, headers: { "cache-control": "no-store" } },
        );
    }
    const file = await getInboxMedia(messageId);
    if (!file.ok) {
        return NextResponse.json(
            { error: "That file isn't available." },
            { status: file.status, headers: { "cache-control": "no-store" } },
        );
    }
    return new Response(file.body, {
        headers: {
            "content-type": file.type,
            "content-disposition": file.disposition,
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
            // A customer's file opened inline (a PDF) runs nothing on app.saroh.in.
            "content-security-policy": ["default-src 'none'", "sandbox"].join(
                "; ",
            ),
        },
    });
}
