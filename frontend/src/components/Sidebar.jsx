
import { NavLink } from "react-router-dom";
import { FiClipboard } from "react-icons/fi";

import {
  FiGrid,
  FiDatabase,
  FiGitMerge,
  FiCheckSquare,
  FiClock,
  FiAlertTriangle,
  FiUsers,
  FiLayers,
  FiX
} from "react-icons/fi";


const menuItems = [
  { title: "Dashboard", path: "/", icon: FiGrid },
  { title: "Datasets", path: "/datasets", icon: FiDatabase },
  { title: "Reconciliation", path: "/reconciliation", icon: FiGitMerge },
  { title: "Manual Review", path: "/review", icon: FiCheckSquare },
  { title: "Review History", path: "/history", icon: FiClock },
  { title: "Anomaly Detection", path: "/anomalies", icon: FiAlertTriangle },
  { title: "Anomaly Review", path: "/anomaly-review", icon: FiClipboard },
  { title: "User Management", path: "/users", icon: FiUsers }
];


export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          className="sidebar-overlay d-lg-none"
          onClick={onClose}
        />
      )}

      <aside className={`app-sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <FiLayers />
          </div>

          <div>
            <h5>ReconPro</h5>
            <small>Transaction Platform</small>
          </div>

          <button
            type="button"
            className="sidebar-close d-lg-none"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            <FiX />
          </button>
        </div>

        <div className="sidebar-section-title">
          MAIN MENU
        </div>

        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                onClick={onClose}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={19} />
                <span>{item.title}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="system-status-dot" />

          <div>
            <strong>System Workspace</strong>
            <small>Transaction Reconciliation</small>
          </div>
        </div>
      </aside>
    </>
  );
}
