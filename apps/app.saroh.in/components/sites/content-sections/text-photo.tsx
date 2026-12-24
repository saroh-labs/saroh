"use client";

import { Button } from "@saroh/ui/button";
import { Field } from "@saroh/ui/field";
import { Input } from "@saroh/ui/input";
import { useId } from "react";

import { MediaPicker } from "@/components/shared/fields/media-picker";
import { pickedSizes } from "@/components/shared/fields/picked-image";
import { PhotoSheetButton } from "@/components/sites/editor/sheets/photo-sheet-opener";
import type { RichTextContent } from "@/lib/sites/service";

import { ImageBrief } from "@/components/sites/section-fields/image-brief";
import { Segmented } from "@saroh/ui/segmented";

type Photo = Pick<RichTextContent, "image" | "imageSide">;

/**
 * The text block's photo (G7): one photo beside the text, on the left or the
 * right, or above it (template polish), described for someone who can't see
 * it.
 *
 * The design's photo field: a small thumbnail, "Upload a photo…" (or
 * "Replace…" once there is one), Remove, and a note saying where it goes.
 * Uploads go through the media library as the hero's do (`media:write`, the
 * same limits and types), so a photo on a published page is guarded from
 * deletion there too.
 *
 * The description is asked for here, where the photo is chosen, and is
 * required before publishing: the pre-publish check names a photo without
 * one. It is not refused on save, because the photo is chosen first and the
 * draft saves in between.
 *
 * The other blocks' photo layouts (U2) use it without a side: `sides`
 * false, and `note` says where their photo goes.
 */
export function TextPhotoFields({
    value,
    brief,
    onChange,
    sides = true,
    note,
}: {
    value: Photo;
    /** A template's brief for the photo (KTD-5), shown until there is one. */
    brief?: string;
    /** The block's photo fields as they should now be; `{}` removes them. */
    onChange: (next: Photo) => void;
    /** Offer Left, Right and Above; false for a block with no side. */
    sides?: boolean;
    /** Where the photo goes, in place of the text block's own line. */
    note?: string;
}) {
    const image = value.image?.src ? value.image : undefined;
    const side = value.imageSide ?? "right";
    const undescribed = image !== undefined && !image.alt?.trim();
    const hintId = useId();
    return (
        <>
            <Field label="Photo">
                {/* Two children, so the label stays a caption: the picker
                    and Remove carry their own names. */}
                <PhotoPick
                    image={image}
                    onPick={(picked) =>
                        onChange({
                            image: picked,
                            imageSide: value.imageSide,
                        })
                    }
                />
                <PhotoSheetButton
                    field="image"
                    hasPhoto={image !== undefined}
                />
                <ImageBrief brief={brief} hasImage={image !== undefined} />
                <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                        {note ??
                            (side === "above"
                                ? "Above the text, wide."
                                : "Beside the text. On a phone it sits above it.")}
                    </p>
                    {image ? (
                        <RemovePhoto onClick={() => onChange({})} />
                    ) : null}
                </div>
            </Field>
            {image ? (
                <>
                    <div className="grid gap-1">
                        <Field label="Describe the photo">
                            <Input
                                value={image.alt ?? ""}
                                onChange={(e) =>
                                    onChange({
                                        image: {
                                            ...image,
                                            alt: e.target.value,
                                        },
                                        imageSide: value.imageSide,
                                    })
                                }
                                placeholder="What is in the photo, for someone who can't see it"
                                aria-describedby={hintId}
                            />
                        </Field>
                        <p
                            id={hintId}
                            className="text-xs text-muted-foreground"
                        >
                            {undescribed
                                ? "Needed before you publish."
                                : "Read aloud to visitors who can't see it."}
                        </p>
                    </div>
                    {sides ? (
                        <Field label="Photo side">
                            <Segmented
                                label="Photo side"
                                value={side}
                                onValueChange={(v) =>
                                    onChange({ image, imageSide: v })
                                }
                                options={[
                                    { value: "left", label: "Left" },
                                    { value: "right", label: "Right" },
                                    { value: "above", label: "Above" },
                                ]}
                            />
                        </Field>
                    ) : null}
                </>
            ) : null}
        </>
    );
}

type PickedPhoto = NonNullable<Photo["image"]>;

/**
 * A photo field's thumbnail and "Upload a photo…" (or "Replace…"). A new
 * photo keeps a description only if the merchant wrote one for the photo
 * it replaces. Also the photo cards' per-service photos (DEC-317).
 */
export function PhotoPick({
    image,
    onPick,
}: {
    image: PickedPhoto | undefined;
    onPick: (image: PickedPhoto) => void;
}) {
    return (
        // Two children, so a field's label stays a caption: the picker and
        // Remove carry their own names.
        <div className="flex items-start gap-2.5">
            {image ? (
                // eslint-disable-next-line @next/next/no-img-element -- a tenant's own photo, a thumbnail outside next/image's allowlist
                <img
                    src={image.src}
                    alt=""
                    className="h-11 w-16 flex-none rounded-md border border-border object-cover"
                />
            ) : null}
            <MediaPicker
                className="min-w-0 flex-1"
                label={image ? "Replace…" : "Upload a photo…"}
                onPick={(picked) =>
                    onPick({
                        src: picked.src,
                        alt: image?.alt,
                        width: picked.width,
                        height: picked.height,
                        ...pickedSizes(picked),
                    })
                }
            />
        </div>
    );
}

/** A photo field's Remove. */
export function RemovePhoto({
    onClick,
    label,
}: {
    onClick: () => void;
    /** Its name, where "Remove" alone would not say which photo. */
    label?: string;
}) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={onClick}
            aria-label={label}
        >
            Remove
        </Button>
    );
}
