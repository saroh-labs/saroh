import * as React from "react";
import { createRoot } from "react-dom/client";

import type { Payload } from "./app";
import { CardsApp, payloadOf } from "./app";
import type { Theme } from "./bridge";
import { connect, reportSize } from "./bridge";

/** The bundle's entry: connects to the host, then draws each tool result's card. */
function Root() {
    const [payload, setPayload] = React.useState<Payload | null>(null);
    const [theme, setTheme] = React.useState<Theme>(
        window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light",
    );
    const host = React.useMemo(
        () =>
            connect({
                onResult: (result) => setPayload(payloadOf(result)),
                onTheme: setTheme,
            }),
        [],
    );
    React.useEffect(() => reportSize(), []);
    // A new tool result draws a new card: the key starts it fresh.
    return (
        <CardsApp
            key={payload ? JSON.stringify(payload).length : 0}
            host={host}
            initial={payload}
            theme={theme}
        />
    );
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Root />);
