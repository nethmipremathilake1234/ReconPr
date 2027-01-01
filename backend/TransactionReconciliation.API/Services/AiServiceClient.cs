
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using TransactionReconciliation.API.DTOs;

namespace TransactionReconciliation.API.Services
{
    public class AiServiceClient
    {
        private readonly IHttpClientFactory _httpClientFactory;

        public AiServiceClient(IHttpClientFactory httpClientFactory)
        {
            _httpClientFactory = httpClientFactory;
        }

        public async Task<string> CheckHealthAsync()
        {
            var client = _httpClientFactory.CreateClient("AiService");

            var response = await client.GetAsync("/health");
            var content = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new HttpRequestException(
                    $"AI health check failed: {content}");
            }

            return content;
        }

        public async Task<JsonElement> PredictMatchingAsync(
            MatchingPredictionRequest request)
        {
            var client = _httpClientFactory.CreateClient("AiService");

            var response = await client.PostAsJsonAsync(
                "/predict/matching",
                request);

            return await ReadResponseAsync(
                response,
                "AI matching service");
        }

        public async Task<JsonElement> PredictAnomalyAsync(
            AnomalyPredictionRequest request)
        {
            var client = _httpClientFactory.CreateClient("AiService");

            var response = await client.PostAsJsonAsync(
                "/predict/anomaly",
                request);

            return await ReadResponseAsync(
                response,
                "AI anomaly service");
        }

        public async Task<JsonElement> PredictHybridAsync(
            AnomalyPredictionRequest request)
        {
            var client = _httpClientFactory.CreateClient("AiService");

            var response = await client.PostAsJsonAsync(
                "/predict/hybrid",
                request);

            return await ReadResponseAsync(
                response,
                "AI hybrid service");
        }

        private static async Task<JsonElement> ReadResponseAsync(
            HttpResponseMessage response,
            string serviceName)
        {
            var responseContent =
                await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                throw new HttpRequestException(
                    $"{serviceName} error: {responseContent}");
            }

            using var document =
                JsonDocument.Parse(responseContent);

            return document.RootElement.Clone();
        }


        public async Task<JsonElement> PredictHybridBatchAsync(
            List<AnomalyPredictionRequest> requests)
        {
            if (requests == null || requests.Count == 0)
                throw new ArgumentException(
                    "At least one anomaly prediction request is required.");

            var client = _httpClientFactory.CreateClient("AiService");

            var response = await client.PostAsJsonAsync(
                "/predict/hybrid/batch",
                requests);

            return await ReadResponseAsync(
                response,
                "AI hybrid batch service");
        }

    }
}
