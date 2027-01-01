
namespace TransactionReconciliation.API.DTOs;

public class ReviewDecisionRequest
{
    public int ReviewedBy { get; set; }

    public string? Comments { get; set; }
}
