using System;
using System.Collections.Generic;

namespace TransactionReconciliation.API.Models;

public partial class Transaction
{
    public long TransactionId { get; set; }

    public int DatasetId { get; set; }

    public string TransactionReference { get; set; } = null!;

    public string? CustomerReference { get; set; }

    public decimal TransactionAmount { get; set; }

    public string Currency { get; set; } = null!;

    public DateTime TransactionDate { get; set; }

    public string? TransactionType { get; set; }

    public string? PaymentMethod { get; set; }

    public string? TransactionStatus { get; set; }

    public string? BranchCode { get; set; }

    public DateTime ImportedAt { get; set; }

    public virtual ICollection<AnomalyResult> AnomalyResults { get; set; } = new List<AnomalyResult>();

    public virtual Dataset Dataset { get; set; } = null!;

    public virtual ICollection<MatchingResult> MatchingResultTransactionAs { get; set; } = new List<MatchingResult>();

    public virtual ICollection<MatchingResult> MatchingResultTransactionBs { get; set; } = new List<MatchingResult>();
}
