
import pandas as pd
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parents[1]

FILE_PATH = PROJECT_DIR / "data" / "anomaly_dataset.csv"

df = pd.read_csv(FILE_PATH)

features = [
    "payment_count",
    "total_amount_difference",
    "closest_amount_difference",
    "date_difference_days",
    "reference_similarity",
    "customer_similarity",
    "payment_method_match",
    "currency_match",
    "branch_match"
]

print("\n====================================")
print("ANOMALY DATASET DIAGNOSTICS")
print("====================================")

print("\nDataset shape:")
print(df.shape)

print("\nScenario distribution:")
print(df["ScenarioLabel"].value_counts())

print("\nAnomaly label distribution:")
print(df["anomaly_label"].value_counts())

print("\nFeature statistics:")
print(df[features].describe().round(3).to_string())

print("\nUnique values per feature:")
for feature in features:
    print(f"{feature}: {df[feature].nunique()}")

print("\nScenario-wise feature averages:")
print(
    df.groupby("ScenarioLabel")[features]
    .mean()
    .round(3)
    .to_string()
)

print("\nFirst 15 records:")
print(
    df[
        ["ScenarioLabel", "anomaly_label"] + features
    ].head(15).to_string(index=False)
)
