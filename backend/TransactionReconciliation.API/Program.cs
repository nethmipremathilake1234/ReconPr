
using Microsoft.EntityFrameworkCore;
using TransactionReconciliation.API.Data;
using TransactionReconciliation.API.Services;

var builder = WebApplication.CreateBuilder(args);

// Controllers
builder.Services.AddControllers();

// SQL Server database
builder.Services.AddDbContext<TransactionReconciliationDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
    ));

// Python AI service HTTP client
builder.Services.AddHttpClient("AiService", client =>
{
    var aiServiceUrl = builder.Configuration["AiService:BaseUrl"];

    if (string.IsNullOrWhiteSpace(aiServiceUrl))
    {
        throw new InvalidOperationException(
            "AiService:BaseUrl is missing from appsettings.json."
        );
    }

    client.BaseAddress = new Uri(aiServiceUrl);

    // Temporary timeout increase for 400-record testing.
    client.Timeout = TimeSpan.FromMinutes(5);
});

// Application services
builder.Services.AddScoped<AiServiceClient>();
builder.Services.AddScoped<ReconciliationService>();
builder.Services.AddScoped<ManualReviewService>();
builder.Services.AddScoped<AnomalyDetectionService>();
builder.Services.AddScoped<AnomalyReviewService>();
// OpenAPI
builder.Services.AddOpenApi();

// CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("ReactFrontend", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

// HTTP pipeline
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseCors("ReactFrontend");

app.UseAuthorization();

app.MapControllers();

app.Run();
