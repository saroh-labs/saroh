/**
 * Meta's WhatsApp Embedded Signup in the browser (DEC-306, WA1): Facebook's
 * JS SDK opens Meta's own window with Saroh's configuration; it answers
 * twice, with a code (`FB.login`'s callback) and with the ids the business
 * chose (a `WA_EMBEDDED_SIGNUP` message from facebook.com). Both are needed
 * before the API can connect. Browser-only.
 */

const SDK = "https://connect.facebook.net/en_US/sdk.js";
/** The Graph version the SDK speaks; the API's is its own. */
const SDK_VERSION = "v23.0";

export type SignupOutcome =
    | {
          kind: "done";
          code: string;
          wabaId: string;
          phoneNumberId: string;
          businessId?: string;
          coexistence: boolean;
      }
    | { kind: "cancelled" }
    | { kind: "error" }
    | { kind: "unavailable" };

/** What a `WA_EMBEDDED_SIGNUP` message says, or null for anything else. */
export type SignupMessage =
    | {
          event: "FINISH";
          wabaId: string;
          phoneNumberId: string;
          businessId?: string;
          coexistence: boolean;
      }
    | { event: "CANCEL" }
    | { event: "ERROR" };

/** Only facebook.com and its subdomains may speak for Meta. */
export function fromFacebook(origin: string): boolean {
    try {
        const { protocol, hostname } = new URL(origin);
        return (
            protocol === "https:" &&
            (hostname === "facebook.com" || hostname.endsWith(".facebook.com"))
        );
    } catch {
        return false;
    }
}

const id = (v: unknown): string | null =>
    typeof v === "string" && /^\d{1,32}$/.test(v) ? v : null;

/** Read one postMessage from Meta's window; anything unexpected is null. */
export function readSignupMessage(
    origin: string,
    raw: unknown,
): SignupMessage | null {
    if (!fromFacebook(origin)) return null;
    let data: unknown = raw;
    if (typeof raw === "string") {
        try {
            data = JSON.parse(raw);
        } catch {
            return null;
        }
    }
    const m = data as {
        type?: unknown;
        event?: unknown;
        data?: Record<string, unknown>;
    } | null;
    if (m?.type !== "WA_EMBEDDED_SIGNUP") return null;
    if (m.event === "CANCEL") return { event: "CANCEL" };
    if (m.event === "ERROR") return { event: "ERROR" };
    if (
        m.event === "FINISH" ||
        m.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"
    ) {
        const wabaId = id(m.data?.waba_id);
        const phoneNumberId = id(m.data?.phone_number_id);
        if (!wabaId || !phoneNumberId) return { event: "ERROR" };
        const businessId = id(m.data?.business_id);
        return {
            event: "FINISH",
            wabaId,
            phoneNumberId,
            ...(businessId ? { businessId } : {}),
            coexistence: m.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
        };
    }
    return null;
}

interface FacebookSdk {
    init(options: Record<string, unknown>): void;
    login(
        callback: (response: {
            authResponse?: { code?: string } | null;
        }) => void,
        options: Record<string, unknown>,
    ): void;
}
type SdkWindow = Window & { FB?: FacebookSdk; fbAsyncInit?: () => void };

let loading: Promise<FacebookSdk | null> | null = null;

/** Load and start the SDK once; a failed load may be tried again. */
function loadSdk(appId: string): Promise<FacebookSdk | null> {
    const w = window as SdkWindow;
    if (w.FB) return Promise.resolve(w.FB);
    if (loading) return loading;
    loading = new Promise((resolve) => {
        w.fbAsyncInit = () => {
            w.FB?.init({
                appId,
                autoLogAppEvents: false,
                xfbml: false,
                version: SDK_VERSION,
            });
            resolve(w.FB ?? null);
        };
        const script = document.createElement("script");
        script.src = SDK;
        script.async = true;
        script.crossOrigin = "anonymous";
        script.onerror = () => {
            loading = null;
            script.remove();
            resolve(null);
        };
        document.head.appendChild(script);
    });
    return loading;
}

/**
 * Open Meta's window and settle once both answers are in, or on the first
 * cancel or error. `coexistence`: the business keeps the WhatsApp Business
 * app on the number.
 */
export async function startEmbeddedSignup(options: {
    appId: string;
    configId: string;
    coexistence: boolean;
}): Promise<SignupOutcome> {
    const fb = await loadSdk(options.appId);
    if (!fb) return { kind: "unavailable" };

    return new Promise<SignupOutcome>((resolve) => {
        let code: string | null = null;
        let finish: Extract<SignupMessage, { event: "FINISH" }> | null = null;
        let settled = false;

        const settle = (outcome: SignupOutcome) => {
            if (settled) return;
            settled = true;
            window.removeEventListener("message", onMessage);
            resolve(outcome);
        };
        const tryDone = () => {
            if (code && finish) {
                settle({
                    kind: "done",
                    code,
                    wabaId: finish.wabaId,
                    phoneNumberId: finish.phoneNumberId,
                    ...(finish.businessId
                        ? { businessId: finish.businessId }
                        : {}),
                    coexistence: finish.coexistence || options.coexistence,
                });
            }
        };
        function onMessage(event: MessageEvent) {
            const m = readSignupMessage(event.origin, event.data);
            if (!m) return;
            if (m.event === "CANCEL") return settle({ kind: "cancelled" });
            if (m.event === "ERROR") return settle({ kind: "error" });
            finish = m;
            tryDone();
        }
        window.addEventListener("message", onMessage);

        fb.login(
            (response) => {
                const c = response.authResponse?.code;
                if (!c) {
                    // Closed without finishing: unless Meta's message already said why.
                    if (!finish) settle({ kind: "cancelled" });
                    return;
                }
                code = c;
                tryDone();
            },
            {
                config_id: options.configId,
                response_type: "code",
                override_default_response_type: true,
                extras: {
                    setup: {},
                    sessionInfoVersion: "3",
                    ...(options.coexistence
                        ? { featureType: "whatsapp_business_app_onboarding" }
                        : {}),
                },
            },
        );
    });
}
