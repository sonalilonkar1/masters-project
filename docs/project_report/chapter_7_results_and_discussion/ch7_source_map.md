# Chapter 7 evidence source map

Repository audit: 30 October 2026; Alibaba ML, Hybrid and sensitivity values updated on 16 November 2026 to the published second execution (PR #121), and Google values updated on 5 December 2026 to the Task 10 corrected run (split-isolated targets, decisions D-1 and D-3), both regenerated from the committed CSVs. This is an evidence inventory, not a chapter draft. No experiments were rerun. Existing notebooks, implementation and result artifacts were read only. Paths below are repository-relative; notebook cell numbers are zero-based JSON indices. Numerical tables below are transcribed programmatically from saved CSVs, rounded for display; the named CSV and row key are authoritative for full precision.

## Evidence status and metric definitions

- **Saved final test:** committed final-test summary, linked to a frozen manifest/run record. This verifies the saved reported result, not a new independent experiment or full reproduction.
- **Validation / selection:** used for selecting policies or models; cannot be presented as final-test performance. Google validation policy rows explicitly retain `result_status=preliminary` even though the separate test manifest is final.
- **Supporting / exploratory:** a saved analysis exists but does not establish the complete recurrence-based CPU/memory/ML/Hybrid pipeline.
- **Unavailable:** no current saved output found; do not estimate it.

For the Google and Alibaba primary tables, `src/evaluation/metrics.py` defines violation as actual target > recommendation, waste as max(recommendation − actual, 0), shortfall as max(actual − recommendation, 0), and bounded utilization as min(actual/recommendation, 1). Utilization excludes nonfinite inputs and recommendations ≤ 1e-12. `src/evaluation/evaluator.py` averages valid values, excluding NaNs. Violation columns ending `_pct` are percentages; utilization is a ratio, not a percentage. Waste and shortfall are resource quantities averaged over valid rows, including nonviolating rows' zero shortfall. These are offline target-exceedance metrics, not measured production SLA failures, runtime improvements, throughput or cost savings.

Google any-resource violation is true if either resource definitely violates; false only if both are known nonviolations, otherwise unknown. It is not the sum of CPU and memory rates. Valid counts differ between policies. No primary table supplies a separate empirical prediction-interval coverage metric. Valid counts describe scoring availability; do not call them telemetry coverage or confuse them with 1 − violation rate.

## 7.1 Preliminary Baseline Studies on Azure Traces

Primary sources: `notebooks/resource-central/resource_central.ipynb` JSON cell 23, saved `text/plain` DataFrame output; `reports/eval/resource-central/tables/resource_central_baseline_metadata.csv` sole row; `resource_central_vm_level_results.csv` and `resource_central_bucket_metrics.csv` in the same tables directory. Status: verified saved preliminary, in-sample CPU results; no chronological validation/test split for this baseline study.

The chapter no longer reports cell 23’s global-threshold table: its thresholds are quantiles of the same readings they score, so P90/P95/P99 violate 10/5/1% by construction.

Metadata confirms 100,000 readings and 100,000 VMs; average/median `p95_minus_mean` = 6.97701706727 / 2.2952135 percentage points; `bucket_accuracy` = 0.8711 (87.11%). Notebook cells 7,9,10,12 show `mean_cpu` is computed from `avg_cpu`, `p95_cpu` from `max_cpu`, and bucket accuracy is mean/P95 bucket agreement. The VM-level CSV has one sample per VM; these are within-reading average/maximum differences, not long-history per-VM P95 estimates. Cell 26’s separate classifier prototype does not turn the 87.11% agreement into test model accuracy.

Splitwise: `reports/eval/splitwise/azure_llm_10s_test_summary.csv`, code rows (24 test windows): mean violation 0.3333, P95 0.0417, P99 0.0; average utilization 0.823 / 0.372 / 0.242. ModServe: `reports/eval/modserve/tables/modserve_test_baseline_summary.csv` (720 windows): Fixed Monolith 19 provisioned units vs 5.38 average required, `slo_safe_rate` 0.9528; Reactive Decoupled 0.7153. Both are supporting studies reported in §7.1 only, not in §7.4.

## 7.2 Google ClusterData 2019 Results

### Population and provenance

Primary pipeline: `pipelines/google_subset/01_dataIngestion.ipynb` through `06_finalPolicyComparison.ipynb`, rather than the older `notebooks/GoogleCluster2019/` or `notebooks/subset/` experiments. Sources: `reports/results/google_subset/task10_correction/n04_metadata.json`, `reports/results/google_subset/task10_correction/n05_ml_metadata.json`, `reports/results/google_subset/task10_final_test/decision_manifest.json`, `reports/results/google_subset/task10_final_test/final_test_run_metadata.json`, `reports/results/google_subset/task10_correction/README.md` (correction, leakage audit, before/after) and `reports/results/google_subset/task10_final_test/README.md` (rerun record). The 29 Oct 2026 run (`reports/results/google_subset/tables/`, `decision_manifest.json`, `googlepipeline_finalrun.md`) is the superseded earlier record.

The Kaggle sample has 253,585 execution rows; chronological train/validation/test execution counts are 178,858 / 36,703 / 38,024 and occurrence counts 3,473 / 675 / 731. Targets are built inside each split (`target_split_isolation = true`, `target_policy_version = next_distinct_full_workload_occurrence_v4_split_isolated`); the correction removed 338 training and 104 validation targets whose next occurrence lay in a later split (`cross_split_targets_removed`). Both-target scoring populations are 225 validation and 259 test occurrences. Google targets are next-occurrence CPU and memory peaks in normalized units, at full-workload occurrence scope. Final manifest/run record reports clean commit `450b5b621fdf7d6c8f3230ef798fc5cbcbe7e8a7`, freeze at 2026-12-05 20:27:27 UTC, test at 20:27:33 UTC, 13 hashed inputs; decisions identical to the 29 Oct run (P99@1, Random Forest for both resources, Hybrid = max(ML, P95)).

### 7.2.1 Baseline Recommendation Results

Request, Mean, P90, P95, P99 are available on validation and final test. Validation compares min_runs ∈ {1,3,5,10}; P99@1 is selected by lowest any-resource violation. Final comparison uses min_runs=1 for historical policies, with request fallback when history is insufficient. Every baseline row below identifies its source by CSV and `policy` (and `min_runs` in the full candidate table).

#### Google baseline candidates — validation / selection

Source: `reports/results/google_subset/task10_correction/baseline_validation_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | min_runs | cpu_violation_pct | memory_violation_pct | any_resource_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Mean | 1 | 31.250000 | 35.267857 | 40.178571 | 0.462710 | 0.504067 | 2.085764 | 0.444397 | 1.595128 | 0.213317 |
| P90 | 1 | 20.089286 | 20.982143 | 26.785714 | 0.357742 | 0.391995 | 5.971058 | 1.249096 | 0.905727 | 0.130024 |
| P95 | 1 | 15.625000 | 19.196429 | 23.214286 | 0.308962 | 0.355092 | 10.743086 | 2.461662 | 0.512022 | 0.081327 |
| P99 | 1 | 12.946429 | 15.625000 | 18.303571 | 0.257725 | 0.316483 | 25.039882 | 4.493954 | 0.380569 | 0.057829 |
| Request | 1 | 52.702703 | 40.540541 | 57.657658 | 0.630986 | 0.550247 | 0.914486 | 0.458779 | 2.250134 | 0.320531 |
| Mean | 3 | 32.286996 | 33.783784 | 39.639640 | 0.462536 | 0.485706 | 2.061731 | 0.476884 | 1.620637 | 0.232575 |
| P90 | 3 | 21.076233 | 19.819820 | 26.576577 | 0.357601 | 0.375244 | 5.942457 | 1.288723 | 0.930051 | 0.148644 |
| P95 | 3 | 16.591928 | 18.018018 | 22.972973 | 0.308468 | 0.338301 | 10.733136 | 2.512199 | 0.534818 | 0.099523 |
| P99 | 3 | 13.901345 | 14.864865 | 18.468468 | 0.256834 | 0.299571 | 25.091844 | 4.562789 | 0.402967 | 0.075823 |
| Request | 3 | 52.702703 | 40.540541 | 57.657658 | 0.630986 | 0.550247 | 0.914486 | 0.458779 | 2.250134 | 0.320531 |
| Mean | 5 | 33.183857 | 31.531532 | 39.639640 | 0.465533 | 0.466936 | 1.952385 | 0.488765 | 1.638468 | 0.231114 |
| P90 | 5 | 23.318386 | 18.468468 | 27.027027 | 0.366545 | 0.359706 | 5.594997 | 1.298689 | 0.986899 | 0.152980 |
| P95 | 5 | 18.834081 | 17.567568 | 23.873874 | 0.318041 | 0.323645 | 10.312120 | 2.521801 | 0.596884 | 0.104788 |
| P99 | 5 | 16.143498 | 14.864865 | 19.819820 | 0.266772 | 0.285852 | 24.611984 | 4.572095 | 0.469207 | 0.081826 |
| Request | 5 | 52.702703 | 40.540541 | 57.657658 | 0.630986 | 0.550247 | 0.914486 | 0.458779 | 2.250134 | 0.320531 |
| Mean | 10 | 37.219731 | 31.081081 | 42.792793 | 0.487662 | 0.462445 | 2.063658 | 0.508101 | 1.669854 | 0.227478 |
| P90 | 10 | 28.699552 | 20.720721 | 32.432432 | 0.404722 | 0.376306 | 5.480131 | 1.254699 | 1.107738 | 0.162659 |
| P95 | 10 | 25.112108 | 19.819820 | 30.180180 | 0.359696 | 0.344729 | 10.086636 | 2.461604 | 0.735268 | 0.116372 |
| P99 | 10 | 23.318386 | 17.117117 | 26.576577 | 0.311313 | 0.309383 | 24.295185 | 4.498931 | 0.618807 | 0.094934 |
| Request | 10 | 52.702703 | 40.540541 | 57.657658 | 0.630986 | 0.550247 | 0.914486 | 0.458779 | 2.250134 | 0.320531 |

#### Google policy comparison — saved final test (includes ML/Hybrid for §7.2.2)

Source: `reports/results/google_subset/task10_final_test/tables/final_test_policy_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | cpu_violation_pct | memory_violation_pct | any_resource_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Request | 50.583658 | 34.241245 | 54.474708 | 0.616912 | 0.548320 | 0.498079 | 0.176035 | 1.078243 | 0.186514 |
| Mean | 28.571429 | 33.590734 | 38.223938 | 0.436060 | 0.491494 | 1.226161 | 0.235393 | 0.810724 | 0.125781 |
| P90 | 18.146718 | 16.602317 | 22.779923 | 0.329633 | 0.382799 | 3.846919 | 0.744414 | 0.508794 | 0.077361 |
| P95 | 13.127413 | 13.127413 | 17.374517 | 0.277586 | 0.342160 | 7.616189 | 1.541418 | 0.370589 | 0.043018 |
| P99 | 9.266409 | 11.969112 | 14.671815 | 0.232648 | 0.296832 | 17.482997 | 2.994451 | 0.219613 | 0.039349 |
| ML | 27.027027 | 18.146718 | 30.115830 | 0.430416 | 0.313238 | 0.447947 | 0.135501 | 1.051300 | 0.159459 |
| Hybrid | 10.424710 | 6.949807 | 11.583012 | 0.244405 | 0.192425 | 7.639681 | 1.545603 | 0.364455 | 0.041357 |

#### Google policy comparison — validation / preliminary

Source: `reports/results/google_subset/task10_final_test/tables/validation_policy_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | valid_cpu_violation_count | valid_memory_violation_count | valid_any_resource_violation_count | valid_cpu_utilization_count | valid_memory_utilization_count | cpu_violation_pct | memory_violation_pct | any_resource_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Request | 222 | 222 | 222 | 218 | 222 | 52.702703 | 40.540541 | 57.657658 | 0.630986 | 0.550247 | 0.914486 | 0.458779 | 2.250134 | 0.320531 |
| Mean | 224 | 224 | 224 | 224 | 224 | 31.250000 | 35.267857 | 40.178571 | 0.462710 | 0.504067 | 2.085764 | 0.444397 | 1.595128 | 0.213317 |
| P90 | 224 | 224 | 224 | 224 | 224 | 20.089286 | 20.982143 | 26.785714 | 0.357742 | 0.391995 | 5.971058 | 1.249096 | 0.905727 | 0.130024 |
| P95 | 224 | 224 | 224 | 224 | 224 | 15.625000 | 19.196429 | 23.214286 | 0.308962 | 0.355092 | 10.743086 | 2.461662 | 0.512022 | 0.081327 |
| P99 | 224 | 224 | 224 | 224 | 224 | 12.946429 | 15.625000 | 18.303571 | 0.257725 | 0.316483 | 25.039882 | 4.493954 | 0.380569 | 0.057829 |
| ML | 225 | 225 | 225 | 225 | 225 | 32.444444 | 26.222222 | 36.888889 | 0.466405 | 0.437478 | 0.504970 | 0.173827 | 2.136009 | 0.311654 |
| Hybrid | 225 | 225 | 225 | 225 | 225 | 12.888889 | 14.222222 | 17.777778 | 0.272111 | 0.289015 | 10.734024 | 2.457773 | 0.498104 | 0.108319 |
| Hybrid_P99 | 225 | 225 | 225 | 225 | 225 | 10.666667 | 12.000000 | 14.222222 | 0.224157 | 0.258640 | 24.965773 | 4.480163 | 0.367821 | 0.085151 |

Final-test valid CPU/memory/any-resource violation counts: Request 257; all other policies 259. CPU utilization counts: Request 254, Mean/P90/P95/P99 258, ML/Hybrid 259; memory utilization Request 257 and all others 259. Source: final-test CSV `valid_*_count` columns. Thus the common 259-row population does not imply identical valid denominators. Validation valid counts appear above. Zero recommendations can be valid for violation/waste but invalid for utilization.

### 7.2.2 ML and Hybrid Recommendation Results

Sources: `pipelines/google_subset/05_evaluateRecommendations.ipynb` cells 10 (training label cutoff), 28 (refit cutoff), 30 (test feature allow-list); `task10_correction/n05_ml_metadata.json`; `task10_correction/ml_validation_model_comparison.csv`. CPU/memory training populations for selection are 1,672 / 1,649 (unchanged by the correction, because the label-period rule already excluded later-period labels); validation is 225 for both. Models train on log1p(target), with expm1 and clipping at zero for predictions. Raw RMSE = sqrt(mean squared error), MAE = mean absolute error, R² = 1 − residual sum of squares / target total sum of squares; `log_*` apply to log1p target and prediction. Model selection uses lowest validation log RMSE, raw MAE as tie-breaker. These are validation regression comparisons, not test regression accuracy.

Random Forest is selected for both resources: CPU depth 10, memory depth 6, 300 trees, min_samples_leaf=10, max_features=sqrt, seed 42. Final locked refits use train+validation labels with target start ≤ validation end (1,898 CPU / 1,874 memory rows; 2,108 / 2,082 in the 29 Oct run, which kept 210 / 208 training targets in the validation period). Do not confuse these with selection training counts.

#### Google model comparisons — validation / selection, including untuned and median references

Source: `reports/results/google_subset/task10_correction/ml_validation_model_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| resource | variant | model | selectable | training_rows | validation_rows | mae | rmse | r2 | log_mae | log_rmse | log_r2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cpu | tuned | decision_tree | True | 1672 | 225 | 2.606352 | 7.490654 | -0.032680 | 0.580412 | 0.874015 | 0.082735 |
| cpu | starting | decision_tree | False | 1672 | 225 | 2.809583 | 7.614821 | -0.067199 | 0.635190 | 0.970742 | -0.131526 |
| cpu | tuned | random_forest | True | 1672 | 225 | 2.640979 | 7.344517 | 0.007221 | 0.595225 | 0.850130 | 0.132184 |
| cpu | starting | random_forest | False | 1672 | 225 | 2.695436 | 7.343541 | 0.007485 | 0.603977 | 0.861579 | 0.108653 |
| cpu | tuned | xgboost | True | 1672 | 225 | 2.678909 | 7.391815 | -0.005607 | 0.595734 | 0.859504 | 0.112941 |
| cpu | starting | xgboost | False | 1672 | 225 | 2.781885 | 7.445679 | -0.020316 | 0.621788 | 0.899520 | 0.028421 |
| cpu | reference | reference_median | False | 1672 | 225 | 2.579530 | 7.797242 | -0.118943 | 0.586525 | 1.065763 | -0.363885 |
| memory | tuned | decision_tree | True | 1649 | 225 | 0.523104 | 1.366114 | 0.002280 | 0.261011 | 0.439917 | -0.012838 |
| memory | starting | decision_tree | False | 1649 | 225 | 0.725473 | 1.658968 | -0.471332 | 0.324730 | 0.568608 | -0.692096 |
| memory | tuned | random_forest | True | 1649 | 225 | 0.485480 | 1.301469 | 0.094471 | 0.239855 | 0.403653 | 0.147261 |
| memory | starting | random_forest | False | 1649 | 225 | 0.530279 | 1.312139 | 0.079563 | 0.262356 | 0.428248 | 0.040180 |
| memory | tuned | xgboost | True | 1649 | 225 | 0.573326 | 1.323443 | 0.063636 | 0.281263 | 0.456220 | -0.089299 |
| memory | starting | xgboost | False | 1649 | 225 | 0.593242 | 1.397887 | -0.044669 | 0.285278 | 0.476208 | -0.186839 |
| memory | reference | reference_median | False | 1649 | 225 | 0.453969 | 1.438758 | -0.106649 | 0.222555 | 0.487257 | -0.242554 |

Additional saved outputs: `tables/ml_tuning_results.csv` (resource/model/configuration CV scores) and `tables/ml_cv_summary.csv` (purged time-series versus grouped robustness CV). `n05_ml_metadata.json` records five timestamp-preserving purged time folds and GroupKFold as a nonselection check. Keep CV scores separate from held-out validation scores. The all-available-label sensitivity in Notebook 05 is supplementary, not the selected training rule.

Hybrid = max(ML, P95) per resource, using ML where P95 is unavailable. This fixed safeguard differs from the selected P99 baseline. Test and validation policy metrics are fully recorded in §7.2.1 above. `Hybrid_P99` is supplementary validation only; no final-test result exists for it. No saved final-test RMSE/MAE/R² comparison of every model is present in the authoritative test policy CSV; do not relabel validation model scores as test scores.

### 7.2.3 Feature Importance and Explainability

**Removed from the chapter (team decision, 30 Oct 2026).** No current pipeline output computes feature importance; §7.5 states this as a limitation in one sentence.

## 7.3 Alibaba GPU 2020 Results

### 7.3.1 Baseline Recommendation Results

Completed saved baseline, ML, Hybrid and final-test evaluation

Primary sources: `reports/results/alibaba_gpu_2020/alibaba_gpu_2020_results_and_analysis.md` §§0–8; `alibaba_gpu_2020_results_tasks1_6.md`; CSVs below; `ml/model_selection.json`, `ml/decision_manifest.json`, `final_test/run_record.json`.

461,900 eligible roles out of 1,254,108 accepted role occurrences. Chronological eligible train/validation/test counts 323,329 / 69,286 / 69,285; within-split next-eligible targets 220,832 / 42,069 / 44,053 for memory and 220,299 / 41,913 / 44,045 for CPU. These are current pipeline counts, superseding preliminary inspection estimates in older design documents. Results concern successful roles with complete sensor coverage for memory; missing CPU does not remove a memory-valid role.

Memory = maximum across role instances of each instance’s lifetime peak, GB per instance. CPU = maximum across role instances of each instance’s lifetime-average cpu_usage, percent_of_vcpu; **not a CPU peak**, not the average across replicas, and not total job CPU. `peak_cpu` is absent. Sources: `docs/data/alibaba_gpu_2020_adapter_results.md` §§5–7 and current result report units. No combined CPU-or-memory violation is reported.

Validation baseline selection is lexicographic memory violation, memory waste, CPU violation, CPU waste, with Request excluded from selection. P99@10 is selected; history fallback uses Request. All final comparison history policies use min_runs=10. Hybrid = max(ML, selected P99@10), unlike Google’s P95 floor. Train-only ML candidates are fixed settings, not Google-style tuned log-target models; HistGradientBoosting is selected for both by raw RMSE, then MAE, violation, shortfall, name. Dummy mean is a nonselectable reference. Validation ML/Hybrid scores reuse the model-selection split.

#### Alibaba baseline candidates — validation / selection

Source: `reports/results/alibaba_gpu_2020/baselines/validation_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | min_runs | cpu_violation_pct | memory_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Request | 1 | 15.515473 | 4.737455 | 0.368045 | 0.256292 | 430.056943 | 22.255487 | 172.377359 | 0.826212 |
| Mean | 1 | 46.703887 | 46.516437 | 0.854634 | 0.844552 | 86.017571 | 3.194228 | 54.734876 | 0.810711 |
| P90 | 1 | 14.952401 | 16.104495 | 0.767092 | 0.779688 | 183.943422 | 4.312426 | 21.177237 | 0.418406 |
| P95 | 1 | 11.340157 | 11.901875 | 0.743280 | 0.755533 | 212.439621 | 4.800059 | 17.863005 | 0.375663 |
| P99 | 1 | 8.672727 | 8.742780 | 0.711939 | 0.720288 | 245.042915 | 5.506020 | 15.925387 | 0.344684 |
| Request | 3 | 15.515473 | 4.737455 | 0.368045 | 0.256292 | 430.056943 | 22.255487 | 172.377359 | 0.826212 |
| Mean | 3 | 44.224942 | 44.258242 | 0.825191 | 0.803842 | 108.026575 | 4.627518 | 54.709358 | 0.780935 |
| P90 | 3 | 12.852814 | 14.048349 | 0.738880 | 0.739880 | 205.382660 | 5.694429 | 21.394318 | 0.411172 |
| P95 | 3 | 9.281130 | 9.879008 | 0.715229 | 0.715838 | 233.795729 | 6.175189 | 18.098501 | 0.370784 |
| P99 | 3 | 6.651874 | 6.774585 | 0.684015 | 0.680689 | 266.331783 | 6.875533 | 16.174878 | 0.341572 |
| Request | 5 | 15.515473 | 4.737455 | 0.368045 | 0.256292 | 430.056943 | 22.255487 | 172.377359 | 0.826212 |
| Mean | 5 | 42.838737 | 42.653736 | 0.805153 | 0.779432 | 121.557154 | 5.525859 | 56.538948 | 0.762013 |
| P90 | 5 | 12.459142 | 13.211629 | 0.721754 | 0.717748 | 217.545768 | 6.522289 | 24.067099 | 0.429606 |
| P95 | 5 | 8.982893 | 9.108845 | 0.698509 | 0.693990 | 245.750982 | 6.994799 | 20.833509 | 0.390537 |
| P99 | 5 | 6.458617 | 6.099503 | 0.667618 | 0.659055 | 278.116038 | 7.688441 | 18.954953 | 0.362278 |
| Request | 10 | 15.515473 | 4.737455 | 0.368045 | 0.256292 | 430.056943 | 22.255487 | 172.377359 | 0.826212 |
| Mean | 10 | 40.844130 | 39.901115 | 0.776168 | 0.741901 | 142.564075 | 6.851180 | 59.664732 | 0.797101 |
| P90 | 10 | 12.251569 | 12.396301 | 0.697437 | 0.683364 | 235.442059 | 7.802820 | 28.713061 | 0.488651 |
| P95 | 10 | 8.999594 | 8.457534 | 0.675090 | 0.660382 | 263.084356 | 8.260064 | 25.721453 | 0.451071 |
| P99 | 10 | 6.618472 | 5.576553 | 0.644912 | 0.626029 | 294.955963 | 8.941158 | 23.993369 | 0.423667 |

### 7.3.2 ML and Hybrid Recommendation Results

#### Alibaba CPU and memory model candidates — validation / selection

Source: `reports/results/alibaba_gpu_2020/ml/candidate_models.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| resource | model | n_train | n_val | n_clipped_validation | mae | rmse | r2 | violation_pct | average_shortfall | selected |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| cpu | dummy_mean | 220299 | 41913 | 0 | 566.228260 | 858.953806 | -0.048516 | 11.970033 | 190.730941 | False |
| cpu | decision_tree | 220299 | 41913 | 0 | 169.693341 | 520.086553 | 0.615597 | 55.293107 | 80.834929 | False |
| cpu | random_forest | 220299 | 41913 | 0 | 134.953732 | 427.004264 | 0.740881 | 53.785222 | 53.917603 | False |
| cpu | hist_gradient_boosting | 220299 | 41913 | 153 | 136.026196 | 412.905936 | 0.757709 | 42.175459 | 48.674434 | True |
| cpu | xgboost | 220299 | 41913 | 19 | 134.159570 | 413.264260 | 0.757288 | 46.486770 | 50.773017 | False |
| memory | dummy_mean | 220832 | 42069 | 0 | 9.228217 | 13.276163 | -0.029706 | 24.787849 | 3.486624 | False |
| memory | decision_tree | 220832 | 42069 | 0 | 3.619940 | 10.334961 | 0.375998 | 47.747748 | 1.414858 | False |
| memory | random_forest | 220832 | 42069 | 0 | 3.204646 | 9.161680 | 0.509636 | 46.376191 | 1.235032 | False |
| memory | hist_gradient_boosting | 220832 | 42069 | 33 | 3.140518 | 8.874319 | 0.539915 | 47.277092 | 1.218818 | True |
| memory | xgboost | 220832 | 42069 | 246 | 3.249749 | 9.195405 | 0.506019 | 50.331598 | 1.233803 | False |

#### Alibaba policies — validation / selection

Source: `reports/results/alibaba_gpu_2020/ml/validation_policy_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | row_count | valid_cpu_violation_count | valid_memory_violation_count | cpu_violation_pct | memory_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Request | 42069 | 41913 | 42069 | 15.515473 | 4.737455 | 0.368045 | 0.256292 | 430.056943 | 22.255487 | 172.377359 | 0.826212 |
| Mean | 42069 | 41913 | 42069 | 40.844130 | 39.901115 | 0.776168 | 0.741901 | 142.564075 | 6.851180 | 59.664732 | 0.797101 |
| P90 | 42069 | 41913 | 42069 | 12.251569 | 12.396301 | 0.697437 | 0.683364 | 235.442059 | 7.802820 | 28.713061 | 0.488651 |
| P95 | 42069 | 41913 | 42069 | 8.999594 | 8.457534 | 0.675090 | 0.660382 | 263.084356 | 8.260064 | 25.721453 | 0.451071 |
| P99 | 42069 | 41913 | 42069 | 6.618472 | 5.576553 | 0.644912 | 0.626029 | 294.955963 | 8.941158 | 23.993369 | 0.423667 |
| ML | 42069 | 41913 | 42069 | 42.175459 | 47.277092 | 0.823344 | 0.852246 | 87.351762 | 1.921700 | 48.674434 | 1.218818 |
| Hybrid | 42069 | 41913 | 42069 | 4.509341 | 5.229504 | 0.627055 | 0.624374 | 305.465535 | 9.136972 | 12.924671 | 0.309615 |

#### Alibaba policies — saved final test

Source: `reports/results/alibaba_gpu_2020/final_test/final_test_policy_comparison.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | row_count | valid_cpu_violation_count | valid_memory_violation_count | valid_cpu_utilization_count | valid_memory_utilization_count | cpu_violation_pct | memory_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Request | 44053 | 44045 | 44053 | 44045 | 44053 | 16.710183 | 3.164370 | 0.379797 | 0.253515 | 419.970913 | 22.313198 | 191.463032 | 0.661486 |
| Mean | 44053 | 44045 | 44053 | 44045 | 44053 | 41.829947 | 37.021315 | 0.788145 | 0.745055 | 138.752781 | 6.450900 | 81.051775 | 0.614283 |
| P90 | 44053 | 44045 | 44053 | 44045 | 44053 | 12.407765 | 9.888089 | 0.704164 | 0.682353 | 237.569508 | 7.440147 | 48.063104 | 0.301017 |
| P95 | 44053 | 44045 | 44053 | 44045 | 44053 | 9.097514 | 6.044991 | 0.681723 | 0.658849 | 266.947073 | 7.894859 | 45.267546 | 0.264165 |
| P99 | 44053 | 44045 | 44053 | 44045 | 44053 | 6.452492 | 3.443579 | 0.648675 | 0.620059 | 306.435275 | 8.667781 | 43.529385 | 0.232954 |
| ML | 44053 | 44045 | 44053 | 44018 | 44046 | 45.530707 | 45.526979 | 0.852255 | 0.846441 | 75.157799 | 1.295635 | 78.086441 | 1.063900 |
| Hybrid | 44053 | 44045 | 44053 | 44045 | 44053 | 3.621296 | 3.177990 | 0.628634 | 0.618541 | 327.473234 | 8.698869 | 20.735379 | 0.197045 |

Final record (updated 16 Nov 2026 to the published second execution, PR #121): clean commit `ea6aa08458aace364cd33529ce77de894bcd76ad` for ML lock and test, run `4fdc7e96-789b-43a9-990f-20f189e9598b`, decision manifest `d36964c0…`; locked models refitted on train+validation; `prior_runs=0`, no defect reason, `test_target_read_count = 1`, `test_evaluator_call_count = 1`. The first execution (commit `fe38ea0`, 30 Oct 2026; manifest `dd6819bf…`) is not in the committed run log; its numbers are in git history before `7eb48a7` (Chapter 6 §6.2). `final_test/run_record.json` reports negative test predictions clipped: CPU 237, memory 22; Hybrid missing safeguards: zero for either resource. CPU utilization ML denominator 44,018, memory 44,046; violations use 44,045 / 44,053. The committed run record supports a recorded first test; it is not independent proof that no other experiment ever accessed test data.

Sensitivity artifacts: `baselines/sensitivity_validation.csv` and `final_test/final_test_sensitivity.csv` contain same-second successor exclusion/only, multi-instance subgroup and recurrence/group-weighted metrics. These are supplementary subgroup/weighting analyses, not additional independent test datasets. Exact rows and all metrics are available below.

#### Sensitivity — Alibaba validation

Source: `reports/results/alibaba_gpu_2020/baselines/sensitivity_validation.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| sensitivity | min_runs | policy | row_count | valid_cpu_violation_count | valid_memory_violation_count | valid_cpu_utilization_count | valid_memory_utilization_count | cpu_violation_pct | memory_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall | cpu_result_semantics | primary_resource | any_resource_metric_reported | cpu_usage_label | n_groups |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| occurrence_weighted | 10 | Request | 42069 | 41913 | 42069 | 41913 | 42069 | 15.515473 | 4.737455 | 0.368045 | 0.256292 | 430.056943 | 22.255487 | 172.377359 | 0.826212 | average_usage | memory | False | average_usage |  |
| occurrence_weighted | 10 | Mean | 42069 | 41913 | 42069 | 41913 | 42069 | 40.844130 | 39.901115 | 0.776168 | 0.741901 | 142.564075 | 6.851180 | 59.664732 | 0.797101 | average_usage | memory | False | average_usage |  |
| occurrence_weighted | 10 | P90 | 42069 | 41913 | 42069 | 41913 | 42069 | 12.251569 | 12.396301 | 0.697437 | 0.683364 | 235.442059 | 7.802820 | 28.713061 | 0.488651 | average_usage | memory | False | average_usage |  |
| occurrence_weighted | 10 | P95 | 42069 | 41913 | 42069 | 41913 | 42069 | 8.999594 | 8.457534 | 0.675090 | 0.660382 | 263.084356 | 8.260064 | 25.721453 | 0.451071 | average_usage | memory | False | average_usage |  |
| occurrence_weighted | 10 | P99 | 42069 | 41913 | 42069 | 41913 | 42069 | 6.618472 | 5.576553 | 0.644912 | 0.626029 | 294.955963 | 8.941158 | 23.993369 | 0.423667 | average_usage | memory | False | average_usage |  |
| same_second_excluded | 10 | Request | 41824 | 41668 | 41824 | 41668 | 41824 | 15.601901 | 4.748470 | 0.368243 | 0.256151 | 429.146139 | 22.283414 | 173.280338 | 0.828124 | average_usage | memory | False | average_usage |  |
| same_second_excluded | 10 | Mean | 41824 | 41668 | 41824 | 41668 | 41824 | 40.745896 | 39.824024 | 0.775075 | 0.740741 | 143.328873 | 6.887690 | 59.945025 | 0.797938 | average_usage | memory | False | average_usage |  |
| same_second_excluded | 10 | P90 | 41824 | 41668 | 41824 | 41668 | 41824 | 12.278007 | 12.430662 | 0.696142 | 0.682197 | 236.686693 | 7.841456 | 28.865243 | 0.488646 | average_usage | memory | False | average_usage |  |
| same_second_excluded | 10 | P95 | 41824 | 41668 | 41824 | 41668 | 41824 | 9.033311 | 8.483168 | 0.673744 | 0.659194 | 264.452872 | 8.299392 | 25.862917 | 0.451221 | average_usage | memory | False | average_usage |  |
| same_second_excluded | 10 | P99 | 41824 | 41668 | 41824 | 41668 | 41824 | 6.647787 | 5.602047 | 0.643501 | 0.624963 | 296.472825 | 8.981051 | 24.125595 | 0.423726 | average_usage | memory | False | average_usage |  |
| same_second_only | 10 | Request | 245 | 245 | 245 | 245 | 245 | 0.816327 | 2.857143 | 0.334384 | 0.280508 | 584.960527 | 17.488054 | 18.804524 | 0.499745 | average_usage | memory | False | average_usage |  |
| same_second_only | 10 | Mean | 245 | 245 | 245 | 245 | 245 | 57.551020 | 53.061224 | 0.961972 | 0.939960 | 12.492316 | 0.618598 | 11.994416 | 0.654249 | average_usage | memory | False | average_usage |  |
| same_second_only | 10 | P90 | 245 | 245 | 245 | 245 | 245 | 7.755102 | 6.530612 | 0.917752 | 0.882593 | 23.762812 | 1.207228 | 2.830866 | 0.489490 | average_usage | memory | False | average_usage |  |
| same_second_only | 10 | P95 | 245 | 245 | 245 | 245 | 245 | 3.265306 | 4.081633 | 0.903990 | 0.863231 | 30.336070 | 1.546424 | 1.662274 | 0.425528 | average_usage | memory | False | average_usage |  |
| same_second_only | 10 | P99 | 245 | 245 | 245 | 245 | 245 | 1.632653 | 1.224490 | 0.885014 | 0.808024 | 36.977941 | 2.131025 | 1.505275 | 0.413580 | average_usage | memory | False | average_usage |  |
| multi_instance | 10 | Request | 889 | 888 | 889 | 888 | 889 | 14.301802 | 13.385827 | 0.344093 | 0.339446 | 656.108264 | 25.961723 | 214.613116 | 1.275343 | average_usage | memory | False | average_usage |  |
| multi_instance | 10 | Mean | 889 | 888 | 889 | 888 | 889 | 30.855856 | 28.346457 | 0.653183 | 0.629102 | 307.353740 | 12.174996 | 126.374730 | 1.012625 | average_usage | memory | False | average_usage |  |
| multi_instance | 10 | P90 | 889 | 888 | 889 | 888 | 889 | 14.639640 | 14.735658 | 0.607672 | 0.591567 | 369.475159 | 12.798979 | 102.892039 | 0.842480 | average_usage | memory | False | average_usage |  |
| multi_instance | 10 | P95 | 889 | 888 | 889 | 888 | 889 | 13.400901 | 12.260967 | 0.594707 | 0.574451 | 377.829950 | 13.171213 | 100.672695 | 0.810413 | average_usage | memory | False | average_usage |  |
| multi_instance | 10 | P99 | 889 | 888 | 889 | 888 | 889 | 12.162162 | 10.911136 | 0.578482 | 0.551523 | 387.061940 | 13.663847 | 99.341214 | 0.773181 | average_usage | memory | False | average_usage |  |
| group_weighted | 10 | Request | 42069 |  |  |  |  | 15.653217 | 7.123247 | 0.424931 | 0.266271 | 372.214180 | 22.985029 | 179.206598 | 1.198284 | average_usage | memory | False | average_usage | 9712 |
| group_weighted | 10 | Mean | 42069 |  |  |  |  | 30.980276 | 30.460970 | 0.669324 | 0.583004 | 216.887029 | 12.273276 | 74.921777 | 1.092558 | average_usage | memory | False | average_usage | 9712 |
| group_weighted | 10 | P90 | 42069 |  |  |  |  | 11.273722 | 12.771695 | 0.614757 | 0.542237 | 299.289502 | 13.123381 | 47.008275 | 0.816296 | average_usage | memory | False | average_usage | 9712 |
| group_weighted | 10 | P95 | 42069 |  |  |  |  | 9.012287 | 9.864430 | 0.599867 | 0.526062 | 322.451227 | 13.519825 | 44.293716 | 0.783091 | average_usage | memory | False | average_usage | 9712 |
| group_weighted | 10 | P99 | 42069 |  |  |  |  | 7.345073 | 7.691674 | 0.581918 | 0.503454 | 349.305110 | 14.092557 | 42.733272 | 0.758854 | average_usage | memory | False | average_usage | 9712 |

#### Sensitivity — Alibaba final test

Source: `reports/results/alibaba_gpu_2020/final_test/final_test_sensitivity.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| sensitivity | policy | row_count | valid_cpu_violation_count | valid_memory_violation_count | valid_cpu_utilization_count | valid_memory_utilization_count | cpu_violation_pct | memory_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall | cpu_result_semantics | primary_resource | any_resource_metric_reported | n_groups |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| occurrence_weighted | Request | 44053 | 44045 | 44053 | 44045 | 44053 | 16.710183 | 3.164370 | 0.379797 | 0.253515 | 419.970913 | 22.313198 | 191.463032 | 0.661486 | average_usage | memory | False |  |
| occurrence_weighted | Mean | 44053 | 44045 | 44053 | 44045 | 44053 | 41.829947 | 37.021315 | 0.788145 | 0.745055 | 138.752781 | 6.450900 | 81.051775 | 0.614283 | average_usage | memory | False |  |
| occurrence_weighted | P90 | 44053 | 44045 | 44053 | 44045 | 44053 | 12.407765 | 9.888089 | 0.704164 | 0.682353 | 237.569508 | 7.440147 | 48.063104 | 0.301017 | average_usage | memory | False |  |
| occurrence_weighted | P95 | 44053 | 44045 | 44053 | 44045 | 44053 | 9.097514 | 6.044991 | 0.681723 | 0.658849 | 266.947073 | 7.894859 | 45.267546 | 0.264165 | average_usage | memory | False |  |
| occurrence_weighted | P99 | 44053 | 44045 | 44053 | 44045 | 44053 | 6.452492 | 3.443579 | 0.648675 | 0.620059 | 306.435275 | 8.667781 | 43.529385 | 0.232954 | average_usage | memory | False |  |
| occurrence_weighted | ML | 44053 | 44045 | 44053 | 44018 | 44046 | 45.530707 | 45.526979 | 0.852255 | 0.846441 | 75.157799 | 1.295635 | 78.086441 | 1.063900 | average_usage | memory | False |  |
| occurrence_weighted | Hybrid | 44053 | 44045 | 44053 | 44045 | 44053 | 3.621296 | 3.177990 | 0.628634 | 0.618541 | 327.473234 | 8.698869 | 20.735379 | 0.197045 | average_usage | memory | False |  |
| same_second_excluded | Request | 43802 | 43794 | 43802 | 43794 | 43802 | 16.805955 | 3.171088 | 0.380210 | 0.253126 | 418.878506 | 22.349306 | 192.560379 | 0.664803 | average_usage | memory | False |  |
| same_second_excluded | Mean | 43802 | 43794 | 43802 | 43794 | 43802 | 41.797963 | 36.977764 | 0.787432 | 0.744365 | 139.317041 | 6.473666 | 81.484554 | 0.616536 | average_usage | memory | False |  |
| same_second_excluded | P90 | 43802 | 43794 | 43802 | 43794 | 43802 | 12.421793 | 9.919638 | 0.703221 | 0.681650 | 238.641435 | 7.463499 | 48.332815 | 0.302347 | average_usage | memory | False |  |
| same_second_excluded | P95 | 43802 | 43794 | 43802 | 43794 | 43802 | 9.124538 | 6.065933 | 0.680719 | 0.658126 | 268.161182 | 7.917708 | 45.525542 | 0.265544 | average_usage | memory | False |  |
| same_second_excluded | P99 | 43802 | 43794 | 43802 | 43794 | 43802 | 6.482623 | 3.456463 | 0.647587 | 0.619349 | 307.852369 | 8.692160 | 43.778386 | 0.234260 | average_usage | memory | False |  |
| same_second_excluded | ML | 43802 | 43794 | 43802 | 43767 | 43795 | 45.403480 | 45.518469 | 0.851615 | 0.846097 | 75.541130 | 1.297637 | 78.431738 | 1.068483 | average_usage | memory | False |  |
| same_second_excluded | Hybrid | 43802 | 43794 | 43802 | 43794 | 43802 | 3.635201 | 3.189352 | 0.627431 | 0.617822 | 329.010905 | 8.723426 | 20.853739 | 0.198144 | average_usage | memory | False |  |
| same_second_only | Request | 251 | 251 | 251 | 251 | 251 | 0 | 1.992032 | 0.307728 | 0.321312 | 610.571928 | 16.011878 | 0 | 0.082556 | average_usage | memory | False |  |
| same_second_only | Mean | 251 | 251 | 251 | 251 | 251 | 47.410359 | 44.621514 | 0.912557 | 0.865438 | 40.301843 | 2.477965 | 5.541268 | 0.221023 | average_usage | memory | False |  |
| same_second_only | P90 | 251 | 251 | 251 | 251 | 251 | 9.960159 | 4.382470 | 0.868766 | 0.805041 | 50.541734 | 3.365008 | 1.004443 | 0.068924 | average_usage | memory | False |  |
| same_second_only | P95 | 251 | 251 | 251 | 251 | 251 | 4.382470 | 2.390438 | 0.856813 | 0.785011 | 55.111501 | 3.907450 | 0.252901 | 0.023455 | average_usage | memory | False |  |
| same_second_only | P99 | 251 | 251 | 251 | 251 | 251 | 1.195219 | 1.195219 | 0.838511 | 0.743947 | 59.183476 | 4.413408 | 0.084160 | 0.005171 | average_usage | memory | False |  |
| same_second_only | ML | 251 | 251 | 251 | 251 | 251 | 67.729084 | 47.011952 | 0.963978 | 0.906534 | 8.274905 | 0.946155 | 17.839700 | 0.264092 | average_usage | memory | False |  |
| same_second_only | Hybrid | 251 | 251 | 251 | 251 | 251 | 1.195219 | 1.195219 | 0.838511 | 0.743947 | 59.183476 | 4.413408 | 0.084160 | 0.005171 | average_usage | memory | False |  |
| multi_instance | Request | 595 | 595 | 595 | 595 | 595 | 14.789916 | 13.445378 | 0.343835 | 0.331009 | 630.342064 | 26.741680 | 186.226479 | 1.620913 | average_usage | memory | False |  |
| multi_instance | Mean | 595 | 595 | 595 | 595 | 595 | 32.941176 | 28.403361 | 0.715792 | 0.673795 | 240.492781 | 10.657478 | 89.870551 | 1.223865 | average_usage | memory | False |  |
| multi_instance | P90 | 595 | 595 | 595 | 595 | 595 | 15.798319 | 10.924370 | 0.659468 | 0.622378 | 331.815226 | 11.387300 | 76.502110 | 1.085672 | average_usage | memory | False |  |
| multi_instance | P95 | 595 | 595 | 595 | 595 | 595 | 13.445378 | 8.739496 | 0.639131 | 0.598990 | 348.623342 | 11.884423 | 75.114819 | 1.070232 | average_usage | memory | False |  |
| multi_instance | P99 | 595 | 595 | 595 | 595 | 595 | 12.100840 | 8.067227 | 0.615734 | 0.569701 | 369.630278 | 12.417323 | 73.680764 | 1.063248 | average_usage | memory | False |  |
| multi_instance | ML | 595 | 595 | 595 | 595 | 595 | 31.932773 | 39.159664 | 0.833370 | 0.880951 | 81.568802 | 1.154789 | 60.533658 | 0.809912 | average_usage | memory | False |  |
| multi_instance | Hybrid | 595 | 595 | 595 | 595 | 595 | 5.546218 | 5.882353 | 0.597155 | 0.564868 | 378.973925 | 12.577392 | 34.659950 | 0.288891 | average_usage | memory | False |  |
| group_weighted | Request | 44053 |  |  |  |  | 21.216760 | 4.111972 | 0.460739 | 0.281964 | 362.674679 | 22.233622 | 195.034605 | 1.017021 | average_usage | memory | False | 9720 |
| group_weighted | Mean | 44053 |  |  |  |  | 36.881892 | 27.598035 | 0.721266 | 0.622870 | 195.310341 | 10.701615 | 89.291503 | 0.860636 | average_usage | memory | False | 9720 |
| group_weighted | P90 | 44053 |  |  |  |  | 15.730275 | 9.234626 | 0.658788 | 0.577736 | 283.950627 | 11.534822 | 59.587573 | 0.597694 | average_usage | memory | False | 9720 |
| group_weighted | P95 | 44053 |  |  |  |  | 13.274324 | 6.236901 | 0.642943 | 0.560695 | 308.664444 | 11.940020 | 57.049134 | 0.563863 | average_usage | memory | False | 9720 |
| group_weighted | P99 | 44053 |  |  |  |  | 11.384634 | 4.168754 | 0.621302 | 0.534196 | 339.778670 | 12.607378 | 55.462326 | 0.534916 | average_usage | memory | False | 9720 |
| group_weighted | ML | 44053 |  |  |  |  | 40.134100 | 40.522010 | 0.802010 | 0.813001 | 102.855131 | 1.499570 | 78.351731 | 1.615235 | average_usage | memory | False | 9720 |
| group_weighted | Hybrid | 44053 |  |  |  |  | 3.857815 | 3.774143 | 0.565147 | 0.532509 | 379.541753 | 12.661023 | 22.977180 | 0.444781 | average_usage | memory | False | 9720 |

#### Sensitivity — Google validation

Source: `reports/results/google_subset/task10_final_test/tables/validation_policy_comparison_target_period_sensitivity.csv`. Output location: header names below and each row’s policy/resource/model keys. Status and split are specified in the heading. Definitions: primary metrics above; prediction metrics below.

| policy | population | n_common_occurrences | result_status | row_count | valid_cpu_violation_count | valid_memory_violation_count | valid_any_resource_violation_count | valid_cpu_utilization_count | valid_memory_utilization_count | cpu_violation_pct | memory_violation_pct | any_resource_violation_pct | average_cpu_utilization | average_memory_utilization | average_cpu_waste | average_memory_waste | average_cpu_shortfall | average_memory_shortfall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Request | targets_within_validation_period | 225 | preliminary | 225 | 222 | 222 | 222 | 218 | 222 | 52.702703 | 40.540541 | 57.657658 | 0.630986 | 0.550247 | 0.914486 | 0.458779 | 2.250134 | 0.320531 |
| Mean | targets_within_validation_period | 225 | preliminary | 225 | 224 | 224 | 224 | 224 | 224 | 31.250000 | 35.267857 | 40.178571 | 0.462710 | 0.504067 | 2.085764 | 0.444397 | 1.595128 | 0.213317 |
| P90 | targets_within_validation_period | 225 | preliminary | 225 | 224 | 224 | 224 | 224 | 224 | 20.089286 | 20.982143 | 26.785714 | 0.357742 | 0.391995 | 5.971058 | 1.249096 | 0.905727 | 0.130024 |
| P95 | targets_within_validation_period | 225 | preliminary | 225 | 224 | 224 | 224 | 224 | 224 | 15.625000 | 19.196429 | 23.214286 | 0.308962 | 0.355092 | 10.743086 | 2.461662 | 0.512022 | 0.081327 |
| P99 | targets_within_validation_period | 225 | preliminary | 225 | 224 | 224 | 224 | 224 | 224 | 12.946429 | 15.625000 | 18.303571 | 0.257725 | 0.316483 | 25.039882 | 4.493954 | 0.380569 | 0.057829 |
| ML | targets_within_validation_period | 225 | preliminary | 225 | 225 | 225 | 225 | 225 | 225 | 32.444444 | 26.222222 | 36.888889 | 0.466405 | 0.437478 | 0.504970 | 0.173827 | 2.136009 | 0.311654 |
| Hybrid | targets_within_validation_period | 225 | preliminary | 225 | 225 | 225 | 225 | 225 | 225 | 12.888889 | 14.222222 | 17.777778 | 0.272111 | 0.289015 | 10.734024 | 2.457773 | 0.498104 | 0.108319 |
| Hybrid_P99 | targets_within_validation_period | 225 | preliminary | 225 | 225 | 225 | 225 | 225 | 225 | 10.666667 | 12.000000 | 14.222222 | 0.224157 | 0.258640 | 24.965773 | 4.480163 | 0.367821 | 0.085151 |

## 7.4 Analysis Across Datasets

### Other saved supporting experiments — scope boundaries

| Dataset / evidence | Verified saved finding and exact location | Split / metric | Status and caveat |
| --- | --- | --- | --- |
| Google earlier full-trace experiments | `reports/eval/GoogleCluster2019/summary_1d.csv`, `summary_1w.csv`, `tier=all`: Request/P95/P99 any-resource rates 0.9271647075 / 0.3089967881 / 0.2573670129 (1d); 0.9458868117 / 0.2287205909 / 0.1605130878 (1w) | Earlier notebook execution evaluation; ratios, not percent. See `notebooks/GoogleCluster2019/Experiments_1DayData.ipynb` cell 7 and `Experiments_1WeekData.ipynb` cells 3,7 | Supporting historical baseline results. `split=1d/1w` names dataset windows, not validation/test. Notebook code determines temporal holdout; waste is a sum, unlike primary average waste. Do not pool with final occurrence results or claim ML/Hybrid completion. |
| Azure Resource Central | `reports/eval/resource-central/tables/resource_central_baseline_metadata.csv`, sole row: 100,000 CPU readings / 100,000 VMs; bucket_accuracy=0.8711; mean P95-minus-mean CPU=6.9770170673 | Descriptive same-sample CPU bucket agreement; no temporal holdout in that metadata | Supporting CPU-only prototype. `notebooks/resource-central/resource_central.ipynb` cell 6 limits first CPU file to 100,000 readings; cells 7/23 derive percentiles/global thresholds on same sample. Cell 26 has a separate random-split RF classifier prototype; metadata bucket_accuracy is not that model’s held-out score. No verified recurrence-based memory/Hybrid final evaluation. One reading per VM makes per-VM percentile claims especially limited. |
| Azure LLM / Splitwise | `reports/eval/splitwise/azure_llm_10s_test_summary.csv`, code mean/P95/P99 violation_rate=0.3333333333 / 0.0416666667 / 0; conversation mean/P95/P99=0.0140845070 / 0 / 0 | Saved test; 24 code and 71 conversation 10-second token-demand windows; `notebooks/splitwise/azure_llm_inference.ipynb` cells 5,8 | Completed fixed-capacity baseline experiment, not CPU/memory validation. Violation compares TotalTokens to fixed train-derived capacity; utilization actual/capacity is unbounded. No current saved ML/Hybrid evaluation. Some notebook output paths differ from committed CSV location and plotting uses an author-specific absolute path. |
| ModServe | `reports/eval/modserve/tables/modserve_test_baseline_summary.csv`: Fixed Monolith / Fixed Decoupled / Reactive Decoupled underprovision_rate=0.0472222222 / 0.0527777778 / 0.2847222222; avg provisioned units=19 / 19 / 5.3763888889 | Saved test, 720 five-minute windows; `modserve_val_baseline_summary.csv` separately holds validation; notebook `notebooks/modserve/02_modserve_5min_windows_and_baselines.ipynb` cell 13 defines training P95 fixed levels | Completed capacity replay support. Required/provisioned image/text units depend on calibrated capacities, not measured per-role CPU/memory peaks or real serving latency. Fixed/reactive baselines are not TraceAdvisor ML/Hybrid. |
| Alibaba 2018 and Azure canonical adapter concepts | `docs/data/old_dataset_semantics_alibaba2018_azure.md`, `old_adapter_analysis_alibaba2018_azure.md`, `traceadvisor_external_dataset_capability_matrix.csv` | Integration/feasibility evidence, not authoritative final test | No saved completed baseline+ML+Hybrid recurring-role final evaluation found. Do not equate an adapter or feasibility analysis with full validation. |

Cross-platform comparability: compare the qualitative history/ML/Hybrid trade-off and implementation capability. Do not compare raw CPU/memory waste, RMSE or R² as rankings across Google and Alibaba: different units, populations, target scopes, recurrence keys, filtering, selection criteria and Hybrid safeguards. Even percentage violation rates describe different events and cannot be pooled into a common accuracy score. Within each dataset’s fixed split, the policies are substantially comparable with explicit denominator caveats. Alibaba targets are split-isolated; Google validation targets are not.

## 7.5 Discussion of Findings

### Findings supported by the primary saved tables

- Google final test: Hybrid any-resource violation 11.583012% versus P95 17.374517% and selected P99 14.671815%; CPU waste 7.639681 versus P95 7.616189 and P99 17.482997. P99 has lower CPU violation (9.266409%) than Hybrid (10.424710%). Use resource-specific qualifications, not “Hybrid wins every metric.” Source: Google final policy table above; status: saved corrected final test (documented rerun after the Task 10 target correction).
- Alibaba final test: Hybrid memory violation 3.177990% versus P99 3.443579%; memory waste 8.698869 versus 8.667781 GB. Request is 3.164370%, numerically close but not an exact tie (Hybrid is now 0.014 points higher). Hybrid CPU violation 3.621296% versus P99 6.452492%. Source: Alibaba final table; CPU is average-usage sizing only.
- ML-only has lowest average waste in each saved final table, but high violation rates; lower average waste alone does not establish a good recommendation. Model accuracy and provisioning reliability measure different goals.
- min_runs affects fallback: Google P99 validation any-resource violation rises from 18.303571%@1 to 26.576577%@10; Alibaba P99 memory violation falls from 8.742780%@1 to 5.576553%@10 (check exact source CSV for full precision). Requests differ between datasets, explaining why more fallback has different effects. These are validation candidate observations, not causal experiments or test tuning.
- History coverage (added 16 Nov 2026): fallback rows among evaluated final-test rows are Google 9 of 259 (Table 5.3) and Alibaba memory 11,036 of 44,053 (Table 5.4). Per workload, the last test run (target status `no_next_occurrence`) falls back for 233 of 472 Google workloads (`data/processed/google_subset_v1/test_occurrences.parquet`, rows with both targets null, `uses_history_memory_p95 = False`) and 19,341 of 25,232 Alibaba workloads (`data/processed/alibaba_gpu_v2020_final_test/final_test_predictions.parquet` joined on `role_key` + `occurrence_id` to Task 6 `recommendations_test.parquet`, `uses_history_memory_p99 = False`). Computed from recommendation flags only; no test target values were read. Outcomes of history versus fallback rows are not analysed (Task 14).

### Leakage, artifact integrity and incomplete evidence

Google target correction (Task 10, #115): the 29 Oct run built targets before the split (`docs/data/google_subset_pipeline_analysis.md` F1–F4), so of its 329 scored validation occurrences 104 targeted test-period outcomes, and 338 training targets came from later periods. Notebook 04 now builds targets inside each split; `task10_correction/leakage_audit.csv` and `make_task10_comparison.py` recompute every target from the full occurrence table and confirm that only those targets were nulled and no target value or baseline recommendation changed. Validation selection is unchanged (P99@1); its any-resource violation moves from 21.95% (329) to 18.30% (225) because the removed 104 were harder to cover (P99 29.81% on them), not because the policy changed. The models kept their families and hyperparameters and were refitted on 210 / 208 fewer rows. D-3 reran the freeze and the one-time final test (`task10_final_test/README.md`): the five baselines are identical to the 29 Oct test; ML any-resource 32.82% → 30.12%, Hybrid 12.36% → 11.58% (seven and two of 259 occurrences). The sensitivity table above now equals the main validation table (no validation target lies in the test period).

N05 explicitly restricts primary training labels to train-period target starts and final refit labels to validation end; do not apply the older analysis’s “all training labels leak” finding to the selected current model. Boundary eligibility is by target start, not proof that every target’s lifetime peak was observable by that timestamp.

Google frozen inputs: all 13 `input_sha256` entries in `reports/results/google_subset/task10_final_test/decision_manifest.json` match the corrected files they were frozen from, and the Task 12 bundle and the UI export verify the manifest and its inputs by checksum. Notebook 05 also records the SHA-256 of every Notebook 04 file it read (`input_artifact_sha256`).

Alibaba integrity: all report-folder files present and listed in `ml/SHA256SUMS` and `final_test/SHA256SUMS` match their saved hashes; ML manifest hash also matches the final run record. Model binaries and row-level prediction Parquets are absent from those report copies by design; checksums alone do not verify unavailable files. Full canonical raw-data reconciliation is documented in `docs/data/alibaba_gpu_2020_adapter_results.md`, not independently rerun here. No expensive rebuild or environment reproduction was attempted.

Other limitations: small Google scoring populations and Kaggle sampling; abnormal Google execution endings remain in its reference pipeline; Alibaba selection excludes failed/incomplete jobs and missing/partial sensor coverage, with most eligible roles single-instance. Missing Alibaba CPU must remain excluded resource-by-resource, never zero-filled or interpreted as CPU peak. Old inspection/design documents contain preliminary counts (including 42,104 validation / 44,087 test) and stale future-work status; current target metadata and final tables supersede those counts. No saved confidence intervals, repeated seeds, online deployment benefit, monetary saving, measured runtime/throughput benchmark or current learned feature-importance evidence supports such claims.

### Existing figures and recommended chapter visuals (no figures generated)

| Priority / subsection | Reuse or recommended table | Source / caveats |
| --- | --- | --- |
| 1 — 7.2.1 baseline comparison | Recommended final-test table of Request/Mean/P90/P95/P99: resource and any-resource violation, average waste, valid counts; keep a separate validation selection table | Google CSVs above. Existing `reports/results/google_subset/figures/fig_google_baseline_candidates.png` shows validation candidates, not final test. |
| 2 — 7.2.2 ML and Hybrid | Recommended two tables: validation CPU/memory DT/RF/XGBoost model accuracy; final-test Request/P95/P99/ML/Hybrid provisioning performance | Existing `reports/results/google_subset/figures/fig_google_test_tradeoff.png` and `fig_google_val_vs_test.png`. Separate split panels/captions; indicate leakage and differing denominators. |
| 4 — 7.4 cross-platform | Recommended semantic comparison table and separate dataset panels for policies | Existing `reports/results/alibaba_gpu_2020/figures/fig_alibaba_test_tradeoff.png`, `fig_alibaba_ml_candidates.png`, `fig_alibaba_baseline_candidates.png`, `fig_alibaba_val_vs_test.png`. Label CPU average usage and GB memory; no pooled resource-unit axis or shared CPU safety ranking. |
| Supporting only | Existing ModServe, Splitwise and Resource Central plots in `reports/eval/{modserve,splitwise,resource-central}/figures/` | Use only if prototype scope is explicitly useful; they do not extend the main full-validation claim. |

The seven primary Google/Alibaba figure files are present. `reports/results/make_results_figures.py` is the source-table-to-figure mapping. The Google figures were regenerated on 5 December 2026 from the corrected tables into `reports/results/google_subset/task10_final_test/figures/` and copied to `figures/fig_7_1.*` and `fig_7_2.*` (visually inspected; the ML label offset in the CPU panel was adjusted to avoid overlap). The Alibaba figures are existing artifacts and were not regenerated. Primary CSV tables take precedence over figure labels and prose. In `googlepipeline_finalrun.md`, P95 17.38% and Request 54.48% in some prose are inconsistent with direct two-decimal rounding of the CSV (17.37%, 54.47%); use CSV values.

### Current chapter mapping (after review, 30 Oct 2026)

- §7.1 Azure supporting studies: Resource Central VM-level comparison, Splitwise and ModServe test summaries (sources above); no Table 7.1.
- §7.2 Google: Table 7.1 (final-test baselines), Table 7.2 (ML/Hybrid), Figure 7.1 (`figures/fig_7_1.png` = `fig_google_baseline_candidates.png`), Figure 7.2 (`figures/fig_7_2.png` = `fig_google_test_tradeoff.png`). Metric definitions refer to Chapter 4 §4.3. No §7.2.3.
- §7.3 Alibaba: Table 7.3 (validation and final test, with CPU waste from `average_cpu_waste`), Figure 7.3 (`figures/fig_7_3.png` = `fig_alibaba_test_tradeoff.png`, memory left, CPU right). Sensitivity paragraph from `final_test/final_test_sensitivity.csv` rows `multi_instance` and `group_weighted`.
- §7.4 Google and Alibaba only: Table 7.4 (measurement scope); cross-dataset findings (Hybrid vs safeguard, ML alone, requests) and the `min_runs` contrast from `google_subset/task10_correction/baseline_validation_comparison.csv` (P99 any-resource 18.304% @1, 26.577% @10) and `alibaba_gpu_2020/baselines/validation_comparison.csv` (P99 memory 8.743% @1, 5.577% @10). Request memory waste 22.313 / Hybrid 8.699 = 2.57×.
- §7.5 Discussion and limitations: the Google target correction and documented rerun (before/after), small Google sample, Alibaba eligibility and single-instance share, no feature importance, no confidence intervals or deployment measurements.
- PNGs are copies of `reports/results/*/figures/`; regenerate there with `reports/results/make_results_figures.py` and recopy.
- Citations: [Wilkes 2019] and [Alibaba 2020], mapped to [7] and [19] in `references.md` at assembly.
