
using Microsoft.AspNetCore.Mvc;
using TransactionReconciliation.API.Services;
using TransactionReconciliation.API.DTOs;

namespace TransactionReconciliation.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AiController : ControllerBase
    {
        private readonly AiServiceClient _aiService;

        public AiController(AiServiceClient aiService)
        {
            _aiService = aiService;
        }

        // GET: api/ai/health
        [HttpGet("health")]
        public async Task<IActionResult> CheckAiHealth()
        {
            try
            {
                var result = await _aiService.CheckHealthAsync();

                return Content(result, "application/json");
            }
            catch (HttpRequestException ex)
            {
                return StatusCode(503, new
                {
                    success = false,
                    message = "Python AI service is unavailable.",
                    error = ex.Message
                });
            }
        }


        [HttpPost("predict/matching")]
        public async Task<IActionResult> PredictMatching(
            [FromBody] MatchingPredictionRequest request)
        {
            try
            {
                var result = await _aiService.PredictMatchingAsync(request);

                return Ok(result);
            }
            catch (HttpRequestException ex)
            {
                return StatusCode(503, new
                {
                    success = false,
                    message = "AI matching service failed.",
                    error = ex.Message
                });
            }
        }


        [HttpPost("predict/anomaly")]
        public async Task<IActionResult> PredictAnomaly(
            [FromBody] AnomalyPredictionRequest request)
        {
            try
            {
                var result = await _aiService.PredictAnomalyAsync(request);

                return Ok(result);
            }
            catch (HttpRequestException ex)
            {
                return StatusCode(503, new
                {
                    success = false,
                    message = "AI anomaly detection service failed.",
                    error = ex.Message
                });
            }
        }


        [HttpPost("predict/hybrid")]
        public async Task<IActionResult> PredictHybrid(
            [FromBody] AnomalyPredictionRequest request)
        {
            try
            {
                var result = await _aiService.PredictHybridAsync(request);

                return Ok(result);
            }
            catch (HttpRequestException ex)
            {
                return StatusCode(503, new
                {
                    success = false,
                    message = "AI hybrid detection service failed.",
                    error = ex.Message
                });
            }
        }



    }
}
