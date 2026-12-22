import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type {
    AutomaticRow,
    AutomaticView,
} from "@/lib/messages-automatic/queries";
import { AutomaticScreen } from "./automatic-screen";

let view: AutomaticView;

vi.mock("@/lib/messages-automatic/use-automatic", () => ({
    useAutomatic: () => ({ data: view }),
    useAutomaticSaved: () => vi.fn(),
}));
vi.mock("@/lib/query/org", () => ({ useOrgId: () => "org-1" }));
vi.mock("@/lib/messages/automatic-actions", () => ({ saveAutomatic: vi.fn() }));
vi.mock("@/components/messages/templates/library-sheet", () => ({
    LibrarySheet: () => null,
}));

const row = (key: string, enabled: boolean | null): AutomaticRow => ({
    key,
    label: key,
    goesWhen: "",
    email: { alwaysOn: false, on: true },
    whatsapp:
        enabled === null
            ? null
            : {
                  enabled,
                  template: {
                      id: "t1",
                      name: "booking_confirmed",
                      status: "APPROVED",
                      pausedUntil: null,
                  },
                  variableMap: {},
              },
    details: [],
});

describe("Automatic messages (WA5) on a phone", () => {
    it("an on row shows its template and Change under it, not only on desk", () => {
        view = {
            channel: { address: "+1 555 010 0000" },
            email: { connected: true, provider: null },
            groups: [
                {
                    label: "Bookings",
                    rows: [row("on", true), row("off", null)],
                },
            ],
            templates: [
                {
                    id: "t1",
                    name: "booking_confirmed",
                    language: "en",
                    components: [],
                    slots: [],
                },
            ],
            canChange: true,
        };
        const html = renderToStaticMarkup(<AutomaticScreen />);
        const on = html.slice(
            html.indexOf('data-automatic-row="on"'),
            html.indexOf('data-automatic-row="off"'),
        );
        expect(on).toContain(">Change</button>");
        // Its cell isn't desk-only: drawn full width under the row on a phone.
        expect(on).toMatch(/class="min-w-0 basis-full min-\[760px\]:block/);
        const off = html.slice(html.indexOf('data-automatic-row="off"'));
        expect(off).toMatch(/class="[^"]*basis-full[^"]*\bhidden\b/);
    });
});
