
import {
  FiDatabase,
  FiGitMerge,
  FiCheckCircle,
  FiAlertTriangle
} from 'react-icons/fi';

const stats = [
  {
    title: 'Total Datasets',
    value: '--',
    description: 'Uploaded datasets',
    icon: FiDatabase,
    color: 'blue'
  },
  {
    title: 'Reconciliation Runs',
    value: '--',
    description: 'Total processing runs',
    icon: FiGitMerge,
    color: 'purple'
  },
  {
    title: 'Pending Reviews',
    value: '--',
    description: 'Require manual review',
    icon: FiCheckCircle,
    color: 'orange'
  },
  {
    title: 'Anomalies Detected',
    value: '--',
    description: 'Detected transactions',
    icon: FiAlertTriangle,
    color: 'red'
  }
];

export default function Dashboard() {
  return (
    <div>
      <div className="page-heading">
        <div>
          <h2>Dashboard</h2>
          <p>Overview of your transaction reconciliation activities.</p>
        </div>

        <span className="dashboard-date">
          Transaction Reconciliation System
        </span>
      </div>

      <div className="row g-4 mb-4">
        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div className="col-12 col-sm-6 col-xl-3" key={item.title}>
              <div className="stat-card">
                <div className="stat-card-top">
                  <div>
                    <p>{item.title}</p>
                    <h3>{item.value}</h3>
                  </div>

                  <div className={`stat-icon ${item.color}`}>
                    <Icon size={23} />
                  </div>
                </div>

                <small>{item.description}</small>
              </div>
            </div>
          );
        })}
      </div>

      <div className="row g-4">
        <div className="col-12 col-xl-8">
          <div className="content-card">
            <div className="card-heading">
              <div>
                <h5>Reconciliation Overview</h5>
                <p>Processing activity will appear here.</p>
              </div>
            </div>

            <div className="empty-state">
              <FiGitMerge size={35} />
              <h6>No reconciliation activity loaded</h6>
              <p>
                Start a reconciliation run to begin processing transactions.
              </p>
            </div>
          </div>
        </div>

        <div className="col-12 col-xl-4">
          <div className="content-card">
            <h5>System Information</h5>

            <div className="system-info-row">
              <span>Frontend</span>
              <span className="status-label">Running</span>
            </div>

            <div className="system-info-row">
              <span>Backend API</span>
              <span className="status-label">Configured</span>
            </div>

            <div className="system-info-row">
              <span>AI Service</span>
              <span className="status-label">Configured</span>
            </div>

            <p className="system-note">
              Service connectivity will be checked through the backend API.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
