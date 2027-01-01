
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Models;

namespace TransactionReconciliation.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ReviewController : ControllerBase
    {
        private readonly TransactionReconciliationDbContext _context;

        public ReviewController(
            TransactionReconciliationDbContext context)
        {
            _context = context;
        }

        // GET: api/review/pending
        [HttpGet("pending")]
        public async Task<IActionResult> GetPendingReviews(
            [FromQuery] int? runId)
        {
            var query = _context.MatchingResults
                .Include(x => x.TransactionA)
                .Include(x => x.TransactionB)
                .AsQueryable();

            if (runId.HasValue)
            {
                query = query.Where(x => x.RunId == runId.Value);
            }

            query = query.Where(x =>
                x.MatchStatus == "Potential Match" ||
                x.MatchStatus == "Unmatched");

            var results = await query
                .OrderByDescending(x => x.CreatedAt)
                .Select(x => new
                {
                    x.MatchingResultId,
                    x.RunId,

                    SalesTransaction = new
                    {
                        x.TransactionA.TransactionId,
                        x.TransactionA.TransactionReference,
                        x.TransactionA.CustomerReference,
                        x.TransactionA.TransactionAmount,
                        x.TransactionA.Currency,
                        x.TransactionA.TransactionDate
                    },

                    PaymentTransaction = x.TransactionB == null
                        ? null
                        : new
                        {
                            x.TransactionB.TransactionId,
                            x.TransactionB.TransactionReference,
                            x.TransactionB.CustomerReference,
                            x.TransactionB.TransactionAmount,
                            x.TransactionB.Currency,
                            x.TransactionB.TransactionDate
                        },

                    x.MatchingMethod,
                    x.MatchScore,
                    x.MatchStatus,
                    x.Explanation,
                    x.CreatedAt
                })
                .ToListAsync();

            return Ok(new
            {
                success = true,
                totalRecords = results.Count,
                data = results
            });
        }

        // POST: api/review/{id}/approve
        [HttpPost("{id:long}/approve")]
        public async Task<IActionResult> ApproveMatch(
            long id,
            [FromBody] ReviewDecisionRequest request)
        {
            return await ProcessReviewAsync(id, request, "Approved");
        }

        // POST: api/review/{id}/reject
        [HttpPost("{id:long}/reject")]
        public async Task<IActionResult> RejectMatch(
            long id,
            [FromBody] ReviewDecisionRequest request)
        {
            return await ProcessReviewAsync(id, request, "Rejected");
        }

        // Shared approval/rejection processing
        private async Task<IActionResult> ProcessReviewAsync(
            long id,
            ReviewDecisionRequest request,
            string decision)
        {
            // Validate reviewer
            var reviewer = await _context.Users
                .FirstOrDefaultAsync(x =>
                    x.UserId == request.ReviewedBy &&
                    x.IsActive);

            if (reviewer == null)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Invalid or inactive reviewer."
                });
            }

            // Find matching result
            var matchingResult = await _context.MatchingResults
                .FirstOrDefaultAsync(x =>
                    x.MatchingResultId == id);

            if (matchingResult == null)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Matching result not found."
                });
            }

            // Only potential matches with a suggested payment
            // transaction can be approved or rejected here.
            if (matchingResult.MatchStatus != "Potential Match" ||
                matchingResult.TransactionBid == null)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "This record is not an available potential match for review."
                });
            }

            // Create review history
            var reviewHistory = new MatchingReviewHistory
            {
                MatchingResultId = matchingResult.MatchingResultId,
                ReviewedBy = reviewer.UserId,
                ReviewStatus = decision,
                Comments = request.Comments,
                ReviewedAt = DateTime.UtcNow
            };

            // Update matching result
            matchingResult.MatchStatus = decision;

            _context.MatchingReviewHistories.Add(reviewHistory);

            await _context.SaveChangesAsync();

            return Ok(new
            {
                success = true,
                message = $"Matching result successfully {decision.ToLower()}.",
                data = new
                {
                    matchingResult.MatchingResultId,
                    matchingResult.RunId,
                    matchingResult.MatchStatus,
                    reviewHistory.ReviewId,
                    reviewHistory.ReviewedBy,
                    reviewHistory.ReviewStatus,
                    reviewHistory.Comments,
                    reviewHistory.ReviewedAt
                }
            });
        }


        // GET: api/review/history
        // GET: api/review/history?runId=1
        // GET: api/review/history?matchingResultId=1
        [HttpGet("history")]
        public async Task<IActionResult> GetReviewHistory(
            [FromQuery] int? runId,
            [FromQuery] long? matchingResultId)
        {
            var query = _context.MatchingReviewHistories
                .Include(x => x.ReviewedByNavigation)
                .Include(x => x.MatchingResult)
                    .ThenInclude(x => x.TransactionA)
                .Include(x => x.MatchingResult)
                    .ThenInclude(x => x.TransactionB)
                .AsQueryable();

            if (runId.HasValue)
            {
                query = query.Where(x =>
                    x.MatchingResult.RunId == runId.Value);
            }

            if (matchingResultId.HasValue)
            {
                query = query.Where(x =>
                    x.MatchingResultId == matchingResultId.Value);
            }

            var history = await query
                .OrderByDescending(x => x.ReviewedAt)
                .Select(x => new
                {
                    x.ReviewId,
                    x.MatchingResultId,

                    x.ReviewStatus,
                    x.Comments,
                    x.ReviewedAt,

                    Reviewer = new
                    {
                        x.ReviewedByNavigation.UserId,
                        x.ReviewedByNavigation.FullName,
                        x.ReviewedByNavigation.Email
                    },

                    MatchingResult = new
                    {
                        x.MatchingResult.RunId,
                        x.MatchingResult.MatchStatus,

                        SalesReference =
                            x.MatchingResult.TransactionA
                                .TransactionReference,

                        PaymentReference =
                            x.MatchingResult.TransactionB != null
                                ? x.MatchingResult.TransactionB
                                    .TransactionReference
                                : null
                    }
                })
                .ToListAsync();

            return Ok(new
            {
                success = true,
                totalRecords = history.Count,
                data = history
            });
        }

        // GET: api/review/history/1
        [HttpGet("history/{id:long}")]
        public async Task<IActionResult> GetReviewHistoryById(long id)
        {
            var history = await _context.MatchingReviewHistories
                .Include(x => x.ReviewedByNavigation)
                .Include(x => x.MatchingResult)
                    .ThenInclude(x => x.TransactionA)
                .Include(x => x.MatchingResult)
                    .ThenInclude(x => x.TransactionB)
                .Where(x => x.ReviewId == id)
                .Select(x => new
                {
                    x.ReviewId,
                    x.MatchingResultId,
                    x.ReviewStatus,
                    x.Comments,
                    x.ReviewedAt,

                    Reviewer = x.ReviewedByNavigation.FullName,

                    RunId = x.MatchingResult.RunId,

                    SalesReference =
                        x.MatchingResult.TransactionA.TransactionReference,

                    PaymentReference =
                        x.MatchingResult.TransactionB != null
                            ? x.MatchingResult.TransactionB.TransactionReference
                            : null
                })
                .FirstOrDefaultAsync();

            if (history == null)
            {
                return NotFound(new
                {
                    success = false,
                    message = "Review history record not found."
                });
            }

            return Ok(new
            {
                success = true,
                data = history
            });
        }

    }


}
