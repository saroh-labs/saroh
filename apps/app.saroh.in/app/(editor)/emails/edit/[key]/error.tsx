"use client";

import { SectionError } from "@/components/shared/states/section-error";

/** The email editor couldn't open: nothing sent or saved is touched by that. */
export default function Error({
    error,
    retry,
}: {
    error: Error & { digest?: string };
    retry: () => void;
}) {
    return (
        <SectionError
            error={error}
            retry={retry}
            things="this email"
            reassurance="Nothing you wrote is lost, and your customers' emails still go out."
            backHref="/emails"
            place="Emails"
        />
    );
}
