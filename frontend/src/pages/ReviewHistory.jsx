
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiSearch,
  FiRefreshCw,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiFileText,
  FiAlertCircle,
  FiEye
} from "react-icons/fi";

import API from "../services/api";
import "./ReviewHistory.css";

export default function ReviewHistory() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedReview, setSelectedReview] = useState(null);

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/manual-review/history");

      if (response.data?.success) {
        setReviews(response.data.data ?? []);
      } else {
        setReviews([]);
        setError("Unable to retrieve review history.");
      }
    } catch (err) {
      console.error("Review history loading error:", err);
      setError(
        err.response?.data?.message ||
        "Failed to load review history. Please check the backend API."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((review) => {
      const searchText = search.toLowerCase().trim();

      const matchesSearch =
        !searchText ||
        String(review.reviewId ?? "").includes(searchText) ||
        String(review.matchingResultId ?? "").includes(searchText) ||
        String(review.reviewedBy ?? "").includes(searchText) ||
        (review.reviewerName ?? "").toLowerCase().includes(searchText) ||
        (review.comments ?? "").toLowerCase().includes(searchText) ||
        (review.reviewStatus ?? "").toLowerCase().includes(searchText);

      const matchesStatus =
        statusFilter === "All" ||
        review.reviewStatus?.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [reviews, search, statusFilter]);

  const approvedCount = reviews.filter(
    (review) => review.reviewStatus?.toLowerCase() === "approved"
  ).length;

  const rejectedCount = reviews.filter(
    (review) => review.reviewStatus?.toLowerCase() === "rejected"
  ).length;

  const formatDate = (dateValue) => {
    if (!dateValue) return "—";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case "approved":
        return "review-status-approved";
      case "rejected":
        return "review-status-rejected";
      default:
        return "review-status-unknown";
    }
  };

  return (
    <div className="review-history-page">
      <div className="review-history-heading">
        <div>
          <div className="review-history-title-row">
            <h2>Review History</h2>
            <span className="history-total-badge">
              {reviews.length} Records
            </span>
          </div>
          <p>View and track all manual reconciliation review decisions.</p>
        </div>

        <button
          type="button"
          className="history-refresh-btn"
          onClick={loadHistory}
          disabled={loading}
        >
          <FiRefreshCw className={loading ? "history-spinning" : ""} />
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="history-stats-grid">
        <div className="history-stat-card">
          <div className="history-stat-icon total">
            <FiFileText />
          </div>
          <div>
            <span>Total Reviews</span>
            <h3>{reviews.length}</h3>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon approved">
            <FiCheckCircle />
          </div>
          <div>
            <span>Approved</span>
            <h3>{approvedCount}</h3>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon rejected">
            <FiXCircle />
          </div>
          <div>
            <span>Rejected</span>
            <h3>{rejectedCount}</h3>
          </div>
        </div>

        <div className="history-stat-card">
          <div className="history-stat-icon activity">
            <FiClock />
          </div>
          <div>
            <span>Displayed Results</span>
            <h3>{filteredReviews.length}</h3>
          </div>
        </div>
      </div>

      <div className="history-content-card">
        <div className="history-toolbar">
          <div className="history-search">
            <FiSearch />
            <input
              type="text"
              placeholder="Search review ID, matching ID, reviewer or comments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="history-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All Decisions</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        {error && (
          <div className="history-error">
            <FiAlertCircle />
            <span>{error}</span>
            <button type="button" onClick={loadHistory}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="history-loading">
            <div className="history-spinner" />
            <p>Loading review history...</p>
          </div>
        ) : !error && filteredReviews.length === 0 ? (
          <div className="history-empty">
            <FiFileText />
            <h4>No review records found</h4>
            <p>
              {reviews.length === 0
                ? "Approved and rejected review decisions will appear here."
                : "Try changing your search or status filter."}
            </p>
          </div>
        ) : !error ? (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Review ID</th>
                  <th>Matching Result</th>
                  <th>Reviewer</th>
                  <th>Decision</th>
                  <th>Comments</th>
                  <th>Reviewed Date</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredReviews.map((review) => (
                  <tr key={review.reviewId}>
                    <td>
                      <span className="history-id">
                        #{review.reviewId}
                      </span>
                    </td>

                    <td>
                      <span className="history-matching-id">
                        #{review.matchingResultId}
                      </span>
                    </td>

                    <td>
                      <div className="history-reviewer">
                        <div className="history-avatar">
                          {(review.reviewerName || "U")
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                        <div>
                          <strong>
                            {review.reviewerName || "Unknown"}
                          </strong>
                          <small>User ID: {review.reviewedBy}</small>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span
                        className={`review-status-badge ${getStatusClass(
                          review.reviewStatus
                        )}`}
                      >
                        {review.reviewStatus?.toLowerCase() === "approved" ? (
                          <FiCheckCircle />
                        ) : (
                          <FiXCircle />
                        )}
                        {review.reviewStatus || "Unknown"}
                      </span>
                    </td>

                    <td>
                      <span className="history-comments">
                        {review.comments?.trim() || "No comments"}
                      </span>
                    </td>

                    <td>
                      <span className="history-date">
                        {formatDate(review.reviewedAt)}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="history-view-btn"
                        onClick={() => setSelectedReview(review)}
                        title="View review details"
                      >
                        <FiEye />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {!loading && !error && filteredReviews.length > 0 && (
          <div className="history-table-footer">
            Showing {filteredReviews.length} of {reviews.length} review records
          </div>
        )}
      </div>

      {selectedReview && (
        <div
          className="history-modal-overlay"
          onClick={() => setSelectedReview(null)}
        >
          <div
            className="history-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="history-modal-header">
              <div>
                <h3>Review Details</h3>
                <p>Review #{selectedReview.reviewId}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            <div className="history-modal-body">
              <div className="history-detail-row">
                <span>Review ID</span>
                <strong>#{selectedReview.reviewId}</strong>
              </div>

              <div className="history-detail-row">
                <span>Matching Result ID</span>
                <strong>#{selectedReview.matchingResultId}</strong>
              </div>

              <div className="history-detail-row">
                <span>Reviewer</span>
                <strong>{selectedReview.reviewerName || "Unknown"}</strong>
              </div>

              <div className="history-detail-row">
                <span>Reviewer User ID</span>
                <strong>{selectedReview.reviewedBy}</strong>
              </div>

              <div className="history-detail-row">
                <span>Decision</span>
                <strong
                  className={getStatusClass(selectedReview.reviewStatus)}
                >
                  {selectedReview.reviewStatus}
                </strong>
              </div>

              <div className="history-detail-row">
                <span>Reviewed Date</span>
                <strong>{formatDate(selectedReview.reviewedAt)}</strong>
              </div>

              <div className="history-detail-comments">
                <span>Reviewer Comments</span>
                <p>
                  {selectedReview.comments?.trim() || "No comments provided."}
                </p>
              </div>
            </div>

            <div className="history-modal-footer">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
