using System;
using System.Collections.Generic;

namespace TransactionReconciliation.API.Models;

public partial class Dataset
{
    public int DatasetId { get; set; }

    public string DatasetName { get; set; } = null!;

    public string SourceSystem { get; set; } = null!;

    public string FileName { get; set; } = null!;

    public int UploadedBy { get; set; }

    public DateTime UploadedAt { get; set; }

    public virtual ICollection<ReconciliationRun> ReconciliationRunDatasetAs { get; set; } = new List<ReconciliationRun>();

    public virtual ICollection<ReconciliationRun> ReconciliationRunDatasetBs { get; set; } = new List<ReconciliationRun>();

    public virtual ICollection<Transaction> Transactions { get; set; } = new List<Transaction>();

    public virtual User UploadedByNavigation { get; set; } = null!;
}
