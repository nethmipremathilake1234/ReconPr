
using System.Text.Json.Serialization;

namespace TransactionReconciliation.API.DTOs
{
    public class AnomalyPredictionRequest
    {
        [JsonPropertyName("payment_count")]
        public int PaymentCount { get; set; }

        [JsonPropertyName("total_amount_difference")]
        public double TotalAmountDifference { get; set; }

        [JsonPropertyName("closest_amount_difference")]
        public double ClosestAmountDifference { get; set; }

        [JsonPropertyName("amount_difference_percentage")]
        public double AmountDifferencePercentage { get; set; }

        [JsonPropertyName("date_difference_days")]
        public double DateDifferenceDays { get; set; }

        [JsonPropertyName("reference_similarity")]
        public double ReferenceSimilarity { get; set; }

        [JsonPropertyName("customer_similarity")]
        public double CustomerSimilarity { get; set; }

        [JsonPropertyName("payment_method_match")]
        public int PaymentMethodMatch { get; set; }

        [JsonPropertyName("currency_match")]
        public int CurrencyMatch { get; set; }

        [JsonPropertyName("branch_match")]
        public int BranchMatch { get; set; }

        [JsonPropertyName("duplicate_indicator")]
        public int DuplicateIndicator { get; set; }

        [JsonPropertyName("missing_payment_indicator")]
        public int MissingPaymentIndicator { get; set; }
    }
}
