using System;
using System.Collections.Generic;

namespace TransactionReconciliation.API.Models;

public partial class MatchingResult
{
    public long MatchingResultId { get; set; }

    public int RunId { get; set; }

    public long TransactionAid { get; set; }

    public long? TransactionBid { get; set; }

    public string MatchingMethod { get; set; } = null!;

    public decimal? MatchScore { get; set; }

    public string MatchStatus { get; set; } = null!;

    public string? Explanation { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual ReconciliationRun Run { get; set; } = null!;

    public virtual Transaction TransactionA { get; set; } = null!;

    public virtual Transaction? TransactionB { get; set; }
}
