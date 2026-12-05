# Chapter 8 Source Map: Operations, Reproducibility, and Future Deployment

**Purpose:** for each Chapter 8 section, the sources describing how TraceAdvisor is run, reproduced and used. Chapter 8 is about **operating the system**: running the pipelines, reproducing results, the repository layout, and the developer-facing API and frontend. Design reasons for the artifact layer are in Chapter 4 §4.4 and implementation in Chapter 5 §5.6; refer to them.

**Scope rules**
- The REST API and web frontend are implemented by Tasks 15 and 16. Section 8.3 describes the verified bundle, read-only `/api/v1` service, static HTML/CSS/JavaScript frontend, native SVG charts, and the final verified-bundle screenshots.
- Alibaba Task 7 is merged and run (30 Oct 2026); the ML and final-test steps are described from the merged scripts.
- Style: formal prose; commands may be shown in short code blocks; citations only for the two datasets.

---

## 8.1 Offline Artifact Workflow

**What the section says:** the end-to-end run order for each dataset, what each stage reads and writes, and how a run is published.

| Kind | Source |
|---|---|
| Google run order | `pipelines/google_subset/01`–`06`; `reports/results/google_subset/googlepipeline_finalrun.md` §8 (run 01–05 with the `traceadvisor-lock` kernel; Notebook 06 freeze with `FREEZE_STATUS = "final"`, then `RUN_FINAL_TEST = True` at the same commit) |
| Alibaba run order | `scripts/build_alibaba_gpu_2020_canonical.py` (or `--verify` on the shared copy), `scripts/build_alibaba_gpu_2020_targets.py`, `scripts/run_alibaba_gpu_2020_baselines.py`, `scripts/run_alibaba_gpu_2020_ml.py`, then (after the team freezes the PR1 outputs, at the same commit) `scripts/run_alibaba_gpu_2020_final_test.py`; all from a clean checkout (`reports/results/alibaba_gpu_2020/alibaba_gpu_2020_results_and_analysis.md` §0) |
| Options and refusals | `--force`, `--allow-dirty`, `--out-dir`, `--keep-failed-output`, `--verify`, `--defect-rerun-reason`; refusal on a dirty tree or an existing output; final test refuses a lock built at another commit and a second run (run log); ML script refuses to replace a tested lock (Chapter 5 §5.6) |
| Shared data handoff | Task 3 build `c2ae87f` shared on Drive and checked with `--verify` (system guide §2.3) |
| Run times | 30 Oct 2026 run: targets 56 s, baselines 110 s, ML 2 min 53 s, final test 7 s (`alibaba_gpu_2020_results_and_analysis.md` §0); peak memory for targets and baselines about 5 GB and 1.9 GB (`alibaba_gpu_2020_results_tasks1_6.md` §7) |
| Design reference | Chapter 4 §4.4, Figure 4.4 |

## 8.2 Reproducibility and Repository Layout

**What the section says:** how a reader reproduces the reported numbers, and where everything lives.

| Kind | Source |
|---|---|
| Locked environment | `requirements-lock.txt` header (Python 3.12; `python3.12 -m venv ~/venvs/traceadvisor-lock`; `pip install -r requirements-lock.txt`; register the `traceadvisor-lock` kernel); `requirements.txt` keeps minimum versions; Table 3.1 |
| Data setup | System guide §2.2 (Google Kaggle sample at `subset/borg_traces_data.csv`), §2.3 (Alibaba official tables, checksums in `config/alibaba_gpu_2020_sources.json`) |
| Repository layout | System guide §3; README "Project Structure": `src/` (canonical, adapters, sources, features, baselines, models, policies, evaluation), `pipelines/google_subset/`, `scripts/`, `config/`, `tests/`, `data/` (local only), `reports/results/` (final results), `reports/eval/` (earlier baseline experiments), `docs/` |
| What is versioned | Code, docs, config and final results in Git; raw and processed data local (Chapter 4 §4.4) |
| Provenance records | Google `task10_final_test/decision_manifest.json` and `final_test_run_metadata.json` (the 29 Oct copies one folder up are superseded); Alibaba `metadata.json`, `count_report.md`, `SHA256SUMS`, Alibaba `ml/decision_manifest.json`, `ml/final_test_runs.jsonl`, `final_test/run_record.json` (copies in `reports/results/alibaba_gpu_2020/`) |
| Reproduction limits | Each final test can be run once per manifest. Google: the corrected final test was frozen and run from a clean checkout of `450b5b6` (`reports/results/google_subset/task10_final_test/README.md`); the superseded 29 Oct run used `e59349e` (`googlepipeline_finalrun.md` §8). Alibaba: run PR1 and the final test at one clean commit (the published run used `ea6aa08`; the first execution used `fe38ea0`, Chapter 6 §6.2); a new PR1 lock gives a new manifest. Published run versions: `ml/decision_manifest.json` `library_versions` (Python 3.11.15, pandas 3.0.2, scikit-learn 1.8.0, XGBoost 3.2.0) |
| Tests | `pytest` in the locked environment (Chapter 6) |
| Earlier experiments | Azure Resource Central, Splitwise, ModServe notebooks and `reports/eval/` (system guide §11): kept for context, not part of the evaluated system |

## 8.3 Developer-Facing API and Web Frontend 

**What the section says:** the implemented read-only FastAPI service over the verified UI bundle and the static web frontend served by the same process, including the risk-based recommendation view and policy comparison shown in Figures 8.1 and 8.2.

| Kind | Source |
|---|---|
| Backend/API | `src/service/api.py`, `src/service/bundle.py`, `src/service/schemas.py`; Task 15 PR #131 |
| API contract | `docs/design/recommendation_api_openapi.json`; `/api/v1` |
| Verified UI bundle | `reports/results/ui/manifest.json`, `risk_levels.json`, `rules.json`, per-dataset bundle files, `SHA256SUMS` |
| Frontend | `web/index.html`, `web/styles.css`, `web/app.js`; static HTML/CSS/JavaScript served by FastAPI |
| Risk mapping | `config/ui_risk_levels.json`: Restrictive → Hybrid, Balanced → P95, Efficient → P90 |
| Frontend behavior | Task 16 tests in `tests/test_web_ui.py`; fixture bundle in `tests/fixtures/ui_bundle/` |
| Final screenshots | `chapter_8_operations_and_reproducibility/figures/fig_8_1.png` and `fig_8_2.png`, captured only from `bundle_status: verified`; captions identify the dataset, selected risk level, Request baseline and Google evaluation caveat. Retaken on 5 Dec 2026 from the re-exported bundle (`b949c3f2…`, corrected Google final test): headless Chrome at a 1360-px viewport, the same Google workload with Restrictive selected (Figure 8.1, device scale 2) and the policy-comparison section (Figure 8.2, scale 1); `diagrams/compose_fig_8_2.py` builds `fig_8_2_compact.png` with crop boundaries at 967 and 1,781 px |
| Local run | `uvicorn --factory src.service.api:create_app`, then `http://127.0.0.1:8000/` |


---

## Check against the code

| # | Item | Finding | Effect on Chapter 8 |
|---|---|---|---|
| 1 | 8.3 status | Task 15 API and Task 16 frontend are implemented and verified locally | Written as implemented; Figures 8.1 and 8.2 use verified-bundle screenshots |
| 2 | Lock file | `requirements-lock.txt` committed in `02184f2`; header gives the install commands | Quote the commands |
| 3 | Alibaba scripts | All five scripts on `main` (ML in PR #98, final test in PR #102) | Describe the full run order |
| 4 | `reports/` layout | `reports/results/` (final) and `reports/eval/` (earlier experiments); kept as is | Describe both |
| 5 | Peak memory | The 5 GB / 1.9 GB figures are not in the results files | Left out of 8.1 |
