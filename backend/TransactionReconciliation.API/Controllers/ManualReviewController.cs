
using Microsoft.AspNetCore.Mvc;
using TransactionReconciliation.API.DTOs;
using TransactionReconciliation.API.Services;

namespace TransactionReconciliation.API.Controllers;

[ApiController]
[Route("api/manual-review")]
public class ManualReviewController : ControllerBase
{
    private readonly ManualReviewService _service;

    public ManualReviewController(ManualReviewService service)
    {
        _service = service;
    }

    // GET: api/manual-review/pending
    [HttpGet("pending")]
    public async Task<IActionResult> GetPendingReviews()
    {
        try
        {
            var results = await _service.GetPendingReviewsAsync();

            return Ok(new
            {
                success = true,
                count = results.Count,
                data = results
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                success = false,
                message = "Unable to retrieve pending reviews.",
                error = ex.Message
            });
        }
    }

    // GET: api/manual-review/5
    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetReview(long id)
    {
        try
        {
            var result = await _service.GetReviewByIdAsync(id);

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
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                success = false,
                message = "Unable to retrieve review.",
                error = ex.Message
            });
        }
    }

    // POST: api/manual-review/5/approve
    [HttpPost("{id:long}/approve")]
    public async Task<IActionResult> Approve(
        long id,
        [FromBody] ManualReviewRequest request)
    {
        try
        {
            var result = await _service.ApproveAsync(id, request);

            return Ok(new
            {
                success = true,
                message = "Potential match approved successfully.",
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
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                success = false,
                message = "Approval failed.",
                error = ex.Message
            });
        }
    }

    // POST: api/manual-review/5/reject
    [HttpPost("{id:long}/reject")]
    public async Task<IActionResult> Reject(
        long id,
        [FromBody] ManualReviewRequest request)
    {
        try
        {
            var result = await _service.RejectAsync(id, request);

            return Ok(new
            {
                success = true,
                message = "Potential match rejected successfully.",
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
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                success = false,
                message = "Rejection failed.",
                error = ex.Message
            });
        }
    }

    // GET: api/manual-review/history
    [HttpGet("history")]
    public async Task<IActionResult> GetReviewHistory()
    {
        try
        {
            var history = await _service.GetReviewHistoryAsync();

            return Ok(new
            {
                success = true,
                count = history.Count,
                data = history
            });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new
            {
                success = false,
                message = "Unable to retrieve review history.",
                error = ex.Message
            });
        }
    }
}
