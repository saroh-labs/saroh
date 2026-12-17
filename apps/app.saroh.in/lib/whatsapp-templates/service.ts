import "server-only";

import type { CrmResult } from "@/lib/api/http";
import { destroy, getJson, mutate, orgBase } from "@/lib/api/http";

import type {
    LibraryTemplate,
    TemplateInput,
    TemplateList,
    TemplateRow,
} from "./queries";

/**
 * The Templates API (WA3): reads need `message:read`, writes
 * `comms:manage`; the API decides both. A 404 is null, a 403 the
 * `forbidden()` interrupt, anything else throws (`getJson`).
 */
const PATH = "/messages/templates";

async function read<T>(path: string): Promise<T | null> {
    const base = await orgBase();
    return base ? getJson<T>(`${base}${PATH}${path}`) : null;
}

export const readTemplateList = () => read<TemplateList>("");
export const readTemplate = (id: string) =>
    read<TemplateRow>(`/${encodeURIComponent(id)}`);
export const readTemplateLibrary = () => read<LibraryTemplate[]>("/library");

export const createTemplateApi = (input: TemplateInput) =>
    mutate<TemplateRow>(
        PATH,
        "POST",
        input,
        "Couldn't send that to Meta. Try again.",
    );

export const syncTemplatesApi = () =>
    mutate<{ synced: number; removed: number }>(
        `${PATH}/sync`,
        "POST",
        {},
        "Couldn't read your templates from Meta. Try again.",
    );

export const deleteTemplateApi = (id: string): Promise<CrmResult<unknown>> =>
    destroy(
        `${PATH}/${encodeURIComponent(id)}`,
        "Couldn't delete that template. Try again.",
    );

export const adoptLibraryTemplateApi = (
    name: string,
    input: { language?: string; url?: string; phone?: string },
) =>
    mutate<TemplateRow>(
        `${PATH}/library/${encodeURIComponent(name)}`,
        "POST",
        input,
        "Couldn't send that to Meta. Try again.",
    );
