
import os
import joblib
import numpy as np
import pandas as pd

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix,
    classification_report
)

# -----------------------------------------
# 1. PATH CONFIGURATION
# -----------------------------------------

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.join(BASE_DIR, "models")

# -----------------------------------------
# 2. LOAD DATA
# -----------------------------------------

df = pd.read_csv(
    os.path.join(DATA_DIR, "anomaly_dataset.csv")
)

# Use the same test transactions as the
# previous experiments.

test_ids = pd.read_csv(
    os.path.join(DATA_DIR, "supervised_anomaly_test_results.csv")
)["SourceTransactionId"]

test_df = df[
    df["SourceTransactionId"].isin(test_ids)
].copy()

test_df = test_df.sort_values(
    "SourceTransactionId"
).reset_index(drop=True)

print("Test records:", len(test_df))

# -----------------------------------------
# 3. LOAD TRAINED MODELS
# -----------------------------------------

isolation_package = joblib.load(
    os.path.join(MODEL_DIR, "isolation_forest_anomaly.pkl")
)

supervised_package = joblib.load(
    os.path.join(MODEL_DIR, "random_forest_anomaly.pkl")
)

isolation_model = isolation_package["model"]
isolation_features = isolation_package["features"]

supervised_model = supervised_package["model"]
supervised_features = supervised_package["features"]

# -----------------------------------------
# 4. ISOLATION FOREST PREDICTIONS
# -----------------------------------------

X_isolation = test_df[isolation_features]

isolation_scores = isolation_model.decision_function(
    X_isolation
)

isolation_predictions = (
    isolation_scores < isolation_package["threshold"]
).astype(int)

# -----------------------------------------
# 5. SUPERVISED RANDOM FOREST
# -----------------------------------------

X_supervised = test_df[supervised_features]

supervised_predictions = supervised_model.predict(
    X_supervised
)

supervised_probabilities = supervised_model.predict_proba(
    X_supervised
)[:, 1]

# -----------------------------------------
# 6. RULE-BASED DETECTION
# -----------------------------------------

rule_predictions = (
    (test_df["payment_count"] == 0) |
    (test_df["payment_count"] > 1) |
    (test_df["total_amount_difference"] > 0.50) |
    (test_df["date_difference_days"] > 1)
).astype(int)

# -----------------------------------------
# 7. HYBRID DECISION ENGINE
# -----------------------------------------

hybrid_predictions = []
hybrid_decisions = []

for rule, isolation, supervised in zip(
    rule_predictions,
    isolation_predictions,
    supervised_predictions
):

    if rule == 1 and supervised == 1:
        decision = "High Confidence Anomaly"
        prediction = 1

    elif rule == 1:
        decision = "Rule Identified Anomaly"
        prediction = 1

    elif supervised == 1:
        decision = "ML Identified Anomaly"
        prediction = 1

    elif isolation == 1:
        decision = "Isolation Forest Review"
        prediction = 1

    else:
        decision = "Normal"
        prediction = 0

    hybrid_predictions.append(prediction)
    hybrid_decisions.append(decision)

# -----------------------------------------
# 8. EVALUATION
# -----------------------------------------

y_true = test_df["anomaly_label"]

accuracy = accuracy_score(
    y_true, hybrid_predictions
)

precision = precision_score(
    y_true, hybrid_predictions, zero_division=0
)

recall = recall_score(
    y_true, hybrid_predictions, zero_division=0
)

f1 = f1_score(
    y_true, hybrid_predictions, zero_division=0
)

cm = confusion_matrix(
    y_true, hybrid_predictions
)

print("\n===================================")
print("HYBRID ANOMALY DETECTION RESULTS")
print("===================================")

print(f"Accuracy : {accuracy:.4f}")
print(f"Precision: {precision:.4f}")
print(f"Recall   : {recall:.4f}")
print(f"F1 Score : {f1:.4f}")

print("\nConfusion Matrix:")
print(cm)

print("\nClassification Report:")
print(classification_report(
    y_true,
    hybrid_predictions,
    zero_division=0
))

# -----------------------------------------
# 9. SAVE RESULTS
# -----------------------------------------

results = test_df[
    ["SourceTransactionId", "ScenarioLabel", "anomaly_label"]
].copy()

results["rule_prediction"] = rule_predictions
results["isolation_prediction"] = isolation_predictions
results["supervised_prediction"] = supervised_predictions
results["supervised_probability"] = supervised_probabilities
results["hybrid_prediction"] = hybrid_predictions
results["hybrid_decision"] = hybrid_decisions

output_path = os.path.join(
    DATA_DIR, "hybrid_anomaly_results.csv"
)

results.to_csv(output_path, index=False)

print("\nHybrid results saved successfully!")
print(output_path)
