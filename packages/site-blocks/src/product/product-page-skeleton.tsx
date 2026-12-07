import { cn } from "../lib/utils";

/**
 * A product page while it loads (plan 2026-12-07 U7): the photo and the
 * buy column where `ProductPage` puts them (its grid, gutter and 4:5
 * photo), so nothing moves when the page lands. From `--site-*` only.
 *
 * Not a route's `loading.tsx`: a public page renders before its first byte
 * so a missing product answers 404 (frontend-data-and-state.md). It is for
 * a product drawn inside something already on screen.
 */
const bar =
    "block rounded-site-s bg-[color-mix(in_srgb,hsl(var(--site-fg))_9%,hsl(var(--site-bg)))]";

export function ProductPageSkeleton() {
    return (
        <div className="bg-site-bg">
            <p role="status" className="sr-only">
                Loading the product
            </p>
            <div
                aria-hidden="true"
                data-product-layout="photos"
                className="grid gap-x-10 gap-y-7 px-5 pb-8 pt-4 sm:px-[var(--site-page-margin,24px)] sm:pt-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-x-14"
            >
                <span
                    className={cn(
                        bar,
                        "rounded-site-photo aspect-[4/5] w-full",
                    )}
                />
                <div className="grid content-start gap-4">
                    <span className={cn(bar, "h-3 w-20")} />
                    <span className={cn(bar, "h-10 w-4/5")} />
                    <span className={cn(bar, "h-7 w-28")} />
                    <span className={cn(bar, "h-4 w-48")} />
                    <div className="mt-2 grid grid-cols-3 gap-2.5">
                        <span className={cn(bar, "h-14")} />
                        <span className={cn(bar, "h-14")} />
                        <span className={cn(bar, "h-14")} />
                    </div>
                    <div className="mt-2 flex gap-3">
                        <span className={cn(bar, "h-12 w-[7.5rem]")} />
                        <span className={cn(bar, "h-12 flex-1")} />
                    </div>
                    <span className={cn(bar, "h-11 w-full")} />
                </div>
            </div>
        </div>
    );
}
