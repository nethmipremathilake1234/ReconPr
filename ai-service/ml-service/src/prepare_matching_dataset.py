
import pandas as pd
import numpy as np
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

SALES_FILE = DATA_DIR / "sales_transactions.csv"
PAYMENT_FILE = DATA_DIR / "payment_transactions.csv"

OUTPUT_DIR = PROJECT_DIR / "data"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ==================================================
# 2. LOAD DATA
# ==================================================

sales = pd.read_csv(SALES_FILE)
payments = pd.read_csv(PAYMENT_FILE)

print("Sales records:", len(sales))
print("Payment records:", len(payments))

# Validate required columns
required_sales = [
    "TransactionReference",
    "CustomerReference",
    "TransactionAmount",
    "Currency",
    "TransactionDate",
    "PaymentMethod",
    "BranchCode",
    "SourceTransactionId",
    "ScenarioLabel"
]

required_payments = [
    "TransactionReference",
    "CustomerReference",
    "TransactionAmount",
    "Currency",
    "TransactionDate",
    "PaymentMethod",
    "BranchCode",
    "SourceTransactionId",
    "PaymentRecordId",
    "DuplicateSequence"
]

for column in required_sales:
    if column not in sales.columns:
        raise ValueError(f"Missing sales column: {column}")

for column in required_payments:
    if column not in payments.columns:
        raise ValueError(f"Missing payment column: {column}")

sales["TransactionDate"] = pd.to_datetime(
    sales["TransactionDate"]
)

payments["TransactionDate"] = pd.to_datetime(
    payments["TransactionDate"]
)

# ==================================================
# 3. SIMILARITY FUNCTION
# ==================================================

def similarity(value1, value2):

    if pd.isna(value1) or pd.isna(value2):
        return 0.0

    return SequenceMatcher(
        None,
        str(value1),
        str(value2)
    ).ratio()


# ==================================================
# 4. FEATURE ENGINEERING
# ==================================================

def create_features(sales_row, payment_row):

    amount_a = float(
        sales_row["TransactionAmount"]
    )

    amount_b = float(
        payment_row["TransactionAmount"]
    )

    date_a = sales_row["TransactionDate"]
    date_b = payment_row["TransactionDate"]

    return {
        "reference_similarity": similarity(
            sales_row["TransactionReference"],
            payment_row["TransactionReference"]
        ),

        "customer_similarity": similarity(
            sales_row["CustomerReference"],
            payment_row["CustomerReference"]
        ),

        "amount_difference": abs(
            amount_a - amount_b
        ),

        "amount_difference_percentage": (
            abs(amount_a - amount_b)
            / max(abs(amount_a), 1)
        ),

        "date_difference_days": abs(
            (date_a - date_b).days
        ),

        "payment_method_match": int(
            sales_row["PaymentMethod"]
            == payment_row["PaymentMethod"]
        ),

        "currency_match": int(
            sales_row["Currency"]
            == payment_row["Currency"]
        ),

        "branch_match": int(
            sales_row["BranchCode"]
            == payment_row["BranchCode"]
        )
    }



# ==================================================
# 5. IMPROVED CANDIDATE GENERATION
# ==================================================

# Candidate generation uses observable attributes only.
# SourceTransactionId must NOT be used here.

pairs = []

TOP_K = 20

for _, sales_row in sales.iterrows():

    candidate_scores = []

    for payment_index, payment_row in payments.iterrows():

        features = create_features(
            sales_row,
            payment_row
        )

        reference_score = features[
            "reference_similarity"
        ]

        customer_score = features[
            "customer_similarity"
        ]

        amount_percentage = features[
            "amount_difference_percentage"
        ]

        date_difference = features[
            "date_difference_days"
        ]

        # --------------------------------------------------
        # Multiple blocking conditions
        # --------------------------------------------------

        reference_match = (
            reference_score >= 0.50
        )

        customer_amount_match = (
            customer_score >= 0.80
            and amount_percentage <= 0.10
        )

        customer_date_match = (
            customer_score >= 0.80
            and date_difference <= 3
        )

        candidate_eligible = (
            reference_match
            or customer_amount_match
            or customer_date_match
        )

        if not candidate_eligible:
            continue

        # --------------------------------------------------
        # Candidate ranking score
        # --------------------------------------------------

        candidate_score = (
            0.40 * reference_score
            + 0.25 * customer_score
            + 0.20 * max(0, 1 - amount_percentage)
            + 0.15 * max(
                0,
                1 - date_difference / 30
            )
        )

        candidate_scores.append(
            (
                payment_index,
                candidate_score,
                features
            )
        )

    # --------------------------------------------------
    # Select top candidate records
    # --------------------------------------------------

    candidate_scores.sort(
        key=lambda item: item[1],
        reverse=True
    )

    selected_candidates = candidate_scores[:TOP_K]

    # --------------------------------------------------
    # Create labelled candidate pairs
    # --------------------------------------------------

    for payment_index, candidate_score, features in selected_candidates:

        payment_row = payments.loc[payment_index]

        same_transaction = (
            sales_row["SourceTransactionId"]
            == payment_row["SourceTransactionId"]
        )

        match_label = int(same_transaction)

        scenario = sales_row["ScenarioLabel"]

        if not same_transaction:

            reconciliation_label = "UnrelatedCandidate"

        elif scenario == "Duplicate":

            if int(payment_row["DuplicateSequence"]) > 1:
                reconciliation_label = "DuplicatePayment"
            else:
                reconciliation_label = "Matched"

        elif scenario == "AmountMismatch":

            reconciliation_label = "AmountMismatch"

        elif scenario == "DateMismatch":

            reconciliation_label = "DateMismatch"

        elif scenario == "Missing":

            reconciliation_label = "MissingPayment"

        else:

            reconciliation_label = "Matched"

        record = features.copy()

        record["candidate_score"] = candidate_score

        record["label"] = match_label

        record["reconciliation_label"] = (
            reconciliation_label
        )

        record["SourceTransactionId"] = (
            sales_row["SourceTransactionId"]
        )

        record["PaymentRecordId"] = (
            payment_row["PaymentRecordId"]
        )

        record["ScenarioLabel"] = scenario

        pairs.append(record)


# ==================================================
# 6. CREATE DATASET
# ==================================================

dataset = pd.DataFrame(pairs)

if dataset.empty:
    raise ValueError(
        "No candidate pairs were generated."
    )

# Remove accidental duplicate candidate rows
dataset = dataset.drop_duplicates(
    subset=[
        "SourceTransactionId",
        "PaymentRecordId"
    ]
)

# ==================================================
# 7. VALIDATE LABELS
# ==================================================

print("\nMatching label distribution:")

print(
    dataset["label"].value_counts()
)

print("\nReconciliation outcome distribution:")

print(
    dataset["reconciliation_label"].value_counts()
)

# Every present underlying transaction should have
# at least one candidate pair in this synthetic dataset.

matched_sources = set(
    dataset.loc[
        dataset["label"] == 1,
        "SourceTransactionId"
    ]
)

expected_present_sources = set(
    sales.loc[
        sales["ScenarioLabel"] != "Missing",
        "SourceTransactionId"
    ]
)

missing_candidate_sources = (
    expected_present_sources - matched_sources
)

print(
    "\nPresent transactions without a positive candidate:",
    len(missing_candidate_sources)
)

if missing_candidate_sources:
    raise ValueError(
        "Some present transactions have no positive candidate. "
        "Review candidate generation."
    )

# ==================================================
# 8. SAVE COMPLETE LABELLED DATASET
# ==================================================

output_file = OUTPUT_DIR / "matching_dataset.csv"

dataset.to_csv(
    output_file,
    index=False
)

# ==================================================
# 9. SAVE MODEL FEATURES SEPARATELY
# ==================================================

feature_columns = [
    "reference_similarity",
    "customer_similarity",
    "amount_difference",
    "amount_difference_percentage",
    "date_difference_days",
    "payment_method_match",
    "currency_match",
    "branch_match"
]

model_dataset = dataset[
    feature_columns + ["label"]
].copy()

model_output = OUTPUT_DIR / "matching_model_dataset.csv"

model_dataset.to_csv(
    model_output,
    index=False
)

# ==================================================
# 10. SAVE RESULTS
# ==================================================

print("\n===================================")
print("MATCHING DATASET CREATED")
print("===================================")

print("Total candidate pairs:", len(dataset))

print(
    "Positive pairs:",
    int(dataset["label"].sum())
)

print(
    "Negative pairs:",
    int((dataset["label"] == 0).sum())
)

print("\nModel feature columns:")
print(feature_columns)

print("\nFull labelled dataset:")
print(output_file)

print("\nModel training dataset:")
print(model_output)

print("\nDataset generation completed successfully!")
