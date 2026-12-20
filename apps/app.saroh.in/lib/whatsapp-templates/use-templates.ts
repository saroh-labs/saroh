"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { useOrgId } from "@/lib/query/org";

import {
    templateDetailRead,
    templateLibraryRead,
    templateListRead,
    templatesKeys,
} from "./queries";

/** Messages › Templates, for the open business (WA3, DEC-259). */
export function useTemplateList() {
    return useQuery(templateListRead.options(useOrgId(), {}));
}

export function useTemplate(id: string) {
    return useQuery(templateDetailRead.options(useOrgId(), { id }));
}

/** Meta's library; read only once the picker opens. */
export function useTemplateLibrary(enabled: boolean) {
    return useQuery({
        ...templateLibraryRead.options(useOrgId(), {}),
        enabled,
    });
}

/** After a change in Templates landed: every Templates read again. */
export function useTemplatesChanged(): () => Promise<void> {
    const qc = useQueryClient();
    const orgId = useOrgId();
    return useCallback(
        () => qc.invalidateQueries({ queryKey: templatesKeys(orgId) }),
        [qc, orgId],
    );
}
