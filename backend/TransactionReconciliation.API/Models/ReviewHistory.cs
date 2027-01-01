using System;
using System.Collections.Generic;

namespace TransactionReconciliation.API.Models;

public partial class ReviewHistory
{
    public long ReviewId { get; set; }

    public long AnomalyResultId { get; set; }

    public int ReviewedBy { get; set; }

    public string ReviewStatus { get; set; } = null!;

    public string? Comments { get; set; }

    public DateTime ReviewedAt { get; set; }

    public virtual AnomalyResult AnomalyResult { get; set; } = null!;

    public virtual User ReviewedByNavigation { get; set; } = null!;
}
