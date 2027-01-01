
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Services;

public class ManualReviewService
{
    private readonly TransactionReconciliationDbContext _context;

    public ManualReviewService(
        TransactionReconciliationDbContext context)
    {
        _context = context;
    }

    // Get all pending potential matches.
    public async Task<List<ManualReviewItemDto>> GetPendingReviewsAsync()
    {
        var results = await _context.MatchingResults
            .AsNoTracking()
            .Include(x => x.TransactionA)
            .Include(x => x.TransactionB)
            .Where(x => x.MatchStatus == "Potential Match")
            .OrderBy(x => x.CreatedAt)
            .ToListAsync();

        return results.Select(MapToDto).ToList();
    }

    // Get one potential match for detailed review.
    public async Task<ManualReviewItemDto> GetReviewByIdAsync(
        long matchingResultId)
    {
        var result = await _context.MatchingResults
            .AsNoTracking()
            .Include(x => x.TransactionA)
            .Include(x => x.TransactionB)
            .FirstOrDefaultAsync(x =>
                x.MatchingResultId == matchingResultId);

        if (result == null)
        {
            throw new KeyNotFoundException(
                "Matching result was not found.");
        }

        return MapToDto(result);
    }

    // Approve a potential match.
    public Task<ManualReviewItemDto> ApproveAsync(
        long matchingResultId,
        ManualReviewRequest request)
    {
        return ReviewAsync(
            matchingResultId,
            request,
            "Matched",
            "Approved");
    }

    // Reject a potential match.
    public Task<ManualReviewItemDto> RejectAsync(
        long matchingResultId,
        ManualReviewRequest request)
    {
        return ReviewAsync(
            matchingResultId,
            request,
            "Unmatched",
            "Rejected");
    }

    private async Task<ManualReviewItemDto> ReviewAsync(
        long matchingResultId,
        ManualReviewRequest request,
        string newMatchStatus,
        string reviewStatus)
    {
        if (request.ReviewedBy <= 0)
        {
            throw new ArgumentException(
                "A valid reviewer ID is required.");
        }

        if (request.Comments?.Length > 2000)
        {
            throw new ArgumentException(
                "Comments cannot exceed 2000 characters.");
        }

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
            var matchingResult = await _context.MatchingResults
                .Include(x => x.TransactionA)
                .Include(x => x.TransactionB)
                .FirstOrDefaultAsync(x =>
                    x.MatchingResultId == matchingResultId);

            if (matchingResult == null)
            {
                throw new KeyNotFoundException(
                    "Matching result was not found.");
            }

            if (matchingResult.MatchStatus != "Potential Match")
            {
                throw new InvalidOperationException(
                    "This matching result has already been reviewed or is not awaiting review.");
            }

            if (!matchingResult.TransactionBid.HasValue)
            {
                throw new InvalidOperationException(
                    "This potential match does not have a Payment transaction.");
            }

            // Make sure the Payment transaction is not already
            // approved for another Sales transaction in this run.
            if (newMatchStatus == "Matched")
            {
                var paymentAlreadyApproved =
                    await _context.MatchingResults.AnyAsync(x =>
                        x.RunId == matchingResult.RunId &&
                        x.MatchingResultId != matchingResultId &&
                        x.TransactionBid == matchingResult.TransactionBid &&
                        x.MatchStatus == "Matched");

                if (paymentAlreadyApproved)
                {
                    throw new InvalidOperationException(
                        "This Payment transaction has already been approved for another Sales transaction.");
                }
            }

            // Update the matching result.
            matchingResult.MatchStatus = newMatchStatus;

            // Record the review decision.
            var history = new MatchingReviewHistory
            {
                MatchingResultId = matchingResultId,
                ReviewedBy = request.ReviewedBy,
                ReviewStatus = reviewStatus,
                Comments = request.Comments?.Trim(),
                ReviewedAt = DateTime.UtcNow
            };

            _context.MatchingReviewHistories.Add(history);

            await _context.SaveChangesAsync();

            await transaction.CommitAsync();

            return MapToDto(matchingResult);
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // Get all review history.
    public async Task<List<ManualReviewHistoryDto>>
        GetReviewHistoryAsync()
    {
        return await _context.MatchingReviewHistories
            .AsNoTracking()
            .Include(x => x.ReviewedByNavigation)
            .OrderByDescending(x => x.ReviewedAt)
            .Select(x => new ManualReviewHistoryDto
            {
                ReviewId = x.ReviewId,
                MatchingResultId = x.MatchingResultId,
                ReviewedBy = x.ReviewedBy,
                ReviewerName = x.ReviewedByNavigation.FullName,
                ReviewStatus = x.ReviewStatus,
                Comments = x.Comments,
                ReviewedAt = x.ReviewedAt
            })
            .ToListAsync();
    }

    private static ManualReviewItemDto MapToDto(
        MatchingResult result)
    {
        return new ManualReviewItemDto
        {
            MatchingResultId = result.MatchingResultId,
            RunId = result.RunId,
            MatchStatus = result.MatchStatus,
            MatchingMethod = result.MatchingMethod,
            MatchScore = result.MatchScore,
            Explanation = result.Explanation,
            CreatedAt = result.CreatedAt,

            Sales = MapTransaction(result.TransactionA),

            Payment = result.TransactionB == null
                ? null
                : MapTransaction(result.TransactionB)
        };
    }

    private static ManualReviewTransactionDto MapTransaction(
        Transaction transaction)
    {
        return new ManualReviewTransactionDto
        {
            TransactionId = transaction.TransactionId,
            TransactionReference = transaction.TransactionReference,
            CustomerReference = transaction.CustomerReference,
            TransactionAmount = transaction.TransactionAmount,
            Currency = transaction.Currency,
            TransactionDate = transaction.TransactionDate,
            PaymentMethod = transaction.PaymentMethod,
            TransactionStatus = transaction.TransactionStatus,
            BranchCode = transaction.BranchCode
        };
    }
}
