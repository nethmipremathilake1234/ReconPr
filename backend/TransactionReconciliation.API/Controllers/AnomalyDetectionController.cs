
using Microsoft.AspNetCore.Mvc;
using TransactionReconciliation.API.Services;

namespace TransactionReconciliation.API.Controllers
{
    [ApiController]
    [Route("api/anomaly-detection")]
    public class AnomalyDetectionController : ControllerBase
    {
        private readonly AnomalyDetectionService _service;

        public AnomalyDetectionController(
            AnomalyDetectionService service)
        {
            _service = service;
        }

        [HttpPost("run/{runId:int}")]
        public async Task<IActionResult> DetectAnomalies(int runId)
        {
            try
            {
                var result = await _service.DetectAnomaliesAsync(runId);
                return Ok(result);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new
                {
                    success = false,
                    message = ex.Message
                });
            }
            catch (HttpRequestException ex)
            {
                return StatusCode(502, new
                {
                    success = false,
                    message = "AI service communication failed.",
                    details = ex.Message
                });
            }
        }

        [HttpGet]
        public async Task<IActionResult> GetAnomalies(
            [FromQuery] int? runId = null)
        {
            var result = await _service.GetAnomaliesAsync(runId);

            return Ok(new
            {
                success = true,
                count = result.Count,
                data = result
            });
        }
    }
}
