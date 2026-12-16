import "server-only";

/**
 * The offline analyzer (no network): see ./offline. Kept under its historical name so callers
 * and docs that say "local analyzer" keep working.
 */
export { analyzeOffline as analyzeLocally } from "./offline";
