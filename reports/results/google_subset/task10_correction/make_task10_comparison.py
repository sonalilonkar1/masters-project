"""Task 10 (#115): before/after comparison and leakage audit for the Google subset.

"Before" is the published record committed in reports/results/google_subset/
(the run whose inputs are hashed in decision_manifest.json). "After" is the
corrected, split-isolated Notebook 04/05 output in data/processed/google_subset_v1/.

The script only reads those files, writes small CSV/JSON outputs next to itself,
and copies the corrected metadata and validation tables. It computes no test
metric. Test target columns are read only to count available targets per split.
Run with the locked environment:

    ~/venvs/traceadvisor-lock/bin/python reports/results/google_subset/task10_correction/make_task10_comparison.py
"""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import pandas as pd

OUT_DIR = Path(__file__).resolve().parent
REPO_ROOT = OUT_DIR.parents[3]
PUBLISHED_DIR = REPO_ROOT / "reports" / "results" / "google_subset"
DATA_DIR = REPO_ROOT / "data" / "processed" / "google_subset_v1"

TARGET_TIME_COL = "target_next_occurrence_start_time_us"
TARGET_CPU_COL = "target_cpu_next_occurrence_peak_ncu"
TARGET_MEMORY_COL = "target_memory_next_occurrence_peak_normalized"
NULL_REASON_COL = "target_null_reason"
OTHER_SPLIT = "next_occurrence_in_other_split"
NO_NEXT = "no_next_occurrence"

SPLIT_FILES = {
    "train": "train_occurrences.parquet",
    "validation": "val_occurrences.parquet",
    "test": "test_occurrences.parquet",
}

# Corrected artifacts whose checksums are recorded for this run.
CHECKSUMMED_ARTIFACTS = [
    "train_occurrences.parquet",
    "val_occurrences.parquet",
    "test_occurrences.parquet",
    "train_features.parquet",
    "val_features.parquet",
    "test_features.parquet",
    "metadata.json",
    "baseline_validation_comparison.csv",
    "ml_feature_manifest.json",
    "ml_tuning_results.csv",
    "ml_cv_summary.csv",
    "ml_validation_model_comparison.csv",
    "ml_metadata.json",
    "val_ml_predictions.parquet",
    "test_ml_predictions.parquet",
    "n05_locked_models/cpu_random_forest.joblib",
    "n05_locked_models/memory_random_forest.joblib",
]

# Notebook 04 files that Notebook 05 reads and must record in
# ml_metadata.json["input_artifact_sha256"].
N05_REQUIRED_N04_INPUTS = [
    "train_occurrences.parquet",
    "val_occurrences.parquet",
    "test_occurrences.parquet",
    "metadata.json",
    "baseline_validation_comparison.csv",
]

# Corrected small files copied next to this script (source -> copy name).
COPIED_ARTIFACTS = {
    "metadata.json": "n04_metadata.json",
    "ml_metadata.json": "n05_ml_metadata.json",
    "baseline_validation_comparison.csv": "baseline_validation_comparison.csv",
    "ml_validation_model_comparison.csv": "ml_validation_model_comparison.csv",
}

BASELINE_METRICS = [
    "valid_any_resource_violation_count",
    "cpu_violation_pct",
    "memory_violation_pct",
    "any_resource_violation_pct",
    "average_cpu_waste",
    "average_memory_waste",
]
SELECTION_SORT = [
    "any_resource_violation_pct",
    "max_resource_violation_pct",
    "sum_resource_violation_pct",
    "average_cpu_waste",
    "average_memory_waste",
    "min_runs",
    "policy",
]
ML_METRICS = ["validation_rows", "mae", "rmse", "r2", "log_rmse", "log_r2"]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as file:
        for chunk in iter(lambda: file.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_json(path: Path) -> dict:
    with open(path, "r", encoding="utf-8") as file:
        return json.load(file)


def rank_baselines(comparison: pd.DataFrame) -> pd.DataFrame:
    """Notebook 04 validation-only selection order (cell 41), unchanged."""
    ranked = comparison.copy()
    ranked["max_resource_violation_pct"] = ranked[
        ["cpu_violation_pct", "memory_violation_pct"]
    ].max(axis=1)
    ranked["sum_resource_violation_pct"] = (
        ranked["cpu_violation_pct"] + ranked["memory_violation_pct"]
    )
    ranked = ranked.sort_values(SELECTION_SORT, kind="mergesort").reset_index(drop=True)
    ranked["selection_rank"] = range(1, len(ranked) + 1)
    return ranked


def baseline_before_after(before: pd.DataFrame, after: pd.DataFrame) -> pd.DataFrame:
    keys = ["min_runs", "policy"]
    rb = rank_baselines(before)[keys + ["selection_rank", "n_common_evaluation_occurrences"] + BASELINE_METRICS]
    ra = rank_baselines(after)[keys + ["selection_rank", "n_common_evaluation_occurrences"] + BASELINE_METRICS]
    merged = rb.merge(ra, on=keys, how="outer", suffixes=("_before", "_after"), validate="one_to_one")
    if merged.isna().any().any() or len(merged) != len(before) or len(merged) != len(after):
        raise RuntimeError("Before and after baseline tables do not cover the same configurations.")
    for metric in ["any_resource_violation_pct", "cpu_violation_pct", "memory_violation_pct"]:
        merged[f"{metric}_change"] = merged[f"{metric}_after"] - merged[f"{metric}_before"]
    return merged.sort_values(["min_runs", "policy"], kind="mergesort").reset_index(drop=True)


def ml_before_after(before: pd.DataFrame, after: pd.DataFrame) -> pd.DataFrame:
    keys = ["resource", "variant", "model", "selectable"]
    merged = before[keys + ML_METRICS].merge(
        after[keys + ML_METRICS], on=keys, how="outer",
        suffixes=("_before", "_after"), validate="one_to_one",
    )
    if merged.isna().any().any():
        raise RuntimeError("Before and after ML comparison tables differ in rows.")
    return merged


def _same_value(left: pd.Series, right: pd.Series) -> pd.Series:
    """Element-wise equality that treats two missing values as equal."""
    left_values = left.to_numpy(dtype=float, na_value=float("nan"))
    right_values = right.to_numpy(dtype=float, na_value=float("nan"))
    equal = (left_values == right_values) | (
        pd.isna(left_values) & pd.isna(right_values)
    )
    return pd.Series(equal, index=left.index)


def validate_split_isolated_targets(combined: pd.DataFrame) -> None:
    """Check every row's target and null reason against the true next occurrence.

    combined holds the three splits together, sorted by recurrence_key and
    start time, with _split, _true_next_start, _true_next_period,
    _true_next_cpu and _true_next_memory already added. The expected null
    reason is derived here and stored in _expected_null_reason. Any
    disagreement with the artifacts raises RuntimeError.
    """
    has_next = combined["_true_next_start"].notna()
    next_in_same_split = has_next & (combined["_true_next_period"] == combined["_split"])
    has_target = combined[TARGET_TIME_COL].notna()

    # Expected reason, derived without reading target_null_reason.
    expected = pd.Series(pd.NA, index=combined.index, dtype="object")
    expected[~has_next] = NO_NEXT
    expected[has_next & ~next_in_same_split] = OTHER_SPLIT
    combined["_expected_null_reason"] = expected

    problems = []

    # A target exists exactly when the next occurrence is in the same split.
    missing_target = next_in_same_split & ~has_target
    unexpected_target = ~next_in_same_split & has_target
    if missing_target.any():
        problems.append(f"{int(missing_target.sum())} rows lost a same-split target")
    if unexpected_target.any():
        problems.append(f"{int(unexpected_target.sum())} rows keep a target from another split or without a next occurrence")

    # Kept targets are the true next occurrence and its full-workload peaks.
    kept = next_in_same_split & has_target
    for column, reference in [
        (TARGET_TIME_COL, "_true_next_start"),
        (TARGET_CPU_COL, "_true_next_cpu"),
        (TARGET_MEMORY_COL, "_true_next_memory"),
    ]:
        wrong = kept & ~_same_value(combined[column], combined[reference])
        if wrong.any():
            problems.append(f"{int(wrong.sum())} rows have {column} different from the true next occurrence")

    # Rows without a target carry no CPU or memory target value.
    for column in [TARGET_CPU_COL, TARGET_MEMORY_COL]:
        stray = ~has_target & combined[column].notna()
        if stray.any():
            problems.append(f"{int(stray.sum())} rows have {column} without a target occurrence")

    # The recorded reason must equal the derived reason on every row.
    recorded = combined[NULL_REASON_COL].astype("object").where(combined[NULL_REASON_COL].notna(), None)
    derived = expected.where(expected.notna(), None)
    mismatch = recorded.ne(derived) & ~(recorded.isna() & derived.isna())
    if mismatch.any():
        examples = (
            combined.loc[mismatch, ["_split", "occurrence_key", NULL_REASON_COL, "_expected_null_reason"]]
            .head(3)
            .to_dict(orient="records")
        )
        problems.append(f"{int(mismatch.sum())} rows have a wrong {NULL_REASON_COL}, for example {examples}")

    if problems:
        raise RuntimeError("Split-isolated targets failed validation: " + "; ".join(problems))


def leakage_audit(
    occurrences: dict[str, pd.DataFrame],
    boundaries: dict,
    before_metadata: dict,
    after_metadata: dict,
) -> pd.DataFrame:
    """Changed-row counts derived from the corrected artifacts alone.

    The true next occurrence of each recurrence is recomputed over the three
    splits together (audit only), so each removed target can be attributed to
    the period it came from.
    """
    combined = pd.concat(
        [frame.assign(_split=name) for name, frame in occurrences.items()],
        ignore_index=True,
    ).sort_values(["recurrence_key", "execution_start_time_us"], kind="mergesort")
    combined["_true_next_start"] = combined.groupby("recurrence_key", sort=False)[
        "execution_start_time_us"
    ].shift(-1)

    def period(times: pd.Series) -> pd.Series:
        labels = pd.Series("none", index=times.index, dtype="object")
        labels[times <= boundaries["train_end"]] = "train"
        labels[(times >= boundaries["val_start"]) & (times <= boundaries["val_end"])] = "validation"
        labels[times >= boundaries["test_start"]] = "test"
        labels[times.isna()] = "none"
        return labels

    combined["_true_next_period"] = period(combined["_true_next_start"])
    next_rows = combined.groupby("recurrence_key", sort=False)
    combined["_true_next_cpu"] = next_rows["occurrence_peak_cpu_ncu"].shift(-1)
    combined["_true_next_memory"] = next_rows["occurrence_peak_memory_normalized"].shift(-1)

    # Every row's target and null reason are checked against the
    # independently derived true next occurrence. The recorded
    # target_null_reason is never trusted.
    validate_split_isolated_targets(combined)

    rows = []
    for split_name in SPLIT_FILES:
        part = combined[combined["_split"] == split_name]
        removed = part[part["_expected_null_reason"] == OTHER_SPLIT]
        to_validation = int((removed["_true_next_period"] == "validation").sum())
        to_test = int((removed["_true_next_period"] == "test").sum())
        if to_validation + to_test != len(removed):
            raise RuntimeError(
                f"[{split_name}] removed targets by destination ({to_validation} validation + "
                f"{to_test} test) do not add up to {len(removed)} removed targets."
            )
        both_targets = part[[TARGET_CPU_COL, TARGET_MEMORY_COL]].notna().all(axis=1)
        rows.append(
            {
                "split": split_name,
                "occurrences": len(part),
                "targets_before": int(part["_true_next_start"].notna().sum()),
                "targets_after": int(part[TARGET_TIME_COL].notna().sum()),
                "targets_nulled_cross_split": len(removed),
                "nulled_target_was_in_validation_period": to_validation,
                "nulled_target_was_in_test_period": to_test,
                "null_no_next_occurrence": int((part["_expected_null_reason"] == NO_NEXT).sum()),
                "rows_with_both_targets_after": int(both_targets.sum()),
            }
        )
    audit = pd.DataFrame(rows)

    recorded = after_metadata["cross_split_targets_removed"]
    if audit.set_index("split")["targets_nulled_cross_split"].to_dict() != recorded:
        raise RuntimeError("Audit counts disagree with metadata.cross_split_targets_removed.")

    before_population = int(before_metadata["common_validation_population"]["occurrences"])
    after_population = int(after_metadata["common_validation_population"]["occurrences"])
    validation = audit.set_index("split").loc["validation"]
    if int(validation["rows_with_both_targets_after"]) != after_population:
        raise RuntimeError("Validation population in metadata disagrees with the artifact.")
    audit["validation_population_before"] = pd.NA
    audit["validation_population_after"] = pd.NA
    audit["rows_leaving_validation_population"] = pd.NA
    is_validation = audit["split"] == "validation"
    audit.loc[is_validation, "validation_population_before"] = before_population
    audit.loc[is_validation, "validation_population_after"] = after_population
    audit.loc[is_validation, "rows_leaving_validation_population"] = before_population - after_population
    return audit


def validate_n05_provenance(
    after_n04: dict,
    after_n05: dict,
    after_ml: pd.DataFrame,
    val_predictions: pd.DataFrame,
    occurrences: dict[str, pd.DataFrame],
    data_dir: Path,
) -> None:
    """Refuse Notebook 05 outputs that were not built from the current Notebook 04 files.

    Notebook 05 records the SHA-256 of every Notebook 04 file it read
    (input_artifact_sha256 in ml_metadata.json). Every recorded hash must match
    the current file, and the Notebook 05 populations and baseline choice must
    agree with Notebook 04. Any problem raises RuntimeError before anything is
    written.
    """
    problems = []

    recorded = after_n05.get("input_artifact_sha256")
    if not isinstance(recorded, dict):
        raise RuntimeError(
            "Notebook 05 provenance missing: ml_metadata.json has no input_artifact_sha256. "
            "Rerun Notebook 05 on the current Notebook 04 artifacts."
        )
    if set(recorded) != set(N05_REQUIRED_N04_INPUTS):
        problems.append(
            f"input_artifact_sha256 lists {sorted(recorded)}, expected {sorted(N05_REQUIRED_N04_INPUTS)}"
        )
    for name in sorted(set(recorded) & set(N05_REQUIRED_N04_INPUTS)):
        path = data_dir / name
        if not path.exists():
            problems.append(f"{name} recorded by Notebook 05 is missing")
        elif sha256(path) != recorded[name]:
            problems.append(f"{name} differs from the file Notebook 05 read")

    expected_rows = int(after_n04["common_validation_population"]["occurrences"])
    if int(after_n05.get("common_validation_occurrences", -1)) != expected_rows:
        problems.append(
            f"Notebook 05 common_validation_occurrences is {after_n05.get('common_validation_occurrences')}, "
            f"Notebook 04 records {expected_rows}"
        )
    if after_n05.get("n04_selected_baseline_policy") != after_n04["selected_baseline_policy"]:
        problems.append(
            f"Notebook 05 baseline {after_n05.get('n04_selected_baseline_policy')!r} differs from "
            f"Notebook 04 {after_n04['selected_baseline_policy']!r}"
        )
    if after_n05.get("baseline_min_runs") != after_n04["selected_min_runs"]:
        problems.append(
            f"Notebook 05 min_runs {after_n05.get('baseline_min_runs')!r} differs from "
            f"Notebook 04 {after_n04['selected_min_runs']!r}"
        )

    wrong_rows = after_ml.loc[after_ml["validation_rows"] != expected_rows]
    if len(after_ml) == 0 or len(wrong_rows):
        problems.append(
            f"{len(wrong_rows)} of {len(after_ml)} rows of ml_validation_model_comparison.csv do not "
            f"use {expected_rows} validation rows"
        )

    validation = occurrences["validation"]
    population = set(
        validation.loc[
            validation[[TARGET_CPU_COL, TARGET_MEMORY_COL]].notna().all(axis=1),
            "occurrence_id",
        ]
    )
    if len(population) != expected_rows:
        problems.append(
            f"val_occurrences.parquet has {len(population)} rows with both targets, metadata records {expected_rows}"
        )
    if (
        len(val_predictions) != expected_rows
        or not val_predictions["occurrence_id"].is_unique
        or set(val_predictions["occurrence_id"]) != population
    ):
        problems.append(
            f"val_ml_predictions.parquet ({len(val_predictions)} rows) is not the Notebook 04 "
            f"validation population ({expected_rows} rows)"
        )

    if problems:
        raise RuntimeError(
            "Notebook 05 outputs are not bound to the current Notebook 04 artifacts: "
            + "; ".join(problems)
        )


def main(
    published_dir: Path = PUBLISHED_DIR,
    data_dir: Path = DATA_DIR,
    out_dir: Path = OUT_DIR,
) -> None:
    before_n04 = load_json(published_dir / "n04_metadata.json")
    before_n05 = load_json(published_dir / "n05_ml_metadata.json")
    after_n04 = load_json(data_dir / "metadata.json")
    after_n05 = load_json(data_dir / "ml_metadata.json")

    if after_n04.get("target_split_isolation") is not True:
        raise RuntimeError("data/processed/google_subset_v1 is not the split-isolated Task 10 output.")
    if before_n04.get("target_split_isolation") is True:
        raise RuntimeError("The published 'before' metadata is already split-isolated.")
    if before_n04["split_boundaries"] != after_n04["split_boundaries"]:
        raise RuntimeError("Split boundaries changed; the correction must not move them.")

    occurrences = {name: pd.read_parquet(data_dir / file) for name, file in SPLIT_FILES.items()}
    after_ml = pd.read_csv(data_dir / "ml_validation_model_comparison.csv")
    val_predictions = pd.read_parquet(data_dir / "val_ml_predictions.parquet")

    # Notebook 05 must have been built from exactly these Notebook 04 files.
    # Checked before any output is computed or written.
    validate_n05_provenance(after_n04, after_n05, after_ml, val_predictions, occurrences, data_dir)

    before_baselines = pd.read_csv(published_dir / "tables" / "baseline_validation_comparison.csv")
    after_baselines = pd.read_csv(data_dir / "baseline_validation_comparison.csv")
    baselines = baseline_before_after(before_baselines, after_baselines)

    before_ml = pd.read_csv(published_dir / "tables" / "ml_validation_model_comparison.csv")
    ml = ml_before_after(before_ml, after_ml)

    audit = leakage_audit(occurrences, after_n04["split_boundaries"], before_n04, after_n04)

    selected = {
        "before": {
            "policy": before_n04["selected_baseline_policy"],
            "min_runs": before_n04["selected_min_runs"],
            "validation_population": before_n04["common_validation_population"]["occurrences"],
            "metrics": {k: before_n04["selected_validation_metrics"][k] for k in BASELINE_METRICS},
        },
        "after": {
            "policy": after_n04["selected_baseline_policy"],
            "min_runs": after_n04["selected_min_runs"],
            "validation_population": after_n04["common_validation_population"]["occurrences"],
            "metrics": {k: after_n04["selected_validation_metrics"][k] for k in BASELINE_METRICS},
        },
        "ml_selected_models": {"before": before_n05["selected_models"], "after": after_n05["selected_models"]},
        "ml_locked_params_unchanged": before_n05["locked_params"] == after_n05["locked_params"],
        "ml_training_rows": {"before": before_n05["training_rows"], "after": after_n05["training_rows"]},
        "ml_refit_rows": {"before": before_n05["refit"]["rows"], "after": after_n05["refit"]["rows"]},
        "split_boundaries_unchanged": True,
    }

    baselines.to_csv(out_dir / "baseline_validation_before_after.csv", index=False)
    ml.to_csv(out_dir / "ml_validation_before_after.csv", index=False)
    audit.to_csv(out_dir / "leakage_audit.csv", index=False)
    with open(out_dir / "selection_before_after.json", "w", encoding="utf-8") as file:
        json.dump(selected, file, indent=2)
        file.write("\n")

    for source, copy_name in COPIED_ARTIFACTS.items():
        shutil.copyfile(data_dir / source, out_dir / copy_name)

    lines = [f"{sha256(data_dir / name)}  data/processed/google_subset_v1/{name}" for name in CHECKSUMMED_ARTIFACTS]
    (out_dir / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(audit.to_string(index=False))
    print(json.dumps(selected, indent=2))


if __name__ == "__main__":
    main()
