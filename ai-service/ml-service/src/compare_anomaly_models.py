
import os
import pandas as pd

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")

FILES = {
    "Isolation Forest": {
        "file": "anomaly_test_results.csv",
        "prediction": "predicted_anomaly",
        "score": "anomaly_score"
    },
    "Rule-Based": {
        "file": "rule_based_test_results.csv",
        "prediction": "rule_prediction",
        "score": None
    },
    "Supervised Random Forest": {
        "file": "supervised_anomaly_test_results.csv",
        "prediction": "predicted_anomaly",
        "score": "anomaly_probability"
    }
}


# Possible column names used by the existing result files.
PREDICTION_COLUMNS = [
    "predicted_anomaly",
    "rule_based_prediction",
    "rule_prediction",
    "predicted_label",
    "prediction"
]

SCORE_COLUMNS = [
    "anomaly_probability",
    "anomaly_score",
    "anomaly_scores",
    "decision_score"
]


def find_column(df, possible_names):
    for name in possible_names:
        if name in df.columns:
            return name
    return None


def load_model_results(model_name, config):

    filename = config["file"]
    prediction_column = config["prediction"]
    score_column = config["score"]

    path = os.path.join(DATA_DIR, filename)

    if not os.path.exists(path):
        raise FileNotFoundError(
            f"Cannot find {filename} in {DATA_DIR}"
        )

    df = pd.read_csv(path)

    print(f"\n{model_name} columns:")
    print(df.columns.tolist())

    required = ["SourceTransactionId", "anomaly_label"]

    for column in required:
        if column not in df.columns:
            raise ValueError(
                f"{column} is missing from {filename}"
            )

    prediction_column = find_column(
        df, PREDICTION_COLUMNS
    )

    if prediction_column is None:
        raise ValueError(
            f"No prediction column found in {filename}. "
            f"Available columns: {df.columns.tolist()}"
        )

    score_column = find_column(df, SCORE_COLUMNS)

    result = pd.DataFrame({
        "SourceTransactionId": df["SourceTransactionId"],
        "anomaly_label": df["anomaly_label"],
        "prediction": df[prediction_column]
    })

    if "ScenarioLabel" in df.columns:
        result["ScenarioLabel"] = df["ScenarioLabel"]

    if score_column is not None:
        result["score"] = df[score_column]

    # Ensure binary integer values.
    result["anomaly_label"] = result["anomaly_label"].astype(int)
    result["prediction"] = result["prediction"].astype(int)

    # Avoid duplicate transaction IDs.
    if result["SourceTransactionId"].duplicated().any():
        raise ValueError(
            f"Duplicate SourceTransactionId values in {filename}"
        )

    return result


# -----------------------------------------
# 1. LOAD ALL THREE MODEL RESULTS
# -----------------------------------------

model_data = {}

for model_name, config in FILES.items():
    model_data[model_name] = load_model_results(
        model_name, config
    )


# -----------------------------------------
# 2. FIND COMMON TEST TRANSACTIONS
# -----------------------------------------

common_ids = set(
    model_data["Isolation Forest"]["SourceTransactionId"]
)

for df in model_data.values():
    common_ids &= set(df["SourceTransactionId"])

if not common_ids:
    raise ValueError(
        "No common test transactions found across all models."
    )

print("\nCommon test transactions:", len(common_ids))

# -----------------------------------------
# 3. CALCULATE COMPARISON METRICS
# -----------------------------------------

comparison = []
scenario_results = []

for model_name, df in model_data.items():

    df = df[
        df["SourceTransactionId"].isin(common_ids)
    ].copy()

    df = df.sort_values("SourceTransactionId")

    y_true = df["anomaly_label"]
    y_pred = df["prediction"]

    accuracy = accuracy_score(y_true, y_pred)
    precision = precision_score(
        y_true, y_pred, zero_division=0
    )
    recall = recall_score(
        y_true, y_pred, zero_division=0
    )
    f1 = f1_score(
        y_true, y_pred, zero_division=0
    )

    if "score" in df.columns:
        pr_auc = average_precision_score(
            y_true, df["score"]
        )
    else:
        pr_auc = None

    cm = confusion_matrix(
        y_true, y_pred, labels=[0, 1]
    )

    tn, fp, fn, tp = cm.ravel()

    comparison.append({
        "Model": model_name,
        "Accuracy": accuracy,
        "Precision": precision,
        "Recall": recall,
        "F1_Score": f1,
        "PR_AUC": pr_auc,
        "TN": tn,
        "FP": fp,
        "FN": fn,
        "TP": tp
    })

    # Scenario-wise detection performance.
    if "ScenarioLabel" in df.columns:

        for scenario, group in df.groupby("ScenarioLabel"):

            actual = group["anomaly_label"]
            predicted = group["prediction"]

            scenario_recall = recall_score(
                actual,
                predicted,
                zero_division=0
            )

            scenario_results.append({
                "Model": model_name,
                "Scenario": scenario,
                "Total": len(group),
                "Detected": int(
                    ((actual == 1) & (predicted == 1)).sum()
                ),
                "Detection_Recall": scenario_recall
            })


# -----------------------------------------
# 4. DISPLAY RESULTS
# -----------------------------------------

comparison_df = pd.DataFrame(comparison)

print("\n===================================")
print("ANOMALY MODEL COMPARISON")
print("===================================")

print(
    comparison_df.round(4).to_string(index=False)
)

scenario_df = pd.DataFrame(scenario_results)

print("\n===================================")
print("SCENARIO-WISE DETECTION RESULTS")
print("===================================")

if not scenario_df.empty:
    print(
        scenario_df.round(4).to_string(index=False)
    )


# -----------------------------------------
# 5. SAVE COMPARISON REPORTS
# -----------------------------------------

comparison_path = os.path.join(
    DATA_DIR, "anomaly_model_comparison.csv"
)

scenario_path = os.path.join(
    DATA_DIR, "anomaly_scenario_comparison.csv"
)

comparison_df.to_csv(comparison_path, index=False)
scenario_df.to_csv(scenario_path, index=False)

print("\nComparison reports saved successfully!")
print(comparison_path)
print(scenario_path)
