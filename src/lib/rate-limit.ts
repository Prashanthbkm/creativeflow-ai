import "server-only";
import { allowanceSnapshot, consumeRequest, type RequestState } from "./request-allowance";
// Shared by routes in one Node process. Not a distributed, durable, or monetary cap.
const globalState = globalThis as typeof globalThis & {creativeflowLimit?: RequestState};
const state = globalState.creativeflowLimit ??= {count: 0, last: 0, busy: false};
function limit() { return Number(process.env.MAX_GENERATIONS || "10"); }
export function getRequestAllowance() { return allowanceSnapshot(state, limit()); }
export function reserveGeneration() { return consumeRequest(state, limit(), Date.now()); }
export function releaseGeneration() { state.busy = false; }
