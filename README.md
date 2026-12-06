# TraceAdvisor: Pre-Execution Resource Recommendations for Recurring Cluster Workloads

**CMPE 295B** - Updated October 14, 2026  
**Current Status**: 295B completion work in progress. The 295B scope and Definition of Done are in [docs/planning/295b_scope_and_done.md](docs/planning/295b_scope_and_done.md); live task status is on the [project board](https://github.com/users/sonalilonkar1/projects/2).

> **295B vs 295A:** The [295B scope document](docs/planning/295b_scope_and_done.md) defines what is mandatory now, and the [project board](https://github.com/users/sonalilonkar1/projects/2) tracks live status. Sections and items marked **(295A, historical)** describe Semester A work and are kept for background only; the 295A Workbook is not a requirement list.

## Project Summary

TraceAdvisor is a trace-driven advisory system that generates pre-execution CPU and memory recommendations for recurring cluster workloads. Using offline analysis of production traces, it identifies recurring jobs, computes risk-aware percentile-based resource envelopes (P90/P95/P99), and provides safe-minimum allocation guidance at job submission time—before resources enter the scheduler. The system operates as a non-intrusive advisory layer requiring no scheduler modification.

**Key Innovation**: Shifts inefficiency correction upstream from runtime scheduling to pre-execution submission time, reducing over-provisioning at the source rather than compensating for it at runtime.

---

## Quick Links

- **Project Board**: https://github.com/users/sonalilonkar1/projects/2
- **295B Scope & Definition of Done**: [docs/planning/295b_scope_and_done.md](docs/planning/295b_scope_and_done.md)
- **Current Google Pipeline**: [pipelines/google_subset/](pipelines/google_subset/)
- **Meeting Logs**: [docs/meetings/](docs/meetings/)
- **References**: [docs/references/References.md](docs/references/References.md)
- **Planning & Assumptions**: [docs/planning/assumptions.md](docs/planning/assumptions.md)

---

## Why TraceAdvisor?

Cloud and AI workloads are consistently over-provisioned because users must choose resources before execution under asymmetric risk. Existing systems optimize scheduling and capacity after submission, but do not help users make better decisions at submission time. TraceAdvisor fills this gap by turning historical execution traces into actionable, risk-aware pre-execution recommendations without modifying schedulers.

---

## What's Novel Here

- **Pre-execution, user-facing** resource recommendations (not scheduler-side optimization at runtime)
- **Percentile-based (P90/P95/P99) peak modeling** for safety against rare tail events, not mean utilization
- **Decision-quality evaluation** (violation rate, under-provisioning, slack reduction) vs. prediction error
- **Time-aware chronological trace replay** preventing information leakage and mirroring real submission order
- **Workload-aware decomposition** inspired by modality-aware and phase-split serving (Splitwise/ModServe)
- **Explicit confidence tiers** reflecting workload stability and history availability
- **Lightweight operation** alongside existing schedulers without requiring deep integration

---

## System Architecture (295A, historical)

This diagram is the 295A design; detailed diagrams are in Chapters 5 and 7 of the 295A Workbook. The current Google pipeline uses full-workload occurrences as its unit; see the [295B scope document](docs/planning/295b_scope_and_done.md).

**High-Level Pipeline**:

```
Raw Traces → Trace Processing → Job-Level Aggregation → Recurring Workload Grouping 
            ↓
Feature Engineering (Historical peaks, slack, variability)
            ↓
Model Training (Quantile estimation, percentile baselines, ML baselines)
            ↓
Risk-Aware Recommendation Engine (Select percentile level, apply safety margins)
            ↓
Time-Aware Offline Replay Evaluation (Chronological simulation)
            ↓
Artifact Repository & Dashboard (Visualization & decision support)
```

**Key Design Principles**:
- **Offline-First**: All processing and recommendation generation happens before deployment
- **Time-Aware**: Strictly chronological execution prevents data leakage and mimics real-world conditions
- **Recurrence-Focused**: Targets jobs that execute multiple times, where historical patterns are stable
- **Non-Intrusive**: Operates as advisory layer; doesn't require scheduler modification

---

## Baseline Strategies (295A, historical)

The 295B core policy comparison is Request, Mean, P90, P95, P99, ML-only, and Hybrid; see the [295B scope document](docs/planning/295b_scope_and_done.md). The 295A plan below compared against four comparison baselines and three state-of-the-art reference systems:

**Comparison Baselines** (Core TraceAdvisor variants):
1. **Baseline 0 (As-is Requests)**: Original user-submitted resource requests (status quo)
2. **Baseline 1 (Empirical Percentile)**: High-percentile (P90/P95/P99) of historical peaks + safety margin
3. **Baseline 2 (Heuristic Job-Class Multipliers)**: Rule-based workload classification with fixed multipliers
4. **Baseline 3 (ML Point Prediction)**: Regression model + global safety margin (linear/tree-based)

**State-of-the-Art References** (From literature):
- **Resource Central** (Azure VM workloads, 2017): P95-based CPU prediction
- **Splitwise** (LLM inference, 2023): Phase-split token demand modeling
- **ModServe** (Multimodal inference, 2025): Stage-aware (image/text) provisioning

See [docs/baseline_experiments/](docs/baseline_experiments/) for reproducible implementations of all baselines.

---

## Project Structure

### 📊 Data

The current Google pipeline reads the raw Kaggle subset from `subset/borg_traces_data.csv` (see [docs/data/subsetSetup.md](docs/data/subsetSetup.md)) and writes its artifacts to `data/processed/google_subset_v1/`. Raw and processed data files are not committed (see `.gitignore`).

Earlier planned layout (295A, historical):

- **[data/](data/)** - Local dataset storage
  - **raw/** - Raw trace files from various sources
    - `tiny/` - Tiny subset for quick testing
    - `week/` - Week-scale subset for experiments
  - **processed/** - Cleaned and processed data
    - `tiny/` - Processed tiny subset
    - `week/` - Processed week-scale data

**Data Documentation**:
- [docs/data/data-plan.md](docs/data/data-plan.md) - Data collection and preparation strategy
- [docs/data/data_adapter_initial_spec.md](docs/data/data_adapter_initial_spec.md) - Data adapter specifications
- [docs/data/google_clusterdata_2019_analysis.md](docs/data/google_clusterdata_2019_analysis.md) - ClusterData 2019 analysis
- [docs/data/subsetSetup.md](docs/data/subsetSetup.md) - Setup instructions for data subsets

---

### 📔 Notebooks

#### Google Subset Pipeline (current 295B pipeline)
- [pipelines/google_subset/00_dataQualityReview.ipynb](pipelines/google_subset/00_dataQualityReview.ipynb) - Raw data quality review
- [pipelines/google_subset/01_dataIngestion.ipynb](pipelines/google_subset/01_dataIngestion.ipynb) - Ingestion and canonical observations
- [pipelines/google_subset/02_reconstructExecutions.ipynb](pipelines/google_subset/02_reconstructExecutions.ipynb) - Execution reconstruction
- [pipelines/google_subset/03_buildProfilesAndMetrics.ipynb](pipelines/google_subset/03_buildProfilesAndMetrics.ipynb) - Occurrence-level point-in-time historical profiles
- [pipelines/google_subset/04_splitAndBaselines.ipynb](pipelines/google_subset/04_splitAndBaselines.ipynb) - Chronological splits, next-occurrence targets, and baselines
- [pipelines/google_subset/05_evaluateRecommendations.ipynb](pipelines/google_subset/05_evaluateRecommendations.ipynb) - ML stage. **Snapshot (2026-10-14):** an empty placeholder on `main`; the implementation is in PR #61

The notebooks below are **(295A, historical)**; their results predate the 295B occurrence-level refactor.

#### Google Cluster Data 2019 (ClusterData)
- [notebooks/GoogleCluster2019/Experiments_1DayData.ipynb](notebooks/GoogleCluster2019/Experiments_1DayData.ipynb) - 1-day experiment evaluation
- [notebooks/GoogleCluster2019/Experiments_1WeekData.ipynb](notebooks/GoogleCluster2019/Experiments_1WeekData.ipynb) - 1-week experiment evaluation

#### Modserve Experiments
- [notebooks/modserve/01_modserve_trace_eda.ipynb](notebooks/modserve/01_modserve_trace_eda.ipynb) - Exploratory data analysis of modserve traces
- [notebooks/modserve/02_modserve_5min_windows_and_baselines.ipynb](notebooks/modserve/02_modserve_5min_windows_and_baselines.ipynb) - 5-minute window analysis and baseline computation
- [notebooks/modserve/03_modserve_replay_evaluation.ipynb](notebooks/modserve/03_modserve_replay_evaluation.ipynb) - Replay evaluation and performance metrics

#### Subset Analysis
- [notebooks/subset/](notebooks/subset/) - Earlier execution-level subset pipeline (`subset-01` to `subset-06`)

---

### 🧪 Experiments & Baselines (295A, historical)

**Baseline Documentation**:
- [docs/baseline_experiments/GoogleCluster2019/](docs/baseline_experiments/GoogleCluster2019/)
  - `experiments.md` - ClusterData 2019 baseline setup
  - `runbook.md` - Reproducible execution guide
- [docs/baseline_experiments/modserve/](docs/baseline_experiments/modserve/)
  - `modserve_experiment_pipeline.md` - Modserve baseline pipeline
- [docs/baseline_experiments/resource-central/](docs/baseline_experiments/resource-central/) - Resource-central baseline setup
- [docs/baseline_experiments/splitwise/](docs/baseline_experiments/splitwise/) - Splitwise baseline setup

**Implementation**:
- [src/baselines/](src/baselines/) - Baseline implementations (Alibaba GPU 2020 baselines; Google baselines are in Notebook 04)

---

### 📈 Evaluation

**Evaluation Documentation**:
- [docs/evaluation/evaluation_metrics_v0.md](docs/evaluation/evaluation_metrics_v0.md) - Evaluation metrics definition (295A, historical)
- [docs/evaluation/evaluation_output_format.md](docs/evaluation/evaluation_output_format.md) - Output format specifications (295A, historical)

**Evaluation Code**:
- [src/evaluation/](src/evaluation/) - Shared evaluator and metrics used by the current 295B pipeline
- The earlier 295A evaluator (`src/eval/evaluator_v0.py`) and its baseline (`src/baselines/baseline1_percentile_margin.py`) were removed; they remain in git history at commit `0b07fed`

**Evaluation Results (295A, historical)**: pre-refactor baseline results kept for background. Final 295B Google results will come only from the one-time final-test evaluation.

- **[reports/eval/GoogleCluster2019/](reports/eval/GoogleCluster2019/)** - ClusterData 2019 Evaluation
  - **Kaggle Subset** (1.3M rows): P95 achieves **29.2% any-resource violation** (vs 40.1% as-is), 1.01 utilization
  - **1-Day Slice** (745K executions): P95 reduces violations from **92.7% → 30.9%**, P99 to 25.7%
  - **1-Week Slice** (5.5M executions): P95 reduces violations from **94.6% → 22.9%**, P99 to 16.1%
  - Files: `per_execution_baseline*.csv` (per-job metrics), `summary_*.csv` (aggregate stats)
  
- **[reports/eval/modserve/](reports/eval/modserve/)** - Multimodal LLM Inference (Azure)
  - **Fixed Monolith**: 95.3% SLO-safe but 3.5× over-provisioned
  - **Fixed Decoupled (P95 stage-wise)**: 94.7% SLO-safe, slightly better efficiency
  - **Reactive Decoupled**: 5% over-provisioned but only 71.5% SLO-safe (too reactive)
  - **tables/** - Summary metrics: `daily_summary.csv`, `burst_day_summary.csv`, `test_baseline_summary.csv`
  - **figures/** - Visualizations; **logs/** - Experiment logs

- **[reports/eval/resource-central/](reports/eval/resource-central/)** - Azure VM CPU (2017)
  - Bucket analysis: P95 captures high-utilization VMs better than mean estimates
  - 87.1% overall accuracy in utilization range prediction
  
- **[reports/eval/splitwise/](reports/eval/splitwise/)** - LLM Token Demand
  - **Code Workload** (decode-heavy): P95 achieves 100% tail coverage at 11% utilization
  - **Conversation Workload** (balanced): Even median baseline achieves 100% coverage
  - Trade-off: 100% coverage requires 10-12× headroom over mean; 50% coverage sufficient at 1.5× mean

---

### 📚 Documentation

**Main Documentation Folder**: [docs/](docs/)

- **[docs/abstract/](docs/abstract/)** - Project summary and abstract
- **[docs/baseline_experiments/](docs/baseline_experiments/)** - Baseline experiment specifications and runbooks
- **[docs/data/](docs/data/)** - Data specifications and setup guides
  - Data plan, adapter specs, source analysis, subset instructions
- **[docs/evaluation/](docs/evaluation/)** - Evaluation methodology and output formats
- **[docs/meetings/](docs/meetings/)** - Team and advisor meeting notes with decisions and updates
- **[docs/planning/](docs/planning/)** - Project planning documents and assumptions
- **[docs/references/](docs/references/)** - References, citations, and related work

---

### 💻 Source Code

- [pipelines/google_subset/](pipelines/google_subset/) - Current Google pipeline notebooks
- [src/evaluation/](src/evaluation/) - Shared evaluator and metrics
- [src/features/](src/features/) - Chronological split utility, feature configuration, and ML preparation helpers
- [src/service/](src/service/) - Recommendation bundle export, bundle loader and read-only API (Task 15)
- [tests/](tests/) - Unit tests (`pytest`)
- [scripts/](scripts/) - Data processing and utility scripts
  - `verify_data_setup.py` - Data validation utilities (295A, historical; it checks an older data path)
- [src/baselines/](src/baselines/) - Baseline recommender implementations (295A, historical)
- [src/eval/](src/eval/) - v0 evaluation framework (295A, historical)

---

## Team & Advisor

**Advisor**: Dan Harkey (295B; previously Dr. Gheorghi Guzun)  
**Last Updated**: October 14, 2026

**Team Structure** (Semester A assignments, historical; current 295B work is tracked on the [project board](https://github.com/users/sonalilonkar1/projects/2)):

| Team Member | Primary Role | Semester A Deliverables |
|---|---|---|
| **Meghana Koti** (M1) | Data & Trace Pipeline | Data access, canonical jobmetrics, percentile baseline logic, Google/Azure dataset preparation, Splitwise baseline experiments |
| **Sofia Silva** (M2) | Recurrence, Baselines & Workload Characterization | Recurring-job grouping, confidence-tier rules, workload profiling, Resource Central baseline experiments |
| **Sonali Lonkar** (M3) | Modeling, Calibration & Evaluation | Evaluation protocol, BigQuery datasets (1-day/1-week slices), reproducibility setup, ModServe baseline experiments |
| **Shivani Jariwala** (M4) | Product Integration & Decision-Support Interface | CLI/UI workflow, presentation layer, demo packaging, user-facing integration |

---

## Task 12 cross-dataset reporting

The current reporting entry point is
[Task 12 PR 2](reports/results/cross_dataset_final/report.md), with
[limitations](reports/results/cross_dataset_final/limitations.md),
[conclusions](reports/results/cross_dataset_final/conclusions.md), and the
[artifact manifest](reports/results/cross_dataset_final/artifact_manifest.json).
The bundle validates published bytes and metadata; it does not reproduce model
inference or historical execution. **Google, Azure and Alibaba 2018 reporting
outcomes remain decision_pending; project completion is not claimed.**

Follow the [reporting runbook](docs/data/cross_dataset_reporting_runbook.md) for
generation, integrity validation and deterministic reproduction. Historical
[PR 1 outputs](reports/results/cross_dataset_pr1/report.md) are preserved unchanged.

## Implementation Status

### 295B (current)
The 295B scope and Definition of Done are in [docs/planning/295b_scope_and_done.md](docs/planning/295b_scope_and_done.md); live task status is on the [project board](https://github.com/users/sonalilonkar1/projects/2). Report status: Chapter 1 and the Table of Contents are submitted; Chapters 2–9 remain.

### Semester A (295A, historical)

#### ✅ Completed
- **Environment & Repository**: Python setup, notebook infrastructure, reproducibility documentation
- **Data Pipeline**: Trace normalization, execution-level aggregation, time-aware dataset construction
- **Google ClusterData 2019 Prototype**: Full pipeline including Kaggle subset, 1-day, and 1-week experiments
- **Baseline Implementation**:
  - **Comparison Baselines**: As-is (Request), Mean, P90, P95, P99 percentile-based
  - **Azure Reference Baselines**: Resource Central (VM CPU), Splitwise (LLM tokens), ModServe (multimodal)
- **Evaluation Framework**: Chronological trace replay, violation metrics, utilization analysis
- **Results from Baselines**:
  - **Google Cluster**: P95 reduces violations from 40.1% (as-is) to 29.2%, with manageable overhead
  - **Splitwise**: Fixed P95 achieves 100% tail coverage at 11-12% utilization (decode-heavy workloads)
  - **ModServe**: Fixed Monolith 95%+ SLO-safe but wasteful; Reactive Decoupled efficient but under-provisioned (71.5% SLO-safe)

The Semester A "In Progress" and "Next Milestones" lists have been replaced by the 295B scope document. GPU recommendation support is not required for 295B. Splitwise and ModServe are P2 or scope-pending in the revised 295B plan until the team or advisor confirms them; see the [295B scope document](docs/planning/295b_scope_and_done.md).

---

## Project Scope

- **Pre-execution resource planning** (recommendations before job submission)
- **Recurring batch and machine learning jobs** (where historical runs exist)
- **Trace-driven learning** from production cluster workload traces
- **Job-level peak usage modeling** (tail/peak-oriented, P90/P95/P99—not only averages)
- **Multi-resource recommendations** (CPU and memory; GPU support is not required for 295B)
- **Offline evaluation** via time-aware trace replay preventing data leakage
- **Lightweight adoption** alongside existing schedulers (no scheduler modification required)

---

## Data Sources

In the revised 295B plan, the active external datasets are Alibaba and Azure VM, and Splitwise and ModServe are P2 or scope-pending; see the [295B scope document](docs/planning/295b_scope_and_done.md). The grouping below is from Semester A (295A, historical).

**Primary Dataset**:
- **Google Cluster Workload Traces (ClusterData 2019 / Borg traces)**  
  https://github.com/google/cluster-data

**Azure Production & Evaluation Datasets**:
- **Resource Central (2017)** - Azure VM container orchestration workload telemetry. Historical CPU utilization baseline.  
  https://github.com/Azure/AzurePublicDataset
- **ModServe (2025)** - Azure multimodal LLM inference service traces (image + text processing with separate resource patterns)
- **Splitwise (2023)** - Azure LLM token-based inference traces (prompt-heavy and decode-heavy phases)

**Additional Reference Datasets**:
- **Alibaba Cluster Trace (2018)** - Alternative production cluster reference  
  https://github.com/alibaba/clusterdata

All datasets are publicly available. See [docs/data/data-plan.md](docs/data/data-plan.md) for detailed descriptions and acquisition instructions.

### Setup Instructions

The full dataset is not included in this repository due to its large size. See [docs/data/subsetSetup.md](docs/data/subsetSetup.md) for subset setup instructions and [scripts/verify_data_setup.py](scripts/verify_data_setup.py) for data validation (295A, historical; it checks an older data path).

---

## Getting Started

### 📖 Documentation & Planning
1. **295B Scope & Definition of Done**: [docs/planning/295b_scope_and_done.md](docs/planning/295b_scope_and_done.md) - what is mandatory now
2. **Project Workbook (295A, historical)**: background technical documentation; not a 295B requirement list
3. **Assumptions & Planning**: [docs/planning/assumptions.md](docs/planning/assumptions.md)
4. **Meeting Notes**: [docs/meetings/](docs/meetings/) - decisions, updates, weekly progress
5. **References**: [docs/references/References.md](docs/references/References.md) - full bibliography and related work

### 🚀 Running the Current Google Pipeline
1. **Install dependencies**: `pip install -r requirements.txt`
2. **Data setup**: place the Kaggle subset at `subset/borg_traces_data.csv` (see [docs/data/subsetSetup.md](docs/data/subsetSetup.md))
3. **Run the notebooks in order**: [pipelines/google_subset/](pipelines/google_subset/) `00` → `04` (**Snapshot (2026-10-14):** `05` is an empty placeholder on `main`; see PR #61). Artifacts are written to `data/processed/google_subset_v1/`.
4. **Run tests**: `pip install pytest`, then `pytest` (configured by `pytest.ini`)

### 🚀 Recommendation Export and API (Task 15)
The export turns the agreed final-test outputs into a checksummed bundle, and a read-only API serves it at `/api/v1` for the recommendation UI (Task 16). Use the locked environment (`~/venvs/traceadvisor-lock`, see `requirements-lock.txt`).

1. **Inputs**: Google needs `data/processed/google_subset_v1/` from the Google pipeline. Alibaba needs the four `data/processed/alibaba_gpu_v2020_{targets,baselines,ml,final_test}/` folders of the agreed run `4fdc7e96…` (shared through issue #130 on the team Drive in `CMPE 295A_B/alibaba_gpu_v2020_run_4fdc7e96/`; download the four folders unchanged into `data/processed/`). The export checks every input against the checksums committed on `main` (Alibaba `verification/artifact_manifest.json` and `final_test/run_record.json`, Google `decision_manifest.json`).
2. **Verified bundle** (clean Git checkout, all inputs match): `python scripts/export_ui_artifacts.py --force`, written to `reports/results/ui/`. `--force` replaces the committed bundle; without it the export refuses because the folder already exists.
3. **Development bundle** (local inputs that differ from `main`, such as older copies): `python scripts/export_ui_artifacts.py --allow-unverified-source`, written to `data/processed/ui_dev/` (git-ignored). It lists every mismatch, cannot be written inside `reports/`, and **must not be committed or used for screenshots or report figures**. Other flags: `--out-dir`, `--force` (replace an existing bundle), `--allow-dirty` (local review only).
4. **Start the API**: `uvicorn --factory src.service.api:create_app` serves the committed verified bundle in `reports/results/ui/` at `http://127.0.0.1:8000/api/v1`; set `TRACEADVISOR_UI_BUNDLE=data/processed/ui_dev` to serve a development bundle instead. It refuses to start if any bundle file fails its checksum. `GET /api/v1/health` shows the bundle status; interactive docs are at `/docs`. To try it without pipeline data, point the variable at `tests/fixtures/ui_bundle`.
5. **Tests**: `pytest tests/test_ui_contract.py tests/test_ui_risk_levels.py tests/test_ui_export.py tests/test_ui_fixture_bundle.py tests/test_api.py` (no pipeline data needed).
6. **After changing the export or the API**: rebuild the fixture with `python tests/fixtures/make_ui_bundle.py` and the API contract with `python scripts/export_openapi.py` ([docs/design/recommendation_api_openapi.json](docs/design/recommendation_api_openapi.json)); the tests fail while either is stale.

Risk levels are set in [config/ui_risk_levels.json](config/ui_risk_levels.json): Restrictive → Hybrid (default), Balanced → P95, Efficient → P90. Design: [docs/design/recommendation_service_design_plan.md](docs/design/recommendation_service_design_plan.md).

### 🖥️ Recommendation Web UI (Task 16)
Task 16 PR 1 adds a static HTML/CSS/JavaScript frontend served by the same FastAPI process. It reads only the Task 15 `/api/v1` endpoints; recommendations, policy metrics, units, rules and provenance are never hard-coded in frontend code. History and policy-comparison charts are native SVG with accessible data tables, so no Node build step, CDN, or external chart runtime is required.

- **Verified bundle:** `uvicorn --factory src.service.api:create_app`, then open `http://127.0.0.1:8000/`.
- **Fixture bundle:** `TRACEADVISOR_UI_BUNDLE=tests/fixtures/ui_bundle uvicorn --factory src.service.api:create_app`, then open the same URL. The fixture intentionally reports a development bundle, so the UI shows the development-data warning.
- **UI tests:** `python -m pytest -q tests/test_web_ui.py tests/test_api.py`.
- **Full regression:** `python -m pytest -q`.

The UI defaults to workloads whose latest recommendation uses history. “Show all workloads” includes fallback workloads. Alibaba memory is shown before CPU, Alibaba CPU uses the API label “Average usage, not peak,” and missing values are displayed as “not available” rather than zero.

For final report screenshots and the project demo, start the service without `TRACEADVISOR_UI_BUNDLE` so it loads `reports/results/ui/`, confirm the header reports `Bundle: verified`, and keep the entire walkthrough on that one server. The demo walkthrough uses exact verified workload IDs and is documented in [docs/demo/task16_demo_script.md](docs/demo/task16_demo_script.md).

### 🚀 Running Experiments (295A, historical)
1. **Data Setup**: Follow [docs/data/subsetSetup.md](docs/data/subsetSetup.md)
2. **Verify Installation**: `python scripts/verify_data_setup.py`
3. **Google Cluster Experiments**:
   - [notebooks/GoogleCluster2019/Experiments_1DayData.ipynb](notebooks/GoogleCluster2019/Experiments_1DayData.ipynb) - 1-day baseline evaluation
   - [notebooks/GoogleCluster2019/Experiments_1WeekData.ipynb](notebooks/GoogleCluster2019/Experiments_1WeekData.ipynb) - 1-week baseline evaluation
4. **Azure Baseline Experiments**:
   - Modserve: [notebooks/modserve/](notebooks/modserve/) - EDA, baselines, replay evaluation
   - Splitwise & Resource Central: Check [docs/baseline_experiments/](docs/baseline_experiments/)
5. **Review Results**: [reports/eval/](reports/eval/) contains the 295A baseline evaluation outputs

### 💡 Understanding Baselines (295A, historical)
See [docs/baseline_experiments/GoogleCluster2019/runbook.md](docs/baseline_experiments/GoogleCluster2019/runbook.md) for step-by-step baseline reproduction and **Chapter 3 (Baseline Approaches)** of the Project Workbook for detailed baseline rationale and design decisions.

---

## Research Foundation

TraceAdvisor synthesizes three consistent research findings into a unified advisory system:

1. **Over-provisioning is Measurable at Scale**: Google Cluster traces show ~50% average utilization; Azure studies confirm underutilization across platforms
2. **Historical Traces Are Predictive**: Production workloads exhibit stable, repeating patterns; Accordia reports 80%+ of batch workloads are recurring  
3. **Percentile-Based Reasoning is Safe**: P95/P99 peaks reliably bound tail events; percentile-guided downsizing (Azure studies) reduces cost without compromising safety

**Gap Addressed**: Existing systems (Resource Central, Splitwise, ModServe) operate at runtime or require online optimization. TraceAdvisor fills the gap with a **lightweight, offline, user-facing** advisory system producing **safe-minimum pre-execution recommendations** for recurring jobs.

For full literature review, see [docs/references/References.md](docs/references/References.md) and **Chapter 1 (Literature Search & State of the Art)** in the Project Workbook (295A; Chapter 1 of the final report is already submitted).

---

## Key References

- Chowdhury et al., "A Deep Dive into the Google Cluster Workload Traces…," arXiv 2023
- Jeon et al., "Analysis of Large-Scale Multi-Tenant GPU Clusters for DNN Training Workloads," USENIX ATC 2019
- Sandholm et al., "QoS-Based Pricing and Scheduling of Batch Jobs in OpenStack Clouds," arXiv 2015
- Scheinert et al., "On the Potential of Execution Traces for Batch Processing Workload Optimization…," arXiv 2021
- Wilkes et al., Google ClusterData2019 dataset repository

---

## License

MIT License (see [LICENSE])
