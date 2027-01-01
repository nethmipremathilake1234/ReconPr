using System;
using System.Collections.Generic;

namespace TransactionReconciliation.API.Models;

public partial class AnomalyResult
{
    public long AnomalyResultId { get; set; }

    public int RunId { get; set; }

    public long? TransactionId { get; set; }

    public string AnomalyType { get; set; } = null!;

    public decimal? AnomalyScore { get; set; }

    public string DetectionMethod { get; set; } = null!;

    public string? Severity { get; set; }

    public string? Explanation { get; set; }

    public bool IsReviewed { get; set; }

    public DateTime DetectedAt { get; set; }

    public virtual ICollection<ReviewHistory> ReviewHistories { get; set; } = new List<ReviewHistory>();

    public virtual ReconciliationRun Run { get; set; } = null!;

    public virtual Transaction? Transaction { get; set; }
}
