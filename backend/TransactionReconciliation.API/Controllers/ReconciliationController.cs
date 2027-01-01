
using Microsoft.AspNetCore.Mvc;
using TransactionReconciliation.API.Services;

namespace TransactionReconciliation.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ReconciliationController : ControllerBase
    {
        private readonly ReconciliationService _reconciliationService;

        public ReconciliationController(
            ReconciliationService reconciliationService)
        {
            _reconciliationService = reconciliationService;
        }

        // GET: api/reconciliation/transactions
        [HttpGet("transactions")]
        public async Task<IActionResult> GetTransactions()
        {
            try
            {
                var transactions =
                    await _reconciliationService.GetTransactionsAsync();

                return Ok(new
                {
                    success = true,
                    totalRecords = transactions.Count,
                    data = transactions
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Failed to retrieve transactions.",
                    error = ex.Message
                });
            }
        }

        // POST: api/reconciliation/run
        [HttpPost("run")]
        public async Task<IActionResult> RunReconciliation(
            [FromBody] ReconciliationRequest request)
        {
            if (request == null)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Reconciliation request is required."
                });
            }

            if (request.SalesDatasetId <= 0 ||
                request.PaymentDatasetId <= 0)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Valid dataset IDs are required."
                });
            }

            if (request.SalesDatasetId == request.PaymentDatasetId)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "Sales and Payment datasets must be different."
                });
            }

            try
            {
                var result = await _reconciliationService.ReconcileAsync(
                    request.SalesDatasetId,
                    request.PaymentDatasetId
                );

                return Ok(new
                {
                    success = true,
                    message = "Reconciliation completed successfully.",
                    data = result
                });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new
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
                    message = "Reconciliation failed.",
                    error = ex.Message
                });
            }
        }

        // GET: api/reconciliation/{runId}/results
        [HttpGet("{runId:int}/results")]
        public async Task<IActionResult> GetRunResults(int runId)
        {
            if (runId <= 0)
            {
                return BadRequest(new
                {
                    success = false,
                    message = "A valid reconciliation run ID is required."
                });
            }

            try
            {
                var results =
                    await _reconciliationService.GetRunResultsAsync(runId);

                return Ok(new
                {
                    success = true,
                    message = "Reconciliation results retrieved successfully.",
                    data = results
                });
            }
            catch (InvalidOperationException ex)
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
                    message = "Failed to retrieve reconciliation results.",
                    error = ex.Message
                });
            }
        }
    }

    public class ReconciliationRequest
    {
        public int SalesDatasetId { get; set; }

        public int PaymentDatasetId { get; set; }
    }
}
