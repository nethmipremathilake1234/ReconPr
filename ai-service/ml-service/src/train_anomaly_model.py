
import pandas as pd
import numpy as np
import joblib

from pathlib import Path

from sklearn.ensemble import IsolationForest
from sklearn.model_selection import GroupShuffleSplit

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    confusion_matrix,
    classification_report
)


# ==================================================
# 1. PATHS AND CONFIGURATION
# ==================================================

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_FILE = PROJECT_DIR / "data" / "anomaly_dataset.csv"

MODEL_DIR = PROJECT_DIR / "models"
MODEL_DIR.mkdir(exist_ok=True)

MODEL_FILE = MODEL_DIR / "isolation_forest_anomaly.pkl"

RESULT_FILE = PROJECT_DIR / "data" / "anomaly_test_results.csv"

RANDOM_STATE = 42


FEATURES = [
    "payment_count",
    "total_amount_difference",
    "closest_amount_difference",
    "amount_difference_percentage",
    "date_difference_days",
    "reference_similarity",
    "customer_similarity",
    "payment_method_match",
    "currency_match",
    "branch_match",
    "duplicate_indicator",
    "missing_payment_indicator"
]



# ==================================================
# 2. LOAD DATASET
# ==================================================

df = pd.read_csv(DATA_FILE)

X = df[FEATURES].fillna(0)

y = df["anomaly_label"].astype(int)

groups = df["SourceTransactionId"]

print("\n===================================")
print("ISOLATION FOREST TRAINING")
print("===================================")

print("\nTotal records:", len(df))


# ==================================================
# 3. SPLIT INTO TRAIN, VALIDATION AND TEST
# ==================================================

# First split: 80% development, 20% testing.

split_one = GroupShuffleSplit(
    n_splits=1,
    test_size=0.20,
    random_state=RANDOM_STATE
)

development_idx, test_idx = next(
    split_one.split(X, y, groups)
)

# Second split: 75% training, 25% validation
# from the 80% development dataset.

X_dev = X.iloc[development_idx]
y_dev = y.iloc[development_idx]
groups_dev = groups.iloc[development_idx]

split_two = GroupShuffleSplit(
    n_splits=1,
    test_size=0.25,
    random_state=RANDOM_STATE
)

train_relative_idx, validation_relative_idx = next(
    split_two.split(X_dev, y_dev, groups_dev)
)

train_idx = development_idx[train_relative_idx]

validation_idx = development_idx[validation_relative_idx]

X_train = X.iloc[train_idx]
y_train = y.iloc[train_idx]

X_validation = X.iloc[validation_idx]
y_validation = y.iloc[validation_idx]

X_test = X.iloc[test_idx]
y_test = y.iloc[test_idx]

print("\nDataset split:")

print("Training:", len(X_train))
print("Validation:", len(X_validation))
print("Testing:", len(X_test))

print("\nTraining labels:")
print(y_train.value_counts())

print("\nValidation labels:")
print(y_validation.value_counts())

print("\nTesting labels:")
print(y_test.value_counts())


# ==================================================
# 4. TRAIN USING NORMAL TRANSACTIONS ONLY
# ==================================================

X_train_normal = X_train[y_train == 0]

print("\nNormal training records:", len(X_train_normal))

model = IsolationForest(
    n_estimators=300,
    contamination="auto",
    random_state=RANDOM_STATE,
    n_jobs=-1
)

model.fit(X_train_normal)

print("\nIsolation Forest training completed.")


# ==================================================
# 5. CALIBRATE THRESHOLD USING NORMAL VALIDATION DATA
# ==================================================

X_validation_normal = X_validation[
    y_validation == 0
]

if len(X_validation_normal) == 0:
    raise ValueError(
        "No normal validation records available."
    )

validation_scores = -model.decision_function(
    X_validation_normal
)

# Allow approximately 5% of normal validation records
# to be flagged as anomalies.

threshold = np.quantile(
    validation_scores,
    0.95
)

print("\nThreshold calibration completed.")

print("Normal validation records:", len(X_validation_normal))

print("Calibrated anomaly threshold:", threshold)


# ==================================================
# 6. EVALUATE ON UNSEEN TEST DATA
# ==================================================

test_scores = -model.decision_function(X_test)

predictions = (
    test_scores > threshold
).astype(int)

accuracy = accuracy_score(
    y_test,
    predictions
)

precision = precision_score(
    y_test,
    predictions,
    zero_division=0
)

recall = recall_score(
    y_test,
    predictions,
    zero_division=0
)

f1 = f1_score(
    y_test,
    predictions,
    zero_division=0
)

pr_auc = average_precision_score(
    y_test,
    test_scores
)

print("\n===================================")
print("MODEL EVALUATION RESULTS")
print("===================================")

print(f"Accuracy:  {accuracy:.4f}")
print(f"Precision: {precision:.4f}")
print(f"Recall:    {recall:.4f}")
print(f"F1 Score:  {f1:.4f}")
print(f"PR-AUC:    {pr_auc:.4f}")

print("\nConfusion Matrix:")

print(
    confusion_matrix(
        y_test,
        predictions,
        labels=[0, 1]
    )
)

print("\nClassification Report:")

print(
    classification_report(
        y_test,
        predictions,
        zero_division=0
    )
)


# ==================================================
# 7. SCENARIO-WISE EVALUATION
# ==================================================

results = df.iloc[test_idx].copy()

results["anomaly_score"] = test_scores

results["predicted_anomaly"] = predictions

print("\nScenario-wise results:")

print(
    results.groupby("ScenarioLabel").agg(
        Records=("anomaly_label", "count"),
        ActualAnomalies=("anomaly_label", "sum"),
        PredictedAnomalies=("predicted_anomaly", "sum")
    ).to_string()
)


# ==================================================
# 8. SAVE MODEL AND THRESHOLD
# ==================================================

model_package = {
    "model": model,
    "threshold": float(threshold),
    "features": FEATURES,
    "random_state": RANDOM_STATE
}

joblib.dump(
    model_package,
    MODEL_FILE
)

results.to_csv(
    RESULT_FILE,
    index=False
)

print("\n===================================")
print("SAVED SUCCESSFULLY")
print("===================================")

print("Model:", MODEL_FILE)

print("Test results:", RESULT_FILE)
