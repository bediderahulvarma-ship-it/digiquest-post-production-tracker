import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import ProjectCard from '../components/ProjectCard';
import NotificationsCenter from '../components/NotificationsCenter';
import ThemeSelector from '../components/ThemeSelector';
import { 
  Search, Filter, LayoutGrid, AlertCircle, RefreshCw, Film, Clock, 
  CheckCircle2, ShieldCheck, ClipboardList, LogOut
} from 'lucide-react';

const AnimatedCounter = ({ value }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const end = parseInt(value, 10);
    let intervalId;

    if (isNaN(end) || end === 0) {
      const timer = setTimeout(() => {
        if (active) setCount(0);
      }, 0);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }

    let start = 0;
    const duration = 250;
    const increment = Math.max(1, Math.ceil(end / (duration / 16)));
    
    intervalId = setInterval(() => {
      if (!active) {
        clearInterval(intervalId);
        return;
      }
      start += increment;
      if (start >= end) {
        setCount(end);
        clearInterval(intervalId);
      } else {
        setCount(start);
      }
    }, 16);

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, [value]);

  return <span>{count}</span>;
};

const ClientPortal = () => {
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState({ totalProjects: 0, readyForReview: 0, approved: 0, revisionRequests: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activityFeed, setActivityFeed] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);

  const navigate = useNavigate();
  const clientName = localStorage.getItem('clientName');
  const userName = localStorage.getItem('userName') || 'Client Coordinator';

  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    const isClientRole = ['client_coordinator', 'client_reviewer', 'client'].includes(role);
    if (!token || !isClientRole || !clientName) {
      navigate('/');
    }
  }, [clientName, navigate]);

  const fetchClientDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch only projects corresponding to this client studio
      const list = await api.getProjects(search, statusFilter, clientName);

      // Calculate client-specific stats locally for perfect accuracy
      const clientTotal = list.length;
      const clientReady = list.filter(p => p.status === 'Ready For Review').length;
      const clientApproved = list.filter(p => p.status === 'Approved').length;
      const clientRevision = list.filter(p => p.status === 'Revision Required').length;

      setProjects(list);
      setStats({
        totalProjects: clientTotal,
        readyForReview: clientReady,
        approved: clientApproved,
        revisionRequests: clientRevision
      });
    } catch (err) {
      console.error(err);
      setError('Failed to fetch deliverables data.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, clientName]);

  const fetchActivityFeed = useCallback(async () => {
    setFeedLoading(true);
    try {
      const data = await api.getActivityFeed();
      setActivityFeed(data);
    } catch (err) {
      console.error('Failed to fetch client activity feed:', err);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchClientDashboard();
      fetchActivityFeed();
    }, 200);
    return () => clearTimeout(delayDebounce);
  }, [fetchClientDashboard, fetchActivityFeed]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  return (
    <div className="app-container">
      {/* Background ambient mesh */}
      <div className="ambient-glows">
        <div className="glow glow-1"></div>
        <div className="glow glow-2"></div>
        <div className="glow glow-3"></div>
      </div>

      {/* Floating particles */}
      <div className="floating-particles">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="particle" style={{
            left: `${20 + i * 15}%`,
            animationDelay: `${i * 2}s`,
            animationDuration: '16s'
          }}></div>
        ))}
      </div>

      {/* Client Sidebar */}
      <aside className="app-sidebar premium-glass-sidebar">
        <div className="sidebar-brand">
          <Film className="brand-icon pulse-blue" />
          <div className="brand-text">
            <h2 className="logo-text">DIGIQUEST</h2>
            <span className="premium-glow-lbl">CLIENT PANEL</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <ul>
            <li>
              <button className="nav-button active">
                <ClipboardList className="nav-icon" />
                <span>My Movie Assets</span>
              </button>
            </li>
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-badge client">
            <div className="badge-avatar cyan">CL</div>
            <div className="badge-details">
              <h4 title={clientName}>{clientName && clientName.length > 18 ? `${clientName.substring(0,18)}...` : clientName}</h4>
              <span>Distributor Coordinator</span>
            </div>
          </div>
          <button className="btn-sidebar-logout" onClick={handleLogout} title="Log Out">
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Panel Content */}
      <div className="app-main-pane">
        
        {/* Header with Client Notification Drawer */}
        <header className="app-header premium-glass-header">
          <div className="header-title">
            <h1>Release Deliveries Workspace: {clientName}</h1>
          </div>
          <div className="header-actions">
            <ThemeSelector />
            <div className="header-divider"></div>
            <NotificationsCenter recipient={clientName} />
            <div className="header-divider"></div>
            <div className="header-user">
              <div className="user-avatar client">CL</div>
              <div className="user-info">
                <span className="user-name">{userName}</span>
                <span className="user-role">Client Coordinator</span>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Body */}
        <main className="app-content-body">
          <div className="dashboard-view-tab animate-fade-in">
            
            {/* Aggregated Counters */}
            <section className="stats-grid">
              <div className="stat-card total glass-glow-card">
                <div className="stat-indicator"></div>
                <div className="stat-info">
                  <span className="stat-label">Assigned Projects</span>
                  <span className="stat-value"><AnimatedCounter value={stats.totalProjects} /></span>
                </div>
                <div className="stat-icon-wrapper blue">
                  <Film />
                </div>
                <div className="stat-glow"></div>
              </div>

              <div className="stat-card readyforreview glass-glow-card">
                <div className="stat-indicator"></div>
                <div className="stat-info">
                  <span className="stat-label">Ready For Review</span>
                  <span className="stat-value"><AnimatedCounter value={stats.readyForReview} /></span>
                </div>
                <div className="stat-icon-wrapper purple">
                  <CheckCircle2 />
                </div>
                <div className="stat-glow"></div>
              </div>

              <div className="stat-card approved glass-glow-card">
                <div className="stat-indicator"></div>
                <div className="stat-info">
                  <span className="stat-label">Released & Approved</span>
                  <span className="stat-value"><AnimatedCounter value={stats.approved} /></span>
                </div>
                <div className="stat-icon-wrapper green">
                  <ShieldCheck />
                </div>
                <div className="stat-glow"></div>
              </div>

              <div className="stat-card revision glass-glow-card">
                <div className="stat-indicator"></div>
                <div className="stat-info">
                  <span className="stat-label">Revision Requests</span>
                  <span className="stat-value"><AnimatedCounter value={stats.revisionRequests} /></span>
                </div>
                <div className="stat-icon-wrapper red">
                  <AlertCircle />
                </div>
                <div className="stat-glow"></div>
              </div>
            </section>

            {/* Controls Filter Bar */}
            <section className="controls-bar premium-glass-card">
              <div className="search-input-wrapper">
                <Search className="search-icon" />
                <input
                  type="text"
                  placeholder="Search your deliverables..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="filter-actions">
                <div className="filter-select-wrapper">
                  <Filter className="filter-icon" />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Ready For Review">Ready For Review</option>
                    <option value="Approved">Approved</option>
                    <option value="Revision Required">Revision Required</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Error banner */}
            {error && (
              <div className="alert-message error glass-glow-card">
                <AlertCircle className="alert-icon" />
                <div className="alert-text">
                  <p>{error}</p>
                  <button onClick={fetchClientDashboard} className="btn-outline">
                    <RefreshCw size={13} style={{ marginRight: '6px' }} /> Retry Connection
                  </button>
                </div>
              </div>
            )}

            {/* Deliverables List Grid */}
            <section className="projects-list-section">
              <div className="section-header">
                <LayoutGrid className="section-icon" />
                <h2>My Active Film Prints & Teasers</h2>
              </div>

              {loading && projects.length === 0 ? (
                <div className="projects-grid">
                  <div className="skeleton-card shimmer-card"></div>
                  <div className="skeleton-card shimmer-card"></div>
                </div>
              ) : projects.length === 0 ? (
                <div className="empty-state premium-glass-card">
                  <h3>No deliverables found</h3>
                  <p>There are no active deliverables currently registered for your studio coordinator profile.</p>
                </div>
              ) : (
                <div className="projects-grid">
                  {projects.map((project, index) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onClick={(id) => navigate(`/client/projects/${id}`)}
                      style={{ animationDelay: `${index * 40}ms` }}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity Section */}
            <section className="recent-activity-section" style={{ marginTop: '32px' }}>
              <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock className="section-icon" />
                  <h2>Recent Workspace Activity</h2>
                </div>
                <button 
                  onClick={fetchActivityFeed} 
                  className="btn-outline" 
                  style={{ fontSize: '11.5px', padding: '4px 10px' }}
                  disabled={feedLoading}
                >
                  {feedLoading ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>

              <div className="card premium-glass-card" style={{ marginTop: '14px', padding: '16px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {feedLoading && activityFeed.length === 0 ? (
                    <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      <RefreshCw className="loading-spinner" />
                      <p style={{ marginTop: '6px', fontSize: '12.5px' }}>Loading activities...</p>
                    </div>
                  ) : activityFeed.length === 0 ? (
                    <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-secondary)', fontStyle: 'italic', fontSize: '12.5px' }}>
                      No recent activities recorded for this studio workspace.
                    </div>
                  ) : (
                    activityFeed.slice(0, 10).map((item) => {
                      const getTypeLabel = (type) => {
                        switch (type) {
                          case 'audit': return 'Production Update';
                          case 'comment': return 'Message';
                          case 'deliverable': return 'Deliverable Upload';
                          default: return 'System';
                        }
                      };
                      return (
                        <div key={`${item.type}-${item.itemId}`} style={{
                          background: 'rgba(5, 7, 15, 0.35)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          padding: '10px 14px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px'
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{
                                fontSize: '8.5px',
                                fontWeight: '800',
                                padding: '1.5px 5px',
                                borderRadius: '3px',
                                background: item.type === 'deliverable' ? 'rgba(16, 245, 160, 0.1)' : 'rgba(0, 212, 255, 0.1)',
                                color: item.type === 'deliverable' ? '#10F5A0' : '#00D4FF',
                                textTransform: 'uppercase'
                              }}>
                                {getTypeLabel(item.type)}
                              </span>
                              <strong style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>{item.projectName}</strong>
                            </div>
                            <span style={{ fontSize: '12.5px', color: '#F8FAFC' }}>{item.message}</span>
                            {item.extraDetail && <small style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>{item.extraDetail}</small>}
                          </div>
                          <span style={{ fontSize: '11px', color: 'var(--text-secondary)', opacity: 0.6, whiteSpace: 'nowrap' }}>
                            {new Date(item.timestamp).toLocaleString('en-IN', {
                              day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                            })}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

          </div>
        </main>
      </div>
    </div>
  );
};

export default ClientPortal;
