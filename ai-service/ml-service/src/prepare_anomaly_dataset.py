
import pandas as pd
from pathlib import Path
from difflib import SequenceMatcher

# ==================================================
# 1. PROJECT PATHS
# ==================================================

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = (
    PROJECT_DIR.parent
    / "data-generator"
    / "generated_data"
)

OUTPUT_DIR = PROJECT_DIR / "data"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

SALES_FILE = DATA_DIR / "sales_transactions.csv"
PAYMENT_FILE = DATA_DIR / "payment_transactions.csv"

# ==================================================
# 2. LOAD DATA
# ==================================================

sales = pd.read_csv(SALES_FILE)
payments = pd.read_csv(PAYMENT_FILE)

sales["TransactionDate"] = pd.to_datetime(
    sales["TransactionDate"]
)

payments["TransactionDate"] = pd.to_datetime(
    payments["TransactionDate"]
)

print("Sales records:", len(sales))
print("Payment records:", len(payments))


def similarity(value1, value2):

    if pd.isna(value1) or pd.isna(value2):
        return 0.0

    return SequenceMatcher(
        None,
        str(value1),
        str(value2)
    ).ratio()


# ==================================================
# 3. CREATE ONE RECORD PER SALES TRANSACTION
# ==================================================

anomaly_records = []

for _, sales_row in sales.iterrows():

    # Use observable transaction reference.
    # SourceTransactionId is not used for matching.

    transaction_reference = (
        sales_row["TransactionReference"]
    )

    payment_group = payments[
        payments["TransactionReference"]
        == transaction_reference
    ]

    sales_amount = float(
        sales_row["TransactionAmount"]
    )

    payment_count = len(payment_group)

    # ==================================================
    # 4. HANDLE MISSING PAYMENT
    # ==================================================

    if payment_count == 0:

        total_payment_amount = 0.0

        total_amount_difference = abs(
            sales_amount
        )

        closest_amount_difference = abs(
            sales_amount
        )

        date_difference = 999

        reference_similarity = 0.0
        customer_similarity = 0.0

        payment_method_match = 0
        currency_match = 0
        branch_match = 0

    # ==================================================
    # 5. HANDLE AVAILABLE PAYMENT RECORDS
    # ==================================================

    else:

        payment_amounts = payment_group[
            "TransactionAmount"
        ].astype(float)

        total_payment_amount = (
            payment_amounts.sum()
        )

        total_amount_difference = abs(
            sales_amount - total_payment_amount
        )

        closest_amount_difference = min(
            abs(sales_amount - amount)
            for amount in payment_amounts
        )

        date_differences = [
            abs(
                (
                    sales_row["TransactionDate"]
                    - payment_date
                ).days
            )
            for payment_date in payment_group[
                "TransactionDate"
            ]
        ]

        date_difference = min(
            date_differences
        )

        reference_similarity = max(
            similarity(
                sales_row["TransactionReference"],
                value
            )
            for value in payment_group[
                "TransactionReference"
            ]
        )

        customer_similarity = max(
            similarity(
                sales_row["CustomerReference"],
                value
            )
            for value in payment_group[
                "CustomerReference"
            ]
        )

        payment_method_match = int(
            any(
                sales_row["PaymentMethod"] == value
                for value in payment_group[
                    "PaymentMethod"
                ]
            )
        )

        currency_match = int(
            any(
                sales_row["Currency"] == value
                for value in payment_group[
                    "Currency"
                ]
            )
        )

        branch_match = int(
            any(
                sales_row["BranchCode"] == value
                for value in payment_group[
                    "BranchCode"
                ]
            )
        )

    # ==================================================
    # 6. CALCULATE NEW FEATURES
    # ==================================================

    if sales_amount > 0:

        amount_difference_percentage = (
            total_amount_difference / sales_amount
        ) * 100

    else:

        amount_difference_percentage = 0.0

    duplicate_indicator = int(
        payment_count > 1
    )

    missing_payment_indicator = int(
        payment_count == 0
    )

    # ==================================================
    # 7. CREATE MODEL FEATURES
    # ==================================================

    record = {

        "payment_count": payment_count,

        "total_amount_difference":
            total_amount_difference,

        "closest_amount_difference":
            closest_amount_difference,

        "amount_difference_percentage":
            amount_difference_percentage,

        "date_difference_days":
            date_difference,

        "reference_similarity":
            reference_similarity,

        "customer_similarity":
            customer_similarity,

        "payment_method_match":
            payment_method_match,

        "currency_match":
            currency_match,

        "branch_match":
            branch_match,

        "duplicate_indicator":
            duplicate_indicator,

        "missing_payment_indicator":
            missing_payment_indicator
    }

    # ==================================================
    # 8. ADD GROUND-TRUTH INFORMATION
    # ==================================================

    # These fields are for evaluation only.
    # Never include them in model features.

    record["SourceTransactionId"] = (
        sales_row["SourceTransactionId"]
    )

    scenario = sales_row["ScenarioLabel"]

    record["ScenarioLabel"] = scenario

    record["anomaly_label"] = int(
        scenario != "Matched"
    )

    anomaly_records.append(record)


# ==================================================
# 9. CREATE COMPLETE DATASET
# ==================================================

dataset = pd.DataFrame(anomaly_records)

if dataset.empty:
    raise ValueError(
        "Anomaly dataset is empty."
    )

full_output = OUTPUT_DIR / "anomaly_dataset.csv"

dataset.to_csv(
    full_output,
    index=False
)

print("\nAnomaly dataset created successfully!")

print("Total records:", len(dataset))

print("\nScenario distribution:")

print(
    dataset["ScenarioLabel"].value_counts()
)

print("\nAnomaly label distribution:")

print(
    dataset["anomaly_label"].value_counts()
)


# ==================================================
# 10. VALIDATE TRANSACTION COUNTS
# ==================================================

print("\nPayment count distribution:")

print(
    dataset["payment_count"].value_counts()
)

print(
    "\nTransactions without payment:",
    int((dataset["payment_count"] == 0).sum())
)

print(
    "Transactions with multiple payments:",
    int((dataset["payment_count"] > 1).sum())
)

print(
    "Duplicate indicators:",
    int(dataset["duplicate_indicator"].sum())
)

print(
    "Missing payment indicators:",
    int(dataset["missing_payment_indicator"].sum())
)


# ==================================================
# 11. SAVE MODEL FEATURES SEPARATELY
# ==================================================

feature_columns = [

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

model_dataset = dataset[
    feature_columns + ["anomaly_label"]
].copy()

model_output = (
    OUTPUT_DIR / "anomaly_model_dataset.csv"
)

model_dataset.to_csv(
    model_output,
    index=False
)

print("\n===================================")
print("ANOMALY DATASET PREPARATION COMPLETE")
print("===================================")

print("Complete dataset:", full_output)

print("Model dataset:", model_output)

print("\nModel features:")

for column in feature_columns:
    print("-", column)
