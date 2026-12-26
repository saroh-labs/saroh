"use client";

import type { EmailDocument, EmailLook } from "@saroh/email-blocks";
import { showError, showSuccess } from "@saroh/ui/toast";
import { useEffect, useRef, useState } from "react";

import { runAction } from "@/lib/api/run-action";
import { UNREACHED } from "@/lib/api/unreached";
import { Autosave } from "@/lib/editor-shell/autosave";
import type { SaveState } from "@/lib/editor-shell/state";
import type { EditorResult } from "@/lib/editor-shell/types";
import {
    publishEmail,
    publishLook,
    saveEmailDraft,
    saveLookDraft,
    sendEmailTest,
} from "@/lib/email-editor/actions";
import type { History } from "@/lib/email-editor/doc-ops";
import {
    changeCount,
    checkDocument,
    lookChangeCount,
    record,
    redo,
    startHistory,
    undo,
} from "@/lib/email-editor/doc-ops";
import type { EmailMessageView, EmailView } from "@/lib/email-editor/types";

/** What the editor changes: the open message's words and the shared Look. */
export interface Present {
    /** Null: a message whose words can't change yet. */
    doc: EmailDocument | null;
    look: EmailLook;
}

/** Who chose what: a block by id, or one of the email's fixed parts. */
export type Subject =
    | { kind: "block"; id: string }
    | { kind: "look" | "header" | "footer" | "subject" | "preview" };

/** The words a message opens with: its draft, else what's published, else Saroh's. */
export function openingDoc(m: EmailMessageView): EmailDocument | null {
    if (!m.editable) return null;
    return m.draft ?? m.published ?? m.default;
}

/** Publish's number for what's on screen (U12): changed blocks, and the Look's changed fields. */
export function publishCount(
    view: EmailView,
    message: EmailMessageView,
    present: Present,
): { doc: number; look: number } {
    return {
        doc: message.editable
            ? changeCount(present.doc, message.published ?? message.default)
            : 0,
        look: lookChangeCount(
            present.look,
            view.look.published ?? view.look.default,
        ),
    };
}

const NO_CONFLICT_DETAILS = { changedBy: null, changedAt: null, current: null };

interface Saved {
    revision: number;
    view: EmailView;
}

/**
 * The email editor's state (U12): Undo over the words and the Look, one
 * autosave per message (PUT …/draft with its revision, D6's `Autosave`)
 * and one for the Look, Publish and Send test.
 */
export function useEmailEditor({
    orgId,
    initial,
    initialMessage,
}: {
    orgId: string;
    initial: EmailView;
    initialMessage: string;
}) {
    const [view, setView] = useState(initial);
    const [messageKey, setMessageKey] = useState(
        initial.messages.some((m) => m.key === initialMessage)
            ? initialMessage
            : (initial.messages[0]?.key ?? ""),
    );
    const message =
        view.messages.find((m) => m.key === messageKey) ?? view.messages[0];
    const openingLook =
        initial.look.draft ?? initial.look.published ?? initial.look.default;
    const [history, setHistory] = useState<History<Present>>(() =>
        startHistory({ doc: openingDoc(message), look: openingLook }),
    );
    const hRef = useRef(history);
    const [states, setStates] = useState<Record<string, SaveState>>({});
    const [busy, setBusy] = useState<"publish" | "test" | null>(null);

    // One autosave per message, kept while the editor is open, so a
    // message left mid-save finishes in the background.
    const docSaves = useRef(new Map<string, Autosave<EmailDocument, Saved>>());
    const lookSave = useRef<Autosave<EmailLook, { revision: number }> | null>(
        null,
    );
    const viewKey = view.key;

    const docSave = (m: EmailMessageView) => {
        let save = docSaves.current.get(m.key);
        if (save) return save;
        const doc = openingDoc(m);
        if (!doc) return null;
        save = new Autosave<EmailDocument, Saved>(
            {
                values: doc,
                revision: m.revision,
                onState: (s) => setStates((all) => ({ ...all, [m.key]: s })),
            },
            {
                ready: () => true,
                send: async (values, revision) => {
                    const problem = checkDocument(values);
                    if (problem) return { ok: false, error: problem };
                    return toEditorResult(
                        await runAction(
                            () =>
                                saveEmailDraft(
                                    orgId,
                                    viewKey,
                                    m.key,
                                    values,
                                    revision ?? 0,
                                ),
                            { quiet: true },
                        ),
                        (data: EmailView) => ({
                            revision:
                                data.messages.find((x) => x.key === m.key)
                                    ?.revision ?? 0,
                            view: data,
                        }),
                    );
                },
                onSaved: (rec) => setView(rec.view),
            },
        );
        docSaves.current.set(m.key, save);
        return save;
    };

    const looks = () => {
        if (lookSave.current) return lookSave.current;
        lookSave.current = new Autosave<EmailLook, { revision: number }>(
            {
                values: openingLook,
                revision: initial.look.revision,
                onState: (s) => setStates((all) => ({ ...all, look: s })),
            },
            {
                ready: () => true,
                send: async (values, revision) =>
                    toEditorResult(
                        await runAction(
                            () => saveLookDraft(orgId, values, revision ?? 0),
                            { quiet: true },
                        ),
                        (data) => data,
                    ),
                onSaved: (rec) =>
                    setView((v) => ({ ...v, look: { ...v.look, ...rec } })),
            },
        );
        return lookSave.current;
    };

    useEffect(() => {
        const saves = docSaves.current;
        return () => {
            saves.forEach((s) => s.dispose());
            lookSave.current?.dispose();
        };
    }, []);

    const commit = (h: History<Present>) => {
        hRef.current = h;
        setHistory(h);
    };
    /** Send what changed between two presents to its autosave. */
    const sync = (prev: Present, next: Present) => {
        if (next.doc && next.doc !== prev.doc) docSave(message)?.edit(next.doc);
        if (next.look !== prev.look) looks().edit(next.look);
    };
    const change = (next: Partial<Present>, typing = false) => {
        if (!initial.canChange) return;
        const prev = hRef.current.present;
        const present = { ...prev, ...next };
        commit(record(hRef.current, present, Date.now(), typing));
        sync(prev, present);
    };
    const step = (move: typeof undo) => {
        const prev = hRef.current.present;
        const h = move(hRef.current);
        commit(h);
        sync(prev, h.present);
    };

    const switchMessage = (key: string) => {
        const m = view.messages.find((x) => x.key === key);
        if (!m || key === messageKey) return;
        setMessageKey(key);
        const doc = docSaves.current.get(key)?.values ?? openingDoc(m);
        commit(startHistory({ doc, look: hRef.current.present.look }));
    };

    /** Everything typed is on the server, or false (said by the save's own state). */
    const flushAll = async () => {
        const doc = docSaves.current.get(message.key);
        const [a, b] = await Promise.all([
            doc ? doc.flush() : true,
            lookSave.current ? lookSave.current.flush() : true,
        ]);
        return a && b;
    };

    const counts = publishCount(view, message, history.present);

    const publish = async () => {
        if (busy) return;
        setBusy("publish");
        try {
            if (!(await flushAll())) {
                showError("Couldn't save, so nothing was published.");
                return;
            }
            if (counts.doc > 0) {
                const res = await runAction(() =>
                    publishEmail(orgId, view.key, message.key),
                );
                if (!res) return;
                if (!res.ok) return void showError(res.error);
                setView(res.data);
            }
            if (counts.look > 0) {
                const res = await runAction(() => publishLook(orgId));
                if (!res) return;
                if (!res.ok) return void showError(res.error);
                const look = res.data;
                setView((v) => ({ ...v, look: { ...v.look, ...look } }));
            }
            showSuccess(
                "Published. The next emails go out like this.",
                "Emails already sent keep their words.",
            );
        } finally {
            setBusy(null);
        }
    };

    /** True once it went; to `memberUserId`, else the sender. */
    const sendTest = async (memberUserId?: string): Promise<boolean> => {
        if (busy) return false;
        setBusy("test");
        try {
            if (!(await flushAll())) {
                showError("Couldn't save, so no test was sent.");
                return false;
            }
            const res = await runAction(() =>
                sendEmailTest(orgId, view.key, message.key, memberUserId),
            );
            if (!res) return false;
            if (!res.ok) {
                showError(res.error);
                return false;
            }
            showSuccess(
                `Test sent to ${res.data.sentTo}`,
                "It went with sample details.",
            );
            return true;
        } finally {
            setBusy(null);
        }
    };

    // No state yet: nothing has been typed in it.
    const phaseOf = (k: string) => (k in states ? states[k].phase : "idle");
    const docPhase = phaseOf(message.key);
    const lookPhase = phaseOf("look");
    const retry = () => {
        if (docPhase === "failed")
            void docSaves.current.get(message.key)?.retry();
        if (lookPhase === "failed") void lookSave.current?.retry();
    };

    return {
        view,
        message,
        present: history.present,
        canUndo: history.past.length > 0,
        canRedo: history.future.length > 0,
        undo: () => step(undo),
        redo: () => step(redo),
        change,
        switchMessage,
        counts,
        publish,
        sendTest,
        busy,
        retry,
        /** Someone saved since this editor opened: nothing saves until Reload. */
        conflict: docPhase === "conflict" || lookPhase === "conflict",
        failed: docPhase === "failed" || lookPhase === "failed",
        saving:
            docPhase === "saving" ||
            docPhase === "dirty" ||
            lookPhase === "saving" ||
            lookPhase === "dirty",
    };
}

export type EmailEditorState = ReturnType<typeof useEmailEditor>;

/** A Server Action's answer as the autosave reads it; a 409 is a conflict. */
function toEditorResult<T, R>(
    res:
        | { ok: true; data: T }
        | { ok: false; error: string; conflict?: boolean }
        | undefined,
    pick: (data: T) => R,
): EditorResult<R> {
    if (!res) return { ok: false, error: UNREACHED };
    if (!res.ok) {
        return res.conflict
            ? { ok: false, error: res.error, conflict: NO_CONFLICT_DETAILS }
            : { ok: false, error: res.error };
    }
    return { ok: true, data: pick(res.data) };
}
