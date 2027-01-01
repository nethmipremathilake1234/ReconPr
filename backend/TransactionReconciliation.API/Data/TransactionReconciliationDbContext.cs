
using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Data;

public partial class TransactionReconciliationDbContext : DbContext
{
    public TransactionReconciliationDbContext(
        DbContextOptions<TransactionReconciliationDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<AnomalyResult> AnomalyResults { get; set; }

    public virtual DbSet<Dataset> Datasets { get; set; }

    public virtual DbSet<MatchingResult> MatchingResults { get; set; }

    public virtual DbSet<MatchingReviewHistory> MatchingReviewHistories { get; set; }

    public virtual DbSet<ReconciliationRun> ReconciliationRuns { get; set; }

    public virtual DbSet<ReviewHistory> ReviewHistories { get; set; }

    public virtual DbSet<Role> Roles { get; set; }

    public virtual DbSet<Transaction> Transactions { get; set; }

    public virtual DbSet<User> Users { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AnomalyResult>(entity =>
        {
            entity.HasKey(e => e.AnomalyResultId)
                .HasName("PK__AnomalyR__1BC3A24EB5101094");

            entity.HasIndex(e => e.IsReviewed, "IX_AnomalyResults_IsReviewed");

            entity.HasIndex(e => e.RunId, "IX_AnomalyResults_RunId");

            entity.Property(e => e.AnomalyScore)
                .HasColumnType("decimal(9, 6)");

            entity.Property(e => e.AnomalyType).HasMaxLength(100);
            entity.Property(e => e.DetectedAt)
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.Property(e => e.DetectionMethod).HasMaxLength(50);
            entity.Property(e => e.Explanation).HasMaxLength(1000);
            entity.Property(e => e.Severity).HasMaxLength(30);

            entity.HasOne(d => d.Run)
                .WithMany(p => p.AnomalyResults)
                .HasForeignKey(d => d.RunId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_AnomalyResults_Runs");

            entity.HasOne(d => d.Transaction)
                .WithMany(p => p.AnomalyResults)
                .HasForeignKey(d => d.TransactionId)
                .HasConstraintName("FK_AnomalyResults_Transactions");
        });

        modelBuilder.Entity<Dataset>(entity =>
        {
            entity.HasKey(e => e.DatasetId)
                .HasName("PK__Datasets__CCE574CB94779C99");

            entity.Property(e => e.DatasetName).HasMaxLength(150);
            entity.Property(e => e.FileName).HasMaxLength(255);
            entity.Property(e => e.SourceSystem).HasMaxLength(100);

            entity.Property(e => e.UploadedAt)
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.UploadedByNavigation)
                .WithMany(p => p.Datasets)
                .HasForeignKey(d => d.UploadedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Datasets_Users");
        });

        modelBuilder.Entity<MatchingResult>(entity =>
        {
            entity.HasKey(e => e.MatchingResultId)
                .HasName("PK__Matching__76F0A46A091D0E38");

            entity.HasIndex(e => e.RunId, "IX_MatchingResults_RunId");

            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.Property(e => e.Explanation).HasMaxLength(1000);

            entity.Property(e => e.MatchScore)
                .HasColumnType("decimal(5, 4)");

            entity.Property(e => e.MatchStatus).HasMaxLength(30);
            entity.Property(e => e.MatchingMethod).HasMaxLength(50);

            entity.Property(e => e.TransactionAid)
                .HasColumnName("TransactionAId");

            entity.Property(e => e.TransactionBid)
                .HasColumnName("TransactionBId");

            entity.HasOne(d => d.Run)
                .WithMany(p => p.MatchingResults)
                .HasForeignKey(d => d.RunId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_MatchingResults_Runs");

            entity.HasOne(d => d.TransactionA)
                .WithMany(p => p.MatchingResultTransactionAs)
                .HasForeignKey(d => d.TransactionAid)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_MatchingResults_TransactionA");

            entity.HasOne(d => d.TransactionB)
                .WithMany(p => p.MatchingResultTransactionBs)
                .HasForeignKey(d => d.TransactionBid)
                .HasConstraintName("FK_MatchingResults_TransactionB");
        });

        // Matching Review History Configuration
        modelBuilder.Entity<MatchingReviewHistory>(entity =>
        {
            entity.HasKey(e => e.ReviewId);

            entity.ToTable("MatchingReviewHistory");

            entity.Property(e => e.ReviewStatus)
                .HasMaxLength(60)
                .IsRequired();

            entity.Property(e => e.Comments)
                .HasMaxLength(2000);

            entity.Property(e => e.ReviewedAt)
                .HasColumnType("datetime2")
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.MatchingResult)
                .WithMany()
                .HasForeignKey(d => d.MatchingResultId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName(
                    "FK_MatchingReviewHistory_MatchingResults");

            entity.HasOne(d => d.ReviewedByNavigation)
                .WithMany()
                .HasForeignKey(d => d.ReviewedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName(
                    "FK_MatchingReviewHistory_Users");
        });

        modelBuilder.Entity<ReconciliationRun>(entity =>
        {
            entity.HasKey(e => e.RunId)
                .HasName("PK__Reconcil__A259D4DDDD8AD3A0");

            entity.Property(e => e.DatasetAid)
                .HasColumnName("DatasetAId");

            entity.Property(e => e.DatasetBid)
                .HasColumnName("DatasetBId");

            entity.Property(e => e.RunStatus)
                .HasMaxLength(30)
                .HasDefaultValue("Pending");

            entity.HasOne(d => d.CreatedByNavigation)
                .WithMany(p => p.ReconciliationRuns)
                .HasForeignKey(d => d.CreatedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Runs_Users");

            entity.HasOne(d => d.DatasetA)
                .WithMany(p => p.ReconciliationRunDatasetAs)
                .HasForeignKey(d => d.DatasetAid)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Runs_DatasetA");

            entity.HasOne(d => d.DatasetB)
                .WithMany(p => p.ReconciliationRunDatasetBs)
                .HasForeignKey(d => d.DatasetBid)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Runs_DatasetB");
        });

        modelBuilder.Entity<ReviewHistory>(entity =>
        {
            entity.HasKey(e => e.ReviewId)
                .HasName("PK__ReviewHi__74BC79CE94CA4560");

            entity.ToTable("ReviewHistory");

            entity.Property(e => e.Comments).HasMaxLength(1000);
            entity.Property(e => e.ReviewStatus).HasMaxLength(30);

            entity.Property(e => e.ReviewedAt)
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.HasOne(d => d.AnomalyResult)
                .WithMany(p => p.ReviewHistories)
                .HasForeignKey(d => d.AnomalyResultId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ReviewHistory_Anomalies");

            entity.HasOne(d => d.ReviewedByNavigation)
                .WithMany(p => p.ReviewHistories)
                .HasForeignKey(d => d.ReviewedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_ReviewHistory_Users");
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.RoleId)
                .HasName("PK__Roles__8AFACE1A2A5A9BC0");

            entity.HasIndex(e => e.RoleName,
                "UQ__Roles__8A2B61609F568CC0")
                .IsUnique();

            entity.Property(e => e.Description).HasMaxLength(250);
            entity.Property(e => e.RoleName).HasMaxLength(50);
        });

        modelBuilder.Entity<Transaction>(entity =>
        {
            entity.HasKey(e => e.TransactionId)
                .HasName("PK__Transact__55433A6B0257DFB3");

            entity.HasIndex(e => e.DatasetId, "IX_Transactions_DatasetId");

            entity.HasIndex(e => e.TransactionReference,
                "IX_Transactions_Reference");

            entity.Property(e => e.BranchCode).HasMaxLength(50);

            entity.Property(e => e.Currency)
                .HasMaxLength(10)
                .HasDefaultValue("LKR");

            entity.Property(e => e.CustomerReference).HasMaxLength(100);

            entity.Property(e => e.ImportedAt)
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.Property(e => e.PaymentMethod).HasMaxLength(50);
            entity.Property(e => e.TransactionAmount)
                .HasColumnType("decimal(18, 2)");

            entity.Property(e => e.TransactionReference).HasMaxLength(100);
            entity.Property(e => e.TransactionStatus).HasMaxLength(50);
            entity.Property(e => e.TransactionType).HasMaxLength(50);

            entity.HasOne(d => d.Dataset)
                .WithMany(p => p.Transactions)
                .HasForeignKey(d => d.DatasetId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Transactions_Datasets");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.UserId)
                .HasName("PK__Users__1788CC4CDEE2BD1B");

            entity.HasIndex(e => e.Email,
                "UQ__Users__A9D105342E3AEBB6")
                .IsUnique();

            entity.Property(e => e.CreatedAt)
                .HasDefaultValueSql("(sysutcdatetime())");

            entity.Property(e => e.Email).HasMaxLength(150);
            entity.Property(e => e.FullName).HasMaxLength(150);

            entity.Property(e => e.IsActive)
                .HasDefaultValue(true);

            entity.Property(e => e.PasswordHash).HasMaxLength(500);

            entity.HasOne(d => d.Role)
                .WithMany(p => p.Users)
                .HasForeignKey(d => d.RoleId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Users_Roles");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
