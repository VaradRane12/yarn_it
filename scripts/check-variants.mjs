// Run: node --experimental-strip-types scripts/check-variants.mjs
import assert from "node:assert";
import { buildVariants, setOption } from "../lib/variants.ts";

const price = { amount: "500.00", currencyCode: "INR" };
let options = setOption([], "Color", ["Red", "red", "Blue"]);
assert.deepEqual(options[0].values, ["Red", "Blue"]);
options = setOption(options, "Size", ["S", "M"]);
const first = buildVariants(options, [], price, true);
assert.deepEqual(
  first.map((v) => v.title),
  ["Red / S", "Red / M", "Blue / S", "Blue / M"],
);

// Adding a size keeps old ids and prices.
first[0].price = { amount: "900.00", currencyCode: "INR" };
const more = buildVariants(
  setOption(options, "Size", ["S", "M", "L"]),
  first,
  price,
  true,
);
assert.equal(more.length, 6);
assert.equal(more[0].id, first[0].id);
assert.equal(more[0].price.amount, "900.00");

// Clearing both leaves no options; the API then uses a default variant.
const none = setOption(setOption(options, "Size", []), "Color", []);
assert.deepEqual(buildVariants(none, first, price, true), []);
console.log("ok");
