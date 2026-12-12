# TraceAdvisor: Pre-Execution Resource Recommendations for Recurring Cluster Workloads

TraceAdvisor is a trace-driven advisory system that recommends CPU and memory resources for recurring cluster workloads before they are submitted to a scheduler. It uses historical workload behavior, percentile baselines, and machine-learning predictions to balance under-provisioning against over-provisioning.

TraceAdvisor is an advisory layer. It does not replace or modify the cluster scheduler and does not execute production workloads.

## What the project does

The system follows this flow:

```text
Historical traces
    -> dataset-specific adapters
    -> canonical workload records
    -> recurring-workload profiles
    -> chronological train/validation/test splits
    -> baseline and ML recommendations
    -> risk-aware policy selection
    -> offline evaluation
    -> verified artifacts
    -> read-only FastAPI API and web UI
```

The evaluated policies include Request, Mean, P90, P95, P99, ML-only, and Hybrid. The project-created **Hybrid** policy uses a conservative combination of the ML prediction and the P95 baseline:

```text
Hybrid recommendation = max(ML prediction, P95 baseline)
```

The UI risk mapping is defined in [config/ui_risk_levels.json](config/ui_risk_levels.json):

| Risk level | Selected policy |
|---|---|
| Restrictive | Hybrid |
| Balanced | P95 |
| Efficient | P90 |

## Repository contents

```text
config/         Dataset capabilities, risk mappings, and reporting configuration
data/           Local raw and processed data locations; large inputs are not committed
docs/           Design, data, evaluation, demo, and project-report documentation
examples/       Small canonical-record examples
notebooks/      Historical exploratory and baseline experiments
pipelines/      Google subset notebook pipeline
reports/        Published evaluation and UI artifacts
scripts/        Data preparation, evaluation, export, verification, and reporting scripts
src/adapters/   Dataset-specific input adapters
src/canonical/  Canonical record schemas and normalization
src/features/   Feature construction and chronological split utilities
src/models/     ML preparation and model code
src/policies/   Recommendation policy logic
src/evaluation/ Evaluation metrics and evaluators
src/service/    Read-only API, bundle loader, schemas, and export logic
tests/          Python, API, contract, and JavaScript regression tests
web/            Static HTML, CSS, and JavaScript recommendation interface
```

## Requirements

- Python 3.11 recommended
- Git
- A modern browser
- Node.js only for the standalone JavaScript regression check; no Node build step is required for the UI

The dependencies are listed in [requirements.txt](requirements.txt). The file includes `xgboost`, which is required by the Alibaba ML pipeline and its six ML-related test modules.

## Option 1: Reproduce the verified demo quickly

This is the recommended path for reviewers, instructors, and project demonstrations. It uses the verified recommendation bundle already committed under `reports/results/ui/`. It does not require downloading the large raw traces or retraining the models.

### 1. Clone the repository

```bash
git clone https://github.com/sonalilonkar1/masters-project.git
cd masters-project
```

To reproduce the exact submitted state, check out the required release tag or commit supplied by the team. Otherwise, use the current `main` branch.

### 2. Create and activate a virtual environment

macOS/Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Windows PowerShell:

```powershell
py -3 -m venv .venv
.venv\\Scripts\\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 3. Start the API and web UI

From the repository root:

```bash
uvicorn --factory src.service.api:create_app --host 127.0.0.1 --port 8000
```

Open the UI at `http://127.0.0.1:8000/`. The API base URL is `http://127.0.0.1:8000/api/v1`.

Useful endpoints:

```bash
curl http://127.0.0.1:8000/api/v1/health
curl http://127.0.0.1:8000/api/v1/datasets
curl http://127.0.0.1:8000/api/v1/risk-levels
```

Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

The API verifies the checksums of the bundle before serving it. A healthy demo should report the verified bundle status. Do not set `TRACEADVISOR_UI_BUNDLE` for the final demo unless you intentionally want to use a development bundle.

### 4. Use a fixture bundle without project artifacts

The fixture bundle is useful for testing the API/UI on a clean machine:

```bash
TRACEADVISOR_UI_BUNDLE=tests/fixtures/ui_bundle \\
uvicorn --factory src.service.api:create_app --host 127.0.0.1 --port 8000
```

The fixture intentionally identifies itself as development data, so the UI displays a development-data warning.

## Option 2: Reproduce the data and evaluation pipeline

The complete raw datasets are not included because of their size. Download and place them according to [docs/data/subsetSetup.md](docs/data/subsetSetup.md) and the dataset-specific runbooks before running the full pipeline.

### Google subset pipeline

Place the required subset at:

```text
subset/borg_traces_data.csv
```

Then run the notebooks in order:

```text
pipelines/google_subset/00_dataQualityReview.ipynb
pipelines/google_subset/01_dataIngestion.ipynb
pipelines/google_subset/02_reconstructExecutions.ipynb
pipelines/google_subset/03_buildProfilesAndMetrics.ipynb
pipelines/google_subset/04_splitAndBaselines.ipynb
```

The generated Google artifacts are written under `data/processed/google_subset_v1/`.

### Alibaba GPU pipeline

The Alibaba pipeline is organized into explicit stages:

```bash
python scripts/build_alibaba_gpu_2020_canonical.py
python scripts/build_alibaba_gpu_2020_targets.py
python scripts/run_alibaba_gpu_2020_baselines.py
python scripts/run_alibaba_gpu_2020_ml.py
python scripts/run_alibaba_gpu_2020_final_test.py
python scripts/verify_alibaba_gpu_2020_artifacts.py
```

Run `python <script> --help` before execution because the required source and output paths depend on the downloaded trace files. The Alibaba outputs are written to the corresponding `data/processed/alibaba_gpu_v2020_*` directories.

### Export the UI bundle

For the verified bundle, all required source artifacts must match the checksums committed with the repository. From a clean checkout:

```bash
python scripts/export_ui_artifacts.py --force
```

The verified bundle is written to `reports/results/ui/`.

For local development with artifacts that do not match the committed checksums:

```bash
python scripts/export_ui_artifacts.py \\
  --allow-unverified-source \\
  --out-dir data/processed/ui_dev \\
  --force
```

Development bundles are for local review only. They must not be used for final screenshots, report figures, or published evaluation claims.

## Evaluation methodology

The project evaluates recommendation quality rather than claiming that a model is universally accurate. Reliability is protected through:

1. Chronological train/validation/final-test splits.
2. Point-in-time feature construction using only information available before the target workload ran.
3. Separate dataset adapters and resource units.
4. Comparison with Request, Mean, P90, P95, and P99 baselines.
5. Evaluation of both violation rate and resource waste/over-allocation.
6. A final test set that is not used for policy tuning.
7. The Hybrid safety guard, which does not recommend below the P95 baseline.
8. Checksum-verified artifacts and API/UI consistency checks.

Important metrics include violation rate, valid violation-row count, average waste, and resource-unit-specific CPU and memory results. A violation means that the observed requirement exceeded the recommendation; it does not automatically mean that a job was terminated.

## Run the tests

Install dependencies first, then run the focused API/UI checks:

```bash
python -m pytest -q \\
  tests/test_ui_contract.py \\
  tests/test_ui_risk_levels.py \\
  tests/test_ui_export.py \\
  tests/test_ui_fixture_bundle.py \\
  tests/test_api.py \\
  tests/test_web_ui.py
```

Run the JavaScript syntax and regression checks:

```bash
node --check web/app.js
node tests/js/test_web_ui_regressions.js
```

Run the complete Python suite:

```bash
python -m pytest -q
```

Regenerate and verify the OpenAPI contract:

```bash
python scripts/export_openapi.py
git diff --exit-code -- docs/design/recommendation_api_openapi.json
```

The repository's verified test run completed with 1,156 tests passed and 1 skipped. Test counts can change as the repository evolves, so a future run is the authoritative result.


## Demo workflow

The exact verified walkthrough is in [docs/demo/task16_demo_script.md](docs/demo/task16_demo_script.md). The general flow is:

1. Open the UI and confirm the header shows the verified bundle.
2. Select a dataset.
3. Select a recurring workload.
4. Compare Request, Mean, P90, P95, P99, ML-only, and Hybrid recommendations.
5. Change Restrictive, Balanced, and Efficient risk levels.
6. Review recommendation evidence, violations, waste, units, and policy metrics.
7. Open history and compare previous workload occurrences.
8. Explain that the API serves published artifacts and the UI does not retrain models during the demo.

## Limitations

- The system is an offline advisory and evaluation platform, not a production scheduler plugin.
- Large raw datasets are not committed to the repository.
- The demo uses precomputed, checksum-verified artifacts.
- Recommendations depend on workload recurrence and historical data quality.
- A recommendation can reduce risk and waste but cannot guarantee that future workload behavior will be identical to the past.

## Documentation

- [Recommendation service design](docs/design/recommendation_service_design_plan.md)
- [Data subset setup](docs/data/subsetSetup.md)
- [Cross-dataset reporting runbook](docs/data/cross_dataset_reporting_runbook.md)
- [Task 16 demo script](docs/demo/task16_demo_script.md)
- [OpenAPI contract](docs/design/recommendation_api_openapi.json)
- [Project report](docs/project_report/)
- [References](docs/references/References.md)

## Team

TraceAdvisor was developed by Sonali Lonkar, Meghana Koti, Sofia Silva, and Shivani Jariwala for the SJSU Master's Project under the guidance of Prof. Dr. Georghi Guzun and Prof. Dan Harkey.

## License

MIT License. See [LICENSE](LICENSE).


