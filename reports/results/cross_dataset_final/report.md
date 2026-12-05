# Cross-dataset reporting — Task 12 PR 2

Raw violation, utilization, accuracy and CPU percentages must not be compared or ranked across datasets: units, workload scope and targets differ.

Reporting validation is separate from experimental verification. Published bytes and metadata are checked; external physical artifacts and historical execution are not independently reproduced.

Final project completion remains pending documented dataset decisions.

[Dataset status](dataset_status.md) · [Contract comparison](contract_comparison.md) · [Comparability](comparability.md) · [Evidence](evidence_status.md) · [Limitations](limitations.md) · [Conclusions](conclusions.md) · [Artifact manifest](artifact_manifest.json)

## google_clusterdata2019

Google results are the Task 10 corrected final test: split-isolated targets (decision D-1) and one final-test run on frozen decisions (decision D-3). The earlier 29 Oct 2026 final test is superseded. F7/F8 limitations remain.

- Subset scale limits how far the Google results generalize to the full ClusterData2019 trace.
- The small validation population limits confidence in model and policy selection.

Task 10 before/after comparison: `reports/results/google_subset/task10_correction/README.md`. Corrected final test: `reports/results/google_subset/task10_final_test/README.md`.

### cpu: peak outcomes

Status: **documented_outcome**. [Table](google_clusterdata2019/01_cpu.md) · [Figure](google_clusterdata2019/01_cpu.svg)

### memory: peak outcomes

Status: **documented_outcome**. [Table](google_clusterdata2019/02_memory.md) · [Figure](google_clusterdata2019/02_memory.svg)

### any_resource: peak outcomes

Status: **documented_outcome**. [Table](google_clusterdata2019/03_any_resource.md) · [Figure](google_clusterdata2019/03_any_resource.svg)

## alibaba_gpu_v2020

Authoritative published November 15 Alibaba run. Published reporting bytes and metadata are validated; unavailable physical artifacts, inference reproduction and historical execution are not independently reproduced.

- Eligibility rules introduce selection bias by restricting evaluation to roles that meet recurrence, telemetry and other inclusion requirements.
- Low sensor coverage on multi-instance roles limits what the observed usage captures for those roles.
- The roughly 50-day telemetry window limits assessment of longer-term behavior.
- Same-second targets can include occurrences with identical timestamps, limiting claims about strictly later occurrences.
- CPU targets represent lifetime average usage and do not measure peak demand.

### memory: peak outcomes

Status: **published_evidence_validated**. [Table](alibaba_gpu_v2020/01_memory.md) · [Figure](alibaba_gpu_v2020/01_memory.svg)

### cpu: average-usage sizing, not peak safety

Status: **published_evidence_validated**. [Table](alibaba_gpu_v2020/02_cpu.md) · [Figure](alibaba_gpu_v2020/02_cpu.svg)

[Sensitivity results](alibaba_gpu_v2020/sensitivity.md): same-second, multi-instance and group-weighted source summaries.

## alibaba_clustertrace2018

Task 9 demonstration outcome and validated sample metadata are not supplied. No next-occurrence or recommendation results are reported.

No evaluation numbers reported.

## azure_public_vm_v2

Existing feasibility analysis supports deferring integration. Dataset V1/V2 identity needs reconciliation; observed memory and official recurrence are unavailable. No Task 11 Stage 2 results are reported.

No evaluation numbers reported.
