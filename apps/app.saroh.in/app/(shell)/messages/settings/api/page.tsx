import { ApiScreen } from "@/components/messages/settings/api-screen";
import { mayReadKeys } from "@/lib/api-keys/access";
import { DOCS_URL } from "@/lib/help/links";
import { mayReadWebhooks } from "@/lib/webhooks/access";

/**
 * Messages › API and webhooks (DEC-306, WA6, U11): sending from the
 * business's own software and hearing about messages. Who may manage keys
 * and addresses is the gate for their counts; they load in the browser.
 */
export const metadata = { title: "API and webhooks" };

export default async function MessagesApiPage() {
    const [mayKeys, mayHooks] = await Promise.all([
        mayReadKeys(),
        mayReadWebhooks(),
    ]);
    return <ApiScreen docs={DOCS_URL} mayKeys={mayKeys} mayHooks={mayHooks} />;
}
