
import { Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import Dashboard from "./pages/Dashboard";
import Datasets from "./pages/Datasets";
import Reconciliation from "./pages/Reconciliation";
import ManualReview from "./pages/ManualReview";
import ReviewHistory from "./pages/ReviewHistory";
import Anomalies from "./pages/Anomalies";
import AnomalyReview from "./pages/AnomalyReview";

function PlaceholderPage({ title }) {
  return (
    <div className="page-heading">
      <div>
        <h2>{title}</h2>
        <p>
          This module will be implemented in the next development steps.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/datasets" element={<Datasets />} />
        <Route path="/reconciliation" element={<Reconciliation />} />
        <Route path="/review" element={<ManualReview />} />
        <Route path="/history" element={<ReviewHistory />} />
        <Route path="/anomalies" element={<Anomalies />} />\
        <Route path="/anomaly-review" element={<AnomalyReview />} />
        <Route
          path="/users"
          element={<PlaceholderPage title="User Management" />}
        />
      </Route>
    </Routes>
  );
}
