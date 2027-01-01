
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;

namespace TransactionReconciliation.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DatabaseController : ControllerBase
    {
        private readonly TransactionReconciliationDbContext _context;

        public DatabaseController(
            TransactionReconciliationDbContext context)
        {
            _context = context;
        }

        [HttpGet("connection")]
        public async Task<IActionResult> CheckConnection()
        {
            try
            {
                bool isConnected = await _context.Database.CanConnectAsync();

                if (isConnected)
                {
                    return Ok(new
                    {
                        success = true,
                        message = "Successfully connected to SQL Server.",
                        database = "TransactionReconciliationDB"
                    });
                }

                return StatusCode(503, new
                {
                    success = false,
                    message = "Unable to connect to the database."
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new
                {
                    success = false,
                    message = "Database connection failed.",
                    error = ex.Message
                });
            }
        }
    }
}
