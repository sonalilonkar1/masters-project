"use strict";

const API = "/api/v1";
const state = {
  health: null,
  datasets: [],
  riskConfig: null,
  datasetId: null,
  workload: null,
  risk: null,
  workloadOffset: 0,
  workloadLimit: 20,
  workloadTotal: 0,
  workloadSearch: "",
  showAllWorkloads: false,
  policies: null,
  policiesDatasetId: null,
  requests: new Map(),
  requestSequence: 0,
  appGeneration: 0,
  selectionSequence: 0,
  initializationReady: false,
  searchTimer: null,
  apiUnavailable: false,
  workloadLoading: false,
};

const el = (id) => document.getElementById(id);
const setHidden = (node, hidden) => node.classList.toggle("hidden", hidden);
const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

function dataset() {
  return state.datasets.find((item) => item.dataset_id === state.datasetId) || null;
}

function riskInfo(level = state.risk) {
  return state.riskConfig?.risk_levels.find((item) => item.risk_level === level) || null;
}

function formatCount(value) {
  return Number(value).toLocaleString();
}

function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "not available";
  const abs = Math.abs(Number(value));
  if (abs >= 1000) return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (abs >= 10) return Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
  return Number(value).toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function valueWithUnit(value, unit) {
  return value === null || value === undefined ? "not available" : `${formatNumber(value)} ${unit}`;
}
function rawValueWithUnit(value, unit) {
  return value === null || value === undefined ? "not available" : `${String(value)} ${unit}`;
}

function shortWorkloadName(value, max = 52) {
  if (!value || value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}

function pct(value) {
  return value === null || value === undefined ? "not available" : `${formatNumber(value)}%`;
}

function rawPct(value) {
  return value === null || value === undefined ? "not available" : `${String(value)}%`;
}

function timestamp(us) {
  if (us === null || us === undefined) return "not available";
  return `${Number(us).toLocaleString()} μs`;
}

function lastPageOffset(total, limit) {
  if (!Number.isFinite(Number(total)) || Number(total) <= 0) return 0;
  const safeLimit = Math.max(1, Number(limit) || 1);
  return Math.floor((Number(total) - 1) / safeLimit) * safeLimit;
}

function apiErrorMessage(error) {
  if (error?.name === "AbortError") return null;
  return error?.message || "The API request failed.";
}

function requestOwnerKey() {
  return `${state.datasetId || ""}::${state.workload?.workload_id || ""}::${state.risk || ""}`;
}

function beginRequest(scope, ownerKey) {
  state.requests.get(scope)?.controller.abort();
  const request = {
    scope,
    ownerKey,
    // This sequence deliberately survives invalidateRequest(). Request IDs must
    // remain unique even when the user returns to an earlier selection.
    id: ++state.requestSequence,
    controller: new AbortController(),
  };
  state.requests.set(scope, request);
  return request;
}

function isCurrentRequest(request) {
  const active = state.requests.get(request.scope);
  return Boolean(active && active.id === request.id && active.ownerKey === request.ownerKey);
}

function invalidateRequest(scope) {
  const active = state.requests.get(scope);
  if (active) active.controller.abort();
  state.requests.delete(scope);
}

function invalidateDataRequests() {
  for (const scope of ["workloads", "recommendation", "history", "policies", "about"]) {
    invalidateRequest(scope);
  }
}

function cancelQueuedSearch() {
  if (state.searchTimer) clearTimeout(state.searchTimer);
  state.searchTimer = null;
}

function isDataInteractionAllowed() {
  return state.initializationReady && !state.apiUnavailable && state.health?.status === "ok";
}

function updateWorkloadControls() {
  const allowed = isDataInteractionAllowed();
  el("workload-list")?.querySelectorAll("[data-workload]").forEach((button) => {
    button.disabled = !allowed;
  });
  const previous = el("workload-prev");
  const next = el("workload-next");
  if (previous) previous.disabled = !allowed || state.workloadLoading || state.workloadOffset <= 0;
  if (next) next.disabled = !allowed || state.workloadLoading || state.workloadOffset + state.workloadLimit >= state.workloadTotal;
}

function isCurrentAboutRequest(request, generation, datasetId, selection = state.selectionSequence) {
  return isCurrentRequest(request)
    && state.appGeneration === generation
    && state.selectionSequence === selection
    && state.datasetId === datasetId
    && !state.apiUnavailable;
}

function isApiUnavailable(error) {
  return Boolean(error?.apiUnavailable);
}

async function fetchJson(path, { request = null } = {}) {
  let response;
  try {
    response = await fetch(path, { signal: request?.controller.signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    const unavailable = new Error("The TraceAdvisor API is unreachable. Start the FastAPI service and try again.");
    unavailable.apiUnavailable = true;
    throw unavailable;
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body?.error?.message || `Request failed with HTTP ${response.status}.`);
  }
  return body;
}

function handleRuntimeApiFailure(message) {
  state.apiUnavailable = true;
  state.initializationReady = false;
  cancelQueuedSearch();
  invalidateDataRequests();
  clearInvalidDataViews("The API is unavailable; no recommendation data is displayed.");
  setDataControlsEnabled(false);
  el("health-summary").textContent = "API unavailable";
  showGlobalError(`${message || "The TraceAdvisor API is unreachable."} Use Retry after the service is available.`, true);
}

function showGlobalError(message, showRetry = false) {
  const banner = el("global-banner");
  const messageNode = el("global-banner-message");
  if (messageNode) messageNode.textContent = message || "";
  else banner.textContent = message || "";
  const retry = el("retry-startup");
  if (retry) setHidden(retry, !showRetry);
  setHidden(banner, !message);
}

function setLoading(name, active) {
  const node = el(`${name}-loading`);
  if (node) setHidden(node, !active);
}

function setInlineError(name, message) {
  const node = el(`${name}-error`);
  if (!node) return;
  node.textContent = message || "";
  setHidden(node, !message);
}

function setDataControlsEnabled(enabled) {
  const allowed = Boolean(enabled && state.initializationReady && !state.apiUnavailable);
  for (const id of ["dataset-select", "workload-search", "show-all-workloads", "workload-page-size"]) {
    const node = el(id);
    if (node) node.disabled = !allowed;
  }
  el("risk-controls")?.querySelectorAll("button").forEach((button) => { button.disabled = !allowed; });
  updateWorkloadControls();
}

function clearInvalidDataViews(message = "Recommendations are unavailable until the bundle health check succeeds.") {
  state.workload = null;
  state.policies = null;
  state.policiesDatasetId = null;
  state.workloadLoading = false;
  state.workloadOffset = 0;
  state.workloadTotal = 0;
  setLoading("policies", false);
  setLoading("about", false);
  setLoading("choose", false);
  el("workload-list").innerHTML = "";
  el("workload-count").textContent = "";
  el("workload-page").textContent = "";
  el("workload-prev").disabled = true;
  el("workload-next").disabled = true;
  el("policies-content").innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
  el("about-content").innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
  clearWorkloadViews();
  renderSelectionSummary();
}

function renderHealth() {
  if (!state.health) return;
  el("health-summary").textContent = `Bundle: ${state.health.bundle_status} · schema ${state.health.bundle_schema_version}`;
  setHidden(el("development-banner"), state.health.bundle_status !== "development");
}

function renderDatasetSelector() {
  const select = el("dataset-select");
  select.innerHTML = state.datasets.map((item) => `<option value="${escapeHtml(item.dataset_id)}">${escapeHtml(item.display_name)}</option>`).join("");
  select.value = state.datasetId;
  renderDatasetSummary();
}

function renderDatasetSummary() {
  const item = dataset();
  if (!item) return;
  const resources = item.resources.map((r) => `${r.resource}: ${r.label} (${r.unit})`).join(" · ");
  el("dataset-summary").innerHTML = `${escapeHtml(resources)}<br>${formatCount(item.population.test_runs)} test runs · ${formatCount(item.population.workloads)} workloads · min_runs ${formatCount(item.min_runs)}`;
}

function renderRiskControls({ focusRisk = null } = {}) {
  const item = dataset();
  const container = el("risk-controls");
  if (!item || !state.riskConfig) {
    container.innerHTML = "";
    return;
  }
  const controlsEnabled = isDataInteractionAllowed();
  container.innerHTML = state.riskConfig.risk_levels.map((level) => {
    const mapping = level.policies[item.dataset_id];
    const checked = level.risk_level === state.risk;
    return `<button type="button" class="risk-option" role="radio" aria-checked="${checked}" tabindex="${checked ? 0 : -1}" data-risk="${escapeHtml(level.risk_level)}"${controlsEnabled ? "" : " disabled"}>
      <span class="risk-label">${escapeHtml(level.label)}${level.is_default ? " (default)" : ""}</span>
      <span class="risk-policy">${escapeHtml(mapping.policy)}</span>
      <span class="risk-description">${escapeHtml(level.description)}</span>
    </button>`;
  }).join("");

  const buttons = [...container.querySelectorAll("[data-risk]")];
  buttons.forEach((button, index) => {
    button.addEventListener("click", () => {
      if (isDataInteractionAllowed()) selectRisk(button.dataset.risk, { restoreFocus: true });
    });
    button.addEventListener("keydown", (event) => {
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
      if (!keys.includes(event.key)) return;
      if (!isDataInteractionAllowed()) return;
      event.preventDefault();
      let nextIndex = index;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % buttons.length;
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + buttons.length) % buttons.length;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = buttons.length - 1;
      selectRisk(buttons[nextIndex].dataset.risk, { restoreFocus: true });
    });
  });

  if (focusRisk) {
    container.querySelector(`[data-risk="${CSS.escape(focusRisk)}"]`)?.focus();
  }
}

function renderSelectionSummary() {
  const item = dataset();
  const risk = riskInfo();
  const rows = [
    ["Dataset", item?.display_name || "not selected"],
    ["Workload", state.workload?.display_name || "not selected"],
    ["Risk", risk ? `${risk.label} (${risk.policies[state.datasetId]?.policy || ""})` : "not selected"],
  ];
  el("selection-summary").innerHTML = rows.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join("");
}

async function loadWorkloads() {
  if (!state.datasetId || state.health?.status !== "ok" || state.apiUnavailable) return;
  const datasetId = state.datasetId;
  const ownerKey = `${datasetId}::${state.workloadSearch.trim()}::${state.showAllWorkloads}::${state.workloadLimit}::${state.workloadOffset}`;
  const request = beginRequest("workloads", ownerKey);
  state.workloadLoading = true;
  setLoading("choose", true);
  setInlineError("workload", null);
  el("workload-prev").disabled = true;
  el("workload-next").disabled = true;

  if (state.workloadTotal > 0) {
    const lastOffset = lastPageOffset(state.workloadTotal, state.workloadLimit);
    state.workloadOffset = Math.min(state.workloadOffset, lastOffset);
  }

  const params = new URLSearchParams({
    sort: "test_runs",
    limit: String(state.workloadLimit),
    offset: String(state.workloadOffset),
  });
  if (state.workloadSearch.trim()) params.set("search", state.workloadSearch.trim());
  if (!state.showAllWorkloads) params.set("has_history", "true");

  try {
    const body = await fetchJson(`${API}/datasets/${encodeURIComponent(datasetId)}/workloads?${params}`, { request });
    if (!isCurrentRequest(request) || state.apiUnavailable) return;
    state.workloadTotal = body.total;
    state.workloadOffset = body.offset;
    renderWorkloads(body, datasetId);
  } catch (error) {
    if (!isCurrentRequest(request)) return;
    const message = apiErrorMessage(error);
    if (message) {
      if (isApiUnavailable(error)) {
        handleRuntimeApiFailure(message);
        return;
      }
      setInlineError("workload", message);
      state.workloadTotal = 0;
      // A failed request is not a successful empty result. Clear the stale
      // rows without rendering the misleading "no workloads" empty state.
      el("workload-list").innerHTML = "";
      el("workload-count").textContent = "";
      el("workload-page").textContent = "";
    }
  } finally {
    if (isCurrentRequest(request)) {
      state.workloadLoading = false;
      setLoading("choose", false);
      const total = state.workloadTotal;
      state.workloadTotal = total;
      updateWorkloadControls();
    }
  }
}

function renderWorkloads(body, originDatasetId = state.datasetId) {
  const list = el("workload-list");
  const controlsEnabled = isDataInteractionAllowed() && originDatasetId === state.datasetId;
  const total = body.total || 0;
  el("workload-count").textContent = `${formatCount(total)} matching workload${total === 1 ? "" : "s"}`;
  if (!body.items?.length) {
    list.innerHTML = `<div class="empty-state">No workloads match these filters. Many workloads have too little history; try “Show all workloads”.</div>`;
  } else {
    list.innerHTML = body.items.map((item) => {
      const selected = state.workload?.workload_id === item.workload_id;
      const fullDisplayName = item.display_name || item.workload_id;
      const fullWorkloadId = item.workload_id;
      return `<button type="button" class="workload-item${selected ? " selected" : ""}" data-workload="${escapeHtml(item.workload_id)}"${controlsEnabled ? "" : " disabled"}>
        <span class="workload-text">
          <span class="workload-title" title="${escapeHtml(fullDisplayName)}">${escapeHtml(shortWorkloadName(fullDisplayName))}</span><br>
          <span class="workload-meta" title="${escapeHtml(fullWorkloadId)}">${escapeHtml(shortWorkloadName(fullWorkloadId, 64))} · ${formatCount(item.test_run_count)} test runs · ${formatCount(item.scored_run_count)} scored runs</span>
        </span>
        <span class="badge ${item.latest_uses_history ? "history" : "fallback"}">${item.latest_uses_history ? "history" : "uses your request"}</span>
      </button>`;
    }).join("");
    list.querySelectorAll("[data-workload]").forEach((button, index) => {
      button.addEventListener("click", () => {
        if (isDataInteractionAllowed()) selectWorkload(body.items[index], originDatasetId);
      });
    });
  }

  const start = total ? body.offset + 1 : 0;
  const end = Math.min(body.offset + body.limit, total);
  el("workload-page").textContent = `${formatCount(start)}–${formatCount(end)} of ${formatCount(total)}`;
  updateWorkloadControls();
}

async function selectDataset(datasetId) {
  const generation = state.appGeneration;
  const selection = ++state.selectionSequence;
  cancelQueuedSearch();
  invalidateDataRequests();
  state.datasetId = datasetId;
  state.initializationReady = false;
  state.workload = null;
  state.workloadOffset = 0;
  state.workloadTotal = 0;
  state.workloadSearch = "";
  state.policies = null;
  state.policiesDatasetId = null;
  state.apiUnavailable = false;
  el("workload-search").value = "";
  state.risk = state.riskConfig.default_risk_level;
  renderDatasetSelector();
  renderRiskControls();
  renderSelectionSummary();
  // Do not leave rows from the previous dataset selectable while the new page
  // is in flight. Old callbacks also carry their originating dataset ID.
  el("workload-list").innerHTML = "";
  el("workload-count").textContent = "";
  el("workload-page").textContent = "";
  clearWorkloadViews();
  el("policies-content").innerHTML = "";
  await Promise.allSettled([loadWorkloads(), loadPolicies()]);
  const current = generation === state.appGeneration
    && selection === state.selectionSequence
    && state.datasetId === datasetId
    && !state.apiUnavailable;
  if (!current) return;
  state.initializationReady = true;
  setDataControlsEnabled(true);
  renderRiskControls();
  renderAbout();
}

async function selectWorkload(workload, originDatasetId = state.datasetId) {
  if (!isDataInteractionAllowed() || originDatasetId !== state.datasetId) return;
  invalidateRequest("recommendation");
  invalidateRequest("history");
  state.workload = workload;
  renderSelectionSummary();
  el("workload-list").querySelectorAll(".workload-item").forEach((button) => {
    button.classList.toggle("selected", button.dataset.workload === workload.workload_id);
  });
  clearWorkloadViews("Loading selected workload…");
  await loadWorkloadViews();
}

async function selectRisk(risk, { restoreFocus = false } = {}) {
  if (!isDataInteractionAllowed()) return;
  invalidateRequest("recommendation");
  invalidateRequest("history");
  state.risk = risk;
  renderRiskControls({ focusRisk: restoreFocus ? risk : null });
  renderSelectionSummary();
  if (state.workload) {
    clearWorkloadViews("Loading selected risk level…");
    await loadWorkloadViews();
  }
}

function clearWorkloadViews(message = "No workload selected.") {
  for (const name of ["recommendation", "history"]) {
    setInlineError(name, null);
    setLoading(name, false);
    setHidden(el(`${name}-content`), true);
    setHidden(el(`${name}-empty`), false);
    el(`${name}-empty`).textContent = message;
  }
}

async function loadWorkloadViews() {
  const workloadId = state.workload?.workload_id;
  if (!workloadId || state.health?.status !== "ok") return;
  const ownerKey = requestOwnerKey();
  const recRequest = beginRequest("recommendation", ownerKey);
  const historyRequest = beginRequest("history", ownerKey);
  const encodedDataset = encodeURIComponent(state.datasetId);
  const encodedWorkload = encodeURIComponent(workloadId);
  const query = `risk=${encodeURIComponent(state.risk)}`;

  setLoading("recommendation", true);
  setLoading("history", true);
  setInlineError("recommendation", null);
  setInlineError("history", null);
  setHidden(el("recommendation-content"), true);
  setHidden(el("history-content"), true);
  setHidden(el("recommendation-empty"), true);
  setHidden(el("history-empty"), true);

  const recommendationTask = (async () => {
    try {
      const [rec] = await Promise.all([
        fetchJson(`${API}/datasets/${encodedDataset}/workloads/${encodedWorkload}/recommendation?${query}`, { request: recRequest }),
        ensurePoliciesForCurrentDataset(),
      ]);
      if (!isCurrentRequest(recRequest) || requestOwnerKey() !== ownerKey || state.apiUnavailable) return;
      renderRecommendation(rec);
    } catch (error) {
      if (!isCurrentRequest(recRequest)) return;
      const message = apiErrorMessage(error);
      if (message) {
        if (isApiUnavailable(error)) handleRuntimeApiFailure(message);
        else setInlineError("recommendation", message);
      }
    } finally {
      if (isCurrentRequest(recRequest)) setLoading("recommendation", false);
    }
  })();

  const historyTask = (async () => {
    try {
      const history = await fetchJson(`${API}/datasets/${encodedDataset}/workloads/${encodedWorkload}/history?${query}`, { request: historyRequest });
      if (!isCurrentRequest(historyRequest) || requestOwnerKey() !== ownerKey || state.apiUnavailable) return;
      renderHistory(history);
    } catch (error) {
      if (!isCurrentRequest(historyRequest)) return;
      const message = apiErrorMessage(error);
      if (message) {
        if (isApiUnavailable(error)) handleRuntimeApiFailure(message);
        else setInlineError("history", message);
      }
    } finally {
      if (isCurrentRequest(historyRequest)) setLoading("history", false);
    }
  })();

  await Promise.allSettled([recommendationTask, historyTask]);
}

function basisMessage(resource, rule, policy) {
  const basis = resource.basis || {};
  const count = basis.history_run_count;
  if (basis.type === "history") return `Based on ${formatCount(count)} earlier run${count === 1 ? "" : "s"}.`;
  if (basis.type === "request_fallback") {
    const prefix = `Only ${formatCount(count)} earlier run${count === 1 ? "" : "s"} (needs ${formatCount(rule.min_runs)}).`;
    if (String(policy).toLowerCase() === "hybrid") {
      if (resource.request === null || resource.request === undefined) {
        return `${prefix} No original request is available for the safeguard; Hybrid relies on the ML prediction when available.`;
      }
      return `${prefix} The original request is used as the fallback safeguard. The final Hybrid recommendation is the larger of the ML prediction and the safeguard.`;
    }
    if (resource.request === null || resource.request === undefined) {
      return `${prefix} No original request is available, so this policy cannot return a request fallback value.`;
    }
    return `${prefix} This policy falls back to the original request.`;
  }
  if (basis.type === "model") return "No request and no history: ML prediction only.";
  if (basis.type === "request") return "Original request policy.";
  return `Basis: ${basis.type || "not available"}.`;
}

function requestPolicy() {
  if (!state.policies || state.policiesDatasetId !== state.datasetId) return null;
  return state.policies.policies.find((policy) => policy.policy_id === "request" || String(policy.policy).toLowerCase() === "request") || null;
}

function selectedEvidenceMetric(rec, resourceName) {
  return rec.policy_evidence.resources.find((metric) => metric.resource === resourceName) || null;
}

function requestEvidenceMetric(resourceName) {
  return requestPolicy()?.resources.find((metric) => metric.resource === resourceName) || null;
}

function renderRecommendation(rec) {
  const container = el("recommendation-content");
  const currentDataset = dataset();
  const sameNotice = rec.same_for_all_risk_levels
    ? `<div class="notice">All three risk levels currently produce the same recommendation for this workload. Identical values do not necessarily indicate insufficient historical evidence.</div>`
    : "";

  const resources = rec.resources.map((resource) => {
    const primary = rec.primary_resource === resource.resource || currentDataset?.primary_resource === resource.resource;
    return `<article class="resource-card${primary ? " primary-resource" : ""}">
      <div class="resource-heading"><h3>${escapeHtml(resource.resource)}</h3>${primary ? '<span class="badge primary">Primary resource</span>' : ""}</div>
      <div class="muted">${escapeHtml(resource.label)} · ${escapeHtml(resource.unit)}</div>
      <div class="metric-pair">
        <div class="metric-block"><span class="metric-label">Recommended</span><span class="metric-value" title="${escapeHtml(rawValueWithUnit(resource.recommended, resource.unit))}">${escapeHtml(valueWithUnit(resource.recommended, resource.unit))}</span></div>
        <div class="metric-block"><span class="metric-label">Original request</span><span class="metric-value" title="${escapeHtml(rawValueWithUnit(resource.request, resource.unit))}">${escapeHtml(valueWithUnit(resource.request, resource.unit))}</span></div>
      </div>
      <p class="basis"><span class="badge ${resource.basis.type === "history" ? "history" : "fallback"}">${escapeHtml(resource.basis.type)}</span> ${escapeHtml(basisMessage(resource, rec.rule, rec.policy))}</p>
    </article>`;
  }).join("");

  const request = requestPolicy();
  const evidenceRows = rec.resources.flatMap((resource) => {
    const selected = selectedEvidenceMetric(rec, resource.resource);
    const baseline = requestEvidenceMetric(resource.resource);
    const resourceLabel = `${resource.label} — ${resource.resource} (${resource.unit})`;
    return [
      `<tr><th scope="row" rowspan="3">${escapeHtml(resourceLabel)}</th><th scope="row">Violation rate</th><td title="${escapeHtml(rawPct(baseline?.violation_pct))}">${escapeHtml(pct(baseline?.violation_pct))}</td><td title="${escapeHtml(rawPct(selected?.violation_pct))}">${escapeHtml(pct(selected?.violation_pct))}</td></tr>`,
      `<tr><th scope="row">Average waste</th><td title="${escapeHtml(rawValueWithUnit(baseline?.average_waste, resource.unit))}">${escapeHtml(valueWithUnit(baseline?.average_waste, resource.unit))}</td><td title="${escapeHtml(rawValueWithUnit(selected?.average_waste, resource.unit))}">${escapeHtml(valueWithUnit(selected?.average_waste, resource.unit))}</td></tr>`,
      `<tr><th scope="row">Valid violation rows</th><td>${baseline?.valid_violation_count == null ? "not available" : formatCount(baseline.valid_violation_count)}</td><td>${selected?.valid_violation_count == null ? "not available" : formatCount(selected.valid_violation_count)}</td></tr>`,
    ];
  }).join("");

  const requestAny = request?.any_resource;
  const selectedAny = rec.policy_evidence.any_resource;
  const anyResource = selectedAny || requestAny
    ? `<div class="comparison-summary"><strong>Any-resource violation (Google only):</strong> Request <span title="${escapeHtml(rawPct(requestAny?.violation_pct))}">${escapeHtml(pct(requestAny?.violation_pct))}</span> (${requestAny?.valid_violation_count == null ? "not available" : formatCount(requestAny.valid_violation_count)} valid violation rows) · ${escapeHtml(rec.policy)} <span title="${escapeHtml(rawPct(selectedAny?.violation_pct))}">${escapeHtml(pct(selectedAny?.violation_pct))}</span> (${selectedAny?.valid_violation_count == null ? "not available" : formatCount(selectedAny.valid_violation_count)} valid violation rows)</div>`
    : "";

  const model = rec.rule.ml_model ? Object.entries(rec.rule.ml_model).map(([k, v]) => `${k}: ${v}`).join(", ") : null;
  container.innerHTML = `
    <div class="section-heading">
      <div><h3 title="${escapeHtml(rec.display_name)}">${escapeHtml(shortWorkloadName(rec.display_name, 80))}</h3><div class="muted" title="${escapeHtml(rec.workload_id)}">${escapeHtml(shortWorkloadName(rec.workload_id, 88))} · ${escapeHtml(rec.policy)} · latest run ${escapeHtml(rec.latest_run.occurrence_id)}</div></div>
    </div>
    ${sameNotice}
    <div class="resource-grid">${resources}</div>
    <div class="rule-card">
      <h3>Rule</h3>
      <p>${escapeHtml(rec.rule.description)}</p>
      <p class="muted">min_runs: ${rec.rule.min_runs === null ? "not applicable" : formatCount(rec.rule.min_runs)}${rec.rule.safeguard_policy ? ` · safeguard: ${escapeHtml(rec.rule.safeguard_policy)}` : ""}${model ? ` · ML model: ${escapeHtml(model)}` : ""}</p>
    </div>
    <div class="evidence-card">
      <h3>Dataset-wide policy evidence: Request vs ${escapeHtml(rec.policy)}</h3>
      <p class="muted">These final-test metrics are dataset-wide, not specific to this workload. They compare the original Request policy with the selected recommendation policy.</p>
      <div class="table-wrap"><table>
        <thead><tr><th>Resource</th><th>Metric</th><th>Request</th><th>${escapeHtml(rec.policy)}</th></tr></thead>
        <tbody>${evidenceRows}</tbody>
      </table></div>
      ${anyResource}
    </div>
    <div class="source-card">
      <div class="source-line">bundle status=${escapeHtml(rec.bundle.bundle_status)} · dataset status=${escapeHtml(rec.bundle.dataset_status)} · source run=${escapeHtml(rec.bundle.source_run_id ?? "not available")} · checksum=${escapeHtml(rec.bundle.bundle_checksum)}</div>
    </div>`;
  setHidden(container, false);
}

function resourceSeries(history, resourceName) {
  return history.items.map((item) => {
    const resource = item.resources.find((r) => r.resource === resourceName);
    return {
      occurrence_id: item.occurrence_id,
      start_time_us: item.start_time_us,
      target_occurrence_id: item.target_occurrence_id,
      target_start_time_us: item.target_start_time_us,
      recommended: resource?.recommended ?? null,
      actual: resource?.actual ?? null,
      exceeded: resource?.exceeded ?? null,
      target_status: resource?.target_status ?? "not available",
      unit: resource?.unit ?? "",
      label: resource?.label ?? resourceName,
    };
  });
}

function finiteValues(values) {
  return values.filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
}

function paddedDomain(values) {
  const finite = finiteValues(values);
  if (!finite.length) return null;
  let min = Math.min(...finite);
  let max = Math.max(...finite);
  if (min === max) {
    const magnitude = Math.max(Math.abs(min), 1);
    const pad = Math.max(magnitude * 1e-6, Number.EPSILON * magnitude * 16, 1e-9);
    min -= pad;
    max += pad;
  }
  return [min, max];
}

function linePath(points, xScale, yScale, valueKey) {
  const parts = [];
  let open = false;
  for (const point of points) {
    const value = point[valueKey];
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
      open = false;
      continue;
    }
    const command = open ? "L" : "M";
    parts.push(`${command}${xScale(point.start_time_us).toFixed(2)},${yScale(Number(value)).toFixed(2)}`);
    open = true;
  }
  return parts.join(" ");
}

function svgLineChart(points, resourceName, unit) {
  const width = 920, height = 300, left = 64, right = 24, top = 24, bottom = 48;
  const xDomain = paddedDomain(points.map((p) => p.start_time_us));
  const yDomain = paddedDomain(points.flatMap((p) => [p.recommended, p.actual]));
  if (!xDomain || !yDomain) return `<div class="empty-state">No plottable values.</div>`;
  let [minX, maxX] = xDomain;
  let [minY, maxY] = yDomain;
  const yPad = Math.max((maxY - minY) * 0.08, Math.abs(maxY) * Number.EPSILON * 32, 1e-12);
  minY -= yPad; maxY += yPad;
  const x = (v) => left + ((Number(v) - minX) / (maxX - minX)) * (width - left - right);
  const y = (v) => top + (1 - (Number(v) - minY) / (maxY - minY)) * (height - top - bottom);
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const grid = ticks.map((t) => {
    const yy = top + t * (height - top - bottom);
    const val = maxY - t * (maxY - minY);
    return `<line class="chart-grid" x1="${left}" y1="${yy}" x2="${width-right}" y2="${yy}"/><text class="chart-label" x="${left-8}" y="${yy+4}" text-anchor="end">${escapeHtml(formatNumber(val))}</text>`;
  }).join("");
  const recPath = linePath(points, x, y, "recommended");
  const actualPath = linePath(points, x, y, "actual");
  const recPoints = points.filter((p) => p.recommended !== null).map((p) => `<circle class="chart-point-rec" cx="${x(p.start_time_us)}" cy="${y(Number(p.recommended))}" r="4"><title>Recommendation run: ${escapeHtml(p.occurrence_id)} | start: ${escapeHtml(timestamp(p.start_time_us))} | recommended: ${escapeHtml(rawValueWithUnit(p.recommended, unit))}</title></circle>`).join("");
  const actualPoints = points.filter((p) => p.actual !== null).map((p) => `<circle class="${p.exceeded ? "chart-point-exceeded" : "chart-point-actual"}" cx="${x(p.start_time_us)}" cy="${y(Number(p.actual))}" r="5"><title>Recommendation run: ${escapeHtml(p.occurrence_id)} | recommendation start: ${escapeHtml(timestamp(p.start_time_us))} | target run: ${escapeHtml(p.target_occurrence_id ?? "not available")} | target start: ${escapeHtml(timestamp(p.target_start_time_us))} | actual: ${escapeHtml(rawValueWithUnit(p.actual, unit))}${p.exceeded ? " | exceeded recommendation" : ""}</title></circle>`).join("");
  return `<svg class="ta-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(resourceName)} recommendation and next-run actual history">
    ${grid}
    <line class="chart-axis" x1="${left}" y1="${height-bottom}" x2="${width-right}" y2="${height-bottom}"/>
    <line class="chart-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height-bottom}"/>
    <path class="chart-rec" d="${recPath}"/>
    <path class="chart-actual" d="${actualPath}"/>
    ${recPoints}${actualPoints}
    <text class="chart-label" x="${left}" y="${height-14}">${escapeHtml(timestamp(minX))}</text>
    <text class="chart-label" x="${width-right}" y="${height-14}" text-anchor="end">${escapeHtml(timestamp(maxX))}</text>
  </svg>`;
}

function renderHistory(history) {
  const content = el("history-content");
  if (!history.items?.length) {
    el("history-empty").textContent = "No scored runs yet: this workload has not run again in the test period.";
    setHidden(el("history-empty"), false);
    return;
  }
  const resourceNames = history.items[0]?.resources.map((r) => r.resource) || [];
  const anyActual = resourceNames.some((name) => resourceSeries(history, name).some((p) => p.actual !== null));
  if (!anyActual) {
    el("history-empty").textContent = "No scored runs yet: this workload has not run again in the test period.";
    setHidden(el("history-empty"), false);
    return;
  }

  content.innerHTML = resourceNames.map((name) => {
    const points = resourceSeries(history, name);
    const first = points[0];
    const rows = points.map((p) => `<tr>
      <td>${escapeHtml(p.occurrence_id)}</td>
      <td>${escapeHtml(timestamp(p.start_time_us))}</td>
      <td>${escapeHtml(p.target_occurrence_id ?? "not available")}</td>
      <td>${escapeHtml(timestamp(p.target_start_time_us))}</td>
      <td>${escapeHtml(valueWithUnit(p.recommended, p.unit))}</td>
      <td>${escapeHtml(valueWithUnit(p.actual, p.unit))}</td>
      <td>${p.exceeded === null ? "not available" : (p.exceeded ? "yes" : "no")}</td>
      <td>${escapeHtml(p.target_status)}</td>
    </tr>`).join("");
    return `<article class="chart-card">
      <h3>${escapeHtml(name)} — ${escapeHtml(first.label)} (${escapeHtml(first.unit)})</h3>
      <div class="chart-legend"><span><span class="legend-swatch"></span>Recommendation</span><span><span class="legend-swatch actual"></span>Next-run actual</span><span><span class="legend-swatch exceeded"></span>Exceeded</span></div>
      <div class="chart-wrap">${svgLineChart(points, name, first.unit)}</div>
      <div class="table-wrap"><table>
        <caption class="muted">Accessible chart data. Null next-run usage is shown as not available and is never plotted as zero.</caption>
        <thead><tr><th>Recommendation occurrence</th><th>Recommendation start</th><th>Target occurrence</th><th>Target start</th><th>Recommended</th><th>Actual</th><th>Exceeded</th><th>Target status</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </article>`;
  }).join("");
  setHidden(content, false);
}

async function loadPolicies() {
  if (!state.datasetId || state.health?.status !== "ok") return null;
  const datasetId = state.datasetId;
  const request = beginRequest("policies", datasetId);
  setLoading("policies", true);
  setInlineError("policies", null);
  try {
    const body = await fetchJson(`${API}/datasets/${encodeURIComponent(datasetId)}/policies`, { request });
    if (!isCurrentRequest(request) || state.datasetId !== datasetId) return null;
    state.policies = body;
    state.policiesDatasetId = datasetId;
    renderPolicies();
    return body;
  } catch (error) {
    if (!isCurrentRequest(request)) return null;
    state.policies = null;
    state.policiesDatasetId = null;
    const message = apiErrorMessage(error);
    if (message) {
      if (isApiUnavailable(error)) handleRuntimeApiFailure(message);
      else setInlineError("policies", message);
    }
    return null;
  } finally {
    if (isCurrentRequest(request)) setLoading("policies", false);
  }
}

async function ensurePoliciesForCurrentDataset() {
  if (state.policies && state.policiesDatasetId === state.datasetId) return state.policies;
  return loadPolicies();
}

function policyMetric(policy, resource) {
  return policy.resources.find((r) => r.resource === resource) || null;
}

function svgScatter(policies, resourceName, unit = "", isAnyResource = false) {
  const points = policies.map((policy) => {
    const metric = isAnyResource ? policy.any_resource : policyMetric(policy, resourceName);
    return {
      policy: policy.policy,
      risk: policy.risk_levels,
      x: isAnyResource ? null : metric?.average_waste,
      y: metric?.violation_pct,
    };
  }).filter((p) => p.y !== null && p.y !== undefined && (isAnyResource || (p.x !== null && p.x !== undefined)));

  if (!points.length) return `<div class="empty-state">No comparable values are available.</div>`;
  const width = 920, height = 300, left = 70, right = 30, top = 24, bottom = 54;
  const xs = isAnyResource ? points.map((_, i) => i) : points.map((p) => Number(p.x));
  const ys = points.map((p) => Number(p.y));
  const xDomain = paddedDomain(xs);
  const yDomain = paddedDomain(ys);
  if (!xDomain || !yDomain) return `<div class="empty-state">No comparable values are available.</div>`;
  const [minX, maxX] = xDomain;
  const [minY, maxY] = yDomain;
  const x = (v) => left + ((Number(v) - minX) / (maxX - minX)) * (width - left - right);
  const y = (v) => top + (1 - (Number(v) - minY) / (maxY - minY)) * (height - top - bottom);
  const policyLabelOffsets = {
    request: { x: -8, y: -12 },
    mean: { x: 10, y: 10 },
    p90: { x: 0, y: -10 },
    p95: { x: -8, y: -12 },
    p99: { x: 0, y: -10 },
    ml: { x: 0, y: -10 },
    hybrid: { x: 10, y: 12 },
  };
  const circles = points.map((p, i) => {
    const xv = isAnyResource ? i : p.x;
    const risk = p.risk.length ? ` · risk: ${p.risk.join(", ")}` : "";
    const offset = policyLabelOffsets[String(p.policy).toLowerCase()] || { x: 0, y: -10 };
    const waste = isAnyResource ? "" : ` · average waste ${escapeHtml(rawValueWithUnit(p.x, unit))}`;
    return `<g><circle class="scatter-point${p.risk.length ? " risk" : ""}" cx="${x(xv)}" cy="${y(p.y)}" r="7"><title>${escapeHtml(p.policy)}${escapeHtml(risk)} · violation ${escapeHtml(rawPct(p.y))}${waste}</title></circle><text class="chart-label" x="${x(xv)+offset.x}" y="${y(p.y)+offset.y}" text-anchor="middle">${escapeHtml(p.policy)}</text></g>`;
  }).join("");
  return `<svg class="ta-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Policy comparison for ${escapeHtml(resourceName)}">
    <line class="chart-axis" x1="${left}" y1="${height-bottom}" x2="${width-right}" y2="${height-bottom}"/>
    <line class="chart-axis" x1="${left}" y1="${top}" x2="${left}" y2="${height-bottom}"/>
    ${circles}
    <text class="chart-label" x="${(left+width-right)/2}" y="${height-12}" text-anchor="middle">${isAnyResource ? "Policies" : `Average waste (${escapeHtml(unit)})`}</text>
    <text class="chart-label" transform="translate(16 ${(top+height-bottom)/2}) rotate(-90)" text-anchor="middle">Violation rate (%)</text>
  </svg>`;
}

function renderPolicies() {
  const body = state.policies;
  const item = dataset();
  if (!body || !item || state.policiesDatasetId !== state.datasetId) return;
  const resourceNames = item.resources.map((r) => r.resource);
  const cards = resourceNames.map((name) => {
    const resourceMeta = item.resources.find((r) => r.resource === name) || {};
    const unit = resourceMeta.unit || "";
    const primary = item.primary_resource === name;
    const rows = body.policies.map((policy) => {
      const m = policyMetric(policy, name);
      const risk = policy.risk_levels.length ? policy.risk_levels.map((level) => `<span class="badge risk">${escapeHtml(riskInfo(level)?.label || level)}</span>`).join("") : "—";
      return `<tr><th scope="row">${escapeHtml(policy.policy)}</th><td>${risk}</td><td title="${escapeHtml(rawPct(m?.violation_pct))}">${escapeHtml(pct(m?.violation_pct))}</td><td title="${escapeHtml(rawValueWithUnit(m?.average_waste, unit))}">${escapeHtml(valueWithUnit(m?.average_waste, unit))}</td><td>${m?.valid_violation_count == null ? "not available" : formatCount(m.valid_violation_count)}</td></tr>`;
    }).join("");
    return `<article class="chart-card${primary ? " primary-resource" : ""}">
      <div class="resource-heading"><h3>${escapeHtml(resourceMeta.label || name)} — ${escapeHtml(name)} (${escapeHtml(unit)})</h3>${primary ? '<span class="badge primary">Primary resource</span>' : ""}</div>
      <p class="muted">${escapeHtml(resourceMeta.description || "")}</p>
      <div class="chart-wrap">${svgScatter(body.policies, name, unit)}</div>
      <div class="table-wrap"><table><thead><tr><th>Policy</th><th>Risk level</th><th>Violation rate</th><th>Average waste (${escapeHtml(unit)})</th><th>Valid violation rows</th></tr></thead><tbody>${rows}</tbody></table></div>
    </article>`;
  });

  const hasAny = body.policies.some((policy) => policy.any_resource !== null);
  if (hasAny) {
    const rows = body.policies.map((policy) => `<tr><th scope="row">${escapeHtml(policy.policy)}</th><td>${policy.risk_levels.map((level) => escapeHtml(riskInfo(level)?.label || level)).join(", ") || "—"}</td><td title="${escapeHtml(rawPct(policy.any_resource?.violation_pct))}">${escapeHtml(pct(policy.any_resource?.violation_pct))}</td><td>${policy.any_resource?.valid_violation_count == null ? "not available" : formatCount(policy.any_resource.valid_violation_count)}</td></tr>`).join("");
    cards.push(`<article class="chart-card"><h3>Any-resource violation</h3><p class="muted">Google only. Alibaba does not publish this combined metric.</p><div class="chart-wrap">${svgScatter(body.policies, "any resource", "", true)}</div><div class="table-wrap"><table><thead><tr><th>Policy</th><th>Risk level</th><th>Violation rate</th><th>Valid violation rows</th></tr></thead><tbody>${rows}</tbody></table></div></article>`);
  }
  el("policies-content").innerHTML = cards.join("");
}

async function loadHybridRule(datasetId, request) {
  const params = new URLSearchParams({ has_history: "true", sort: "test_runs", limit: "1", offset: "0" });
  let page = await fetchJson(`${API}/datasets/${encodeURIComponent(datasetId)}/workloads?${params}`, { request });
  if (!page.items.length) {
    params.delete("has_history");
    page = await fetchJson(`${API}/datasets/${encodeURIComponent(datasetId)}/workloads?${params}`, { request });
  }
  const workload = page.items[0];
  if (!workload) return null;
  return fetchJson(`${API}/datasets/${encodeURIComponent(datasetId)}/workloads/${encodeURIComponent(workload.workload_id)}/recommendation?risk=restrictive`, { request });
}

async function renderAbout() {
  if (!state.health || !state.datasets.length || state.apiUnavailable) return;
  const originDatasetId = state.datasetId;
  const generation = state.appGeneration;
  const selection = state.selectionSequence;
  const request = beginRequest("about", `about::${generation}::${originDatasetId}`);
  const container = el("about-content");
  container.innerHTML = `<p class="muted">Loading dataset rules…</p>`;
  const ruleResults = await Promise.all(state.datasets.map(async (item) => {
    try { return [item.dataset_id, await loadHybridRule(item.dataset_id, request)]; }
    catch (error) {
      if (isCurrentAboutRequest(request, generation, originDatasetId, selection) && isApiUnavailable(error)) {
        handleRuntimeApiFailure(apiErrorMessage(error));
      }
      return [item.dataset_id, null];
    }
  }));
  if (!isCurrentAboutRequest(request, generation, originDatasetId, selection)) return;
  const rules = Object.fromEntries(ruleResults);

  const datasetCards = state.datasets.map((item) => {
    const rule = rules[item.dataset_id]?.rule;
    const resources = item.resources.map((r) => `<li><strong>${escapeHtml(r.resource)}</strong>: ${escapeHtml(r.label)} · ${escapeHtml(r.unit)} — ${escapeHtml(r.description)}</li>`).join("");
    const caveats = item.caveats.map((c) => `<li>${escapeHtml(c)}</li>`).join("");
    return `<article class="about-card">
      <h3>${escapeHtml(item.display_name)}</h3>
      <p>${escapeHtml(item.evaluation_scope)}</p>
      <ul>${resources}</ul>
      <p><strong>Hybrid rule:</strong> ${rule ? escapeHtml(rule.description) : "not available"}</p>
      <p><strong>History threshold:</strong> ${formatCount(item.min_runs)} earlier run${item.min_runs === 1 ? "" : "s"} before history-based policies stop falling back to the request. ${formatCount(item.population.workloads_with_history_latest)} of ${formatCount(item.population.workloads)} workloads have a latest recommendation that uses history in this bundle; workloads below the threshold may keep the original request instead.</p>
      <details><summary>Dataset caveats</summary><ul>${caveats}</ul></details>
    </article>`;
  }).join("");

  container.innerHTML = `
    <div class="notice">The final test is a one-time historical replay, not a live cluster. Recommendations are compared with the next observed run when a target exists.</div>
    <div class="about-grid">${datasetCards}</div>
    <div class="source-card">
      <h3>Bundle provenance</h3>
      <p class="source-line">status=${escapeHtml(state.health.bundle_status)} · schema=${escapeHtml(state.health.bundle_schema_version)} · export commit=${escapeHtml(state.health.export_commit ?? "not available")} · checksum=${escapeHtml(state.health.bundle_checksum)}</p>
    </div>`;
  if (isCurrentRequest(request)) state.requests.delete("about");
}

function wireEvents() {
  el("dataset-select").addEventListener("change", (event) => selectDataset(event.target.value));
  el("show-all-workloads").addEventListener("change", (event) => {
    if (!isDataInteractionAllowed()) return;
    state.showAllWorkloads = event.target.checked;
    state.workloadOffset = 0;
    loadWorkloads();
  });
  el("workload-search").addEventListener("input", (event) => {
    if (!isDataInteractionAllowed()) return;
    cancelQueuedSearch();
    const generation = state.appGeneration;
    const datasetId = state.datasetId;
    state.searchTimer = setTimeout(() => {
      state.searchTimer = null;
      if (!isDataInteractionAllowed() || generation !== state.appGeneration || datasetId !== state.datasetId) return;
      state.workloadSearch = event.target.value;
      state.workloadOffset = 0;
      loadWorkloads();
    }, 250);
  });
  el("workload-prev").addEventListener("click", () => {
    if (!isDataInteractionAllowed() || state.workloadLoading) return;
    state.workloadOffset = Math.max(0, state.workloadOffset - state.workloadLimit);
    loadWorkloads();
  });
  el("workload-next").addEventListener("click", () => {
    if (!isDataInteractionAllowed() || state.workloadLoading || state.workloadOffset + state.workloadLimit >= state.workloadTotal) return;
    state.workloadOffset = Math.min(
      state.workloadOffset + state.workloadLimit,
      lastPageOffset(state.workloadTotal, state.workloadLimit),
    );
    loadWorkloads();
  });
  el("workload-page-size").addEventListener("change", (event) => {
    if (!isDataInteractionAllowed()) return;
    state.workloadLimit = Math.min(200, Math.max(1, Number(event.target.value) || 20));
    state.workloadOffset = 0;
    loadWorkloads();
  });
  el("retry-startup").addEventListener("click", () => boot({ rewired: true }));
}

async function boot({ rewired = false } = {}) {
  if (!rewired) wireEvents();
  cancelQueuedSearch();
  invalidateDataRequests();
  const generation = ++state.appGeneration;
  state.selectionSequence += 1;
  state.initializationReady = false;
  state.apiUnavailable = false;
  setDataControlsEnabled(false);
  showGlobalError(null);
  setHidden(el("startup-banner"), false);
  el("startup-banner").textContent = "Loading and verifying the recommendation bundle…";
  el("health-summary").textContent = "Checking bundle…";
  setHidden(el("development-banner"), true);
  clearInvalidDataViews("Waiting for a healthy recommendation bundle…");

  try {
    const health = await fetchJson(`${API}/health`);
    state.health = health;
    renderHealth();
    if (health.status !== "ok") {
      setHidden(el("startup-banner"), true);
      setDataControlsEnabled(false);
      clearInvalidDataViews();
      showGlobalError("The recommendation bundle health check is not OK. Recommendations are disabled until health is restored.", true);
      return;
    }

    const [datasets, risks] = await Promise.all([
      fetchJson(`${API}/datasets`),
      fetchJson(`${API}/risk-levels`),
    ]);
    state.datasets = datasets.datasets;
    state.riskConfig = risks;
    state.datasetId = state.datasets[0]?.dataset_id || null;
    state.risk = risks.default_risk_level;
    if (!state.datasetId) throw new Error("The API returned no datasets.");
    setHidden(el("startup-banner"), true);
    await selectDataset(state.datasetId);
    if (generation !== state.appGeneration || state.apiUnavailable) return;
  } catch (error) {
    if (generation !== state.appGeneration) return;
    const message = apiErrorMessage(error);
    setHidden(el("startup-banner"), true);
    if (isApiUnavailable(error)) handleRuntimeApiFailure(message);
    else {
      setDataControlsEnabled(false);
      clearInvalidDataViews("The API is unavailable; no recommendation data is displayed.");
      if (message) showGlobalError(`${message} Use Retry after the service is available.`, true);
      el("health-summary").textContent = "API unavailable";
    }
  }
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    paddedDomain,
    basisMessage,
    shortWorkloadName,
    rawValueWithUnit,
    rawPct,
    lastPageOffset,
    state,
    beginRequest,
    isCurrentRequest,
    invalidateRequest,
    isApiUnavailable,
    isCurrentAboutRequest,
    isDataInteractionAllowed,
    isWorkloadFromCurrentDataset: (originDatasetId) => originDatasetId === state.datasetId,
  };
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", boot);
}
