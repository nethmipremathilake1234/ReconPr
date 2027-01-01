
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Services
{
    public class ReconciliationService
    {
        private readonly TransactionReconciliationDbContext _context;
        private readonly AiServiceClient _aiService;

        public ReconciliationService(
            TransactionReconciliationDbContext context,
            AiServiceClient aiService)
        {
            _context = context;
            _aiService = aiService;
        }

        // GET: Retrieve transactions
        public async Task<List<Transaction>> GetTransactionsAsync()
        {
            return await _context.Transactions
                .AsNoTracking()
                .ToListAsync();
        }

        // POST: Run reconciliation
        public async Task<object> ReconcileAsync(
            int salesDatasetId,
            int paymentDatasetId)
        {
            if (salesDatasetId == paymentDatasetId)
            {
                throw new InvalidOperationException(
                    "Sales and Payment datasets must be different.");
            }

            var salesDataset = await _context.Datasets
                .FirstOrDefaultAsync(x => x.DatasetId == salesDatasetId);

            var paymentDataset = await _context.Datasets
                .FirstOrDefaultAsync(x => x.DatasetId == paymentDatasetId);

            if (salesDataset == null || paymentDataset == null)
            {
                throw new InvalidOperationException(
                    "One or both datasets were not found.");
            }

            var createdBy = salesDataset.UploadedBy;

            var userExists = await _context.Users
                .AnyAsync(x => x.UserId == createdBy && x.IsActive);

            if (!userExists)
            {
                throw new InvalidOperationException(
                    "The user associated with the Sales dataset is not active.");
            }

            var salesTransactions = await _context.Transactions
                .Where(x => x.DatasetId == salesDatasetId)
                .ToListAsync();

            var paymentTransactions = await _context.Transactions
                .Where(x => x.DatasetId == paymentDatasetId)
                .ToListAsync();

            if (!salesTransactions.Any() || !paymentTransactions.Any())
            {
                throw new InvalidOperationException(
                    "Both datasets must contain transactions.");
            }

            // Create reconciliation run
            var run = new ReconciliationRun
            {
                DatasetAid = salesDatasetId,
                DatasetBid = paymentDatasetId,
                RunStatus = "Processing",
                StartedAt = DateTime.UtcNow,
                CreatedBy = createdBy
            };

            _context.ReconciliationRuns.Add(run);
            await _context.SaveChangesAsync();

            try
            {
                var usedPaymentIds = new HashSet<long>();

                int matchedCount = 0;
                int potentialMatchCount = 0;
                int unmatchedCount = 0;

                // Process every Sales transaction
                foreach (var sales in salesTransactions)
                {
                    var candidates = paymentTransactions
                        .Where(payment =>
                            !usedPaymentIds.Contains(payment.TransactionId))
                        .Select(payment => new
                        {
                            Payment = payment,

                            ReferenceSimilarity = Similarity(
                                sales.TransactionReference,
                                payment.TransactionReference),

                            CustomerSimilarity = Similarity(
                                sales.CustomerReference,
                                payment.CustomerReference),

                            AmountDifference = Math.Abs(
                                sales.TransactionAmount -
                                payment.TransactionAmount),

                            DateDifference = Math.Abs(
                                (sales.TransactionDate -
                                 payment.TransactionDate).TotalDays),

                            PaymentMethodMatch =
                                string.Equals(
                                    sales.PaymentMethod,
                                    payment.PaymentMethod,
                                    StringComparison.OrdinalIgnoreCase)
                                ? 1 : 0,

                            CurrencyMatch =
                                string.Equals(
                                    sales.Currency,
                                    payment.Currency,
                                    StringComparison.OrdinalIgnoreCase)
                                ? 1 : 0,

                            BranchMatch =
                                string.Equals(
                                    sales.BranchCode,
                                    payment.BranchCode,
                                    StringComparison.OrdinalIgnoreCase)
                                ? 1 : 0
                        })
                        .Where(x =>
                            x.ReferenceSimilarity >= 0.25 ||
                            x.CustomerSimilarity >= 0.60 ||
                            (x.AmountDifference <= 1.00m &&
                             x.DateDifference <= 3))
                        .Select(x => new
                        {
                            x.Payment,
                            x.ReferenceSimilarity,
                            x.CustomerSimilarity,
                            x.AmountDifference,
                            x.DateDifference,
                            x.PaymentMethodMatch,
                            x.CurrencyMatch,
                            x.BranchMatch,

                            CandidateScore =
                                x.ReferenceSimilarity * 0.35 +
                                x.CustomerSimilarity * 0.25 +
                                (x.AmountDifference == 0 ? 0.25 : 0.0) +
                                (x.DateDifference <= 1 ? 0.10 : 0.0) +
                                x.PaymentMethodMatch * 0.02 +
                                x.CurrencyMatch * 0.02 +
                                x.BranchMatch * 0.01
                        })
                        .OrderByDescending(x => x.CandidateScore)
                        .FirstOrDefault();

                    // No suitable Payment candidate
                    if (candidates == null)
                    {
                        _context.MatchingResults.Add(
                            new MatchingResult
                            {
                                RunId = run.RunId,
                                TransactionAid = sales.TransactionId,
                                TransactionBid = null,
                                MatchingMethod =
                                    "Random Forest + Candidate Rules",
                                MatchScore = 0,
                                MatchStatus = "Unmatched",
                                Explanation =
                                    "No suitable Payment candidate found."
                            });

                        unmatchedCount++;
                        continue;
                    }

                    // Prepare AI prediction features
                    var amountDifference =
                        (double)candidates.AmountDifference;

                    var amountDifferencePercentage =
                        sales.TransactionAmount == 0
                            ? 0
                            : amountDifference /
                              Math.Abs((double)sales.TransactionAmount) * 100;

                    var request = new MatchingPredictionRequest
                    {
                        ReferenceSimilarity =
                            candidates.ReferenceSimilarity,

                        CustomerSimilarity =
                            candidates.CustomerSimilarity,

                        AmountDifference = amountDifference,

                        AmountDifferencePercentage =
                            amountDifferencePercentage,

                        DateDifferenceDays =
                            (int)Math.Round(candidates.DateDifference),

                        PaymentMethodMatch =
                            candidates.PaymentMethodMatch,

                        CurrencyMatch =
                            candidates.CurrencyMatch,

                        BranchMatch =
                            candidates.BranchMatch
                    };

                    // Call Python Random Forest model
                    var prediction =
                        await _aiService.PredictMatchingAsync(request);

                    int predictedValue =
                        prediction.GetProperty("prediction").GetInt32();

                    double probability =
                        prediction.GetProperty("match_probability")
                            .GetDouble();

                    // AI suggestions require human approval.
                    bool isPotentialMatch =
                        predictedValue == 1 &&
                        probability >= 0.80 &&
                        !usedPaymentIds.Contains(
                            candidates.Payment.TransactionId);

                    string matchStatus = isPotentialMatch
                        ? "Potential Match"
                        : "Unmatched";

                    string explanation = isPotentialMatch
                        ? "AI identified a potential matching transaction. Awaiting manual approval."
                        : "AI did not identify a sufficiently confident match. The closest Payment candidate is displayed for investigation.";

                    // Save result
                    var matchingResult = new MatchingResult
                    {
                        RunId = run.RunId,
                        TransactionAid = sales.TransactionId,

                        // Preserve the closest candidate even if rejected.
                        TransactionBid =
                            candidates.Payment.TransactionId,

                        MatchingMethod = "Random Forest",

                        MatchScore = (decimal)Math.Clamp(
                            probability, 0.0, 1.0),

                        MatchStatus = matchStatus,
                        Explanation = explanation
                    };

                    _context.MatchingResults.Add(matchingResult);

                    if (isPotentialMatch)
                    {
                        // Reserve this Payment candidate for review.
                        usedPaymentIds.Add(
                            candidates.Payment.TransactionId);

                        potentialMatchCount++;
                    }
                    else
                    {
                        unmatchedCount++;
                    }
                }

                // Complete reconciliation
                run.RunStatus = "Completed";
                run.CompletedAt = DateTime.UtcNow;

                await _context.SaveChangesAsync();

                return new
                {
                    RunId = run.RunId,
                    Status = run.RunStatus,

                    SalesTransactionCount =
                        salesTransactions.Count,

                    PaymentTransactionCount =
                        paymentTransactions.Count,

                    MatchedCount = matchedCount,

                    PotentialMatchCount =
                        potentialMatchCount,

                    UnmatchedCount = unmatchedCount,

                    UnassignedPaymentCount =
                        paymentTransactions.Count -
                        usedPaymentIds.Count
                };
            }
            catch
            {
                run.RunStatus = "Failed";
                run.CompletedAt = DateTime.UtcNow;

                await _context.SaveChangesAsync();

                throw;
            }
        }

        // GET: Detailed results for a reconciliation run
        public async Task<object> GetRunResultsAsync(int runId)
        {
            var run = await _context.ReconciliationRuns
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.RunId == runId);

            if (run == null)
            {
                throw new InvalidOperationException(
                    $"Reconciliation run {runId} was not found.");
            }

            var results = await _context.MatchingResults
                .AsNoTracking()
                .Include(x => x.TransactionA)
                .Include(x => x.TransactionB)
                .Where(x => x.RunId == runId)
                .OrderBy(x => x.MatchingResultId)
                .ToListAsync();

            var matched = results
                .Where(x => x.MatchStatus == "Matched")
                .ToList();

            var potential = results
                .Where(x => x.MatchStatus == "Potential Match")
                .ToList();

            var unmatched = results
                .Where(x => x.MatchStatus == "Unmatched")
                .ToList();

            // Only confirmed and potential matches reserve payments.
            var assignedPaymentIds = results
                .Where(x =>
                    (x.MatchStatus == "Matched" ||
                     x.MatchStatus == "Potential Match") &&
                    x.TransactionBid.HasValue)
                .Select(x => x.TransactionBid!.Value)
                .Distinct()
                .ToHashSet();

            // Retrieve unassigned Payment transactions.
            var unassignedPayments = await _context.Transactions
                .AsNoTracking()
                .Where(x =>
                    x.DatasetId == run.DatasetBid &&
                    !assignedPaymentIds.Contains(x.TransactionId))
                .OrderBy(x => x.TransactionId)
                .Select(x => new
                {
                    x.TransactionId,
                    x.TransactionReference,
                    x.CustomerReference,
                    x.TransactionAmount,
                    x.Currency,
                    x.TransactionDate,
                    x.PaymentMethod,
                    x.TransactionStatus,
                    x.BranchCode
                })
                .ToListAsync();

            // Matched transaction details
            var matchedDetails = matched.Select(x => new
            {
                x.MatchingResultId,
                x.MatchStatus,
                x.MatchingMethod,
                x.MatchScore,
                x.Explanation,

                Sales = new
                {
                    x.TransactionA.TransactionId,
                    x.TransactionA.TransactionReference,
                    x.TransactionA.CustomerReference,
                    x.TransactionA.TransactionAmount,
                    x.TransactionA.Currency,
                    x.TransactionA.TransactionDate,
                    x.TransactionA.PaymentMethod,
                    x.TransactionA.TransactionStatus,
                    x.TransactionA.BranchCode
                },

                Payment = x.TransactionB == null ? null : new
                {
                    x.TransactionB.TransactionId,
                    x.TransactionB.TransactionReference,
                    x.TransactionB.CustomerReference,
                    x.TransactionB.TransactionAmount,
                    x.TransactionB.Currency,
                    x.TransactionB.TransactionDate,
                    x.TransactionB.PaymentMethod,
                    x.TransactionB.TransactionStatus,
                    x.TransactionB.BranchCode
                }
            }).ToList();

            // Potential match details
            var potentialDetails = potential.Select(x => new
            {
                x.MatchingResultId,
                x.MatchStatus,
                x.MatchingMethod,
                x.MatchScore,
                x.Explanation,

                Sales = new
                {
                    x.TransactionA.TransactionId,
                    x.TransactionA.TransactionReference,
                    x.TransactionA.CustomerReference,
                    x.TransactionA.TransactionAmount,
                    x.TransactionA.Currency,
                    x.TransactionA.TransactionDate,
                    x.TransactionA.PaymentMethod,
                    x.TransactionA.TransactionStatus,
                    x.TransactionA.BranchCode
                },

                Payment = x.TransactionB == null ? null : new
                {
                    x.TransactionB.TransactionId,
                    x.TransactionB.TransactionReference,
                    x.TransactionB.CustomerReference,
                    x.TransactionB.TransactionAmount,
                    x.TransactionB.Currency,
                    x.TransactionB.TransactionDate,
                    x.TransactionB.PaymentMethod,
                    x.TransactionB.TransactionStatus,
                    x.TransactionB.BranchCode
                }
            }).ToList();

            // Unmatched Sales details
            var unmatchedDetails = unmatched.Select(x => new
            {
                x.MatchingResultId,
                x.MatchStatus,
                x.MatchingMethod,
                x.MatchScore,
                Reason = x.Explanation,

                Sales = new
                {
                    x.TransactionA.TransactionId,
                    x.TransactionA.TransactionReference,
                    x.TransactionA.CustomerReference,
                    x.TransactionA.TransactionAmount,
                    x.TransactionA.Currency,
                    x.TransactionA.TransactionDate,
                    x.TransactionA.PaymentMethod,
                    x.TransactionA.TransactionStatus,
                    x.TransactionA.BranchCode
                },

                ClosestPaymentCandidate =
                    x.TransactionB == null ? null : new
                    {
                        x.TransactionB.TransactionId,
                        x.TransactionB.TransactionReference,
                        x.TransactionB.CustomerReference,
                        x.TransactionB.TransactionAmount,
                        x.TransactionB.Currency,
                        x.TransactionB.TransactionDate,
                        x.TransactionB.PaymentMethod,
                        x.TransactionB.TransactionStatus,
                        x.TransactionB.BranchCode
                    }
            }).ToList();

            return new
            {
                RunId = run.RunId,
                Status = run.RunStatus,

                Summary = new
                {
                    SalesTransactionCount = results.Count,
                    MatchedCount = matched.Count,
                    PotentialMatchCount = potential.Count,
                    UnmatchedCount = unmatched.Count,
                    UnassignedPaymentCount =
                        unassignedPayments.Count
                },

                MatchedTransactions = matchedDetails,
                PotentialMatches = potentialDetails,
                UnmatchedSales = unmatchedDetails,
                UnassignedPayments = unassignedPayments
            };
        }

        // Calculate similarity using Levenshtein distance.
        private static double Similarity(
            string? first,
            string? second)
        {
            if (string.IsNullOrWhiteSpace(first) ||
                string.IsNullOrWhiteSpace(second))
            {
                return 0;
            }

            first = first.Trim().ToUpperInvariant();
            second = second.Trim().ToUpperInvariant();

            if (first == second)
            {
                return 1.0;
            }

            int[,] matrix =
                new int[first.Length + 1, second.Length + 1];

            for (int i = 0; i <= first.Length; i++)
            {
                matrix[i, 0] = i;
            }

            for (int j = 0; j <= second.Length; j++)
            {
                matrix[0, j] = j;
            }

            for (int i = 1; i <= first.Length; i++)
            {
                for (int j = 1; j <= second.Length; j++)
                {
                    int cost =
                        first[i - 1] == second[j - 1] ? 0 : 1;

                    matrix[i, j] = Math.Min(
                        Math.Min(
                            matrix[i - 1, j] + 1,
                            matrix[i, j - 1] + 1),
                        matrix[i - 1, j - 1] + cost);
                }
            }

            int distance =
                matrix[first.Length, second.Length];

            return 1.0 -
                (double)distance /
                Math.Max(first.Length, second.Length);
        }
    }
}
