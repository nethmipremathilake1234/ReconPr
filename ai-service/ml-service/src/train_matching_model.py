
import pandas as pd
import joblib

from pathlib import Path

from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix,
    average_precision_score
)

# ==================================================
# 1. PROJECT PATHS
# ==================================================

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_FILE = PROJECT_DIR / "data" / "matching_dataset.csv"

MODEL_DIR = PROJECT_DIR / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

MODEL_FILE = MODEL_DIR / "random_forest_matching.pkl"

# ==================================================
# 2. LOAD DATASET
# ==================================================

dataset = pd.read_csv(DATA_FILE)

print("Dataset loaded successfully!")
print("Total candidate pairs:", len(dataset))

# ==================================================
# 3. SELECT MODEL FEATURES
# ==================================================

FEATURE_COLUMNS = [
    "reference_similarity",
    "customer_similarity",
    "amount_difference",
    "amount_difference_percentage",
    "date_difference_days",
    "payment_method_match",
    "currency_match",
    "branch_match"
]

TARGET_COLUMN = "label"

X = dataset[FEATURE_COLUMNS]
y = dataset[TARGET_COLUMN]

# Use source transaction ID only for grouping.
# It must NOT be included in model features.

groups = dataset["SourceTransactionId"]

# ==================================================
# 4. GROUP-BASED TRAIN/TEST SPLIT
# ==================================================

splitter = GroupShuffleSplit(
    n_splits=1,
    test_size=0.20,
    random_state=42
)

train_indices, test_indices = next(
    splitter.split(X, y, groups=groups)
)

X_train = X.iloc[train_indices]
X_test = X.iloc[test_indices]

y_train = y.iloc[train_indices]
y_test = y.iloc[test_indices]

train_groups = set(groups.iloc[train_indices])
test_groups = set(groups.iloc[test_indices])

# Verify no transaction identity leakage.

assert train_groups.isdisjoint(test_groups)

print("\nTraining records:", len(X_train))
print("Testing records:", len(X_test))

print("Training transactions:", len(train_groups))
print("Testing transactions:", len(test_groups))

print("\nTraining label distribution:")
print(y_train.value_counts())

print("\nTesting label distribution:")
print(y_test.value_counts())

# ==================================================
# 5. CREATE RANDOM FOREST MODEL
# ==================================================

model = RandomForestClassifier(
    n_estimators=300,
    max_depth=None,
    min_samples_split=2,
    min_samples_leaf=1,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1
)

# ==================================================
# 6. TRAIN MODEL
# ==================================================

print("\nTraining Random Forest model...")

model.fit(X_train, y_train)

print("Model training completed!")

# ==================================================
# 7. MAKE PREDICTIONS
# ==================================================

predictions = model.predict(X_test)

probabilities = model.predict_proba(X_test)[:, 1]

# ==================================================
# 8. EVALUATE MODEL
# ==================================================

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
    probabilities
)

print("\n===================================")
print("RANDOM FOREST EVALUATION RESULTS")
print("===================================")

print(f"Accuracy : {accuracy:.4f}")
print(f"Precision: {precision:.4f}")
print(f"Recall   : {recall:.4f}")
print(f"F1 Score : {f1:.4f}")
print(f"PR-AUC   : {pr_auc:.4f}")

print("\nClassification Report:")

print(
    classification_report(
        y_test,
        predictions,
        zero_division=0
    )
)

print("\nConfusion Matrix:")

print(
    confusion_matrix(
        y_test,
        predictions
    )
)

# ==================================================
# 9. FEATURE IMPORTANCE
# ==================================================

importance = pd.DataFrame({
    "Feature": FEATURE_COLUMNS,
    "Importance": model.feature_importances_
})

importance = importance.sort_values(
    by="Importance",
    ascending=False
)

print("\nFeature Importance:")

print(importance.to_string(index=False))

# ==================================================
# 10. SAVE MODEL AND METADATA
# ==================================================

model_package = {
    "model": model,
    "features": FEATURE_COLUMNS,
    "threshold": 0.50,
    "random_state": 42,
    "model_name": "Random Forest"
}

joblib.dump(
    model_package,
    MODEL_FILE
)

print("\n===================================")
print("MODEL SAVED SUCCESSFULLY")
print("===================================")

print("Model location:", MODEL_FILE)
