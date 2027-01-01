
import pandas as pd
from pathlib import Path

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

# ==================================================
# 1. PROJECT PATHS
# ==================================================

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_FILE = (
    PROJECT_DIR / "data" / "anomaly_test_results.csv"
)

df = pd.read_csv(DATA_FILE)

# ==================================================
# 2. GROUND TRUTH
# ==================================================

y_true = df["anomaly_label"].astype(int)

# ==================================================
# 3. RULE-BASED ANOMALY DETECTION
# ==================================================

# These thresholds reflect the assumptions
# used in the current synthetic dataset.

missing_rule = (
    df["payment_count"] == 0
)

duplicate_rule = (
    df["payment_count"] > 1
)

amount_rule = (
    df["total_amount_difference"] > 0.50
)

date_rule = (
    df["date_difference_days"] > 1
)

# Combine all rules.

df["rule_prediction"] = (
    missing_rule |
    duplicate_rule |
    amount_rule |
    date_rule
).astype(int)

y_pred = df["rule_prediction"]

# ==================================================
# 4. EVALUATION
# ==================================================

print("\n===================================")
print("RULE-BASED MODEL EVALUATION")
print("===================================")

print("\nAccuracy:",
      round(accuracy_score(y_true, y_pred), 4))

print("Precision:",
      round(precision_score(y_true, y_pred, zero_division=0), 4))

print("Recall:",
      round(recall_score(y_true, y_pred, zero_division=0), 4))

print("F1 Score:",
      round(f1_score(y_true, y_pred, zero_division=0), 4))

print("\nConfusion Matrix:")

print(
    confusion_matrix(
        y_true,
        y_pred,
        labels=[0, 1]
    )
)

print("\nClassification Report:")

print(
    classification_report(
        y_true,
        y_pred,
        zero_division=0
    )
)

# ==================================================
# 5. SCENARIO-WISE RESULTS
# ==================================================

print("\nScenario-wise results:")

scenario_results = df.groupby("ScenarioLabel").agg(
    Records=("anomaly_label", "count"),
    ActualAnomalies=("anomaly_label", "sum"),
    PredictedAnomalies=("rule_prediction", "sum")
)

print(scenario_results.to_string())

# ==================================================
# 6. RULE CONTRIBUTIONS
# ==================================================

print("\nRule activation counts:")

print("Missing:", int(missing_rule.sum()))

print("Duplicate:", int(duplicate_rule.sum()))

print("Amount mismatch:", int(amount_rule.sum()))

print("Date mismatch:", int(date_rule.sum()))

# ==================================================
# 7. SAVE RESULTS
# ==================================================

output_file = (
    PROJECT_DIR / "data" / "rule_based_test_results.csv"
)

df.to_csv(output_file, index=False)

print("\nResults saved successfully:")
print(output_file)
