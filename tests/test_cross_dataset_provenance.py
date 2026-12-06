import copy
import json
from pathlib import Path

import pytest

from src.reporting.artifact_provenance import (
    GOOGLE_CORRECTED, digest, validate_alibaba_evidence, validate_final_configuration, validate_google_evidence,
)

ROOT = Path(__file__).resolve().parents[1]


def configuration():
    return json.loads((ROOT / "config/cross_dataset_report_final.json").read_text())


def test_final_configuration_preserves_pending_decisions_and_identity():
    config = configuration()
    validate_final_configuration(config)
    assert all(config["datasets"][d]["decision_status"] == "decision_pending" for d in
               ("azure_public_vm_v2", "alibaba_clustertrace2018"))
    google = config["datasets"]["google_clusterdata2019"]
    assert google["decision_status"] == "documented_outcome" and google["decision_outcome"] == GOOGLE_CORRECTED


@pytest.mark.parametrize("defect", ["identity", "dataset", "stage", "duplicate", "traversal", "decision"])
def test_final_configuration_rejects_ambiguous_or_unapproved_contract(defect):
    config = copy.deepcopy(configuration())
    spec = config["datasets"]["alibaba_gpu_v2020"]
    if defect == "identity":
        spec.pop("expected_identity")
    elif defect in {"dataset", "stage"}:
        spec["artifact_bindings"][0]["dataset_id" if defect == "dataset" else "stage"] = "wrong"
    elif defect == "duplicate":
        spec["artifact_bindings"][1] = spec["artifact_bindings"][0]
    elif defect == "traversal":
        spec["artifact_bindings"][0]["manifest_path"] = "../decision_manifest.json"
    else:
        config["datasets"]["azure_public_vm_v2"]["decision_status"] = "documented_outcome"
    with pytest.raises(ValueError):
        validate_final_configuration(config)


def reader(root=ROOT, overrides=None):
    overrides = overrides or {}
    def raw(path):
        data = overrides.get(path, (root / path).read_bytes())
        return data, {"path": path, "sha256": digest(data)}
    def parsed(path):
        data, ref = raw(path)
        return json.loads(data), ref
    return parsed, raw


def test_real_task8_manifest_links_published_copies_without_physical_bundle():
    spec = configuration()["datasets"]["alibaba_gpu_v2020"]
    result = validate_alibaba_evidence(spec, *reader())
    assert len(result["bindings"]) == 5
    assert result["published_artifact_bytes"] == "verified"
    assert result["external_physical_artifact_bytes"].startswith("UNVERIFIED")
    assert len(result["unverified_items"]) >= 2


@pytest.mark.parametrize("defect", ["dataset", "stage", "duplicate", "identity", "boolean", "generation", "companion", "published"])
def test_task8_evidence_rejects_contradictions(defect):
    spec = configuration()["datasets"]["alibaba_gpu_v2020"]
    path = spec["verification_manifest"]
    manifest = json.loads((ROOT / path).read_text())
    overrides = {}
    if defect == "dataset":
        manifest["dataset_id"] = "wrong"
    elif defect == "stage":
        next(e for e in manifest["artifacts"] if e["path"] == spec["artifact_bindings"][0]["manifest_path"])["stage"] = "wrong"
    elif defect == "duplicate":
        manifest["artifacts"].append(manifest["artifacts"][0])
    elif defect == "identity":
        manifest["final_run_identity"]["run_id"] = "wrong"
    elif defect == "boolean":
        manifest["checks"][0]["ok"] = "True"
    elif defect == "generation":
        manifest["generation_id"] = "wrong"
    elif defect == "companion":
        manifest["companion_files"]["verification_report.md"] = "0" * 64
    else:
        overrides[spec["results"]] = (ROOT / spec["results"]).read_bytes() + b"\n"
    overrides[path] = json.dumps(manifest).encode()
    spec["verification_manifest_sha256"] = digest(overrides[path])
    with pytest.raises(ValueError):
        validate_alibaba_evidence(spec, *reader(overrides=overrides))


def test_google_corrected_final_test_has_no_contamination_limitation():
    spec = configuration()["datasets"]["google_clusterdata2019"]
    corrected = validate_google_evidence(spec, *reader(), GOOGLE_CORRECTED)
    assert corrected["final_population_size"] == 259
    assert not any("F3/F4" in item for item in corrected["limitations"])
    assert any("F7/F8" in item for item in corrected["limitations"])
    legacy = validate_google_evidence(spec, *reader(), "retain_provisional")
    assert any("F3/F4" in item for item in legacy["limitations"])


@pytest.mark.parametrize("defect", ["metadata", "manifest"])
def test_google_corrected_final_test_requires_isolated_targets_and_final_freeze(defect):
    spec = configuration()["datasets"]["google_clusterdata2019"]
    overrides = {}
    if defect == "metadata":
        # The 29 Oct metadata records targets built before splitting.
        spec["metadata"] = "reports/results/google_subset/n04_metadata.json"
        spec["expected_artifacts"]["metadata"] = digest((ROOT / spec["metadata"]).read_bytes())
        match = "split-isolated"
    else:
        manifest = json.loads((ROOT / spec["decision_manifest"]).read_text())
        manifest["status"] = "preliminary"
        overrides[spec["decision_manifest"]] = json.dumps(manifest).encode()
        record = json.loads((ROOT / spec["run_record"]).read_text())
        record["decision_manifest_sha256"] = digest(overrides[spec["decision_manifest"]])
        overrides[spec["run_record"]] = json.dumps(record).encode()
        for key in ("decision_manifest", "run_record"):
            spec["expected_artifacts"][key] = digest(overrides[spec[key]])
        match = "final decision manifest"
    # The legacy outcome does not require either property.
    validate_google_evidence(spec, *reader(overrides=overrides), "retain_provisional")
    with pytest.raises(ValueError, match=match):
        validate_google_evidence(spec, *reader(overrides=overrides), GOOGLE_CORRECTED)


@pytest.mark.parametrize("mix", ["october_run", "october_results", "no_output_checksums"])
def test_google_corrected_final_test_rejects_files_from_another_run(mix):
    # Review of PR #137: corrected metadata combined with 29 Oct run files, each
    # with its own valid checksum, must not validate as the corrected run.
    spec = configuration()["datasets"]["google_clusterdata2019"]
    october = {"decision_manifest": "reports/results/google_subset/decision_manifest.json",
               "run_record": "reports/results/google_subset/final_test_run_metadata.json",
               "results": "reports/results/google_subset/tables/final_test_policy_comparison.csv"}
    if mix == "october_run":
        keys, match = october, "frozen in the decision manifest"
    elif mix == "october_results":
        keys, match = {"results": october["results"]}, "results does not match the run's output checksums"
    else:
        keys, match = {}, "output checksums"
        del spec["output_checksums"], spec["expected_artifacts"]["output_checksums"]
    for key, path in keys.items():
        spec[key] = path
        spec["expected_artifacts"][key] = digest((ROOT / path).read_bytes())
    with pytest.raises(ValueError, match=match):
        validate_google_evidence(spec, *reader(), GOOGLE_CORRECTED)


@pytest.mark.parametrize("defect", ["same_name_other_folder", "repeated_path", "malformed_line"])
def test_google_corrected_final_test_rejects_ambiguous_output_checksums(defect):
    # Second review of PR #137: keep the genuine entries and add a conflicting
    # one; the 29 Oct results must not be accepted through a later entry.
    spec = configuration()["datasets"]["google_clusterdata2019"]
    october = "reports/results/google_subset/tables/final_test_policy_comparison.csv"
    october_digest = digest((ROOT / october).read_bytes())
    extra = {"same_name_other_folder": f"{october_digest}  data/processed/other_run/final_test_policy_comparison.csv",
             "repeated_path": f"{october_digest}  data/processed/google_subset_v1/final_test_policy_comparison.csv",
             "malformed_line": f"{october_digest} data/processed/google_subset_v1/extra.csv"}[defect]
    sums = (ROOT / spec["output_checksums"]).read_bytes() + (extra + "\n").encode()
    spec["expected_artifacts"]["output_checksums"] = digest(sums)
    if defect != "malformed_line":
        spec["results"] = october
        spec["expected_artifacts"]["results"] = october_digest
    overrides = {spec["output_checksums"]: sums}
    match = "malformed line" if defect == "malformed_line" else "ambiguous entry"
    with pytest.raises(ValueError, match=match):
        validate_google_evidence(spec, *reader(overrides=overrides), GOOGLE_CORRECTED)
