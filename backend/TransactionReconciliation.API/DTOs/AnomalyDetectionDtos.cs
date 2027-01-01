
namespace TransactionReconciliation.API.DTOs
{
    public class AnomalyDetectionSummaryDto
    {
        public int RunId { get; set; }

        public int TotalTransactionsAnalyzed { get; set; }

        public int TotalAnomaliesDetected { get; set; }

        public int HighRiskCount { get; set; }

        public int MediumRiskCount { get; set; }

        public int LowRiskCount { get; set; }

        public int RequiresReviewCount { get; set; }
    }

    public class AnomalyDetectionResultDto
    {
        public long AnomalyResultId { get; set; }

        public int RunId { get; set; }

        public long? TransactionId { get; set; }

        public string AnomalyType { get; set; } = string.Empty;

        public decimal? AnomalyScore { get; set; }

        public string DetectionMethod { get; set; } = string.Empty;

        public string? Severity { get; set; }

        public string? Explanation { get; set; }

        public bool IsReviewed { get; set; }

        public DateTime DetectedAt { get; set; }

        public string? TransactionReference { get; set; }

        public decimal? TransactionAmount { get; set; }

        public string? Currency { get; set; }
    }

    public class AnomalyDetectionResponseDto
    {
        public bool Success { get; set; }

        public string Message { get; set; } = string.Empty;

        public AnomalyDetectionSummaryDto Summary { get; set; } = new();

        public List<AnomalyDetectionResultDto> Anomalies { get; set; } = new();
    }
}
