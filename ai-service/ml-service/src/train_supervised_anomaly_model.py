
import os
import joblib
import pandas as pd

from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    average_precision_score,
    classification_report,
    confusion_matrix
)

# -----------------------------------------
# 1. LOAD DATASET
# -----------------------------------------

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DATA_PATH = os.path.join(
    BASE_DIR, "data", "anomaly_dataset.csv"
)

df = pd.read_csv(DATA_PATH)

print("Dataset loaded successfully!")
print("Total records:", len(df))

# -----------------------------------------
# 2. DEFINE FEATURES AND TARGET
# -----------------------------------------

features = [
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

X = df[features]
y = df["anomaly_label"]

# SourceTransactionId is used only for grouping.
groups = df["SourceTransactionId"]

# -----------------------------------------
# 3. GROUPED TRAIN / TEST SPLIT
# -----------------------------------------

splitter = GroupShuffleSplit(
    n_splits=1,
    test_size=0.20,
    random_state=42
)

train_idx, test_idx = next(
    splitter.split(X, y, groups)
)

X_train = X.iloc[train_idx]
X_test = X.iloc[test_idx]

y_train = y.iloc[train_idx]
y_test = y.iloc[test_idx]

groups_train = groups.iloc[train_idx]
groups_test = groups.iloc[test_idx]

assert set(groups_train).isdisjoint(set(groups_test))

print("\nTraining records:", len(X_train))
print("Testing records:", len(X_test))

print("\nTraining label distribution:")
print(y_train.value_counts())

print("\nTesting label distribution:")
print(y_test.value_counts())

# -----------------------------------------
# 4. TRAIN RANDOM FOREST
# -----------------------------------------

print("\nTraining supervised Random Forest...")

model = RandomForestClassifier(
    n_estimators=300,
    max_depth=None,
    min_samples_split=2,
    min_samples_leaf=1,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1
)

model.fit(X_train, y_train)

print("Training completed!")

# -----------------------------------------
# 5. EVALUATE MODEL
# -----------------------------------------

y_pred = model.predict(X_test)
y_prob = model.predict_proba(X_test)[:, 1]

accuracy = accuracy_score(y_test, y_pred)
precision = precision_score(
    y_test, y_pred, zero_division=0
)
recall = recall_score(
    y_test, y_pred, zero_division=0
)
f1 = f1_score(
    y_test, y_pred, zero_division=0
)
pr_auc = average_precision_score(y_test, y_prob)

print("\n===================================")
print("SUPERVISED ANOMALY MODEL RESULTS")
print("===================================")

print(f"Accuracy : {accuracy:.4f}")
print(f"Precision: {precision:.4f}")
print(f"Recall   : {recall:.4f}")
print(f"F1 Score : {f1:.4f}")
print(f"PR-AUC   : {pr_auc:.4f}")

print("\nClassification Report:")
print(classification_report(y_test, y_pred))

print("\nConfusion Matrix:")
print(confusion_matrix(y_test, y_pred))

# -----------------------------------------
# 6. FEATURE IMPORTANCE
# -----------------------------------------

importance = pd.DataFrame({
    "Feature": features,
    "Importance": model.feature_importances_
}).sort_values(
    by="Importance",
    ascending=False
)

print("\nFeature Importance:")
print(importance.to_string(index=False))

# -----------------------------------------
# 7. SAVE MODEL
# -----------------------------------------

MODEL_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODEL_DIR, exist_ok=True)

MODEL_PATH = os.path.join(
    MODEL_DIR, "random_forest_anomaly.pkl"
)

joblib.dump({
    "model": model,
    "features": features
}, MODEL_PATH)

print("\n===================================")
print("MODEL SAVED SUCCESSFULLY")
print("===================================")
print("Model location:", MODEL_PATH)

# -----------------------------------------
# 8. SAVE TEST RESULTS
# -----------------------------------------

results = df.iloc[test_idx][
    ["SourceTransactionId", "ScenarioLabel", "anomaly_label"]
].copy()

results["predicted_anomaly"] = y_pred
results["anomaly_probability"] = y_prob

RESULT_PATH = os.path.join(
    BASE_DIR, "data", "supervised_anomaly_test_results.csv"
)

results.to_csv(RESULT_PATH, index=False)

print("\nTest results saved:", RESULT_PATH)
