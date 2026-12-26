"use client";

import { createContext } from "react";

/** True while the reader can look but not change (no `comms:manage`). */
export const ViewOnly = createContext(false);
