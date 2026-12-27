"use client";

import { SectionError } from "@/components/shared/states/section-error";

/** A read that failed is not an empty list: no email stopped going. */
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
            heading="Emails"
            things="your emails"
            reassurance="Your emails still go out as they did."
        />
    );
}
