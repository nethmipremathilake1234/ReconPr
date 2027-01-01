
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Services
{
    public class AnomalyDetectionService
    {
        private readonly TransactionReconciliationDbContext _context;
        private readonly AiServiceClient _aiService;

        public AnomalyDetectionService(
            TransactionReconciliationDbContext context,
            AiServiceClient aiService)
        {
            _context = context;
            _aiService = aiService;
        }

        public async Task<AnomalyDetectionResponseDto> DetectAnomaliesAsync(
            int runId)
        {
            var run = await _context.ReconciliationRuns
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.RunId == runId);

            if (run == null)
                throw new InvalidOperationException(
                    $"Reconciliation run {runId} was not found.");

            if (run.RunStatus != "Completed")
                throw new InvalidOperationException(
                    "Anomaly detection requires a completed reconciliation run.");

            var matchingResults = await _context.MatchingResults
                .AsNoTracking()
                .Include(x => x.TransactionA)
                .Include(x => x.TransactionB)
                .Where(x => x.RunId == runId)
                .OrderBy(x => x.MatchingResultId)
                .ToListAsync();

            if (matchingResults.Count == 0)
                throw new InvalidOperationException(
                    "No matching results were found for this run.");

            var existingTransactionIds = await _context.AnomalyResults
                .Where(x =>
                    x.RunId == runId &&
                    x.TransactionId.HasValue)
                .Select(x => x.TransactionId!.Value)
                .ToListAsync();

            var existingIds = existingTransactionIds.ToHashSet();

            // Keep the transaction associated with each batch index.
            var transactionsToAnalyze = new List<Transaction>();
            var predictionRequests =
                new List<AnomalyPredictionRequest>();

            foreach (var result in matchingResults)
            {
                var sales = result.TransactionA;
                var payment = result.TransactionB;

                if (existingIds.Contains(sales.TransactionId))
                    continue;

                double amountDifference = payment == null
                    ? Math.Abs((double)sales.TransactionAmount)
                    : Math.Abs(
                        (double)(
                            sales.TransactionAmount -
                            payment.TransactionAmount));

                double amountPercentage =
                    sales.TransactionAmount == 0
                    ? 0
                    : amountDifference /
                      Math.Abs((double)sales.TransactionAmount) * 100;

                double dateDifference = payment == null
                    ? 0
                    : Math.Abs(
                        (sales.TransactionDate -
                         payment.TransactionDate).TotalDays);

                double referenceSimilarity = payment == null
                    ? 0
                    : Similarity(
                        sales.TransactionReference,
                        payment.TransactionReference);

                double customerSimilarity = payment == null
                    ? 0
                    : Similarity(
                        sales.CustomerReference,
                        payment.CustomerReference);

                int paymentMethodMatch =
                    payment != null &&
                    string.Equals(
                        sales.PaymentMethod,
                        payment.PaymentMethod,
                        StringComparison.OrdinalIgnoreCase)
                    ? 1 : 0;

                int currencyMatch =
                    payment != null &&
                    string.Equals(
                        sales.Currency,
                        payment.Currency,
                        StringComparison.OrdinalIgnoreCase)
                    ? 1 : 0;

                int branchMatch =
                    payment != null &&
                    string.Equals(
                        sales.BranchCode,
                        payment.BranchCode,
                        StringComparison.OrdinalIgnoreCase)
                    ? 1 : 0;

                var request = new AnomalyPredictionRequest
                {
                    PaymentCount = payment == null ? 0 : 1,
                    TotalAmountDifference = amountDifference,
                    ClosestAmountDifference = amountDifference,
                    AmountDifferencePercentage = amountPercentage,
                    DateDifferenceDays = dateDifference,
                    ReferenceSimilarity = referenceSimilarity,
                    CustomerSimilarity = customerSimilarity,
                    PaymentMethodMatch = paymentMethodMatch,
                    CurrencyMatch = currencyMatch,
                    BranchMatch = branchMatch,
                    DuplicateIndicator = 0,
                    MissingPaymentIndicator = payment == null ? 1 : 0
                };

                transactionsToAnalyze.Add(sales);
                predictionRequests.Add(request);
            }

            int totalAnalyzed = predictionRequests.Count;
            int totalDetected = 0;

            // Only call Python when there are new transactions.
            if (predictionRequests.Count > 0)
            {
                JsonElement batchResponse =
                    await _aiService.PredictHybridBatchAsync(
                        predictionRequests);

                if (!batchResponse.TryGetProperty(
                        "success", out var successElement) ||
                    successElement.ValueKind != JsonValueKind.True)
                {
                    throw new InvalidOperationException(
                        "Python batch anomaly prediction was unsuccessful.");
                }

                if (!batchResponse.TryGetProperty(
                        "results", out var resultsElement) ||
                    resultsElement.ValueKind != JsonValueKind.Array)
                {
                    throw new InvalidOperationException(
                        "Python batch response does not contain a valid results array.");
                }

                var predictionResults = resultsElement
                    .EnumerateArray()
                    .ToList();

                if (predictionResults.Count != predictionRequests.Count)
                {
                    throw new InvalidOperationException(
                        $"Prediction count mismatch. Expected {predictionRequests.Count}, " +
                        $"received {predictionResults.Count}.");
                }

                foreach (var prediction in predictionResults)
                {
                    if (!prediction.TryGetProperty(
                            "success", out var itemSuccess) ||
                        itemSuccess.ValueKind != JsonValueKind.True)
                    {
                        throw new InvalidOperationException(
                            "A transaction prediction failed in the Python batch response.");
                    }

                    int index = prediction.GetProperty("index").GetInt32();

                    if (index < 0 || index >= transactionsToAnalyze.Count)
                    {
                        throw new InvalidOperationException(
                            $"Invalid transaction index returned by Python: {index}.");
                    }

                    var sales = transactionsToAnalyze[index];

                    bool requiresReview =
                        prediction.GetProperty("requires_review").GetBoolean();

                    if (!requiresReview)
                        continue;

                    int votes =
                        prediction.GetProperty("anomaly_votes").GetInt32();

                    double supervisedProbability =
                        prediction.GetProperty(
                            "supervised_probability").GetDouble();

                    double isolationScore =
                        prediction.GetProperty(
                            "isolation_anomaly_score").GetDouble();

                    string decision =
                        prediction.GetProperty(
                            "hybrid_decision").GetString()
                        ?? "Anomaly detected";

                    var detectorResults =
                        prediction.GetProperty("detector_results");

                    int ruleBased =
                        detectorResults.GetProperty("rule_based").GetInt32();

                    int isolationForest =
                        detectorResults.GetProperty("isolation_forest").GetInt32();

                    int supervisedForest =
                        detectorResults.GetProperty(
                            "supervised_random_forest").GetInt32();

                    // Provisional classification based on detector votes.
                    string severity = votes >= 3
                        ? "High"
                        : votes == 2
                            ? "Medium"
                            : "Low";

                    string explanation =
                        $"Hybrid decision: {decision}. " +
                        $"Anomaly votes: {votes}/3. " +
                        $"Rule-based: {ruleBased}. " +
                        $"Isolation Forest: {isolationForest}. " +
                        $"Supervised Random Forest: {supervisedForest}. " +
                        $"Supervised probability: {supervisedProbability:F4}. " +
                        $"Isolation anomaly score: {isolationScore:F6}. " +
                        $"Missing payment: " +
                        $"{predictionRequests[index].MissingPaymentIndicator == 1}.";

                    if (explanation.Length > 1000)
                        explanation = explanation[..1000];

                    var anomaly = new AnomalyResult
                    {
                        RunId = runId,
                        TransactionId = sales.TransactionId,
                        AnomalyType = decision.Length > 100
                            ? decision[..100]
                            : decision,
                        AnomalyScore = (decimal)Math.Clamp(
                            supervisedProbability, 0, 1),
                        DetectionMethod = "Hybrid AI",
                        Severity = severity,
                        Explanation = explanation,
                        IsReviewed = false,
                        DetectedAt = DateTime.UtcNow
                    };

                    _context.AnomalyResults.Add(anomaly);

                    existingIds.Add(sales.TransactionId);
                    totalDetected++;
                }

                await _context.SaveChangesAsync();
            }

            var savedAnomalies = await _context.AnomalyResults
                .AsNoTracking()
                .Include(x => x.Transaction)
                .Where(x => x.RunId == runId)
                .OrderByDescending(x => x.DetectedAt)
                .ToListAsync();

            var summary = new AnomalyDetectionSummaryDto
            {
                RunId = runId,
                TotalTransactionsAnalyzed = totalAnalyzed,
                TotalAnomaliesDetected = savedAnomalies.Count,
                HighRiskCount = savedAnomalies.Count(
                    x => x.Severity == "High"),
                MediumRiskCount = savedAnomalies.Count(
                    x => x.Severity == "Medium"),
                LowRiskCount = savedAnomalies.Count(
                    x => x.Severity == "Low"),
                RequiresReviewCount = savedAnomalies.Count(
                    x => !x.IsReviewed)
            };

            return new AnomalyDetectionResponseDto
            {
                Success = true,
                Message =
                    $"Anomaly detection completed. " +
                    $"{totalAnalyzed} transactions analyzed; " +
                    $"{totalDetected} new anomalies detected.",
                Summary = summary,
                Anomalies = savedAnomalies.Select(x =>
                    new AnomalyDetectionResultDto
                    {
                        AnomalyResultId = x.AnomalyResultId,
                        RunId = x.RunId,
                        TransactionId = x.TransactionId,
                        AnomalyType = x.AnomalyType,
                        AnomalyScore = x.AnomalyScore,
                        DetectionMethod = x.DetectionMethod,
                        Severity = x.Severity,
                        Explanation = x.Explanation,
                        IsReviewed = x.IsReviewed,
                        DetectedAt = x.DetectedAt,
                        TransactionReference =
                            x.Transaction?.TransactionReference,
                        TransactionAmount =
                            x.Transaction?.TransactionAmount,
                        Currency = x.Transaction?.Currency
                    }).ToList()
            };
        }

        public async Task<List<AnomalyDetectionResultDto>>
            GetAnomaliesAsync(int? runId = null)
        {
            var query = _context.AnomalyResults
                .AsNoTracking()
                .Include(x => x.Transaction)
                .AsQueryable();

            if (runId.HasValue)
                query = query.Where(x => x.RunId == runId.Value);

            var anomalies = await query
                .OrderByDescending(x => x.DetectedAt)
                .ToListAsync();

            return anomalies.Select(x =>
                new AnomalyDetectionResultDto
                {
                    AnomalyResultId = x.AnomalyResultId,
                    RunId = x.RunId,
                    TransactionId = x.TransactionId,
                    AnomalyType = x.AnomalyType,
                    AnomalyScore = x.AnomalyScore,
                    DetectionMethod = x.DetectionMethod,
                    Severity = x.Severity,
                    Explanation = x.Explanation,
                    IsReviewed = x.IsReviewed,
                    DetectedAt = x.DetectedAt,
                    TransactionReference =
                        x.Transaction?.TransactionReference,
                    TransactionAmount =
                        x.Transaction?.TransactionAmount,
                    Currency = x.Transaction?.Currency
                }).ToList();
        }

        private static double Similarity(string? first, string? second)
        {
            if (string.IsNullOrWhiteSpace(first) ||
                string.IsNullOrWhiteSpace(second))
                return 0;

            first = first.Trim().ToUpperInvariant();
            second = second.Trim().ToUpperInvariant();

            if (first == second)
                return 1;

            int[,] matrix = new int[
                first.Length + 1,
                second.Length + 1];

            for (int i = 0; i <= first.Length; i++)
                matrix[i, 0] = i;

            for (int j = 0; j <= second.Length; j++)
                matrix[0, j] = j;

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
