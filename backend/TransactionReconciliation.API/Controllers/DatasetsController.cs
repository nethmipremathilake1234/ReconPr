
using CsvHelper;
using CsvHelper.Configuration;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Globalization;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Controllers;

[ApiController]
[Route("api/datasets")]
public class DatasetsController : ControllerBase
{
    private readonly TransactionReconciliationDbContext _context;

    public DatasetsController(TransactionReconciliationDbContext context)
    {
        _context = context;
    }

    // GET: api/datasets
    [HttpGet]
    public async Task<IActionResult> GetDatasets()
    {
        var datasets = await _context.Datasets
            .Select(d => new
            {
                d.DatasetId,
                d.DatasetName,
                d.SourceSystem,
                d.FileName,
                d.UploadedBy,
                d.UploadedAt,
                TransactionCount = _context.Transactions
                    .Count(t => t.DatasetId == d.DatasetId)
            })
            .OrderByDescending(d => d.UploadedAt)
            .ToListAsync();

        return Ok(datasets);
    }

    // POST: api/datasets/upload
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    public async Task<IActionResult> UploadDataset(
        [FromForm] IFormFile file,
        [FromForm] string datasetName,
        [FromForm] string sourceSystem,
        [FromForm] int uploadedBy = 1)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "Please select a CSV file." });

        if (!Path.GetExtension(file.FileName)
            .Equals(".csv", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new { message = "Only CSV files are supported." });
        }

        if (string.IsNullOrWhiteSpace(datasetName))
            return BadRequest(new { message = "Dataset name is required." });

        if (sourceSystem != "SalesSystem" &&
            sourceSystem != "PaymentSystem")
        {
            return BadRequest(new
            {
                message = "Source system must be SalesSystem or PaymentSystem."
            });
        }

        var userExists = await _context.Users
            .AnyAsync(u => u.UserId == uploadedBy && u.IsActive);

        if (!userExists)
            return BadRequest(new { message = "Invalid or inactive uploader." });

        var dataset = new Dataset
        {
            DatasetName = datasetName.Trim(),
            SourceSystem = sourceSystem,
            FileName = Path.GetFileName(file.FileName),
            UploadedBy = uploadedBy,
            UploadedAt = DateTime.UtcNow
        };

        var transactions = new List<Transaction>();

        try
        {
            using var stream = file.OpenReadStream();
            using var reader = new StreamReader(stream);

            var csvConfig = new CsvConfiguration(CultureInfo.InvariantCulture)
            {
                HasHeaderRecord = true,
                MissingFieldFound = null,
                HeaderValidated = null,
                TrimOptions = TrimOptions.Trim
            };

            using var csv = new CsvReader(reader, csvConfig);

            await csv.ReadAsync();
            csv.ReadHeader();

            var headers = csv.HeaderRecord ?? Array.Empty<string>();

            string[] requiredHeaders =
            {
                "TransactionReference",
                "CustomerReference",
                "TransactionAmount",
                "Currency",
                "TransactionDate",
                "TransactionType",
                "PaymentMethod",
                "TransactionStatus",
                "BranchCode"
            };

            var missingHeaders = requiredHeaders
                .Where(h => !headers.Contains(
                    h, StringComparer.OrdinalIgnoreCase))
                .ToList();

            if (missingHeaders.Count > 0)
            {
                return BadRequest(new
                {
                    message = "CSV file is missing required columns.",
                    missingColumns = missingHeaders
                });
            }

            var rowNumber = 1;

            while (await csv.ReadAsync())
            {
                rowNumber++;

                try
                {
                    var amount = decimal.Parse(
                        csv.GetField("TransactionAmount")!,
                        CultureInfo.InvariantCulture);

                    var transactionDate = DateTime.Parse(
                        csv.GetField("TransactionDate")!,
                        CultureInfo.InvariantCulture);

                    var transaction = new Transaction
                    {
                        TransactionReference =
                            csv.GetField("TransactionReference")!,

                        CustomerReference =
                            csv.GetField("CustomerReference"),

                        TransactionAmount = amount,

                        Currency = csv.GetField("Currency")!,

                        TransactionDate = transactionDate,

                        TransactionType =
                            csv.GetField("TransactionType"),

                        PaymentMethod =
                            csv.GetField("PaymentMethod"),

                        TransactionStatus =
                            csv.GetField("TransactionStatus"),

                        BranchCode =
                            csv.GetField("BranchCode"),

                        ImportedAt = DateTime.UtcNow
                    };

                    transactions.Add(transaction);
                }
                catch (Exception ex)
                {
                    return BadRequest(new
                    {
                        message = $"Invalid data at CSV row {rowNumber}.",
                        details = ex.Message
                    });
                }
            }

            if (transactions.Count == 0)
            {
                return BadRequest(new
                {
                    message = "The CSV file does not contain any transactions."
                });
            }

            // Save dataset and transactions together.
            await using var dbTransaction =
                await _context.Database.BeginTransactionAsync();

            _context.Datasets.Add(dataset);

            await _context.SaveChangesAsync();

            foreach (var transaction in transactions)
            {
                transaction.DatasetId = dataset.DatasetId;
            }

            _context.Transactions.AddRange(transactions);

            await _context.SaveChangesAsync();

            await dbTransaction.CommitAsync();

            return Ok(new
            {
                success = true,
                message = "Dataset uploaded successfully.",
                datasetId = dataset.DatasetId,
                datasetName = dataset.DatasetName,
                sourceSystem = dataset.SourceSystem,
                fileName = dataset.FileName,
                transactionCount = transactions.Count
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                message = "An error occurred while uploading the dataset.",
                details = ex.Message
            });
        }
    }
}
