"use strict";

const assert = require("node:assert/strict");
const ui = require("../../web/app.js");

// Out-of-order request ownership: a newer request invalidates the older owner.
const first = ui.beginRequest("recommendation", "google::w1::restrictive");
assert.equal(ui.isCurrentRequest(first), true);
const second = ui.beginRequest("recommendation", "alibaba::w2::efficient");
assert.equal(ui.isCurrentRequest(first), false);
assert.equal(ui.isCurrentRequest(second), true);
ui.invalidateRequest("recommendation");
assert.equal(ui.isCurrentRequest(second), false);

// Hybrid fallback wording must describe the safeguard, not claim the final value equals request.
const hybridMessage = ui.basisMessage(
  { request: 14.65, basis: { type: "request_fallback", history_run_count: 3 } },
  { min_runs: 10 },
  "Hybrid",
);
assert.match(hybridMessage, /fallback safeguard/);
assert.match(hybridMessage, /larger of the ML prediction and the safeguard/);
assert.doesNotMatch(hybridMessage, /we keep your request/);

// Missing requests are explicit.
const missingRequest = ui.basisMessage(
  { request: null, basis: { type: "request_fallback", history_run_count: 0 } },
  { min_runs: 1 },
  "P95",
);
assert.match(missingRequest, /No original request is available/);

// Constant and very large chart domains must stay finite and non-zero width.
for (const value of [0, 42, 1e20]) {
  const [lo, hi] = ui.paddedDomain([value, value]);
  assert.ok(Number.isFinite(lo));
  assert.ok(Number.isFinite(hi));
  assert.ok(hi > lo);
}

// Pagination clamps to the real final page.
assert.equal(ui.lastPageOffset(241, 200), 200);
assert.equal(ui.lastPageOffset(0, 200), 0);
assert.equal(ui.lastPageOffset(400, 200), 200);

// Display shortening never mutates the full identifier used elsewhere.
const longId = "x".repeat(100);
assert.equal(ui.shortWorkloadName(longId, 10), "xxxxxxxxxx…");
assert.equal(longId.length, 100);

console.log("Task 16 frontend regression checks passed");
