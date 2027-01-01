
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiRefreshCw,
  FiSearch,
  FiPlay,
  FiAlertCircle,
} from "react-icons/fi";

import {
  getAnomalies,
  runAnomalyDetection,
} from "../services/anomalyService";

import AnomalySummary from "../components/anomalies/AnomalySummary";
import AnomalyChart from "../components/anomalies/AnomalyChart";
import AnomalyTable from "../components/anomalies/AnomalyTable";
import AnomalyDetails from "../components/anomalies/AnomalyDetails";

import "../styles/anomalies.css";

export default function Anomalies() {
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [status, setStatus] = useState("All");
  const [runId, setRunId] = useState("28");
  const [selectedAnomaly, setSelectedAnomaly] = useState(null);

  const loadAnomalies = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getAnomalies(
        runId.trim() ? Number(runId) : null
      );

      if (response?.success === false) {
        throw new Error(response.message || "Unable to load anomalies.");
      }

      const records = Array.isArray(response)
        ? response
        : response?.data;

      if (!Array.isArray(records)) {
        throw new Error("Unexpected anomaly API response format.");
      }

      setAnomalies(records);
    } catch (err) {
      console.error("Anomaly loading error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Failed to load anomaly records."
      );
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    loadAnomalies();
  }, [loadAnomalies]);

  const filteredAnomalies = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return anomalies.filter((item) => {
      const matchesSearch =
        !keyword ||
        String(item.transactionReference || "")
          .toLowerCase()
          .includes(keyword) ||
        String(item.anomalyType || "")
          .toLowerCase()
          .includes(keyword) ||
        String(item.transactionId || "").includes(keyword);

      const matchesSeverity =
        severity === "All" ||
        item.severity?.toLowerCase() === severity.toLowerCase();

      const matchesStatus =
        status === "All" ||
        (status === "Pending" && !item.isReviewed) ||
        (status === "Reviewed" && item.isReviewed);

      return matchesSearch && matchesSeverity && matchesStatus;
    });
  }, [anomalies, search, severity, status]);

  const handleRunDetection = async () => {
    const id = Number(runId);

    if (!Number.isInteger(id) || id <= 0) {
      setError("Enter a valid reconciliation Run ID.");
      return;
    }

    const confirmed = window.confirm(
      `Run hybrid anomaly detection for Run ${id}?`
    );

    if (!confirmed) return;

    try {
      setRunning(true);
      setError("");

      await runAnomalyDetection(id);
      await loadAnomalies();
    } catch (err) {
      console.error("Anomaly detection error:", err);

      setError(
        err.response?.data?.message ||
        err.message ||
        "Anomaly detection failed."
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="anomalies-page">
      <div className="anomalies-page-header">
        <div>
          <h2>Anomaly Detection</h2>
          <p>
            Monitor suspicious transactions detected by the hybrid AI system.
          </p>
        </div>

        <div className="anomaly-header-actions">
          <button
            className="anomaly-secondary-button"
            onClick={loadAnomalies}
            disabled={loading || running}
          >
            <FiRefreshCw />
            Refresh
          </button>

          <button
            className="anomaly-primary-button"
            onClick={handleRunDetection}
            disabled={running || loading}
          >
            <FiPlay />
            {running ? "Running Detection..." : "Run Detection"}
          </button>
        </div>
      </div>

      <div className="anomaly-run-selector">
        <label htmlFor="anomalyRunId">Reconciliation Run ID</label>

        <input
          id="anomalyRunId"
          type="number"
          min="1"
          value={runId}
          onChange={(event) => setRunId(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") loadAnomalies();
          }}
        />

        <button
          onClick={loadAnomalies}
          disabled={loading || running}
        >
          Load Run
        </button>
      </div>

      {error && (
        <div className="anomaly-error">
          <FiAlertCircle />
          {error}
        </div>
      )}

      {loading ? (
        <div className="anomaly-loading">
          <div className="spinner-border text-primary" />
          <p>Loading anomaly records...</p>
        </div>
      ) : (
        <>
          <AnomalySummary anomalies={anomalies} />

          <div className="anomaly-dashboard-grid">
            <AnomalyChart anomalies={anomalies} />

            <div className="anomaly-panel anomaly-insight-panel">
              <h3>Detection Overview</h3>

              <div className="anomaly-insight-row">
                <span>Records detected</span>
                <strong>{anomalies.length}</strong>
              </div>

              <div className="anomaly-insight-row">
                <span>Pending review</span>
                <strong>
                  {anomalies.filter((item) => !item.isReviewed).length}
                </strong>
              </div>

              <div className="anomaly-insight-row">
                <span>Reviewed</span>
                <strong>
                  {anomalies.filter((item) => item.isReviewed).length}
                </strong>
              </div>

              <div className="anomaly-insight-description">
                Anomalies are identified using rule-based detection,
                Isolation Forest and Supervised Random Forest.
              </div>
            </div>
          </div>

          <div className="anomaly-panel anomaly-records-panel">
            <div className="anomaly-filter-toolbar">
              <div className="anomaly-filter-title">
                <h3>Anomaly Records</h3>
                <span>
                  Showing {filteredAnomalies.length} of {anomalies.length}
                </span>
              </div>

              <div className="anomaly-filters">
                <div className="anomaly-search">
                  <FiSearch />
                  <input
                    type="text"
                    placeholder="Search transaction..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                <select
                  value={severity}
                  onChange={(event) => setSeverity(event.target.value)}
                  aria-label="Filter severity"
                >
                  <option value="All">All Severities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  aria-label="Filter review status"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Reviewed">Reviewed</option>
                </select>
              </div>
            </div>

            <AnomalyTable
              anomalies={filteredAnomalies}
              onViewDetails={setSelectedAnomaly}
            />
          </div>
        </>
      )}

      <AnomalyDetails
        anomaly={selectedAnomaly}
        onClose={() => setSelectedAnomaly(null)}
      />
    </div>
  );
}
