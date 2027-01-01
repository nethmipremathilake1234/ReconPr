
namespace TransactionReconciliation.API.DTOs;

public class AnomalyReviewRequest
{
    public int ReviewedBy { get; set; }

    public string? Comments { get; set; }
}
