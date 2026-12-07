# Chapter 1. Project Overview

## 1.1 Introduction

Modern cloud and AI clusters often experience inefficient resource utilization because users must estimate CPU and memory requirements before execution. To avoid under-provisioning, which can lead to out-of-memory (OOM) events, eviction, or job failure, users tend to request more resources than their workloads actually need. This results in over-provisioning and unused resource capacity in shared clusters [1].

Production workload traces provide historical resource usage information that can help improve future allocation decisions. Studies such as Resource Central demonstrate that workload behavior can remain consistent across executions, making historical data useful for resource prediction [2]. Similarly, Accordia shows that recurring workloads can be optimized using information from previous executions [3]. These findings support the use of historical workload data to guide resource allocation decisions.

TraceAdvisor addresses resource allocation inefficiencies by providing CPU and memory recommendations before job submission. The framework uses historical execution data to identify recurring workloads, analyze resource usage patterns, and generate recommendations that account for higher resource demands. By providing guidance before execution rather than relying on runtime adjustments, TraceAdvisor aims to reduce unnecessary resource allocation while maintaining workload reliability.

## 1.2 Problem Statement

Existing resource management approaches attempt to address inefficient resource allocation through runtime optimization, provider-side scheduling, and configuration recommendations. For example, Flex proposes a runtime resource manager that uses oversubscription to improve resource utilization [1]. However, this approach operates after job submission and does not provide users with resource recommendations before execution. Similarly, QoS-Based Pricing and Scheduling focuses on provider-side pricing and scheduling rather than resource estimation before job submission [4].

Configuration recommendation systems also use historical workload behavior to improve resource allocation. Accordia, for example, optimizes cloud configurations for recurring batch workloads using Gaussian Process Upper Confidence Bound (GP-UCB) [3]. However, this approach relies on configuration search and online experimentation rather than directly providing resource recommendations from historical execution data.

Although existing studies demonstrate that historical workload data can support resource prediction and optimization, many approaches operate at runtime, require scheduler integration, or depend on online experimentation. As a result, there remains a need for a lightweight, offline system that uses historical data from recurring workloads to provide CPU and memory recommendations before job submission without requiring scheduler modifications or online profiling.

## 1.3 Literature Review

### 1.3.1 Over-Provisioning and Resource Allocation

Multiple trace studies show that users frequently request more resources than their workloads actually consume, leading to inefficient resource utilization. For example, Flex analyzes Google cluster traces and identifies significant differences between requested and actual resource usage [1].

Similarly, Google Cluster Deep Dive analyzes ClusterData 2019 and identifies relationships between job failures, user behavior, and inefficient resource management [5]. The Azure Waste Case Study also examines production workloads and identifies widespread resource underutilization across Azure infrastructure [6]. Together, these studies show that resource inefficiencies can be identified and measured using historical workload traces.

The QoS-Based Pricing and Scheduling study further explains how uncertainty in resource requirements encourages users to over-provision to avoid job failures or performance issues [4]. Although the study focuses on provider-side pricing and scheduling, it highlights how resource decisions made before job submission contribute to inefficiency. These findings support TraceAdvisor's approach of providing pre-execution CPU and memory recommendations to reduce unnecessary resource allocation while maintaining workload reliability.

### 1.3.2 Datasets and Trace Foundations

Production workload traces provide historical resource usage data that can be used to understand workload behavior and support future resource allocation decisions. Resource Central, a large-scale Microsoft study of Azure production VM workloads, demonstrates that historical workload behavior can support resource prediction and management [2].

The primary dataset used in TraceAdvisor is Google ClusterData 2019 [7], which contains job and task lifecycle events, resource requests, and observed resource usage from production clusters. This project uses a publicly available 31-day sample of it [8]. These records allow TraceAdvisor to reconstruct workload executions, identify recurring jobs, and analyze CPU and memory usage patterns to support resource recommendations.

Alibaba GPU 2020 [19] serves as a second production dataset, extending the evaluation to recurring machine learning workloads. Weng et al. [9] examined Alibaba's Platform for Artificial Intelligence (PAI) workload traces and highlighted resource management challenges, such as low GPU utilization, varying workload demands, and CPU bottlenecks. TraceAdvisor uses Alibaba's recurring workload information and available CPU and memory measurements to evaluate resource recommendations in a different production environment.

Other production trace studies provide further evidence of resource allocation inefficiencies. Azure VM traces provide additional production workload data [10]. The Philly GPU Cluster study also identifies GPU underutilization and scheduling challenges in deep learning workloads [11]. Splitwise and ModServe also demonstrate that AI workloads have different resource demands across processing stages [12], [13]. These studies highlight the importance of understanding workload behavior when making resource allocation decisions.

Together, these studies show that historical workload traces can provide useful information for identifying recurring patterns, measuring resource usage, and improving resource allocation decisions. By using Google ClusterData 2019 and Alibaba GPU 2020, TraceAdvisor applies historical workload profiling and pre-execution resource recommendation methods to two different production workload environments.

### 1.3.3 Existing Resource Recommendation Approaches

Existing resource recommendation approaches focus on trace-driven workload optimization, optimizing configurations for recurring workloads, and using historical data and percentiles to improve resource management. Trace-driven studies show that execution traces can support batch workload optimization offline, even when live deployment is not feasible [14]. However, such studies do not provide CPU and memory recommendations before execution.

Configuration optimization studies such as Accordia, CherryPick, and Scavenger use search-based optimization to identify suitable cloud configurations [3], [15], [16]. Accordia focuses on recurring batch workloads, while Scavenger extends configuration optimization to machine learning workloads. However, these approaches rely on configuration search or online experimentation, whereas TraceAdvisor uses historical execution data to generate resource recommendations without requiring additional workload executions.

Other studies demonstrate the value of historical resource usage and percentile-based methods. Resource Central uses historical Azure VM workload data to support resource management decisions [2]. Azure downsizing research also uses percentile-based CPU estimates to guide resource allocation decisions [17]. Similarly, TailGuard demonstrates the importance of high-percentile objectives, such as P95 and P99, for managing rare performance events [18]. These findings support TraceAdvisor's use of historical resource profiles and percentile-based safeguards.

However, existing approaches often focus on runtime scheduling, configuration optimization, or provider-side resource management. TraceAdvisor differs by combining historical profiling, statistical baselines, and machine learning predictions into an offline framework that provides CPU and memory recommendations before job submission.

### 1.3.4 Research Gap

The literature establishes three consistent findings: (1) over-provisioning and slack are widespread across major cloud platforms such as Google and Azure; (2) production traces contain historical resource usage data, and recurring workloads often show predictable patterns across executions; and (3) offline trace-driven evaluation provides a practical way to study resource allocation at scale.

However, a gap remains in existing resource management approaches. Although these approaches demonstrate that historical data and percentile-based methods can improve resource management, they do not directly address the need for lightweight, offline resource recommendations before job submission. In particular, the reviewed literature does not establish an approach that combines historical profiling of recurring workloads, CPU and memory recommendations, and percentile-based safeguards without requiring scheduler modifications or online profiling.

TraceAdvisor addresses this gap by using historical workload traces to identify recurring jobs, analyze resource usage patterns, and generate CPU and memory recommendations with a historical safeguard before execution. The framework uses historical percentiles to account for higher resource demands while aiming to reduce unnecessary resource allocation. By operating independently of existing schedulers, TraceAdvisor provides a way to evaluate pre-execution resource recommendations across different production workload environments without requiring changes to the scheduling system.

## 1.4 Project Objectives and Scope

The primary objective of TraceAdvisor is to develop an offline, trace-driven decision support system that generates pre-execution CPU and memory resource recommendations for recurring cluster workloads. The goal is to reduce over-provisioning and improve resource efficiency while maintaining a low risk of under-provisioning to support workload reliability.

TraceAdvisor processes historical workload records into structured datasets containing resource requests, observed resource usage, execution duration, and recurring workload identifiers. The recommendations are the mean and the 90th, 95th and 99th percentiles of earlier usage, a machine learning (ML) prediction from historical statistics such as usage variability, and a Hybrid policy that takes the larger of the ML prediction and a historical percentile (the 95th on Google and the 99th on Alibaba). Hybrid is the name this project gives to its own policy, because the policy combines a learned prediction with a historical safeguard; it is not an existing product or trademark. In this report, Hybrid with a capital letter refers to this policy and to its label in tables and figures, while "hybrid policy" in lowercase refers to such combinations in general. The project also aims to evaluate the effectiveness of these resource recommendations through chronological trace replay. Performance is measured using violation rate, shortfall, waste, and utilization metrics to assess the balance between resource efficiency and workload reliability.

The project uses Google ClusterData 2019 as the primary reference dataset and Alibaba GPU 2020 as a second production workload dataset. Google ClusterData 2019 supports historical profiling and peak CPU and memory resource recommendations for recurring workloads. Alibaba GPU 2020 extends the framework to recurring machine learning workloads, using available CPU and memory measurements to evaluate resource recommendations in a different cluster environment; because Alibaba records CPU only as an average over each instance's lifetime, its CPU results describe average-usage sizing rather than peak demand. Since the datasets differ in workload structure and resource measurements, the framework uses dataset-specific processing and evaluation methods. TraceAdvisor operates as a non-intrusive advisory system using offline historical data and does not require modifications to existing schedulers.

## 1.5 Project Contributions

TraceAdvisor contributes a trace-driven framework that provides pre-execution CPU and memory resource recommendations for recurring cluster workloads. By using historical workload behavior, the framework aims to reduce unnecessary resource allocation while accounting for the risk of under-provisioning.

A primary contribution is the development of a workload processing and profiling pipeline using Google ClusterData 2019. Raw trace records are transformed into structured occurrence-level summaries containing resource requests, observed CPU and memory usage, execution duration, and recurring workload identifiers. These profiles support the comparison of original user-requested resources (Request), historical baselines, machine learning predictions, and the Hybrid policy, which combines learned predictions with historical safeguards.

TraceAdvisor also extends the original Google ClusterData 2019 pipeline by incorporating the Alibaba GPU 2020 production workload trace. A dataset-specific adapter was developed to transform Alibaba's job, task, instance, and resource monitoring records into a standardized format while preserving differences in resource measurements. The integration includes workload eligibility filtering, handling of missing data, validation of source and output records, and reproducible dataset generation. The adapter was run on the full official Alibaba tables, and its output was reconciled with the source row counts, providing a foundation for applying historical profiling and resource recommendation methods to a second production workload environment.

Finally, TraceAdvisor includes a time-aware evaluation framework that compares resource recommendations against observed workload demand. Chronological training, validation, and test splits are used to preserve temporal consistency, and every selection decision is locked before the test period is scored once. The evaluation also accounts for differences in CPU and memory measurements across datasets, allowing each workload environment to be evaluated using its available resource information. On both datasets, the Hybrid policy had fewer violations than its historical safeguard at almost the same waste. Together, these contributions establish a reproducible framework for generating and evaluating pre-execution resource recommendations across different production workloads.

The rest of the report is organized as follows. Chapters 2 and 3 present the architecture and the technologies and datasets, Chapters 4 and 5 the design and implementation, and Chapter 6 testing and verification. Chapter 7 presents and discusses the results, Chapter 8 covers operations and reproducibility, and Chapter 9 concludes.
