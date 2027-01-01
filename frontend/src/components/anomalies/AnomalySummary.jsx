
import {
  FiAlertTriangle,
  FiShield,
  FiAlertCircle,
  FiCheckCircle,
} from "react-icons/fi";

export default function AnomalySummary({ anomalies = [] }) {
  const total = anomalies.length;

  const high = anomalies.filter(
    (item) => item.severity?.toLowerCase() === "high"
  ).length;

  const medium = anomalies.filter(
    (item) => item.severity?.toLowerCase() === "medium"
  ).length;

  const low = anomalies.filter(
    (item) => item.severity?.toLowerCase() === "low"
  ).length;

  const pending = anomalies.filter(
    (item) => !item.isReviewed
  ).length;

  const cards = [
    {
      title: "Total Anomalies",
      value: total,
      icon: <FiAlertTriangle />,
      color: "blue",
    },
    {
      title: "High Severity",
      value: high,
      icon: <FiAlertCircle />,
      color: "red",
    },
    {
      title: "Medium Severity",
      value: medium,
      icon: <FiShield />,
      color: "orange",
    },
    {
      title: "Low Severity",
      value: low,
      icon: <FiCheckCircle />,
      color: "green",
    },
  ];

  return (
    <div className="anomaly-summary-grid">
      {cards.map((card) => (
        <div
          className={`anomaly-summary-card ${card.color}`}
          key={card.title}
        >
          <div className="summary-card-top">
            <span>{card.title}</span>
            <span className="summary-icon">{card.icon}</span>
          </div>

          <h2>{card.value}</h2>
        </div>
      ))}

      <div className="anomaly-pending-note">
        <FiAlertTriangle />
        <span>
          <strong>{pending}</strong> anomalies waiting for review
        </span>
      </div>
    </div>
  );
}
