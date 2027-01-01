
import pandas as pd
from pathlib import Path

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    average_precision_score
)

# ==================================================
# 1. FILE PATHS
# ==================================================

PROJECT_DIR = Path(__file__).resolve().parents[1]

IF_FILE = PROJECT_DIR / "data" / "anomaly_test_results.csv"

RULE_FILE = PROJECT_DIR / "data" / "rule_based_test_results.csv"

OUTPUT_FILE = PROJECT_DIR / "data" / "model_comparison.csv"

# ==================================================
# 2. LOAD RESULTS
# ==================================================

if_results = pd.read_csv(IF_FILE)

rule_results = pd.read_csv(RULE_FILE)

# Match records using ground-truth transaction identity.
# This field is used only for evaluation, not prediction.

comparison = if_results[
    [
        "SourceTransactionId",
        "ScenarioLabel",
        "anomaly_label",
        "anomaly_score",
        "predicted_anomaly"
    ]
].merge(
    rule_results[
        [
            "SourceTransactionId",
            "rule_prediction"
        ]
    ],
    on="SourceTransactionId",
    how="inner",
    validate="one_to_one"
)

if len(comparison) != len(if_results):
    raise ValueError(
        "The two result files do not contain the same test records."
    )

y_true = comparison["anomaly_label"]

if_predictions = comparison["predicted_anomaly"]

rule_predictions = comparison["rule_prediction"]

# ==================================================
# 3. METRIC CALCULATION
# ==================================================

def calculate_metrics(name, predictions):

    return {
        "Model": name,

        "Accuracy": accuracy_score(
            y_true, predictions
        ),

        "Precision": precision_score(
            y_true, predictions, zero_division=0
        ),

        "Recall": recall_score(
            y_true, predictions, zero_division=0
        ),

        "F1 Score": f1_score(
            y_true, predictions, zero_division=0
        )
    }


metrics = [
    calculate_metrics(
        "Isolation Forest",
        if_predictions
    ),

    calculate_metrics(
        "Rule-Based",
        rule_predictions
    )
]

metrics_df = pd.DataFrame(metrics)

# ==================================================
# 4. DISPLAY COMPARISON
# ==================================================

print("\n===================================")
print("MODEL PERFORMANCE COMPARISON")
print("===================================")

print(
    metrics_df.round(4).to_string(index=False)
)

print("\nIsolation Forest PR-AUC:")

print(
    round(
        average_precision_score(
            y_true,
            comparison["anomaly_score"]
        ),
        4
    )
)

# ==================================================
# 5. CONFUSION MATRICES
# ==================================================

print("\nIsolation Forest Confusion Matrix:")

print(
    confusion_matrix(
        y_true,
        if_predictions,
        labels=[0, 1]
    )
)

print("\nRule-Based Confusion Matrix:")

print(
    confusion_matrix(
        y_true,
        rule_predictions,
        labels=[0, 1]
    )
)

# ==================================================
# 6. SCENARIO-WISE COMPARISON
# ==================================================

print("\nScenario-wise comparison:")

scenario_comparison = comparison.groupby(
    "ScenarioLabel"
).agg(
    Records=("anomaly_label", "count"),

    ActualAnomalies=("anomaly_label", "sum"),

    IsolationForestDetected=("predicted_anomaly", "sum"),

    RuleBasedDetected=("rule_prediction", "sum")
)

print(scenario_comparison.to_string())

# ==================================================
# 7. SAVE COMPARISON
# ==================================================

metrics_df.to_csv(
    OUTPUT_FILE,
    index=False
)

print("\nComparison report saved:")

print(OUTPUT_FILE)
