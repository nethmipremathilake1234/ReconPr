using System;
using System.Collections.Generic;

namespace TransactionReconciliation.API.Models;

public partial class ReconciliationRun
{
    public int RunId { get; set; }

    public int DatasetAid { get; set; }

    public int DatasetBid { get; set; }

    public string RunStatus { get; set; } = null!;

    public DateTime? StartedAt { get; set; }

    public DateTime? CompletedAt { get; set; }

    public int CreatedBy { get; set; }

    public virtual ICollection<AnomalyResult> AnomalyResults { get; set; } = new List<AnomalyResult>();

    public virtual User CreatedByNavigation { get; set; } = null!;

    public virtual Dataset DatasetA { get; set; } = null!;

    public virtual Dataset DatasetB { get; set; } = null!;

    public virtual ICollection<MatchingResult> MatchingResults { get; set; } = new List<MatchingResult>();
}
