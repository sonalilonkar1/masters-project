"""Synthetic tests for the Task 10 (#115) split-isolated Google targets.

These tests need no local data. They run the target-construction code of
Notebook 04 (the cells defining ``add_split_isolated_targets`` and
``SPLIT_OCCURRENCE_FRAMES``) on a small made-up occurrence table, and they run
the leakage audit of ``make_task10_comparison.py`` on the same table.
"""

import importlib.util
import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest


REPO_ROOT = Path(__file__).resolve().parents[1]
NOTEBOOK_04 = REPO_ROOT / "pipelines" / "google_subset" / "04_splitAndBaselines.ipynb"
COMPARISON_SCRIPT = (
    REPO_ROOT
    / "reports"
    / "results"
    / "google_subset"
    / "task10_correction"
    / "make_task10_comparison.py"
)

TARGET_TIME = "target_next_occurrence_start_time_us"
TARGET_CPU = "target_cpu_next_occurrence_peak_ncu"
TARGET_MEMORY = "target_memory_next_occurrence_peak_normalized"
TARGET_SIZE = "target_next_occurrence_execution_count"
REASON = "target_null_reason"
NO_NEXT = "no_next_occurrence"
OTHER_SPLIT = "next_occurrence_in_other_split"

# Frozen boundaries of the synthetic split: train <= 100, validation
# 200..300, test >= 400.
BOUNDARIES = {
    "TRAIN_END_TIME": 100,
    "VAL_START_TIME": 200,
    "VAL_END_TIME": 300,
    "TEST_START_TIME": 400,
}

# (recurrence_key, start, cpu peak, memory peak, execution count)
OCCURRENCES = [
    ("a", 10, 1.0, 0.10, 1),
    ("a", 50, 2.0, 0.20, 2),
    ("a", 210, 3.0, 0.30, 1),
    ("a", 420, 4.0, 0.40, 3),
    ("a", 450, 5.0, 0.50, 1),
    ("b", 20, 6.0, 0.60, 1),
    ("c", 60, 7.0, 0.70, 1),
    ("c", 70, 8.0, np.nan, 4),
    ("c", 250, 9.0, 0.90, 1),
    ("c", 260, 10.0, 1.00, 1),
    ("d", 410, 11.0, 1.10, 1),
    ("d", 430, np.nan, 1.20, 1),
    ("e", 220, 13.0, 1.30, 1),
    ("e", 440, 14.0, 1.40, 1),
]

# Expected result per (recurrence_key, start):
# (target start, target cpu, target memory, null reason)
EXPECTED = {
    ("a", 10): (50, 2.0, 0.20, None),
    ("a", 50): (None, None, None, OTHER_SPLIT),  # next is in validation
    ("a", 210): (None, None, None, OTHER_SPLIT),  # next is in test
    ("a", 420): (450, 5.0, 0.50, None),
    ("a", 450): (None, None, None, NO_NEXT),
    ("b", 20): (None, None, None, NO_NEXT),
    ("c", 60): (70, 8.0, None, None),  # next memory is missing: stays NaN
    ("c", 70): (None, None, None, OTHER_SPLIT),  # next is in validation
    ("c", 250): (260, 10.0, 1.00, None),
    ("c", 260): (None, None, None, NO_NEXT),
    ("d", 410): (430, None, 1.20, None),  # next CPU is missing: stays NaN
    ("d", 430): (None, None, None, NO_NEXT),
    ("e", 220): (None, None, None, OTHER_SPLIT),  # next is in test
    ("e", 440): (None, None, None, NO_NEXT),
}
EXPECTED_REMOVED = {"train": 2, "validation": 2, "test": 0}


def _notebook_cell(marker):
    notebook = json.loads(NOTEBOOK_04.read_text(encoding="utf-8"))
    cells = [
        "".join(cell["source"])
        for cell in notebook["cells"]
        if cell["cell_type"] == "code" and marker in "".join(cell["source"])
    ]
    assert len(cells) == 1, f"expected one Notebook 04 cell containing {marker!r}"
    return cells[0]


def _synthetic_occurrences():
    frame = pd.DataFrame(
        OCCURRENCES,
        columns=[
            "recurrence_key",
            "execution_start_time_us",
            "occurrence_peak_cpu_ncu",
            "occurrence_peak_memory_normalized",
            "occurrence_execution_count",
        ],
    )
    frame["occurrence_key"] = (
        frame["recurrence_key"] + "||" + frame["execution_start_time_us"].astype(str)
    )
    frame["occurrence_id"] = frame["occurrence_key"]
    frame["occurrence_end_time_us"] = frame["execution_start_time_us"] + 5
    # Non-target columns that the correction must leave unchanged.
    frame["rec_cpu_p99"] = frame["occurrence_peak_cpu_ncu"] * 1.5
    frame["prior_completed_occurrence_count"] = frame.groupby("recurrence_key").cumcount()
    # Same order as Notebook 04's occurrence table.
    return frame.sort_values(
        ["recurrence_key", "execution_start_time_us"], kind="mergesort"
    ).reset_index(drop=True)


def _split(frame):
    times = frame["execution_start_time_us"]
    masks = {
        "train": times <= BOUNDARIES["TRAIN_END_TIME"],
        "validation": (times >= BOUNDARIES["VAL_START_TIME"])
        & (times <= BOUNDARIES["VAL_END_TIME"]),
        "test": times >= BOUNDARIES["TEST_START_TIME"],
    }
    return {name: frame.loc[mask].reset_index(drop=True) for name, mask in masks.items()}


def _run_notebook_target_cells(splits, all_occurrences):
    namespace = {
        "pd": pd,
        "np": np,
        "display": lambda *args, **kwargs: None,
        "all_occurrences": all_occurrences,
        "train_occurrences": splits["train"],
        "val_occurrences": splits["validation"],
        "test_occurrences": splits["test"],
        **BOUNDARIES,
    }
    exec(_notebook_cell("def add_split_isolated_targets("), namespace)
    exec(_notebook_cell("SPLIT_OCCURRENCE_FRAMES = {"), namespace)
    return namespace


@pytest.fixture()
def corrected():
    all_occurrences = _synthetic_occurrences()
    splits = _split(all_occurrences)
    namespace = _run_notebook_target_cells(splits, all_occurrences)
    return splits, namespace


def _value(value):
    return None if pd.isna(value) else value


def test_notebook_targets_are_split_isolated(corrected):
    _, namespace = corrected
    outputs = {
        "train": namespace["train_occurrences"],
        "validation": namespace["val_occurrences"],
        "test": namespace["test_occurrences"],
    }

    seen = set()
    for frame in outputs.values():
        for row in frame.itertuples(index=False):
            key = (row.recurrence_key, row.execution_start_time_us)
            seen.add(key)
            target_start, target_cpu, target_memory, reason = EXPECTED[key]
            row_values = row._asdict()
            assert _value(row_values[TARGET_TIME]) == target_start, key
            assert _value(row_values[TARGET_CPU]) == target_cpu, key
            assert _value(row_values[TARGET_MEMORY]) == target_memory, key
            assert _value(row_values[REASON]) == reason, key
            if target_start is None:
                assert pd.isna(row_values[TARGET_SIZE]), key
    assert seen == set(EXPECTED)

    assert namespace["cross_split_targets_removed"] == EXPECTED_REMOVED


def test_notebook_targets_leave_non_target_columns_unchanged(corrected):
    splits, namespace = corrected
    added = [TARGET_TIME, TARGET_CPU, TARGET_MEMORY, TARGET_SIZE, REASON]
    for name, key in [
        ("train", "train_occurrences"),
        ("validation", "val_occurrences"),
        ("test", "test_occurrences"),
    ]:
        output = namespace[key]
        assert list(output.columns) == list(splits[name].columns) + added
        pd.testing.assert_frame_equal(output[list(splits[name].columns)], splits[name])


def test_notebook_target_cells_refuse_existing_target_columns():
    all_occurrences = _synthetic_occurrences()
    splits = _split(all_occurrences)
    splits["validation"][TARGET_CPU] = 1.0

    with pytest.raises(RuntimeError, match="target columns already exist"):
        _run_notebook_target_cells(splits, all_occurrences)


def _load_comparison_script():
    spec = importlib.util.spec_from_file_location("make_task10_comparison", COMPARISON_SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _audit_inputs(namespace):
    occurrences = {
        "train": namespace["train_occurrences"].copy(),
        "validation": namespace["val_occurrences"].copy(),
        "test": namespace["test_occurrences"].copy(),
    }
    boundaries = {
        "train_end": BOUNDARIES["TRAIN_END_TIME"],
        "val_start": BOUNDARIES["VAL_START_TIME"],
        "val_end": BOUNDARIES["VAL_END_TIME"],
        "test_start": BOUNDARIES["TEST_START_TIME"],
    }
    validation = occurrences["validation"]
    population = int(validation[[TARGET_CPU, TARGET_MEMORY]].notna().all(axis=1).sum())
    before = {"common_validation_population": {"occurrences": population + 2}}
    after = {
        "cross_split_targets_removed": dict(EXPECTED_REMOVED),
        "common_validation_population": {"occurrences": population},
    }
    return occurrences, boundaries, before, after


def test_leakage_audit_counts_on_synthetic_targets(corrected):
    module = _load_comparison_script()
    _, namespace = corrected
    audit = module.leakage_audit(*_audit_inputs(namespace)).set_index("split")

    assert audit["targets_nulled_cross_split"].to_dict() == EXPECTED_REMOVED
    assert audit.loc["train", "nulled_target_was_in_validation_period"] == 2
    assert audit.loc["validation", "nulled_target_was_in_test_period"] == 2
    assert audit["null_no_next_occurrence"].to_dict() == {
        "train": 1,
        "validation": 1,
        "test": 3,
    }


def _first(frame, reason):
    return frame.index[frame[REASON].eq(reason).fillna(False)][0]


def _swap_reasons(occurrences):
    train = occurrences["train"]
    cross, final = _first(train, OTHER_SPLIT), _first(train, NO_NEXT)
    train.loc[cross, REASON], train.loc[final, REASON] = NO_NEXT, OTHER_SPLIT


def _restore_cross_split_target(occurrences):
    validation = occurrences["validation"]
    row = _first(validation, OTHER_SPLIT)
    validation.loc[row, [TARGET_TIME, TARGET_CPU, TARGET_MEMORY]] = [420.0, 4.0, 0.40]
    validation.loc[row, REASON] = pd.NA


def _drop_same_split_target(occurrences):
    train = occurrences["train"]
    row = train.index[train[TARGET_TIME].notna()][0]
    train.loc[row, [TARGET_TIME, TARGET_CPU, TARGET_MEMORY]] = np.nan
    train.loc[row, REASON] = OTHER_SPLIT


def _change_target_value(occurrences):
    test = occurrences["test"]
    row = test.index[test[TARGET_MEMORY].notna()][0]
    test.loc[row, TARGET_MEMORY] += 1.0


def _unknown_reason(occurrences):
    test = occurrences["test"]
    test.loc[_first(test, NO_NEXT), REASON] = "something_else"


@pytest.mark.parametrize(
    "corrupt",
    [
        _swap_reasons,
        _restore_cross_split_target,
        _drop_same_split_target,
        _change_target_value,
        _unknown_reason,
    ],
    ids=[
        "swapped_null_reasons",
        "restored_cross_split_target",
        "dropped_same_split_target",
        "changed_target_value",
        "unknown_null_reason",
    ],
)
def test_leakage_audit_rejects_inconsistent_targets(corrected, corrupt):
    module = _load_comparison_script()
    _, namespace = corrected
    occurrences, boundaries, before, after = _audit_inputs(namespace)
    corrupt(occurrences)

    with pytest.raises(RuntimeError, match="Split-isolated targets failed validation"):
        module.leakage_audit(occurrences, boundaries, before, after)


# ----------------------------------------------------------------------
# PR #132 review: Notebook 05 outputs must be bound to the exact
# Notebook 04 artifacts being audited.
# ----------------------------------------------------------------------

N04_FILES = {
    "train": "train_occurrences.parquet",
    "validation": "val_occurrences.parquet",
    "test": "test_occurrences.parquet",
}


def _sha256(path):
    import hashlib

    return hashlib.sha256(path.read_bytes()).hexdigest()


def _write_json(path, value):
    path.write_text(json.dumps(value, indent=2), encoding="utf-8")


def _write_bound_artifacts(root, namespace):
    """Write a consistent synthetic Notebook 04 + Notebook 05 artifact set."""
    data_dir = root / "data"
    published_dir = root / "published"
    data_dir.mkdir()
    published_dir.mkdir()

    frames = {
        "train": namespace["train_occurrences"],
        "validation": namespace["val_occurrences"],
        "test": namespace["test_occurrences"],
    }
    for split_name, file_name in N04_FILES.items():
        frames[split_name].to_parquet(data_dir / file_name, index=False)

    validation = frames["validation"]
    population = validation.loc[
        validation[[TARGET_CPU, TARGET_MEMORY]].notna().all(axis=1), "occurrence_id"
    ]
    boundaries = {
        "train_end": BOUNDARIES["TRAIN_END_TIME"],
        "val_start": BOUNDARIES["VAL_START_TIME"],
        "val_end": BOUNDARIES["VAL_END_TIME"],
        "test_start": BOUNDARIES["TEST_START_TIME"],
    }
    n04_metadata = {
        "target_split_isolation": True,
        "split_boundaries": boundaries,
        "selected_baseline_policy": "P99",
        "selected_min_runs": 1,
        "common_validation_population": {"occurrences": len(population)},
        "cross_split_targets_removed": dict(EXPECTED_REMOVED),
    }
    _write_json(data_dir / "metadata.json", n04_metadata)
    pd.DataFrame({"min_runs": [1], "policy": ["P99"]}).to_csv(
        data_dir / "baseline_validation_comparison.csv", index=False
    )

    n05_metadata = {
        "input_artifact_sha256": {
            name: _sha256(data_dir / name)
            for name in list(N04_FILES.values())
            + ["metadata.json", "baseline_validation_comparison.csv"]
        },
        "common_validation_occurrences": len(population),
        "n04_selected_baseline_policy": "P99",
        "baseline_min_runs": 1,
    }
    _write_json(data_dir / "ml_metadata.json", n05_metadata)
    pd.DataFrame(
        {
            "resource": ["cpu", "memory"],
            "variant": ["tuned", "tuned"],
            "model": ["random_forest", "random_forest"],
            "selectable": [True, True],
            "validation_rows": [len(population), len(population)],
        }
    ).to_csv(data_dir / "ml_validation_model_comparison.csv", index=False)
    pd.DataFrame({"occurrence_id": population.to_numpy()}).to_parquet(
        data_dir / "val_ml_predictions.parquet", index=False
    )

    # Published "before" metadata, as read by main() before any check.
    _write_json(
        published_dir / "n04_metadata.json",
        {"target_split_isolation": "targets built before splitting", "split_boundaries": boundaries},
    )
    _write_json(published_dir / "n05_ml_metadata.json", {})
    return data_dir, published_dir


def _validate(module, data_dir):
    occurrences = {
        split_name: pd.read_parquet(data_dir / file_name)
        for split_name, file_name in N04_FILES.items()
    }
    module.validate_n05_provenance(
        json.loads((data_dir / "metadata.json").read_text(encoding="utf-8")),
        json.loads((data_dir / "ml_metadata.json").read_text(encoding="utf-8")),
        pd.read_csv(data_dir / "ml_validation_model_comparison.csv"),
        pd.read_parquet(data_dir / "val_ml_predictions.parquet"),
        occurrences,
        data_dir,
    )


def _edit_json(path, change):
    value = json.loads(path.read_text(encoding="utf-8"))
    change(value)
    _write_json(path, value)


def test_n05_provenance_accepts_consistent_artifacts(tmp_path, corrected):
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)

    _validate(module, data_dir)


def test_n05_provenance_rejects_old_ml_validation_table(tmp_path, corrected):
    """A. Corrected N04 artifacts with the earlier 329-row N05 validation table."""
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)
    table = pd.read_csv(data_dir / "ml_validation_model_comparison.csv")
    table["validation_rows"] = 329
    table.to_csv(data_dir / "ml_validation_model_comparison.csv", index=False)

    with pytest.raises(RuntimeError, match="ml_validation_model_comparison.csv"):
        _validate(module, data_dir)


def test_n05_provenance_rejects_missing_input_hashes(tmp_path, corrected):
    """B. Notebook 05 metadata without input_artifact_sha256."""
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)
    _edit_json(data_dir / "ml_metadata.json", lambda value: value.pop("input_artifact_sha256"))

    with pytest.raises(RuntimeError, match="provenance missing"):
        _validate(module, data_dir)


@pytest.mark.parametrize(
    "changed_file",
    [
        "train_occurrences.parquet",
        "val_occurrences.parquet",
        "test_occurrences.parquet",
        "metadata.json",
        "baseline_validation_comparison.csv",
    ],
)
def test_n05_provenance_rejects_changed_n04_input(tmp_path, corrected, changed_file):
    """C. A Notebook 04 file changes while the Notebook 05 metadata stays the same."""
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)
    path = data_dir / changed_file
    if path.suffix == ".parquet":
        frame = pd.read_parquet(path)
        frame["rec_cpu_p99"] = frame["rec_cpu_p99"] + 1.0
        frame.to_parquet(path, index=False)
    elif path.suffix == ".json":
        _edit_json(path, lambda value: value.update({"note": "rebuilt"}))
    else:
        path.write_text(path.read_text(encoding="utf-8") + "3,P95\n", encoding="utf-8")

    with pytest.raises(RuntimeError, match=f"{changed_file} differs from the file Notebook 05 read"):
        _validate(module, data_dir)


@pytest.mark.parametrize("change", ["missing_key", "extra_key"])
def test_n05_provenance_rejects_incomplete_input_hash_list(tmp_path, corrected, change):
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)

    def edit(metadata):
        hashes = metadata["input_artifact_sha256"]
        if change == "missing_key":
            hashes.pop("test_occurrences.parquet")
        else:
            hashes["train_features.parquet"] = "0" * 64

    _edit_json(data_dir / "ml_metadata.json", edit)

    with pytest.raises(RuntimeError, match="input_artifact_sha256 lists"):
        _validate(module, data_dir)


def test_n05_provenance_rejects_inconsistent_validation_population(tmp_path, corrected):
    """D. Notebook 05 records a different validation population than Notebook 04."""
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)
    _edit_json(
        data_dir / "ml_metadata.json",
        lambda value: value.update({"common_validation_occurrences": 329}),
    )

    with pytest.raises(RuntimeError, match="common_validation_occurrences"):
        _validate(module, data_dir)


@pytest.mark.parametrize(
    ("field", "value"),
    [("n04_selected_baseline_policy", "P95"), ("baseline_min_runs", 3)],
)
def test_n05_provenance_rejects_different_baseline_choice(tmp_path, corrected, field, value):
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)
    _edit_json(data_dir / "ml_metadata.json", lambda metadata: metadata.update({field: value}))

    with pytest.raises(RuntimeError, match="differs from Notebook 04"):
        _validate(module, data_dir)


def test_n05_provenance_rejects_wrong_validation_predictions(tmp_path, corrected):
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, _ = _write_bound_artifacts(tmp_path, namespace)
    pd.DataFrame({"occurrence_id": ["a||210"]}).to_parquet(
        data_dir / "val_ml_predictions.parquet", index=False
    )

    with pytest.raises(RuntimeError, match="val_ml_predictions.parquet"):
        _validate(module, data_dir)


def test_comparison_writes_nothing_when_n05_is_stale(tmp_path, corrected):
    """The generator fails before writing any comparison output or checksum."""
    module = _load_comparison_script()
    _, namespace = corrected
    data_dir, published_dir = _write_bound_artifacts(tmp_path, namespace)
    _edit_json(data_dir / "ml_metadata.json", lambda value: value.pop("input_artifact_sha256"))
    out_dir = tmp_path / "out"
    out_dir.mkdir()

    with pytest.raises(RuntimeError, match="provenance missing"):
        module.main(published_dir, data_dir, out_dir)

    assert list(out_dir.iterdir()) == []
