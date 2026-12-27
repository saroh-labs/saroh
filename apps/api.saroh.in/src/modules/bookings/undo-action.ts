/** What Undo reverses: Came / No-show, Move. Never a written Confirm. */
export const UNDO_ACTIONS = ["OUTCOME", "MOVE"] as const;
export type UndoAction = (typeof UNDO_ACTIONS)[number];

export const UNDO_NOT_ALLOWED =
    "Only Came / No-show and Move can be undone. A confirm can't be undone once it's done: cancel the booking instead.";
