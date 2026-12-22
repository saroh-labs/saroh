"use server";

import { writeAsOrg } from "@/lib/api/assert-active-org";

import type { TemplateInput } from "@/lib/whatsapp-templates/queries";
import {
    adoptLibraryTemplateApi,
    createTemplateApi,
    deleteTemplateApi,
    syncTemplatesApi,
} from "@/lib/whatsapp-templates/service";

/**
 * Messages › Templates' writes (WA3), each from a React Query screen with
 * the tab's business last (DEC-259). Thin: the API decides who may
 * (`comms:manage`) and what Meta takes.
 */

export async function createTemplate(input: TemplateInput, orgId: string) {
    return writeAsOrg(orgId, () => createTemplateApi(input));
}

export async function syncTemplates(orgId: string) {
    return writeAsOrg(orgId, () => syncTemplatesApi());
}

export async function deleteTemplate(id: string, orgId: string) {
    return writeAsOrg(orgId, () => deleteTemplateApi(id));
}

export async function adoptLibraryTemplate(
    name: string,
    input: { language?: string; url?: string; phone?: string },
    orgId: string,
) {
    return writeAsOrg(orgId, () => adoptLibraryTemplateApi(name, input));
}
