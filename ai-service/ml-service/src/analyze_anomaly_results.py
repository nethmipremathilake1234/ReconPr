
import pandas as pd
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parents[1]
RESULT_FILE = PROJECT_DIR / "data" / "anomaly_test_results.csv"

df = pd.read_csv(RESULT_FILE)

print("\n===================================")
print("ANOMALY SCORE ANALYSIS")
print("===================================")

print("\nScenario-wise anomaly scores:")

summary = df.groupby("ScenarioLabel").agg(
    Records=("anomaly_score", "count"),
    MinimumScore=("anomaly_score", "min"),
    MaximumScore=("anomaly_score", "max"),
    AverageScore=("anomaly_score", "mean"),
    PredictedAnomalies=("predicted_anomaly", "sum")
)

print(summary.round(5).to_string())

print("\nOverall anomaly score statistics:")
print(df["anomaly_score"].describe())

print("\nPredicted anomaly distribution:")
print(df["predicted_anomaly"].value_counts())

print("\nHighest anomaly scores:")
print(
    df.sort_values("anomaly_score", ascending=False)[
        [
            "ScenarioLabel",
            "payment_count",
            "total_amount_difference",
            "date_difference_days",
            "anomaly_score",
            "predicted_anomaly"
        ]
    ].head(15).to_string(index=False)
)
