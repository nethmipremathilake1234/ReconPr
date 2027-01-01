
import csv
import random
import os
from datetime import datetime, timedelta

# ==================================================
# 1. REPRODUCIBLE SYNTHETIC DATA
# ==================================================

random.seed(42)

OUTPUT_FOLDER = "generated_data"
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

SALES_FILE = os.path.join(
    OUTPUT_FOLDER, "sales_transactions.csv"
)

PAYMENT_FILE = os.path.join(
    OUTPUT_FOLDER, "payment_transactions.csv"
)

GROUND_TRUTH_FILE = os.path.join(
    OUTPUT_FOLDER, "ground_truth.csv"
)

TOTAL_SALES = 500

payment_methods = [
    "Card", "Cash", "Online", "Bank Transfer"
]

transaction_types = ["Purchase", "Refund"]
statuses = ["Completed", "Pending"]
branches = ["BR001", "BR002", "BR003", "BR004"]

sales_records = []
payment_records = []
ground_truth = []

start_date = datetime(2026, 1, 1)

payment_counter = 1


# ==================================================
# 2. PAYMENT RECORD CREATION
# ==================================================

def add_payment_record(
    payment,
    scenario,
    duplicate_sequence=1
):

    global payment_counter

    payment = payment.copy()

    payment["PaymentRecordId"] = (
        f"PAY{payment_counter:06d}"
    )

    payment["SourceTransactionId"] = (
        payment["SourceTransactionId"]
    )

    payment["ScenarioLabel"] = scenario

    payment["DuplicateSequence"] = duplicate_sequence

    payment_records.append(payment)

    payment_counter += 1


# ==================================================
# 3. NORMAL SETTLEMENT VARIATION
# ==================================================

def create_normal_payment(common):

    payment = common.copy()

    # Small legitimate rounding variation.
    rounding_difference = random.uniform(-0.50, 0.50)

    payment["TransactionAmount"] = round(
        common["TransactionAmount"] + rounding_difference,
        2
    )

    # Normal settlement can happen on the same day
    # or one day after the original transaction.
    settlement_delay = random.choice([0, 0, 0, 1])

    original_date = datetime.strptime(
        common["TransactionDate"],
        "%Y-%m-%d"
    )

    settlement_date = original_date + timedelta(
        days=settlement_delay
    )

    payment["TransactionDate"] = (
        settlement_date.strftime("%Y-%m-%d")
    )

    return payment


# ==================================================
# 4. GENERATE TRANSACTIONS
# ==================================================

for i in range(1, TOTAL_SALES + 1):

    transaction_ref = f"TXN{i:05d}"

    source_id = f"SRC{i:05d}"

    customer_ref = f"CUST{random.randint(1000, 1200)}"

    amount = round(
        random.uniform(100, 25000), 2
    )

    transaction_date = start_date + timedelta(
        days=random.randint(0, 90)
    )

    common = {
        "TransactionReference": transaction_ref,
        "CustomerReference": customer_ref,
        "TransactionAmount": amount,
        "Currency": "LKR",
        "TransactionDate": transaction_date.strftime(
            "%Y-%m-%d"
        ),
        "TransactionType": random.choice(transaction_types),
        "PaymentMethod": random.choice(payment_methods),
        "TransactionStatus": random.choice(statuses),
        "BranchCode": random.choice(branches),
        "SourceTransactionId": source_id
    }

    # ==================================================
    # 5. SELECT RECONCILIATION SCENARIO
    # ==================================================

    if i <= 350:

        # Scenario 1: Normal matched transaction

        scenario = "Matched"

        sales_records.append({
            **common,
            "ScenarioLabel": scenario
        })

        payment = create_normal_payment(common)

        add_payment_record(
            payment,
            scenario,
            duplicate_sequence=1
        )

    elif i <= 400:

        # Scenario 2: Missing payment

        scenario = "Missing"

        sales_records.append({
            **common,
            "ScenarioLabel": scenario
        })

        # No payment record is created.

    elif i <= 438:

        # Scenario 3: Significant amount mismatch

        scenario = "AmountMismatch"

        sales_records.append({
            **common,
            "ScenarioLabel": scenario
        })

        payment = common.copy()

        payment["TransactionAmount"] = round(
            amount + random.uniform(50, 500),
            2
        )

        add_payment_record(
            payment,
            scenario,
            duplicate_sequence=1
        )

    elif i <= 475:

        # Scenario 4: Duplicate payment

        scenario = "Duplicate"

        sales_records.append({
            **common,
            "ScenarioLabel": scenario
        })

        # Original payment
        add_payment_record(
            common,
            scenario,
            duplicate_sequence=1
        )

        # Duplicate payment
        add_payment_record(
            common,
            scenario,
            duplicate_sequence=2
        )

    else:

        # Scenario 5: Date mismatch

        scenario = "DateMismatch"

        sales_records.append({
            **common,
            "ScenarioLabel": scenario
        })

        payment = common.copy()

        payment_date = transaction_date + timedelta(
            days=3
        )

        payment["TransactionDate"] = (
            payment_date.strftime("%Y-%m-%d")
        )

        add_payment_record(
            payment,
            scenario,
            duplicate_sequence=1
        )

    # ==================================================
    # 6. GROUND TRUTH
    # ==================================================

    ground_truth.append({
        "SourceTransactionId": source_id,
        "TransactionReference": transaction_ref,
        "ExpectedResult": scenario
    })


# ==================================================
# 7. WRITE CSV FILES
# ==================================================

def write_csv(filename, records):

    if not records:
        return

    with open(
        filename,
        "w",
        newline="",
        encoding="utf-8"
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=records[0].keys()
        )

        writer.writeheader()
        writer.writerows(records)


write_csv(SALES_FILE, sales_records)

write_csv(PAYMENT_FILE, payment_records)

write_csv(GROUND_TRUTH_FILE, ground_truth)


# ==================================================
# 8. GENERATION SUMMARY
# ==================================================

print("\nSynthetic data generated successfully!")

print("Sales records:", len(sales_records))

print("Payment records:", len(payment_records))

print("Ground truth records:", len(ground_truth))

print("\nScenario distribution:")

scenario_counts = {}

for record in ground_truth:

    scenario = record["ExpectedResult"]

    scenario_counts[scenario] = (
        scenario_counts.get(scenario, 0) + 1
    )

for scenario, count in scenario_counts.items():

    print(f"{scenario}: {count}")

print("\nOutput directory:", OUTPUT_FOLDER)
