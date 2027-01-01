
import { FiMenu, FiBell, FiSearch, FiUser } from 'react-icons/fi';

export default function Topbar({ onMenuClick }) {
  return (
    <header className="topbar">
      <div className="d-flex align-items-center gap-3">
        <button className="menu-button" onClick={onMenuClick}>
          <FiMenu size={22} />
        </button>

        <div className="topbar-search">
          <FiSearch />
          <input type="text" placeholder="Search..." />
        </div>
      </div>

      <div className="topbar-actions">
        <button className="topbar-icon" title="Notifications">
          <FiBell size={19} />
        </button>

        <div className="user-profile">
          <div className="user-avatar">
            <FiUser />
          </div>
          <div className="user-info">
            <strong>Administrator</strong>
            <small>System Admin</small>
          </div>
        </div>
      </div>
    </header>
  );
}
