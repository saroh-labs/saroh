import { PageLoading } from "@/components/shared/page/page-loading";

export default function Loading() {
    return (
        <PageLoading
            shape="rows"
            width="full"
            bare
            label="Loading your messages"
        />
    );
}
