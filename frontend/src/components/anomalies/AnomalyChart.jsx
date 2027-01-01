
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

export default function AnomalyChart({ anomalies = [] }) {
  const data = [
    {
      name: "High",
      value: anomalies.filter(
        (item) => item.severity?.toLowerCase() === "high"
      ).length,
      color: "#dc3545",
    },
    {
      name: "Medium",
      value: anomalies.filter(
        (item) => item.severity?.toLowerCase() === "medium"
      ).length,
      color: "#f0ad4e",
    },
    {
      name: "Low",
      value: anomalies.filter(
        (item) => item.severity?.toLowerCase() === "low"
      ).length,
      color: "#198754",
    },
  ];

  return (
    <div className="anomaly-panel">
      <div className="anomaly-panel-heading">
        <h3>Severity Distribution</h3>
        <span>Detected anomalies</span>
      </div>

      {anomalies.length === 0 ? (
        <div className="anomaly-empty-chart">
          No anomaly data available.
        </div>
      ) : (
        <div className="anomaly-chart-container">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={95}
                innerRadius={55}
                paddingAngle={3}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={entry.color}
                  />
                ))}
              </Pie>

              <Tooltip />
              <Legend verticalAlign="bottom" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
