"""Export fitted sklearn / XGBoost estimators to ONNX.

Disables ZipMap so probability outputs are clean (n, 2) float arrays, far easier
for `onnxruntime-node` to consume than the default list-of-dicts ZipMap format.

Known skl2onnx workarounds applied here:
- RF: skl2onnx emits TreeEnsembleClassifier with class_ids=[0, 0, ...] only,
  causing outputs[1] = [-p1, p1] instead of [p0, p1]. Fixed by post-processing the
  ONNX graph: extract col1 (= p1), compute p0 = 1 - p1, then concat [p0, p1].
- XGBoost: onnxmltools.convert_xgboost requires f{i}-style feature names; the fitted
  estimator carries named features. Fixed by renaming on a deep copy before conversion.
"""
import copy
from pathlib import Path

import numpy as np
import onnx
import onnxmltools
import onnxruntime as ort
from onnx import helper, numpy_helper
from onnxmltools.convert.common.data_types import FloatTensorType as OnnxmlToolsFloatType
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType


def _fix_rf_proba(model: onnx.ModelProto) -> onnx.ModelProto:
    """Post-process RF ONNX model to fix skl2onnx negated col0 bug.

    The TreeEnsembleClassifier node emits outputs[1] = [-p1, p1] instead of
    [p0, p1]. This function inserts nodes to reconstruct [1-p1, p1].
    """
    for node in model.graph.node:
        if node.op_type == "TreeEnsembleClassifier":
            orig_proba_name = node.output[1]
            raw_proba_name = orig_proba_name + "_raw"
            node.output[1] = raw_proba_name
            break
    else:
        return model

    gather_idx = numpy_helper.from_array(
        np.array([1], dtype=np.int64), name="_rf_gather_idx"
    )
    model.graph.initializer.append(gather_idx)

    one_scalar = numpy_helper.from_array(
        np.array([[1.0]], dtype=np.float32), name="_rf_one_scalar"
    )
    model.graph.initializer.append(one_scalar)

    p1_name = "_rf_p1"
    p0_name = "_rf_p0"
    model.graph.node.append(
        helper.make_node(
            "Gather",
            inputs=[raw_proba_name, "_rf_gather_idx"],
            outputs=[p1_name],
            axis=1,
        )
    )

    model.graph.node.append(
        helper.make_node(
            "Sub",
            inputs=["_rf_one_scalar", p1_name],
            outputs=[p0_name],
        )
    )

    model.graph.node.append(
        helper.make_node(
            "Concat",
            inputs=[p0_name, p1_name],
            outputs=[orig_proba_name],
            axis=1,
        )
    )

    return model


def export_to_onnx(estimator, model_name: str, n_features: int, out_path: Path) -> None:
    """Convert `estimator` to ONNX and write to `out_path`.

    Dispatches by model_name:
        lr  -> skl2onnx (zipmap=False)
        rf  -> skl2onnx (zipmap=False) + RF proba fix post-processing
        xgb -> onnxmltools (feature names renamed to f{i} on a deep copy)
    """
    if model_name not in ("lr", "rf", "xgb"):
        raise ValueError(f"unknown model: {model_name!r}")

    if model_name == "xgb":
        # onnxmltools requires f{i} feature names; rename on a deep copy.
        est_copy = copy.deepcopy(estimator)
        est_copy.get_booster().feature_names = [f"f{i}" for i in range(n_features)]
        initial_types = [("input", OnnxmlToolsFloatType([None, n_features]))]
        onnx_model = onnxmltools.convert_xgboost(est_copy, initial_types=initial_types)
    else:
        initial_types = [("input", FloatTensorType([None, n_features]))]
        options = {id(estimator): {"zipmap": False}}
        raw = convert_sklearn(estimator, initial_types=initial_types, options=options)
        onnx_model = onnx.load_from_string(raw.SerializeToString())
        if model_name == "rf":
            onnx_model = _fix_rf_proba(onnx_model)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(onnx_model.SerializeToString())


def verify_onnx_matches_sklearn(
    estimator, onnx_path: Path, X_holdout: np.ndarray, rtol: float = 1e-5,
) -> None:
    """Assert ONNX `predict_proba` matches the sklearn estimator within rtol.

    Raises AssertionError with a diagnostic message if any row diverges.
    """
    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    input_name = sess.get_inputs()[0].name

    sklearn_proba = estimator.predict_proba(X_holdout)
    onnx_outputs = sess.run(None, {input_name: X_holdout.astype(np.float32)})
    onnx_proba = onnx_outputs[1]

    if not np.allclose(sklearn_proba, onnx_proba, rtol=rtol, atol=1e-6):
        max_diff = float(np.max(np.abs(sklearn_proba - onnx_proba)))
        raise AssertionError(
            f"ONNX prediction disagrees with sklearn estimator "
            f"(max abs diff = {max_diff:.6g}, rtol = {rtol}). "
            f"ONNX export may have lost numerical fidelity."
        )
