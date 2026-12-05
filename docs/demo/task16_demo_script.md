# Task 16 Recommendation Web UI Demo Script

## Pre-demo checks

1. From the repository root, start the verified bundle:
   ```bash
   uvicorn --factory src.service.api:create_app
   ```
2. Open `http://127.0.0.1:8000/`.
3. Confirm the header says **Bundle: verified** and there is no development-data warning.
4. Keep the API local and read-only; do not run any training or evaluation pipeline during the demo.

## 1. Google workload with history

1. Select **Google ClusterData 2019**.
2. Keep the default filter that shows workloads whose latest recommendation uses history.
3. Search for and select this verified workload ID (the workload in Figure 8.1):
   ```text
   DrrEIEWkWuW7RrZwpHLCN0k0A2J0usJeyt3wtqzZ7Kk=||mOIaNf8mXWKMT1ODsgfz3yhpFBedgNmcMaskvu55SBc=
   ```
4. Start on **Restrictive (Hybrid)** and point out:
   - recommended CPU and memory beside the original request;
   - per-resource basis and earlier-run count;
   - the rule description and safeguard;
   - dataset-wide policy evidence and bundle provenance.
5. Switch to **Balanced (P95)** and **Efficient (P90)**, then return to Restrictive. For the latest run, Restrictive and Balanced give the same values, because the ML prediction is below the P95 safeguard and Hybrid = max(ML, P95) takes P95. Efficient recommends about half as much CPU and memory. Explain that the risk mapping is configuration-driven and the UI does not calculate recommendations.
6. Scroll to **Workload history**. Explain that each point compares the recommendation made at run *i* with the usage of run *i + 1*, and that missing next-run actuals are never plotted as zero. This workload has 29 history points, 28 of them scored: none are exceeded at Restrictive or Balanced, while Efficient is exceeded on 2 CPU runs and 1 memory run.
7. Optional, limited history: search for this workload, which has one run and no scored next run. All three risk levels return the same values and the history shows **No scored runs yet**.
   ```text
   37PCLcw7Pk+5gWx69UDz5rMdS11rIzMiH4tmy3q9KD0=||SMWeTqWUC1cS5n78mMGLIih7UJ4/soj+6aYdgJKfX4g=
   ```

## 2. Alibaba workload with history

1. Switch to **Alibaba GPU 2020**.
2. Search for and select this verified workload ID:
   ```text
   0003dcb8ee660505a333d421ad89fae7||tensorflow
   ```
3. Point out that **memory is displayed before CPU** and CPU is labelled **Average usage, not peak**.
4. Show all three risk levels and the per-resource basis/history counts.
5. Show the history charts and policy comparison.

## 3. Request-fallback case

Use this verified-bundle workload; do not switch bundles or restart the server:

```text
00039482c2376467c5b859226df60db0||PyTorchWorker
```

1. Select Alibaba and enable **Show all workloads**.
2. Select the workload ID above.
3. Show the request-fallback explanation: CPU is 1,800 percent of vCPU and memory is 58.59375 GB, and all three risk levels currently return those request values.
4. Show the empty-history message: **No scored runs yet: this workload has not run again in the test period.**
5. Explain that Request fallback is different from the Hybrid safeguard: when Hybrid uses the original request as its safeguard, the final Hybrid value is `max(ML prediction, request safeguard)`.

## 4. Policy comparison

1. Keep the verified-bundle server running.
2. Select Google.
3. Show CPU and memory policy-comparison charts and tables for all seven policies.
4. Point out the Restrictive, Balanced and Efficient mappings and the Google-only any-resource violation view.
5. Emphasize that datasets are never combined or ranked against one another.

## 5. Close

Summarize that TraceAdvisor is an offline, historical replay system: the UI serves frozen, checksummed final-test results through a read-only API. It is not a live scheduler or live recommendation service.
