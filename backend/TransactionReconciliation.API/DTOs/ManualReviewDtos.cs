
namespace TransactionReconciliation.API.DTOs;

public class ManualReviewRequest
{
    public int ReviewedBy { get; set; }

    public string? Comments { get; set; }
}

public class ManualReviewTransactionDto
{
    public long TransactionId { get; set; }
    public string? TransactionReference { get; set; }
    public string? CustomerReference { get; set; }
    public decimal TransactionAmount { get; set; }
    public string? Currency { get; set; }
    public DateTime TransactionDate { get; set; }
    public string? PaymentMethod { get; set; }
    public string? TransactionStatus { get; set; }
    public string? BranchCode { get; set; }
}

public class ManualReviewItemDto
{
    public long MatchingResultId { get; set; }
    public int RunId { get; set; }
    public string MatchStatus { get; set; } = string.Empty;
    public string MatchingMethod { get; set; } = string.Empty;
    public decimal? MatchScore { get; set; }
    public string? Explanation { get; set; }
    public DateTime CreatedAt { get; set; }

    public ManualReviewTransactionDto Sales { get; set; } = new();

    public ManualReviewTransactionDto? Payment { get; set; }
}

public class ManualReviewHistoryDto
{
    public long ReviewId { get; set; }
    public long MatchingResultId { get; set; }
    public int ReviewedBy { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public string ReviewStatus { get; set; } = string.Empty;
    public string? Comments { get; set; }
    public DateTime ReviewedAt { get; set; }
}

public class AnomalyReviewDto
{
    public long ReviewId { get; set; }

    public long AnomalyResultId { get; set; }

    public int ReviewedBy { get; set; }

    public string ReviewerName { get; set; } = string.Empty;

    public string ReviewStatus { get; set; } = string.Empty;

    public string? Comments { get; set; }

    public DateTime ReviewedAt { get; set; }
}