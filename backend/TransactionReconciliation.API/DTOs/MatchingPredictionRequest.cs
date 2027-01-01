
using System.Text.Json.Serialization;

namespace TransactionReconciliation.API.DTOs
{
    public class MatchingPredictionRequest
    {
        [JsonPropertyName("reference_similarity")]
        public double ReferenceSimilarity { get; set; }

        [JsonPropertyName("customer_similarity")]
        public double CustomerSimilarity { get; set; }

        [JsonPropertyName("amount_difference")]
        public double AmountDifference { get; set; }

        [JsonPropertyName("amount_difference_percentage")]
        public double AmountDifferencePercentage { get; set; }

        [JsonPropertyName("date_difference_days")]
        public int DateDifferenceDays { get; set; }

        [JsonPropertyName("payment_method_match")]
        public int PaymentMethodMatch { get; set; }

        [JsonPropertyName("currency_match")]
        public int CurrencyMatch { get; set; }

        [JsonPropertyName("branch_match")]
        public int BranchMatch { get; set; }
    }
}
