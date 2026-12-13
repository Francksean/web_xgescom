import { httpApi } from "./http";
import { mockApi } from "./mock";
import type { Api } from "./types";

/** `NEXT_PUBLIC_API_URL` défini → backend réel ; sinon adaptateur mock (démo/dev). */
export const api: Api = process.env.NEXT_PUBLIC_API_URL ? httpApi : mockApi;
export type * from "./types";
