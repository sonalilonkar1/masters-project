# Reporting limitations

Verified published bytes and metadata do not establish historical execution or inference reproduction.

Final project completion remains pending documented dataset decisions.

## google_clusterdata2019

Google results are the Task 10 corrected final test: split-isolated targets (decision D-1) and one final-test run on frozen decisions (decision D-3). The earlier 29 Oct 2026 final test is superseded. F7/F8 limitations remain.

- Subset scale limits how far the Google results generalize to the full ClusterData2019 trace.
- The small validation population limits confidence in model and policy selection.
- external_physical_artifact_bytes: UNVERIFIED: not inspected by reporting
- historical_exactly_once_execution: not independently observed
- scientific_inference_reproduction: UNVERIFIED
- F7/F8: abnormal/incomplete records and multi-machine aggregation remain limitations.
- Corrected under Task 10 (D-1, D-3); the 29 Oct 2026 final test is kept unchanged as the superseded earlier record.

## alibaba_gpu_v2020

Authoritative published November 15 Alibaba run. Published reporting bytes and metadata are validated; unavailable physical artifacts, inference reproduction and historical execution are not independently reproduced.

- Eligibility rules introduce selection bias by restricting evaluation to roles that meet recurrence, telemetry and other inclusion requirements.
- Low sensor coverage on multi-instance roles limits what the observed usage captures for those roles.
- The roughly 50-day telemetry window limits assessment of longer-term behavior.
- Same-second targets can include occurrences with identical timestamps, limiting claims about strictly later occurrences.
- CPU targets represent lifetime average usage and do not measure peak demand.
- **UNVERIFIED:** Task 4 split isolation / history timing / target-value consistency on test rows — Task 8 deliberately does not reopen test target values. Test-side value-level checks are therefore inherited from the frozen Task 4 artifact checksums and metadata, not independently recomputed here.
- **UNVERIFIED:** Task 7 model-prediction reproduction on the real test feature rows — The verifier checks the locked model checksums, feature-order lock, saved prediction artifact checksum and run provenance, but does not rerun model inference in Task 8.
- external_physical_artifact_bytes: UNVERIFIED: not inspected by reporting
- historical_exactly_once_execution: recorded integer-one counters; not independently observed
- scientific_inference_reproduction: UNVERIFIED
- november_10_byte_equivalence: UNVERIFIED: old and new physical bundles not compared
- Run history across earlier decisions remains an upstream follow-up.
- Scientific execution environment differs from the repository lock file.
- Task 8 reporting receipt records a dirty source tree; no clean reproduction is claimed.

## alibaba_clustertrace2018

Task 9 demonstration outcome and validated sample metadata are not supplied. No next-occurrence or recommendation results are reported.


## azure_public_vm_v2

Existing feasibility analysis supports deferring integration. Dataset V1/V2 identity needs reconciliation; observed memory and official recurrence are unavailable. No Task 11 Stage 2 results are reported.
