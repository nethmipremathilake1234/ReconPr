
import pandas as pd
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parents[1]

FILE_PATH = PROJECT_DIR / "data" / "anomaly_dataset.csv"

df = pd.read_csv(FILE_PATH)

new_features = [
    "amount_difference_percentage",
    "duplicate_indicator",
    "missing_payment_indicator"
]

print("\nNEW FEATURE VERIFICATION")

print("\nFeature statistics:")

print(
    df[new_features]
    .describe()
    .round(3)
    .to_string()
)

print("\nScenario-wise averages:")

print(
    df.groupby("ScenarioLabel")[new_features]
    .mean()
    .round(3)
    .to_string()
)

print("\nFeature correlation with anomaly label:")

print(
    df[new_features + ["anomaly_label"]]
    .corr()["anomaly_label"]
    .round(3)
)
