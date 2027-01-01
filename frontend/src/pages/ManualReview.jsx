
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiSearch,
  FiRefreshCw,
  FiEye,
  FiFileText,
  FiArrowLeft,
  FiAlertCircle,
  FiCalendar,
  FiUser,
} from "react-icons/fi";
import API from "../services/api";
import "./ManualReview.css";

const TEST_REVIEWER_ID = 1;

const formatCurrency = (amount, currency = "LKR") =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: currency || "LKR",
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString();
};

const formatDateTime = (date) => {
  if (!date) return "-";
  return new Date(date).toLocaleString();
};

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  "Something went wrong. Please try again.";

function ManualReview() {
  const [activeTab, setActiveTab] = useState("pending");
  const [pendingReviews, setPendingReviews] = useState([]);
  const [history, setHistory] = useState([]);
  const [selectedReview, setSelectedReview] = useState(null);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [reviewModal, setReviewModal] = useState({
    open: false,
    action: null,
    item: null,
  });

  const [comments, setComments] = useState("");

  const loadPendingReviews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await API.get("/manual-review/pending");
      const result = response.data?.data ?? [];

      setPendingReviews(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);

    try {
      const response = await API.get("/manual-review/history");
      const result = response.data?.data ?? [];

      setHistory(Array.isArray(result) ? result : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPendingReviews();
    loadHistory();
  }, [loadPendingReviews, loadHistory]);

  const filteredReviews = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return pendingReviews;

    return pendingReviews.filter((item) => {
      const sales = item.sales || {};
      const payment = item.payment || {};

      return [
        item.matchingResultId,
        item.runId,
        sales.transactionReference,
        sales.customerReference,
        payment.transactionReference,
        payment.customerReference,
      ].some((field) =>
        String(field ?? "").toLowerCase().includes(value)
      );
    });
  }, [pendingReviews, search]);

  const approvedCount = history.filter(
    (item) => item.reviewStatus?.toLowerCase() === "approved"
  ).length;

  const rejectedCount = history.filter(
    (item) => item.reviewStatus?.toLowerCase() === "rejected"
  ).length;

  const openReview = (item) => {
    setSelectedReview(item);
    setSuccess("");
    setError("");
  };

  const closeReview = () => {
    setSelectedReview(null);
  };

  const openDecisionModal = (action, item) => {
    setComments("");
    setReviewModal({
      open: true,
      action,
      item,
    });
  };

  const closeDecisionModal = () => {
    if (actionLoading) return;

    setReviewModal({
      open: false,
      action: null,
      item: null,
    });

    setComments("");
  };

  const submitDecision = async () => {
    const item = reviewModal.item;
    const action = reviewModal.action;

    if (!item || !action) return;

    setActionLoading(true);
    setError("");

    try {
      const payload = {
        reviewedBy: TEST_REVIEWER_ID,
        comments: comments.trim(),
      };

      const endpoint =
        action === "approve"
          ? `/manual-review/${item.matchingResultId}/approve`
          : `/manual-review/${item.matchingResultId}/reject`;

      const response = await API.post(endpoint, payload);

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || "The review action failed."
        );
      }

      const message =
        action === "approve"
          ? "Potential match approved successfully."
          : "Potential match rejected successfully.";

      setSuccess(message);
setSelectedReview(null);

setReviewModal({
  open: false,
  action: null,
  item: null,
});

setComments("");

      await Promise.all([
        loadPendingReviews(),
        loadHistory(),
      ]);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const refreshData = async () => {
    setSuccess("");
    setError("");

    await Promise.all([
      loadPendingReviews(),
      loadHistory(),
    ]);
  };

  const renderTransaction = (title, transaction, type) => (
    <div className="mr-transaction-card">
      <div className={`mr-transaction-heading ${type}`}>
        <span>{title}</span>
        <span className="mr-transaction-id">
          ID: {transaction?.transactionId ?? "-"}
        </span>
      </div>

      {!transaction ? (
        <div className="mr-no-payment">
          <FiAlertCircle />
          Payment transaction details are unavailable.
        </div>
      ) : (
        <div className="mr-transaction-details">
          <div>
            <span>Transaction Reference</span>
            <strong>{transaction.transactionReference || "-"}</strong>
          </div>
          <div>
            <span>Customer Reference</span>
            <strong>{transaction.customerReference || "-"}</strong>
          </div>
          <div>
            <span>Amount</span>
            <strong>
              {formatCurrency(
                transaction.transactionAmount,
                transaction.currency
              )}
            </strong>
          </div>
          <div>
            <span>Transaction Date</span>
            <strong>{formatDate(transaction.transactionDate)}</strong>
          </div>
          <div>
            <span>Payment Method</span>
            <strong>{transaction.paymentMethod || "-"}</strong>
          </div>
          <div>
            <span>Transaction Status</span>
            <strong>{transaction.transactionStatus || "-"}</strong>
          </div>
          <div>
            <span>Branch</span>
            <strong>{transaction.branchCode || "-"}</strong>
          </div>
          <div>
            <span>Currency</span>
            <strong>{transaction.currency || "-"}</strong>
          </div>
        </div>
      )}
    </div>
  );

  const renderPendingTable = () => (
    <div className="mr-table-container">
      <table className="mr-table">
        <thead>
          <tr>
            <th>Review ID</th>
            <th>Sales Reference</th>
            <th>Payment Reference</th>
            <th>Sales Amount</th>
            <th>Payment Amount</th>
            <th>AI Confidence</th>
            <th>Run ID</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {filteredReviews.map((item) => (
            <tr key={item.matchingResultId}>
              <td>#{item.matchingResultId}</td>
              <td>{item.sales?.transactionReference || "-"}</td>
              <td>{item.payment?.transactionReference || "-"}</td>
              <td>
                {formatCurrency(
                  item.sales?.transactionAmount,
                  item.sales?.currency
                )}
              </td>
              <td>
                {formatCurrency(
                  item.payment?.transactionAmount,
                  item.payment?.currency
                )}
              </td>
              <td>
                <span className="mr-confidence">
                  {((Number(item.matchScore) || 0) * 100).toFixed(2)}%
                </span>
              </td>
              <td>#{item.runId}</td>
              <td>
                <button
                  className="mr-view-button"
                  onClick={() => openReview(item)}
                >
                  <FiEye />
                  Review
                </button>
              </td>
            </tr>
          ))}

          {!loading && filteredReviews.length === 0 && (
            <tr>
              <td colSpan="8" className="mr-empty-cell">
                <FiCheckCircle />
                <strong>No pending reviews found</strong>
                <span>
                  There are no potential matches awaiting your decision.
                </span>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const renderHistory = () => (
    <div className="mr-table-container">
      <table className="mr-table">
        <thead>
          <tr>
            <th>Review ID</th>
            <th>Matching Result ID</th>
            <th>Reviewer</th>
            <th>Decision</th>
            <th>Comments</th>
            <th>Reviewed At</th>
          </tr>
        </thead>

        <tbody>
          {history.map((item) => (
            <tr key={item.reviewId}>
              <td>#{item.reviewId}</td>
              <td>#{item.matchingResultId}</td>
              <td>{item.reviewerName || `User ${item.reviewedBy}`}</td>
              <td>
                <span
                  className={
                    item.reviewStatus?.toLowerCase() === "approved"
                      ? "mr-status-approved"
                      : "mr-status-rejected"
                  }
                >
                  {item.reviewStatus}
                </span>
              </td>
              <td className="mr-comments-cell">
                {item.comments || "-"}
              </td>
              <td>{formatDateTime(item.reviewedAt)}</td>
            </tr>
          ))}

          {!historyLoading && history.length === 0 && (
            <tr>
              <td colSpan="6" className="mr-empty-cell">
                <FiFileText />
                <strong>No review history available</strong>
                <span>Reviewer decisions will appear here.</span>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="manual-review-page">
      <div className="mr-page-heading">
        <div>
          <h1>Manual Review</h1>
          <p>
            Review AI-generated transaction matches and make final decisions.
          </p>
        </div>

        <button className="mr-refresh-button" onClick={refreshData}>
          <FiRefreshCw />
          Refresh
        </button>
      </div>

      {success && (
        <div className="mr-alert mr-alert-success">
          <FiCheckCircle />
          {success}
          <button onClick={() => setSuccess("")}>×</button>
        </div>
      )}

      {error && (
        <div className="mr-alert mr-alert-error">
          <FiAlertCircle />
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}

      <div className="mr-stat-grid">
        <div className="mr-stat-card">
          <div className="mr-stat-icon pending">
            <FiClock />
          </div>
          <div>
            <span>Pending Reviews</span>
            <strong>{pendingReviews.length}</strong>
          </div>
        </div>

        <div className="mr-stat-card">
          <div className="mr-stat-icon approved">
            <FiCheckCircle />
          </div>
          <div>
            <span>Approved Reviews</span>
            <strong>{approvedCount}</strong>
          </div>
        </div>

        <div className="mr-stat-card">
          <div className="mr-stat-icon rejected">
            <FiXCircle />
          </div>
          <div>
            <span>Rejected Reviews</span>
            <strong>{rejectedCount}</strong>
          </div>
        </div>

        <div className="mr-stat-card">
          <div className="mr-stat-icon total">
            <FiFileText />
          </div>
          <div>
            <span>Total Decisions</span>
            <strong>{history.length}</strong>
          </div>
        </div>
      </div>

      {selectedReview ? (
        <div className="mr-detail-section">
          <div className="mr-detail-heading">
            <button className="mr-back-button" onClick={closeReview}>
              <FiArrowLeft />
              Back to queue
            </button>
            <span>Review #{selectedReview.matchingResultId}</span>
          </div>

          <div className="mr-ai-summary">
            <div>
              <span>AI Confidence Score</span>
              <strong>
                {(
                  (Number(selectedReview.matchScore) || 0) * 100
                ).toFixed(2)}
                %
              </strong>
            </div>

            <div>
              <span>Matching Method</span>
              <strong>{selectedReview.matchingMethod}</strong>
            </div>

            <div>
              <span>Reconciliation Run</span>
              <strong>#{selectedReview.runId}</strong>
            </div>

            <div>
              <span>Created At</span>
              <strong>{formatDateTime(selectedReview.createdAt)}</strong>
            </div>
          </div>

          <div className="mr-explanation">
            <strong>AI Explanation</strong>
            <p>
              {selectedReview.explanation || "No explanation provided."}
            </p>
          </div>

          <div className="mr-comparison-grid">
            {renderTransaction(
              "Sales Transaction",
              selectedReview.sales,
              "sales"
            )}

            {renderTransaction(
              "Payment Transaction",
              selectedReview.payment,
              "payment"
            )}
          </div>

          <div className="mr-decision-panel">
            <div>
              <h3>Reviewer Decision</h3>
              <p>
                Compare both transactions before making your decision.
              </p>
            </div>

            <div className="mr-decision-buttons">
              <button
                className="mr-approve-button"
                disabled={!selectedReview.payment}
                onClick={() =>
                  openDecisionModal("approve", selectedReview)
                }
              >
                <FiCheckCircle />
                Approve Match
              </button>

              <button
                className="mr-reject-button"
                onClick={() =>
                  openDecisionModal("reject", selectedReview)
                }
              >
                <FiXCircle />
                Reject Match
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="mr-tabs">
            <button
              className={activeTab === "pending" ? "active" : ""}
              onClick={() => setActiveTab("pending")}
            >
              <FiClock />
              Pending Reviews
              <span>{pendingReviews.length}</span>
            </button>

            <button
              className={activeTab === "history" ? "active" : ""}
              onClick={() => setActiveTab("history")}
            >
              <FiFileText />
              Review History
              <span>{history.length}</span>
            </button>
          </div>

          <div className="mr-content-card">
            <div className="mr-content-heading">
              <div>
                <h2>
                  {activeTab === "pending"
                    ? "Pending Review Queue"
                    : "Review History"}
                </h2>
                <p>
                  {activeTab === "pending"
                    ? "Examine AI-generated potential matches."
                    : "View previous approval and rejection decisions."}
                </p>
              </div>

              {activeTab === "pending" && (
                <div className="mr-search-box">
                  <FiSearch />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search transaction..."
                  />
                </div>
              )}
            </div>

            {activeTab === "pending" ? (
              loading ? (
                <div className="mr-loading">
                  <FiRefreshCw className="mr-spin" />
                  Loading pending reviews...
                </div>
              ) : (
                renderPendingTable()
              )
            ) : historyLoading ? (
              <div className="mr-loading">
                <FiRefreshCw className="mr-spin" />
                Loading review history...
              </div>
            ) : (
              renderHistory()
            )}
          </div>
        </>
      )}

      {reviewModal.open && (
        <div className="mr-modal-backdrop">
          <div className="mr-modal">
            <div className="mr-modal-heading">
              <div
                className={
                  reviewModal.action === "approve"
                    ? "approve"
                    : "reject"
                }
              >
                {reviewModal.action === "approve" ? (
                  <FiCheckCircle />
                ) : (
                  <FiXCircle />
                )}
              </div>

              <button
                onClick={closeDecisionModal}
                disabled={actionLoading}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <h2>
              {reviewModal.action === "approve"
                ? "Approve this match?"
                : "Reject this match?"}
            </h2>

            <p>
              {reviewModal.action === "approve"
                ? "This Sales and Payment transaction pair will be marked as Matched."
                : "This potential match will be marked as Unmatched, and its Payment transaction will become available again."}
            </p>

            <label htmlFor="mr-comments">
              Reviewer Comments
            </label>

            <textarea
              id="mr-comments"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              maxLength={2000}
              placeholder="Enter the reason for your decision..."
              rows={4}
            />

            <span className="mr-character-count">
              {comments.length}/2000 characters
            </span>

            <div className="mr-modal-actions">
              <button
                className="mr-cancel-button"
                onClick={closeDecisionModal}
                disabled={actionLoading}
              >
                Cancel
              </button>

              <button
                className={
                  reviewModal.action === "approve"
                    ? "mr-approve-button"
                    : "mr-reject-button"
                }
                onClick={submitDecision}
                disabled={actionLoading}
              >
                {actionLoading
                  ? "Processing..."
                  : reviewModal.action === "approve"
                    ? "Confirm Approval"
                    : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ManualReview;
