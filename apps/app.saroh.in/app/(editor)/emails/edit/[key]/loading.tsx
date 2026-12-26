import { PageLoading } from "@/components/shared/page/page-loading";

/** The editor owns the viewport, so its loader takes the whole width too. */
export default function Loading() {
    return (
        <PageLoading shape="editor" width="full" label="Loading the editor" />
    );
}
