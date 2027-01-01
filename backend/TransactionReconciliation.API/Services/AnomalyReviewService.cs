
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Services;

public class AnomalyReviewService
{
    private readonly TransactionReconciliationDbContext _context;

    public AnomalyReviewService(
        TransactionReconciliationDbContext context)
    {
        _context = context;
    }

    // Get all pending anomaly reviews.
    public async Task<List<object>> GetPendingReviewsAsync()
    {
        var anomalies = await _context.AnomalyResults
            .AsNoTracking()
            .Include(x => x.Transaction)
            .Where(x => !x.IsReviewed)
            .OrderByDescending(x => x.Severity == "High")
            .ThenByDescending(x => x.DetectedAt)
            .ToListAsync();

        return anomalies.Select(MapAnomaly).ToList();
    }

    // Get anomaly details and its review history.
    public async Task<object> GetReviewDetailsAsync(
        long anomalyResultId)
    {
        var anomaly = await _context.AnomalyResults
            .AsNoTracking()
            .Include(x => x.Transaction)
            .Include(x => x.ReviewHistories)
                .ThenInclude(x => x.ReviewedByNavigation)
            .FirstOrDefaultAsync(x =>
                x.AnomalyResultId == anomalyResultId);

        if (anomaly == null)
        {
            throw new KeyNotFoundException(
                "Anomaly record was not found.");
        }

        return new
        {
            anomaly.AnomalyResultId,
            anomaly.RunId,
            anomaly.TransactionId,
            anomaly.AnomalyType,
            anomaly.AnomalyScore,
            anomaly.DetectionMethod,
            anomaly.Severity,
            anomaly.Explanation,
            anomaly.IsReviewed,
            anomaly.DetectedAt,

            TransactionReference =
                anomaly.Transaction?.TransactionReference,

            TransactionAmount =
                anomaly.Transaction?.TransactionAmount,

            Currency =
                anomaly.Transaction?.Currency,

            ReviewHistory = anomaly.ReviewHistories
                .OrderByDescending(x => x.ReviewedAt)
                .Select(x => new AnomalyReviewDto
                {
                    ReviewId = x.ReviewId,
                    AnomalyResultId = x.AnomalyResultId,
                    ReviewedBy = x.ReviewedBy,
                    ReviewerName = x.ReviewedByNavigation.FullName,
                    ReviewStatus = x.ReviewStatus,
                    Comments = x.Comments,
                    ReviewedAt = x.ReviewedAt
                })
                .ToList()
        };
    }

    // Approve the anomaly finding.
    public Task<AnomalyReviewDto> ApproveAsync(
        long anomalyResultId,
        AnomalyReviewRequest request)
    {
        return ReviewAsync(
            anomalyResultId,
            request,
            "Accepted");
    }

    // Reject the anomaly finding.
    public Task<AnomalyReviewDto> RejectAsync(
        long anomalyResultId,
        AnomalyReviewRequest request)
    {
        return ReviewAsync(
            anomalyResultId,
            request,
            "Rejected");
    }

    // Process and save the review decision.
    private async Task<AnomalyReviewDto> ReviewAsync(
        long anomalyResultId,
        AnomalyReviewRequest request,
        string reviewStatus)
    {
        if (request == null)
        {
            throw new ArgumentException(
                "Review request is required.");
        }

        if (request.ReviewedBy <= 0)
        {
            throw new ArgumentException(
                "A valid reviewer ID is required.");
        }

        if (request.Comments?.Length > 1000)
        {
            throw new ArgumentException(
                "Comments cannot exceed 1000 characters.");
        }

        // Verify that the reviewer exists and is active.
        var reviewer = await _context.Users
            .FirstOrDefaultAsync(x =>
                x.UserId == request.ReviewedBy &&
                x.IsActive);

        if (reviewer == null)
        {
            throw new InvalidOperationException(
                "Reviewer was not found or is inactive.");
        }

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            // Retrieve the anomaly.
            var anomaly = await _context.AnomalyResults
                .FirstOrDefaultAsync(x =>
                    x.AnomalyResultId == anomalyResultId);

            if (anomaly == null)
            {
                throw new KeyNotFoundException(
                    "Anomaly record was not found.");
            }

            // Prevent duplicate reviews.
            if (anomaly.IsReviewed)
            {
                throw new InvalidOperationException(
                    "This anomaly has already been reviewed.");
            }

            // Update anomaly review status.
            anomaly.IsReviewed = true;

            // Create review history record.
            var history = new ReviewHistory
            {
                AnomalyResultId = anomalyResultId,
                ReviewedBy = request.ReviewedBy,
                ReviewStatus = reviewStatus,
                Comments = request.Comments?.Trim(),
                ReviewedAt = DateTime.UtcNow
            };

            _context.ReviewHistories.Add(history);

            // Save anomaly update and review history together.
            await _context.SaveChangesAsync();

            await transaction.CommitAsync();

            return new AnomalyReviewDto
            {
                ReviewId = history.ReviewId,
                AnomalyResultId = history.AnomalyResultId,
                ReviewedBy = history.ReviewedBy,
                ReviewerName = reviewer.FullName,
                ReviewStatus = history.ReviewStatus,
                Comments = history.Comments,
                ReviewedAt = history.ReviewedAt
            };
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // Retrieve all anomaly review history.
    public async Task<List<AnomalyReviewDto>>
        GetReviewHistoryAsync()
    {
        return await _context.ReviewHistories
            .AsNoTracking()
            .Include(x => x.ReviewedByNavigation)
            .OrderByDescending(x => x.ReviewedAt)
            .Select(x => new AnomalyReviewDto
            {
                ReviewId = x.ReviewId,
                AnomalyResultId = x.AnomalyResultId,
                ReviewedBy = x.ReviewedBy,
                ReviewerName = x.ReviewedByNavigation.FullName,
                ReviewStatus = x.ReviewStatus,
                Comments = x.Comments,
                ReviewedAt = x.ReviewedAt
            })
            .ToListAsync();
    }

    // Map anomaly information to response.
    private static object MapAnomaly(AnomalyResult anomaly)
    {
        return new
        {
            anomaly.AnomalyResultId,
            anomaly.RunId,
            anomaly.TransactionId,
            anomaly.AnomalyType,
            anomaly.AnomalyScore,
            anomaly.DetectionMethod,
            anomaly.Severity,
            anomaly.Explanation,
            anomaly.IsReviewed,
            anomaly.DetectedAt,

            TransactionReference =
                anomaly.Transaction?.TransactionReference,

            TransactionAmount =
                anomaly.Transaction?.TransactionAmount,

            Currency =
                anomaly.Transaction?.Currency
        };
    }
}
