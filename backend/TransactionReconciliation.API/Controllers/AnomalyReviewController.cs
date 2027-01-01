
using Microsoft.AspNetCore.Mvc;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Services;

namespace TransactionReconciliation.API.Controllers;

[ApiController]
[Route("api/anomaly-review")]
public class AnomalyReviewController : ControllerBase
{
    private readonly AnomalyReviewService _service;

    public AnomalyReviewController(AnomalyReviewService service)
    {
        _service = service;
    }

    [HttpGet("pending")]
    public async Task<IActionResult> GetPendingReviews()
    {
        var results = await _service.GetPendingReviewsAsync();

        return Ok(new
        {
            success = true,
            count = results.Count,
            data = results
        });
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetReviewDetails(long id)
    {
        try
        {
            var result = await _service.GetReviewDetailsAsync(id);

            return Ok(new
            {
                success = true,
                data = result
            });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new
            {
                success = false,
                message = ex.Message
            });
        }
    }

    [HttpPost("{id:long}/approve")]
    public async Task<IActionResult> Approve(
        long id,
        [FromBody] AnomalyReviewRequest request)
    {
        return await SubmitReview(id, request, true);
    }

    [HttpPost("{id:long}/reject")]
    public async Task<IActionResult> Reject(
        long id,
        [FromBody] AnomalyReviewRequest request)
    {
        return await SubmitReview(id, request, false);
    }

    private async Task<IActionResult> SubmitReview(
        long id,
        AnomalyReviewRequest request,
        bool approve)
    {
        try
        {
            var result = approve
                ? await _service.ApproveAsync(id, request)
                : await _service.RejectAsync(id, request);

            return Ok(new
            {
                success = true,
                message = approve
                    ? "Anomaly finding approved successfully."
                    : "Anomaly finding rejected successfully.",
                data = result
            });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new
            {
                success = false,
                message = ex.Message
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new
            {
                success = false,
                message = ex.Message
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new
            {
                success = false,
                message = ex.Message
            });
        }
    }

    [HttpGet("history")]
    public async Task<IActionResult> GetReviewHistory()
    {
        var history = await _service.GetReviewHistoryAsync();

        return Ok(new
        {
            success = true,
            count = history.Count,
            data = history
        });
    }
}
