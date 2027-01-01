
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiCheckCircle,
  FiXCircle,
  FiRefreshCw,
  FiSearch,
  FiEye,
  FiClock,
  FiCpu,
  FiFileText,
  FiX,
} from "react-icons/fi";

import {
  getPendingAnomalyReviews,
  getAnomalyReviewDetails,
  approveAnomaly,
  rejectAnomaly,
  getAnomalyReviewHistory,
} from "../services/anomalyReviewService";

import "../styles/anomalyReview.css";

// Temporary reviewer ID for development.
// Replace with the authenticated user's ID when authentication is integrated.
const REVIEWER_ID = 1;

export default function AnomalyReview() {
  const [anomalies, setAnomalies] = useState([]);
  const [history, setHistory] = useState([]);
  const [selected, setSelected] = useState(null);

  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [comments, setComments] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [pendingResponse, historyResponse] = await Promise.all([
        getPendingAnomalyReviews(),
        getAnomalyReviewHistory(),
      ]);

      setAnomalies(
        Array.isArray(pendingResponse.data)
          ? pendingResponse.data
          : []
      );

      setHistory(
        Array.isArray(historyResponse.data)
          ? historyResponse.data
          : []
      );
    } catch (err) {
      console.error("Anomaly review loading error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load anomaly reviews."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredAnomalies = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return anomalies.filter((item) => {
      const matchesSearch =
        !keyword ||
        String(item.transactionReference || "")
          .toLowerCase()
          .includes(keyword) ||
        String(item.anomalyResultId).includes(keyword) ||
        String(item.anomalyType || "")
          .toLowerCase()
          .includes(keyword);

      const matchesSeverity =
        severity === "All" ||
        item.severity?.toLowerCase() === severity.toLowerCase();

      return matchesSearch && matchesSeverity;
    });
  }, [anomalies, search, severity]);

  const openDetails = async (id) => {
    try {
      setError("");
      setSuccess("");

      const response = await getAnomalyReviewDetails(id);
      setSelected(response.data);
      setComments("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load anomaly details."
      );
    }
  };

  const handleReview = async (decision) => {
    if (!selected) return;

    const id = selected.anomalyResultId;

    const confirmed = window.confirm(
      `Are you sure you want to ${decision.toLowerCase()} anomaly #${id}?`
    );

    if (!confirmed) return;

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const request = {
        reviewedBy: REVIEWER_ID,
        comments: comments.trim(),
      };

      const result =
        decision === "Accept"
          ? await approveAnomaly(id, request)
          : await rejectAnomaly(id, request);

      setSuccess(result.message || "Review saved successfully.");

      setSelected(null);
      setComments("");

      await loadData();
    } catch (err) {
      console.error("Review submission error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to save review decision."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const highCount = anomalies.filter(
    (x) => x.severity?.toLowerCase() === "high"
  ).length;

  const mediumCount = anomalies.filter(
    (x) => x.severity?.toLowerCase() === "medium"
  ).length;

  const lowCount = anomalies.filter(
    (x) => x.severity?.toLowerCase() === "low"
  ).length;

  return (
    <div className="anomaly-review-page">
      <div className="ar-header">
        <div>
          <h2>Anomaly Manual Review</h2>
          <p>
            Investigate AI-detected anomalies and record finance review
            decisions.
          </p>
        </div>

        <button
          className="ar-refresh-button"
          onClick={loadData}
          disabled={loading || submitting}
        >
          <FiRefreshCw />
          Refresh
        </button>
      </div>

      {error && (
        <div className="ar-alert ar-alert-error">
          <FiAlertTriangle />
          {error}
        </div>
      )}

      {success && (
        <div className="ar-alert ar-alert-success">
          <FiCheckCircle />
          {success}
        </div>
      )}

      <div className="ar-summary-grid">
        <div className="ar-summary-card">
          <span>Pending anomalies</span>
          <strong>{anomalies.length}</strong>
        </div>

        <div className="ar-summary-card high">
          <span>High severity</span>
          <strong>{highCount}</strong>
        </div>

        <div className="ar-summary-card medium">
          <span>Medium severity</span>
          <strong>{mediumCount}</strong>
        </div>

        <div className="ar-summary-card low">
          <span>Low severity</span>
          <strong>{lowCount}</strong>
        </div>
      </div>

      <div className="ar-panel">
        <div className="ar-panel-header">
          <div>
            <h3>Pending anomaly records</h3>
            <span>
              {filteredAnomalies.length} records displayed
            </span>
          </div>

          <div className="ar-filters">
            <div className="ar-search">
              <FiSearch />
              <input
                placeholder="Search reference or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="All">All severities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="ar-loading">Loading anomaly records...</div>
        ) : (
          <div className="ar-table-wrapper">
            <table className="ar-table">
              <thead>
                <tr>
                  <th>Anomaly ID</th>
                  <th>Transaction</th>
                  <th>Run ID</th>
                  <th>Amount</th>
                  <th>Severity</th>
                  <th>Detection method</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredAnomalies.map((item) => (
                  <tr key={item.anomalyResultId}>
                    <td>#{item.anomalyResultId}</td>
                    <td>{item.transactionReference || "-"}</td>
                    <td>{item.runId}</td>
                    <td>
                      {item.currency || ""}{" "}
                      {item.transactionAmount != null
                        ? Number(item.transactionAmount).toLocaleString(
                            "en-US",
                            { minimumFractionDigits: 2 }
                          )
                        : "-"}
                    </td>
                    <td>
                      <span
                        className={`ar-severity ${
                          item.severity?.toLowerCase() || "low"
                        }`}
                      >
                        {item.severity || "Unknown"}
                      </span>
                    </td>
                    <td>{item.detectionMethod || "-"}</td>
                    <td>
                      <button
                        className="ar-view-button"
                        onClick={() =>
                          openDetails(item.anomalyResultId)
                        }
                      >
                        <FiEye /> Review
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredAnomalies.length === 0 && (
                  <tr>
                    <td colSpan="7" className="ar-empty">
                      No pending anomalies found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="ar-panel ar-history-panel">
        <div className="ar-panel-header">
          <div>
            <h3>
              <FiClock /> Recent review history
            </h3>
            <span>Previously recorded review decisions</span>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="ar-empty">No review history available.</div>
        ) : (
          <div className="ar-table-wrapper">
            <table className="ar-table">
              <thead>
                <tr>
                  <th>Review ID</th>
                  <th>Anomaly ID</th>
                  <th>Reviewer</th>
                  <th>Decision</th>
                  <th>Comments</th>
                  <th>Reviewed at</th>
                </tr>
              </thead>

              <tbody>
                {history.map((item) => (
                  <tr key={item.reviewId}>
                    <td>{item.reviewId}</td>
                    <td>#{item.anomalyResultId}</td>
                    <td>{item.reviewerName}</td>
                    <td>
                      <span
                        className={`ar-review-status ${
                          item.reviewStatus?.toLowerCase()
                        }`}
                      >
                        {item.reviewStatus}
                      </span>
                    </td>
                    <td>{item.comments || "-"}</td>
                    <td>
                      {new Date(item.reviewedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <div
          className="ar-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setSelected(null);
            }
          }}
        >
          <div className="ar-modal">
            <div className="ar-modal-header">
              <div>
                <h3>Anomaly Investigation</h3>
                <p>
                  Anomaly #{selected.anomalyResultId}
                </p>
              </div>

              <button
                onClick={() => setSelected(null)}
                disabled={submitting}
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            <div className="ar-modal-body">
              <div className="ar-detail-grid">
                <div>
                  <label>Transaction reference</label>
                  <strong>
                    {selected.transactionReference || "-"}
                  </strong>
                </div>

                <div>
                  <label>Run ID</label>
                  <strong>{selected.runId}</strong>
                </div>

                <div>
                  <label>Transaction amount</label>
                  <strong>
                    {selected.currency || ""}{" "}
                    {selected.transactionAmount != null
                      ? Number(selected.transactionAmount).toLocaleString(
                          "en-US",
                          { minimumFractionDigits: 2 }
                        )
                      : "-"}
                  </strong>
                </div>

                <div>
                  <label>Severity</label>
                  <strong>{selected.severity || "-"}</strong>
                </div>

                <div>
                  <label>Detection method</label>
                  <strong>{selected.detectionMethod || "-"}</strong>
                </div>

                <div>
                  <label>Anomaly score</label>
                  <strong>
                    {selected.anomalyScore != null
                      ? Number(selected.anomalyScore).toFixed(6)
                      : "-"}
                  </strong>
                </div>
              </div>

              <div className="ar-explanation">
                <h4>
                  <FiCpu /> AI explanation
                </h4>
                <p>
                  {selected.explanation ||
                    "No explanation available."}
                </p>
              </div>

              <div className="ar-review-comments">
                <label htmlFor="reviewComments">
                  Investigation comments
                </label>

                <textarea
                  id="reviewComments"
                  maxLength={1000}
                  rows={4}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Enter your investigation findings..."
                />

                <small>{comments.length}/1000 characters</small>
              </div>

              <div className="ar-review-actions">
                <button
                  className="ar-reject-button"
                  onClick={() => handleReview("Reject")}
                  disabled={submitting}
                >
                  <FiXCircle />
                  {submitting ? "Saving..." : "Reject Finding"}
                </button>

                <button
                  className="ar-approve-button"
                  onClick={() => handleReview("Accept")}
                  disabled={submitting}
                >
                  <FiCheckCircle />
                  {submitting ? "Saving..." : "Accept Finding"}
                </button>
              </div>

              <div className="ar-review-note">
                Accept means the anomaly finding is confirmed.
                Reject means the finding is considered a false positive.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
