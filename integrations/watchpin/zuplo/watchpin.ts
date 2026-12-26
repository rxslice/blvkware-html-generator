import type { ZuploRequest, ZuploContext } from "@zuplo/runtime";

type Observation = { approved: string; observed: string; inspected: number };

export default async function watchpin(request: ZuploRequest, context: ZuploContext, options: Observation) {
  const age = Math.floor(Date.now() / 1000) - options?.inspected;
  const digest = /^[0-9a-f]{64}$/;
  const state = !Number.isSafeInteger(options?.inspected) || age < 0 || age > 604800 ||
    !digest.test(options.approved) || !digest.test(options.observed)
    ? "unknown" : options.approved === options.observed ? "unchanged" : "changed";
  if (state !== "unchanged") context.log.info("watchpin=" + state);
  return request;
}
