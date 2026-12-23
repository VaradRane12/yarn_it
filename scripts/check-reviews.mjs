// Run: node --experimental-strip-types scripts/check-reviews.mjs
import assert from "node:assert";
import { reviewToken, verifyReviewToken } from "../lib/reviews.ts";

process.env.SUPABASE_SERVICE_ROLE_KEY = "test-secret";
const t = reviewToken("YI-AAAAAA");
assert(verifyReviewToken("YI-AAAAAA", t));
assert(!verifyReviewToken("YI-BBBBBB", t));
assert(!verifyReviewToken("YI-AAAAAA", ""));
console.log("ok");
