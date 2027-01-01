
import { FiX, FiCpu, FiFileText } from "react-icons/fi";

export default function AnomalyDetails({ anomaly, onClose }) {
  if (!anomaly) return null;

  return (
    <div
      className="anomaly-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="anomaly-modal">
        <div className="anomaly-modal-header">
          <div>
            <h3>Anomaly Details</h3>
            <p>
              Transaction: {anomaly.transactionReference || "-"}
            </p>
          </div>

          <button
            className="anomaly-close-button"
            onClick={onClose}
            aria-label="Close"
          >
            <FiX />
          </button>
        </div>

        <div className="anomaly-modal-body">
          <h4>
            <FiFileText /> Transaction Information
          </h4>

          <div className="anomaly-detail-grid">
            <div>
              <label>Transaction ID</label>
              <strong>{anomaly.transactionId ?? "-"}</strong>
            </div>

            <div>
              <label>Transaction Reference</label>
              <strong>{anomaly.transactionReference || "-"}</strong>
            </div>

            <div>
              <label>Amount</label>
              <strong>
                {anomaly.currency || ""}{" "}
                {anomaly.transactionAmount != null
                  ? Number(anomaly.transactionAmount).toLocaleString(
                      "en-US",
                      { minimumFractionDigits: 2 }
                    )
                  : "-"}
              </strong>
            </div>

            <div>
              <label>Reconciliation Run</label>
              <strong>{anomaly.runId}</strong>
            </div>

            <div>
              <label>Severity</label>
              <strong>{anomaly.severity || "-"}</strong>
            </div>

            <div>
              <label>Review Status</label>
              <strong>
                {anomaly.isReviewed ? "Reviewed" : "Pending"}
              </strong>
            </div>
          </div>

          <h4 className="mt-4">
            <FiCpu /> AI Detection Information
          </h4>

          <div className="anomaly-detail-grid">
            <div>
              <label>Detection Method</label>
              <strong>{anomaly.detectionMethod || "-"}</strong>
            </div>

            <div>
              <label>Anomaly Score</label>
              <strong>
                {anomaly.anomalyScore != null
                  ? Number(anomaly.anomalyScore).toFixed(6)
                  : "-"}
              </strong>
            </div>

            <div>
              <label>Anomaly Type</label>
              <strong>{anomaly.anomalyType || "-"}</strong>
            </div>
          </div>

          <div className="anomaly-explanation">
            <label>AI Explanation</label>
            <p>{anomaly.explanation || "No explanation available."}</p>
          </div>

          <div className="anomaly-detail-footer">
            <span>
              Detected:{" "}
              {anomaly.detectedAt
                ? new Date(anomaly.detectedAt).toLocaleString()
                : "-"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
