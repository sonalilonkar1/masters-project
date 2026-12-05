# Task 10 (#115), Decision D-3: Google Final Test on Split-Isolated Targets

**Question:** What are the Google final-test results when every input comes from the corrected, split-isolated Notebook 04 and 05 artifacts?

**Short answer:** The five baseline policies score exactly as in the 29 Oct 2026 final test, because their inputs did not change. Only ML and Hybrid change, because the locked models were refit on the Task 10 training data. On the 259 test occurrences, Hybrid has an any-resource violation rate of **11.58%** (earlier 12.36%) and ML **30.12%** (earlier 32.82%). P99, the baseline selected on validation, has **14.67%** (unchanged).

**Status:** final. Decision D-3 was approved on 2026-12-05. The decisions were frozen in `decision_manifest.json` (status `final`) before any test target was read, and the final test was run once. This is a new run. The 29 Oct 2026 run is kept unchanged one folder up as the earlier record, and its final-test ML and Hybrid rows are superseded by this run.

---

## 1. Run record

| Item | Value |
|---|---|
| Inputs | Corrected Notebook 04 and 05 artifacts in `data/processed/google_subset_v1/` (not tracked by Git), matching `../task10_correction/SHA256SUMS` (see section 4) |
| Code | Commit `450b5b6` (Notebook 06 text updated for Task 10; no code cell changed since the earlier run) |
| Freeze | `FREEZE_STATUS = "final"`; manifest written at 2026-12-05 20:27:27 UTC from a clean tree, with 13 hashed inputs |
| Final test | `RUN_FINAL_TEST = True`; run once at 2026-12-05 20:27:33 UTC at the same commit; all freeze checks passed |
| Environment | `~/venvs/traceadvisor-lock` from `requirements-lock.txt`, kernel `traceadvisor-lock`, Python 3.12.9 |

As in the earlier run, the two Notebook 06 parameters were set in memory when the notebook was run, and the notebook file was not changed.

Before the freeze, the earlier local Notebook 06 outputs (29 Oct run) were moved out of `data/processed/google_subset_v1/` into `data/processed/google_subset_v1_stale_n06_2026-10-29/`, because Notebook 06 refuses to overwrite a final manifest or final-test result.

## 2. Frozen decisions

From `decision_manifest.json` (SHA-256 `adecf928…05d62`). All decisions equal those of the earlier run:

| Decision | Value | Source |
|---|---|---|
| Baseline policy and `min_runs` | P99, `min_runs = 1` | Notebook 04, validation only (225 occurrences) |
| ML models | Random Forest for CPU and memory, same locked hyperparameters | Notebook 05 |
| Hybrid rule | `max(ML prediction, P95 baseline)` per resource; ML where P95 is unavailable | Fixed in advance, not tuned |

## 3. Final-test results

Source: `tables/final_test_policy_comparison.csv`. 259 test occurrences with both targets (of 731). Violation rates in percent; waste in Google's normalized units, averaged per occurrence.

| Policy | Valid rows | CPU violation | Memory violation | Any-resource violation | CPU waste | Memory waste |
|---|---|---|---|---|---|---|
| Request | 257 | 50.58 | 34.24 | 54.47 | 0.50 | 0.18 |
| Mean | 259 | 28.57 | 33.59 | 38.22 | 1.23 | 0.24 |
| P90 | 259 | 18.15 | 16.60 | 22.78 | 3.85 | 0.74 |
| P95 | 259 | 13.13 | 13.13 | 17.37 | 7.62 | 1.54 |
| P99 | 259 | 9.27 | 11.97 | 14.67 | 17.48 | 2.99 |
| ML | 259 | 27.03 | 18.15 | 30.12 | 0.45 | 0.14 |
| Hybrid | 259 | 10.42 | 6.95 | **11.58** | 7.64 | 1.55 |

Compared with the earlier final test (`../tables/final_test_policy_comparison.csv`):

- Request, Mean, P90, P95 and P99: every metric is identical (difference 0). Their inputs are unchanged: the same test targets, the same baseline recommendations and the same selected `min_runs`. This is the expected result and confirms that the rerun scores the same population in the same way.
- ML: any-resource violation 32.82% → 30.12%, CPU 30.12% → 27.03%, memory 18.92% → 18.15%.
- Hybrid: any-resource violation 12.36% → 11.58%, CPU 10.81% → 10.42%, memory 7.72% → 6.95%. CPU and memory waste are almost unchanged (7.64 and 1.55).

With 259 occurrences, one occurrence moves a rate by about 0.39 percentage points. The Hybrid change is two occurrences, and the ML change is seven.

Validation results (`tables/validation_policy_comparison.csv`, 225 occurrences) reproduce the corrected Notebook 04 baselines exactly; Hybrid has 17.78% any-resource violation and P99 18.30%. The validation sensitivity table now equals the main validation table, because no validation target lies in the test period. The `result_status` column of the validation table is fixed at `preliminary` in the Notebook 06 code, as in the earlier run.

## 4. Checksums and reproduction

`SHA256SUMS` lists the Notebook 06 outputs in `data/processed/google_subset_v1/`. Copies of the small files are in this folder: `decision_manifest.json`, `final_test_run_metadata.json` and `tables/`.

The Notebook 04 and 05 inputs were regenerated in the same environment and match `../task10_correction/SHA256SUMS`, except the two files that README describes: `ml_metadata.json` records Python 3.12.9 instead of 3.12.15, and one non-selected XGBoost memory metric in `ml_validation_model_comparison.csv` differs by about 1e-12. The locked models and both prediction files match byte for byte. The decision manifest hashes the files actually used.

To reproduce elsewhere: run Notebooks 01 to 05 with the `traceadvisor-lock` kernel, then, from a clean checkout of `450b5b6`, run Notebook 06 once with `FREEZE_STATUS = "final"` and once with `RUN_FINAL_TEST = True`.
