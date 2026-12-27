"use server";

import { setEmailStop } from "@/lib/email-stops";

/**
 * Stop, or Undo, run on this server so the API is reached server-to-server.
 * It adds nothing of its own: the API decides everything from the token.
 */
export async function changeEmailStop(token: string, stop: boolean) {
    return setEmailStop(token, stop);
}
