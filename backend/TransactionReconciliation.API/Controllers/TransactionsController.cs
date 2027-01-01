
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;

namespace TransactionReconciliation.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TransactionsController : ControllerBase
    {
        private readonly TransactionReconciliationDbContext _context;

        public TransactionsController(
            TransactionReconciliationDbContext context)
        {
            _context = context;
        }

        // GET: api/transactions
        [HttpGet]
        public async Task<IActionResult> GetTransactions()
        {
            var transactions = await _context.Transactions
                .AsNoTracking()
                .OrderByDescending(t => t.TransactionId)
                .ToListAsync();

            return Ok(transactions);
        }

        // GET: api/transactions/dataset/1
        [HttpGet("dataset/{datasetId}")]
        public async Task<IActionResult> GetTransactionsByDataset(int datasetId)
        {
            var transactions = await _context.Transactions
                .AsNoTracking()
                .Where(t => t.DatasetId == datasetId)
                .OrderByDescending(t => t.TransactionId)
                .ToListAsync();

            return Ok(transactions);
        }
    }


}
