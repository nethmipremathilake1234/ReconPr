
import csv
import os
from decimal import Decimal

OUTPUT_FOLDER = "generated_data"

SALES_FILE = os.path.join(
    OUTPUT_FOLDER, "sales_transactions.csv"
)

PAYMENT_FILE = os.path.join(
    OUTPUT_FOLDER, "payment_transactions.csv"
)

SQL_FILE = os.path.join(
    OUTPUT_FOLDER, "import_transactions.sql"
)


def sql_text(value):
    """Safely format a text value for a SQL string literal."""
    return "N'" + str(value).replace("'", "''") + "'"


def read_csv(filename):
    with open(filename, "r", encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


sales_records = read_csv(SALES_FILE)
payment_records = read_csv(PAYMENT_FILE)


def create_insert_statement(records, dataset_variable):
    columns = [
        "DatasetId",
        "TransactionReference",
        "CustomerReference",
        "TransactionAmount",
        "Currency",
        "TransactionDate",
        "TransactionType",
        "PaymentMethod",
        "TransactionStatus",
        "BranchCode",
        "ImportedAt"
    ]

    values = []

    for record in records:
        amount = Decimal(record["TransactionAmount"]).quantize(
            Decimal("0.01")
        )

        row = [
            dataset_variable,
            sql_text(record["TransactionReference"]),
            sql_text(record["CustomerReference"]),
            str(amount),
            sql_text(record["Currency"]),
            f"CONVERT(date, '{record['TransactionDate']}', 23)",
            sql_text(record["TransactionType"]),
            sql_text(record["PaymentMethod"]),
            sql_text(record["TransactionStatus"]),
            sql_text(record["BranchCode"]),
            "GETDATE()"
        ]

        values.append("(" + ", ".join(row) + ")")

    return (
        "INSERT INTO dbo.Transactions (" +
        ", ".join(columns) +
        ")\nVALUES\n" +
        ",\n".join(values) +
        ";\n"
    )


sql_script = """
USE TransactionReconciliationDB;
GO

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @SalesDatasetId INT;
    DECLARE @PaymentDatasetId INT;

    SELECT @SalesDatasetId = DatasetId
    FROM dbo.Datasets
    WHERE DatasetName = 'Sales System Dataset';

    SELECT @PaymentDatasetId = DatasetId
    FROM dbo.Datasets
    WHERE DatasetName = 'Payment System Dataset';

    IF @SalesDatasetId IS NULL OR @PaymentDatasetId IS NULL
        THROW 50001, 'Required datasets were not found.', 1;

    IF EXISTS (
        SELECT 1 FROM dbo.Transactions
        WHERE DatasetId IN (@SalesDatasetId, @PaymentDatasetId)
    )
        THROW 50002, 'Transactions already exist for these datasets. Import cancelled.', 1;

"""

sql_script += create_insert_statement(
    sales_records, "@SalesDatasetId"
)

sql_script += "\n"

sql_script += create_insert_statement(
    payment_records, "@PaymentDatasetId"
)

sql_script += """
    COMMIT TRANSACTION;

    PRINT 'Synthetic transactions imported successfully.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;

    THROW;
END CATCH;
GO
"""

with open(SQL_FILE, "w", encoding="utf-8") as file:
    file.write(sql_script)

print("SQL import script created successfully.")
print("Sales records:", len(sales_records))
print("Payment records:", len(payment_records))
print("SQL file:", SQL_FILE)
