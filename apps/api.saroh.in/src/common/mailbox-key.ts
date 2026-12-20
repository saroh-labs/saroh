/**
 * One mailbox however its address is written: lower-case, no `+tag`, and for
 * Gmail no dots (07 F4, LA3-5), so `x+1@` and `x.y@gmail.com` don't buy a
 * fresh budget. For counting only: a code still goes to the address as
 * typed, and nothing that proves an address is keyed by this.
 */
export function mailboxKey(email: string): string {
    // Quotes around the local part name the same mailbox (`"x"@a` is `x@a`).
    const lower = email.trim().toLowerCase().replaceAll('"', "");
    const at = lower.lastIndexOf("@");
    if (at < 1) return lower;
    let local = lower.slice(0, at).split("+")[0] || lower.slice(0, at);
    // `a@b.com.` is the same host as `a@b.com`.
    let domain = lower.slice(at + 1).replace(/\.+$/, "");
    if (domain === "gmail.com" || domain === "googlemail.com") {
        local = local.replaceAll(".", "");
        domain = "gmail.com";
    }
    return `${local}@${domain}`;
}
