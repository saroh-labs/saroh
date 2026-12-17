"use client";

import { SectionError } from "@/components/shared/states/section-error";

/** A read that failed is not an empty inbox: no message was lost. */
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
            heading="Messages"
            things="your messages"
            reassurance="Your conversations are all still there."
        />
    );
}
