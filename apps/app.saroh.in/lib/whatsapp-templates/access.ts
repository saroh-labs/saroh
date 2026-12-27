import "server-only";

import { permits } from "@/lib/organizations/permits";
import { activeOrganizationOnce } from "@/lib/organizations/service";
import type { ServerRead } from "@/lib/query/route";

import type {
    LibraryTemplate,
    TemplateDetailAsk,
    TemplateList,
    TemplateRow,
} from "./queries";
import {
    templateDetailRead,
    templateLibraryRead,
    templateListRead,
} from "./queries";
import { readTemplate, readTemplateLibrary, readTemplateList } from "./service";

/**
 * Messages › Templates on the server (WA3, DEC-259): what
 * `/api/messages/templates/*` answer, to whoever may read messages
 * (`message:read`). The API checks the same on every call.
 */
export async function mayReadTemplates(): Promise<boolean> {
    return permits(await activeOrganizationOnce(), "message:read");
}

type NoAsk = Parameters<typeof templateListRead.options>[1];

export const templateListServer: ServerRead<NoAsk, TemplateList> = {
    read: templateListRead,
    service: readTemplateList,
};

export const templateDetailServer: ServerRead<TemplateDetailAsk, TemplateRow> =
    {
        read: templateDetailRead,
        service: ({ id }) => readTemplate(id),
    };

export const templateLibraryServer: ServerRead<NoAsk, LibraryTemplate[]> = {
    read: templateLibraryRead,
    service: readTemplateLibrary,
};
