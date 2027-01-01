
import { FiEye } from "react-icons/fi";

export default function AnomalyTable({
  anomalies = [],
  onViewDetails,
}) {
  const formatAmount = (amount, currency) => {
    if (amount === null || amount === undefined) return "-";

    return `${currency || ""} ${Number(amount).toLocaleString(
      "en-US",
      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    )}`;
  };

  return (
    <div className="anomaly-panel">
      <div className="anomaly-panel-heading">
        <div>
          <h3>Anomaly Records</h3>
          <span>{anomalies.length} records found</span>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table anomaly-table">
          <thead>
            <tr>
              <th>Transaction</th>
              <th>Amount</th>
              <th>Anomaly Type</th>
              <th>Severity</th>
              <th>Review Status</th>
              <th>Detected At</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {anomalies.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center py-4">
                  No anomalies found.
                </td>
              </tr>
            ) : (
              anomalies.map((item) => (
                <tr key={item.anomalyResultId}>
                  <td>
                    <strong>
                      {item.transactionReference || "-"}
                    </strong>
                  </td>

                  <td>
                    {formatAmount(
                      item.transactionAmount,
                      item.currency
                    )}
                  </td>

                  <td>{item.anomalyType || "-"}</td>

                  <td>
                    <span
                      className={`severity-badge ${
                        item.severity?.toLowerCase() || "low"
                      }`}
                    >
                      {item.severity || "Unknown"}
                    </span>
                  </td>

                  <td>
                    <span
                      className={
                        item.isReviewed
                          ? "review-status reviewed"
                          : "review-status pending"
                      }
                    >
                      {item.isReviewed ? "Reviewed" : "Pending"}
                    </span>
                  </td>

                  <td>
                    {item.detectedAt
                      ? new Date(item.detectedAt).toLocaleString()
                      : "-"}
                  </td>

                  <td>
                    <button
                      className="anomaly-view-button"
                      onClick={() => onViewDetails(item)}
                      title="View anomaly details"
                    >
                      <FiEye />
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
