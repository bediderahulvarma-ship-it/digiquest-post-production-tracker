import { LayoutDashboard, Users, Film } from 'lucide-react';

const Layout = ({ children, currentPage, onNavigate }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'customers', label: 'Client Directory', icon: Users }
  ];

  return (
    <div className="app-container">
      {/* Ambient background glows */}
      <div className="ambient-glows">
        <div className="glow glow-1"></div>
        <div className="glow glow-2"></div>
        <div className="glow glow-3"></div>
      </div>

      {/* Sidebar Navigation */}
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <Film className="brand-icon" />
          <div className="brand-text">
            <h2 className="logo-text">DigiQuest</h2>
            <span>Studio Delivery</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <ul>
            {menuItems.map((item) => {
              const IconComponent = item.icon;
              const isActive = currentPage === item.id || (item.id === 'dashboard' && currentPage === 'project-details');
              
              return (
                <li key={item.id}>
                  <button
                    onClick={() => onNavigate(item.id)}
                    className={`nav-button ${isActive ? 'active' : ''}`}
                    title={item.label}
                  >
                    <IconComponent className="nav-icon" />
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <p>© 2026 DigiQuest Studio</p>
          <span>Post-Production v1.0</span>
        </div>
      </aside>

      {/* Main Content Pane */}
      <div className="app-main-pane">
        {/* Header */}
        <header className="app-header">
          <div className="header-title">
            <h1>Post-Production Delivery Checklist & Sign-off Tracker</h1>
          </div>
          <div className="header-user">
            <div className="user-avatar">DQ</div>
            <div className="user-info">
              <span className="user-name">Coordinator Mode</span>
              <span className="user-role">Lead Producer</span>
            </div>
          </div>
        </header>

        {/* Dynamic Page Container */}
        <main className="app-content-body">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
