// Pure request-attempt accounting. No monetary balance or provider billing data.
export type RequestState = {count: number; last: number; busy: boolean};
export type RequestAllowance = {
  limit: number; used: number; remaining: number; configured: boolean; scope: "server-instance";
};
export function allowanceSnapshot(state: RequestState, max: number): RequestAllowance {
  const configured = Number.isSafeInteger(max) && max > 0;
  const limit = configured ? max : 0;
  return {limit, used: state.count, remaining: Math.max(0, limit - state.count), configured, scope: "server-instance"};
}
export function consumeRequest(state: RequestState, max: number, now: number) {
  const allowance = allowanceSnapshot(state, max);
  if (!allowance.configured) return {allowed: false, error: "Invalid workspace limit."};
  if (state.busy) return {allowed: false, error: "A request is already in progress."};
  if (!allowance.remaining) return {allowed: false, error: "Workspace request allowance exhausted for this server instance."};
  if (state.last && now - state.last < 3000) return {allowed: false, error: "Please wait a few seconds before sending another request."};
  state.count++;
  state.last = now;
  state.busy = true;
  return {allowed: true, remaining: allowanceSnapshot(state, max).remaining};
}
