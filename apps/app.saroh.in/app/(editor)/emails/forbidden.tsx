import { AccessDenied } from "@/components/shared/states/access-denied";

/** A 403 inside the full-screen email editor: the way back is Emails. */
export default function Forbidden() {
    return <AccessDenied backHref="/emails" backLabel="Back to Emails" />;
}
