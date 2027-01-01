
namespace TransactionReconciliation.API.Models;

public partial class MatchingReviewHistory
{
    public long ReviewId { get; set; }

    public long MatchingResultId { get; set; }

    public int ReviewedBy { get; set; }

    public string ReviewStatus { get; set; } = null!;

    public string? Comments { get; set; }

    public DateTime ReviewedAt { get; set; }

    public virtual MatchingResult MatchingResult { get; set; } = null!;

    public virtual User ReviewedByNavigation { get; set; } = null!;
}
