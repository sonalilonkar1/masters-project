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

// Request IDs must remain unique after invalidation, even when the user returns
// to the same dataset/workload/risk selection.
const oldRestrictive = ui.beginRequest("recommendation", "google::w1::restrictive");
ui.invalidateRequest("recommendation");
const currentRestrictive = ui.beginRequest("recommendation", "google::w1::restrictive");
assert.notEqual(oldRestrictive.id, currentRestrictive.id);
assert.equal(ui.isCurrentRequest(oldRestrictive), false);
assert.equal(ui.isCurrentRequest(currentRestrictive), true);

// Workload-row callbacks are bound to the dataset that produced them.
ui.state.datasetId = "alibaba";
assert.equal(ui.isWorkloadFromCurrentDataset("google"), false);
assert.equal(ui.isWorkloadFromCurrentDataset("alibaba"), true);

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

// Readable percentages may be rounded in the UI, but tooltips retain the API value.
assert.equal(ui.rawPct(3.1643701904524097), "3.1643701904524097%");
assert.equal(ui.rawPct(null), "not available");

const unavailable = new Error("The TraceAdvisor API is unreachable.");
unavailable.apiUnavailable = true;
assert.equal(ui.isApiUnavailable(unavailable), true);
assert.equal(ui.isApiUnavailable(new Error("HTTP 500")), false);

// About requests are owned by both the application generation and dataset.
ui.state.datasetId = "google";
ui.state.appGeneration = 7;
ui.state.selectionSequence = 3;
const aboutRequest = ui.beginRequest("about", "about::7::google");
assert.equal(ui.isCurrentAboutRequest(aboutRequest, 7, "google"), true);
assert.equal(ui.isCurrentAboutRequest(aboutRequest, 6, "google"), false);
assert.equal(ui.isCurrentAboutRequest(aboutRequest, 7, "alibaba"), false);
ui.state.selectionSequence = 4;
assert.equal(ui.isCurrentAboutRequest(aboutRequest, 7, "google", 3), false);
ui.state.selectionSequence = 3;
ui.state.apiUnavailable = true;
assert.equal(ui.isCurrentAboutRequest(aboutRequest, 7, "google"), false);
ui.state.apiUnavailable = false;
ui.invalidateRequest("about");

// Queued or dynamically rendered controls must stay gated during recovery.
ui.state.initializationReady = false;
assert.equal(ui.isDataInteractionAllowed(), false);
ui.state.health = { status: "ok" };
ui.state.initializationReady = true;
assert.equal(ui.isDataInteractionAllowed(), true);
ui.state.apiUnavailable = true;
assert.equal(ui.isDataInteractionAllowed(), false);
ui.state.apiUnavailable = false;

console.log("Task 16 frontend regression checks passed");
