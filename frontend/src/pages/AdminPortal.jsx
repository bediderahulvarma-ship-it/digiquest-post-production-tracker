import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import ProjectCard from '../components/ProjectCard';
import NotificationsCenter from '../components/NotificationsCenter';
import ThemeSelector from '../components/ThemeSelector';
import { StatusDistributionChart, MonthlyTrendsChart } from '../components/ReportChart';
import { 
  Search, Plus, Filter, LayoutGrid, BarChart3, AlertCircle, RefreshCw, X, 
  Film, Clock, CheckCircle2, ShieldCheck, Users, ClipboardList, LogOut, 
  FileDown, FileSpreadsheet, Activity, Settings, UserCheck
} from 'lucide-react';
import UserManagement from './UserManagement';
import WorkflowConfig from './WorkflowConfig';
import RegistrationRequests from './RegistrationRequests';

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
    const duration = 300; // ms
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

const SkeletonCard = () => (
  <div className="project-card skeleton-card shimmer-card">
    <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
      <div className="skeleton-item shimmer" style={{ width: '65px', height: '18px', borderRadius: '10px' }}></div>
      <div className="skeleton-item shimmer" style={{ width: '70px', height: '14px' }}></div>
    </div>
    <div className="card-body" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px' }}>
        <div className="skeleton-item shimmer" style={{ width: '60%', height: '18px' }}></div>
        <div className="skeleton-item shimmer" style={{ width: '30px', height: '30px', borderRadius: '50%' }}></div>
      </div>
      <div className="skeleton-item shimmer" style={{ width: '45%', height: '14px', marginBottom: '16px' }}></div>
      <div className="skeleton-item shimmer" style={{ width: '100%', height: '36px', marginBottom: '16px', borderRadius: '6px' }}></div>
      <div style={{ display: 'flex', gap: '6px', marginBottom: '16px', marginTop: 'auto' }}>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="skeleton-item shimmer" style={{ width: '28px', height: '14px', borderRadius: '4px' }}></div>
        ))}
      </div>
    </div>
    <div className="card-footer" style={{ borderTop: '1px dashed rgba(255,255,255,0.06)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div className="skeleton-item shimmer" style={{ width: '80px', height: '14px' }}></div>
      <div className="skeleton-item shimmer" style={{ width: '14px', height: '14px', borderRadius: '50%' }}></div>
    </div>
  </div>
);

const AdminPortal = () => {
  const navigate = useNavigate();
  const [userRole, setUserRole] = useState(localStorage.getItem('role') || 'admin');
  const [adminsList, setAdminsList] = useState([]);
  const [teamList, setTeamList] = useState([]);

  // Enforce route protection
  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (!token || !['super_admin', 'admin', 'team_member'].includes(role)) {
      navigate('/');
    }
  }, [navigate]);

  const [activeTab, setActiveTab] = useState('pipeline'); // pipeline, client-directory, audit-logs, activity-feed, analytics-hub, user-management, workflow-settings, registration-requests
  const [activityFeed, setActivityFeed] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState({ 
    totalProjects: 0, 
    pendingProjects: 0, 
    inProgressProjects: 0, 
    readyForReviewProjects: 0, 
    approvedProjects: 0, 
    revisionRequiredProjects: 0 
  });
  const [analytics, setAnalytics] = useState({
    statusDistribution: { Pending: 0, 'In Progress': 0, 'Ready For Review': 0, Approved: 0, 'Revision Required': 0 },
    monthlyTrends: [],
    checklistCompletionRates: { colourGrading: 0, audioMix: 0, subtitle: 0, formatConversion: 0 }
  });
  
  // Filtering & Search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Client Directory State
  const [clients, setClients] = useState([]);
  const [clientSearch, setClientSearch] = useState('');
  const [newClient, setNewClient] = useState({ clientName: '', email: '', phone: '' });
  const [clientUsername, setClientUsername] = useState('');
  const [clientPassword, setClientPassword] = useState('');
  const [generatedCredentials, setGeneratedCredentials] = useState(null);
  const [clientErr, setClientErr] = useState('');
  const [clientOk, setClientOk] = useState('');
  const [clientSubmitting, setClientSubmitting] = useState(false);

  // Global Audit Logs State
  const [globalLogs, setGlobalLogs] = useState([]);
  const [logSearch, setLogSearch] = useState('');

  // Project Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProject, setNewProject] = useState({ 
    projectName: '', 
    clientName: '', 
    notes: '', 
    deadline: '',
    priority: 'Medium',
    coordinatorId: '',
    assignedTeam: [],
    estimatedDelivery: ''
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // --- Fetch Clients List ---
  const loadClients = useCallback(async () => {
    try {
      const data = await api.getCustomers();
      setClients(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  // Load admins and team specialty lists
  const loadUsersList = useCallback(async () => {
    try {
      const allUsers = await api.getUsers();
      setAdminsList(allUsers.filter(u => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN'));
      setTeamList(allUsers.filter(u => u.role === 'TEAM_MEMBER'));
    } catch (err) {
      console.error('Failed to load users list:', err);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    if (token && ['super_admin', 'admin'].includes(role)) {
      loadUsersList();
      loadClients();
    }
  }, [loadUsersList, loadClients]);

  const userName = localStorage.getItem('userName') || 'Lead Producer';

  // --- Fetch Pipeline Data ---
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projectsList, summaryStats, reportSummary] = await Promise.all([
        api.getProjects(search, statusFilter),
        api.getDashboardSummary(),
        api.getReportSummary()
      ]);
      setProjects(projectsList);
      setStats(summaryStats);
      setAnalytics(reportSummary);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch dashboard data. Please verify backend server connectivity.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchDashboardData();
    }, 250);
    return () => clearTimeout(delayDebounceFn);
  }, [fetchDashboardData]);

  // --- Fetch Global Audit History ---
  const loadGlobalLogs = useCallback(async () => {
    try {
      // Fetch all projects first and accumulate logs
      const list = await api.getProjects();
      const logsAccumulator = [];
      for (const p of list) {
        const details = await api.getProjectById(p.id);
        if (details.auditLogs) {
          details.auditLogs.forEach(l => {
            logsAccumulator.push({
              ...l,
              projectName: p.projectName,
              clientName: p.clientName
            });
          });
        }
      }
      // Sort logs by timestamp descending
      logsAccumulator.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setGlobalLogs(logsAccumulator);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadActivityFeed = useCallback(async () => {
    setFeedLoading(true);
    try {
      const data = await api.getActivityFeed();
      setActivityFeed(data);
    } catch (err) {
      console.error('Failed to load activity feed:', err);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'client-directory') {
        loadClients();
      } else if (activeTab === 'audit-logs') {
        loadGlobalLogs();
      } else if (activeTab === 'activity-feed') {
        loadActivityFeed();
      } else if (activeTab === 'analytics-hub') {
        fetchDashboardData();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [activeTab, loadClients, loadGlobalLogs, loadActivityFeed, fetchDashboardData]);

  // --- Client Form Handler ---
  const handleAddClient = async (e) => {
    e.preventDefault();
    setClientErr('');
    setClientOk('');
    setGeneratedCredentials(null);

    if (!newClient.clientName.trim()) {
      setClientErr('Client Studio Name is required.');
      return;
    }
    if (!clientUsername.trim() || !clientPassword.trim()) {
      setClientErr('Login Username and Password are required.');
      return;
    }

    setClientSubmitting(true);
    try {
      await api.createClientUser(
        clientUsername.trim(),
        clientPassword.trim(),
        newClient.clientName.trim()
      );

      // Save generated credentials to display on screen for copying
      setGeneratedCredentials({
        username: clientUsername.trim(),
        password: clientPassword.trim(),
        clientName: newClient.clientName.trim()
      });

      setNewClient({ clientName: '', email: '', phone: '' });
      setClientUsername('');
      setClientPassword('');
      setClientOk('Client account and login credentials generated successfully!');
      loadClients();
    } catch (err) {
      setClientErr(err.message || 'Failed to register client.');
    } finally {
      setClientSubmitting(false);
    }
  };

  // --- Project Form Handler ---
  const handleCreateProject = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!newProject.projectName.trim()) {
      setFormError('Project Title is required.');
      return;
    }
    if (!newProject.clientName.trim()) {
      setFormError('Client Name is required.');
      return;
    }
    setSubmitting(true);
    try {
      await api.createProject(
        newProject.projectName.trim(),
        newProject.clientName.trim(),
        newProject.notes.trim(),
        newProject.deadline,
        newProject.priority,
        newProject.coordinatorId ? parseInt(newProject.coordinatorId, 10) : null,
        JSON.stringify(newProject.assignedTeam),
        newProject.estimatedDelivery
      );
      setIsModalOpen(false);
      setNewProject({ 
        projectName: '', 
        clientName: '', 
        notes: '', 
        deadline: '',
        priority: 'Medium',
        coordinatorId: '',
        assignedTeam: [],
        estimatedDelivery: ''
      });
      fetchDashboardData();
    } catch (err) {
      setFormError(err.message || 'Failed to create project.');
    } finally {
      setSubmitting(false);
    }
  };

  // --- EXPORT TO EXCEL (CSV) ---
  const handleExportExcel = () => {
    // Generate CSV contents
    const headers = ['Project ID', 'Project Name', 'Client Name', 'Status', 'Colour Grading', 'Audio Mix', 'Subtitles', 'Format Conversion', 'Client Signoff', 'Deadline', 'Created Date'];
    const rows = projects.map(p => [
      p.id,
      `"${p.projectName.replace(/"/g, '""')}"`,
      `"${p.clientName.replace(/"/g, '""')}"`,
      p.status,
      p.colourGrading ? 'Completed' : 'Pending',
      p.audioMix ? 'Completed' : 'Pending',
      p.subtitle ? 'Completed' : 'Pending',
      p.formatConversion ? 'Completed' : 'Pending',
      p.clientSignoff ? 'Approved' : 'Pending',
      p.deadline || 'N/A',
      p.createdAt
    ]);

    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `DigiQuest_Delivery_Pipeline_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- EXPORT TO PDF (WINDOW PRINT MODE) ---
  const handleExportPDF = () => {
    window.print();
  };

  // --- SLA & Rating Helpers ---
  const getOverdueProjectsCount = () => {
    const today = new Date();
    today.setHours(0,0,0,0);
    return projects.filter(p => {
      if (p.status === 'Approved' || !p.deadline) return false;
      const d = new Date(p.deadline);
      d.setHours(0,0,0,0);
      return d < today;
    }).length;
  };

  const getAverageRating = () => {
    const approvedWithRating = projects.filter(p => p.status === 'Approved' && p.approvalRating > 0);
    if (approvedWithRating.length === 0) return 0;
    const sum = approvedWithRating.reduce((acc, curr) => acc + curr.approvalRating, 0);
    return (sum / approvedWithRating.length).toFixed(1);
  };

  const getFeedbackList = () => {
    return projects.filter(p => p.status === 'Approved' && p.approvalFeedback);
  };

  // --- Logout ---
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

      {/* Dynamic particles */}
      <div className="floating-particles">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="particle" style={{
            left: `${10 + i * 12}%`,
            animationDelay: `${i * 1.5}s`,
            animationDuration: '14s'
          }}></div>
        ))}
      </div>

      {/* Premium Sidebar Navigation */}
      <aside className="app-sidebar premium-glass-sidebar">
        <div className="sidebar-brand">
          <Film className="brand-icon pulse-blue" />
          <div className="brand-text">
            <h2 className="logo-text">DIGIQUEST</h2>
            <span className="premium-glow-lbl">STUDIO CONSOLE</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <ul>
            <li>
              <button 
                onClick={() => setActiveTab('pipeline')}
                className={`nav-button ${activeTab === 'pipeline' ? 'active' : ''}`}
              >
                <ClipboardList className="nav-icon" />
                <span>Delivery Pipeline</span>
              </button>
            </li>
            
            {(userRole === 'super_admin' || userRole === 'admin') && (
              <>
                <li>
                  <button 
                    onClick={() => setActiveTab('client-directory')}
                    className={`nav-button ${activeTab === 'client-directory' ? 'active' : ''}`}
                  >
                    <Users className="nav-icon" />
                    <span>Client Directory</span>
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => setActiveTab('user-management')}
                    className={`nav-button ${activeTab === 'user-management' ? 'active' : ''}`}
                  >
                    <Users className="nav-icon" style={{ color: 'var(--primary)' }} />
                    <span>User Management</span>
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => setActiveTab('workflow-settings')}
                    className={`nav-button ${activeTab === 'workflow-settings' ? 'active' : ''}`}
                  >
                    <Settings className="nav-icon" />
                    <span>Workflow Settings</span>
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => setActiveTab('registration-requests')}
                    className={`nav-button ${activeTab === 'registration-requests' ? 'active' : ''}`}
                  >
                    <UserCheck className="nav-icon" />
                    <span>Registration Requests</span>
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => setActiveTab('audit-logs')}
                    className={`nav-button ${activeTab === 'audit-logs' ? 'active' : ''}`}
                  >
                    <Clock className="nav-icon" />
                    <span>Global Audit Logs</span>
                  </button>
                </li>
              </>
            )}

            <li>
              <button 
                onClick={() => setActiveTab('activity-feed')}
                className={`nav-button ${activeTab === 'activity-feed' ? 'active' : ''}`}
              >
                <Activity className="nav-icon" />
                <span>Activity Feed</span>
              </button>
            </li>

            {(userRole === 'super_admin' || userRole === 'admin') && (
              <li>
                <button 
                  onClick={() => setActiveTab('analytics-hub')}
                  className={`nav-button ${activeTab === 'analytics-hub' ? 'active' : ''}`}
                >
                  <BarChart3 className="nav-icon" />
                  <span>Analytics & Exports</span>
                </button>
              </li>
            )}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-badge">
            <div className="badge-avatar">DQ</div>
            <div className="badge-details">
              <h4>{userName}</h4>
              <span>Lead Admin</span>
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
        
        {/* Sticky Header with Notification Drawer */}
        <header className="app-header premium-glass-header">
          <div className="header-title">
            <h1>DigiQuest Internal Team Workspace</h1>
          </div>
          <div className="header-actions">
            <ThemeSelector />
            <div className="header-divider"></div>
            <NotificationsCenter recipient="admin" />
            <div className="header-divider"></div>
            <div className="header-user">
              <div className="user-avatar admin">AD</div>
              <div className="user-info">
                <span className="user-name">DigiQuest Admin</span>
                <span className="user-role">Coordinator View</span>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Body Container */}
        <main className="app-content-body print-area">
          
          {/* ================= VIEW 1: PIPELINE DASHBOARD ================= */}
          {activeTab === 'pipeline' && (
            <div className="dashboard-view-tab animate-fade-in">
              {getOverdueProjectsCount() > 0 && (
                <div className="alert-message error animate-slide-up" style={{ marginBottom: '20px', background: 'rgba(244, 63, 94, 0.12)', borderColor: 'rgba(244, 63, 94, 0.4)', padding: '12px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <AlertCircle className="alert-icon" style={{ color: '#FB7185' }} />
                  <div className="alert-text" style={{ color: '#FDA4AF', fontSize: '13.5px', fontWeight: '600' }}>
                    SLA OVERDUE WARNING: You have {getOverdueProjectsCount()} project(s) that are past their delivery deadline! Please inspect them immediately.
                  </div>
                </div>
              )}
              {/* Aggregated Counters */}
              <section className="stats-grid">
                <div className="stat-card total glass-glow-card">
                  <div className="stat-indicator"></div>
                  <div className="stat-info">
                    <span className="stat-label">Total Projects</span>
                    <span className="stat-value"><AnimatedCounter value={stats.totalProjects} /></span>
                  </div>
                  <div className="stat-icon-wrapper blue">
                    <Film />
                  </div>
                  <div className="stat-glow"></div>
                </div>

                <div className="stat-card pending glass-glow-card">
                  <div className="stat-indicator"></div>
                  <div className="stat-info">
                    <span className="stat-label">Pending</span>
                    <span className="stat-value"><AnimatedCounter value={stats.pendingProjects} /></span>
                  </div>
                  <div className="stat-icon-wrapper orange">
                    <Clock />
                  </div>
                  <div className="stat-glow"></div>
                </div>

                <div className="stat-card inprogress glass-glow-card">
                  <div className="stat-indicator"></div>
                  <div className="stat-info">
                    <span className="stat-label">In Progress</span>
                    <span className="stat-value"><AnimatedCounter value={stats.inProgressProjects} /></span>
                  </div>
                  <div className="stat-icon-wrapper yellow">
                    <RefreshCw className="pulse-blue" />
                  </div>
                  <div className="stat-glow"></div>
                </div>

                <div className="stat-card readyforreview glass-glow-card">
                  <div className="stat-indicator"></div>
                  <div className="stat-info">
                    <span className="stat-label">Ready For Review</span>
                    <span className="stat-value"><AnimatedCounter value={stats.readyForReviewProjects} /></span>
                  </div>
                  <div className="stat-icon-wrapper purple">
                    <CheckCircle2 />
                  </div>
                  <div className="stat-glow"></div>
                </div>

                <div className="stat-card approved glass-glow-card">
                  <div className="stat-indicator"></div>
                  <div className="stat-info">
                    <span className="stat-label">Approved</span>
                    <span className="stat-value"><AnimatedCounter value={stats.approvedProjects} /></span>
                  </div>
                  <div className="stat-icon-wrapper green">
                    <ShieldCheck />
                  </div>
                  <div className="stat-glow"></div>
                </div>

                <div className="stat-card revision glass-glow-card">
                  <div className="stat-indicator"></div>
                  <div className="stat-info">
                    <span className="stat-label">Revision Required</span>
                    <span className="stat-value"><AnimatedCounter value={stats.revisionRequiredProjects} /></span>
                  </div>
                  <div className="stat-icon-wrapper red">
                    <AlertCircle />
                  </div>
                  <div className="stat-glow"></div>
                </div>
              </section>

              {/* Controls bar */}
              <section className="controls-bar premium-glass-card">
                <div className="search-input-wrapper">
                  <Search className="search-icon" />
                  <input
                    type="text"
                    placeholder="Search pipeline project title or client..."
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

                  <button className="btn-primary-glow" onClick={() => setIsModalOpen(true)}>
                    <Plus className="btn-icon" />
                    <span>Create Project</span>
                  </button>
                </div>
              </section>

              {/* Error Banner */}
              {error && (
                <div className="alert-message error glass-glow-card">
                  <AlertCircle className="alert-icon" />
                  <div className="alert-text">
                    <p>{error}</p>
                    <button onClick={fetchDashboardData} className="btn-outline">
                      <RefreshCw size={13} style={{ marginRight: '6px' }} /> Retry Connection
                    </button>
                  </div>
                </div>
              )}

              {/* Pipeline Grid List */}
              <section className="projects-list-section">
                <div className="section-header">
                  <LayoutGrid className="section-icon" />
                  <h2>Active Post-Production Deliverables</h2>
                </div>

                {loading && projects.length === 0 ? (
                  <div className="projects-grid">
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                  </div>
                ) : projects.length === 0 ? (
                  <div className="empty-state premium-glass-card">
                    <h3>No deliverables matches search</h3>
                    <p>Try searching using other keywords, clearing active filters, or creating a new post-production project track.</p>
                  </div>
                ) : (
                  <div className="projects-grid">
                    {projects.map((project, index) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        onClick={(id) => navigate(`/admin/projects/${id}`)}
                        style={{ animationDelay: `${index * 40}ms` }}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ================= VIEW 2: CLIENT DIRECTORY ================= */}
          {activeTab === 'client-directory' && (
            <div className="customers-page animate-fade-in">
              <div className="customers-layout-grid">
                
                {/* Left Panel: Table list */}
                <div className="customers-main-panel">
                  <div className="card list-card premium-glass-card">
                    <div className="card-header-with-icon">
                      <Users className="header-icon" />
                      <h2>Client Studio Directory</h2>
                    </div>

                    <div className="form-group" style={{ marginBottom: '16px' }}>
                      <div className="search-input-wrapper" style={{ maxWidth: '300px' }}>
                        <Search className="search-icon" />
                        <input
                          type="text"
                          placeholder="Search client directories..."
                          value={clientSearch}
                          onChange={(e) => setClientSearch(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="table-responsive">
                      <table className="customers-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Studio Distributor</th>
                            <th>Email Contact</th>
                            <th>Contact Phone</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clients
                            .filter(c => c.clientName.toLowerCase().includes(clientSearch.toLowerCase()))
                            .map((c, index) => (
                              <tr key={c.id}>
                                <td>{index + 1}</td>
                                <td className="client-name-cell">{c.clientName}</td>
                                <td>{c.email || <span className="no-contact">N/A</span>}</td>
                                <td>{c.phone || <span className="no-contact">N/A</span>}</td>
                              </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Right Panel: Form add client */}
                <div className="customers-side-panel">
                  <div className="card form-card premium-glass-card">
                    <div className="card-header-with-icon">
                      <Plus className="header-icon" />
                      <h2>Register Client</h2>
                    </div>

                    <form onSubmit={handleAddClient} className="customer-form">
                      {clientErr && (
                        <div className="form-error-banner">
                          <AlertCircle size={14} />
                          <span>{clientErr}</span>
                        </div>
                      )}
                      {clientOk && (
                        <div className="form-success-banner">
                          <span>{clientOk}</span>
                        </div>
                      )}

                      {generatedCredentials && (
                        <div className="form-success-banner" style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: '6px', color: '#86EFAC', padding: '14px', marginBottom: '18px' }}>
                          <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', fontWeight: '700' }}>Account Generated!</h4>
                          <p style={{ margin: '0 0 4px 0', fontSize: '12.5px' }}><strong>Studio:</strong> {generatedCredentials.clientName}</p>
                          <p style={{ margin: '0 0 4px 0', fontSize: '12.5px' }}><strong>Username:</strong> {generatedCredentials.username}</p>
                          <p style={{ margin: '0 0 8px 0', fontSize: '12.5px' }}><strong>Password:</strong> {generatedCredentials.password}</p>
                          <small style={{ color: 'rgba(255,255,255,0.7)', fontSize: '11px' }}>Share these credentials with the client coordinator.</small>
                        </div>
                      )}

                      <div className="form-group">
                        <label>Client Studio Name *</label>
                        <input
                          type="text"
                          placeholder="e.g. Disney Pictures"
                          value={newClient.clientName}
                          onChange={(e) => setNewClient({ ...newClient, clientName: e.target.value })}
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>Client Email Address</label>
                        <input
                          type="email"
                          placeholder="e.g. coordinator@disney.com"
                          value={newClient.email}
                          onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                        />
                      </div>

                      <div className="form-group">
                        <label>Contact Phone</label>
                        <input
                          type="text"
                          placeholder="e.g. +1-555-0100"
                          value={newClient.phone}
                          onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })}
                        />
                      </div>

                      <div className="form-group" style={{ marginTop: '12px', borderTop: '1px dashed rgba(255,255,255,0.1)', paddingTop: '12px' }}>
                        <label>Login Username *</label>
                        <input
                          type="text"
                          placeholder="Create username"
                          value={clientUsername}
                          onChange={(e) => setClientUsername(e.target.value)}
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>Login Password *</label>
                        <input
                          type="password"
                          placeholder="Create password"
                          value={clientPassword}
                          onChange={(e) => setClientPassword(e.target.value)}
                          required
                        />
                      </div>

                      <button type="submit" className="btn-primary-block" disabled={clientSubmitting}>
                        <span>{clientSubmitting ? 'Generating Account...' : 'Generate Client Credentials'}</span>
                      </button>
                    </form>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ================= VIEW 3: GLOBAL AUDIT LOGS ================= */}
          {activeTab === 'audit-logs' && (
            <div className="audit-logs-tab animate-fade-in">
              <div className="card premium-glass-card">
                <div className="card-header-with-icon" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <ClipboardList className="header-icon" />
                    <h2>Global Operations Audit Trail</h2>
                  </div>
                  <div className="search-input-wrapper" style={{ maxWidth: '300px' }}>
                    <Search className="search-icon" />
                    <input
                      type="text"
                      placeholder="Search logs by action or title..."
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="table-responsive" style={{ marginTop: '14px' }}>
                  <table className="customers-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Project</th>
                        <th>Client Distributor</th>
                        <th>Recorded Action Log</th>
                      </tr>
                    </thead>
                    <tbody>
                      {globalLogs
                        .filter(l => 
                          l.action.toLowerCase().includes(logSearch.toLowerCase()) ||
                          l.projectName.toLowerCase().includes(logSearch.toLowerCase())
                        )
                        .slice(0, 50) // Show top 50 logs for performance
                        .map((l) => (
                          <tr key={l.id}>
                            <td className="no-contact" style={{ width: '160px' }}>
                              {new Date(l.timestamp).toLocaleString('en-IN', {
                                day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                              })}
                            </td>
                            <td style={{ fontWeight: '600' }}>{l.projectName}</td>
                            <td style={{ opacity: 0.85 }}>{l.clientName}</td>
                            <td className="client-name-cell" style={{ color: l.action.includes('Reverted') ? '#F43F5E' : '#F8FAFC' }}>
                              {l.action}
                            </td>
                          </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= VIEW 4: ANALYTICS & EXPORTS HUB ================= */}
          {activeTab === 'analytics-hub' && (
            <div className="analytics-hub-tab animate-fade-in">
              <div className="analytics-exports-header premium-glass-card">
                <div>
                  <h2>Delivery Reports & Analytics Hub</h2>
                  <p>Generate high-compliance status distribution files, monthly performance metrics, and pipeline spreadsheets.</p>
                </div>
                
                <div className="export-action-btns" style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn-outline" onClick={handleExportExcel}>
                    <FileSpreadsheet className="btn-icon" />
                    <span>Export Excel (CSV)</span>
                  </button>
                  <button className="btn-primary-glow" onClick={handleExportPDF}>
                    <FileDown className="btn-icon" />
                    <span>Export PDF (Print)</span>
                  </button>
                </div>
              </div>

              {/* Analytics Charts Panel */}
              <div className="analytics-grid" style={{ marginTop: '24px' }}>
                <div className="analytics-card premium-glass-card">
                  <h3>Pipeline Status Distribution</h3>
                  <div className="chart-canvas-container" style={{ position: 'relative', height: '240px' }}>
                    <StatusDistributionChart statusData={analytics.statusDistribution} />
                  </div>
                </div>

                <div className="analytics-card premium-glass-card">
                  <h3>Monthly Delivery Trends</h3>
                  <div className="chart-canvas-container" style={{ position: 'relative', height: '240px' }}>
                    <MonthlyTrendsChart trends={analytics.monthlyTrends} />
                  </div>
                </div>

                <div className="analytics-card checklist-rates-card premium-glass-card" style={{ gridColumn: 'span 2' }}>
                  <h3>Checklist Task Completion Rates</h3>
                  <div className="rates-progress-list" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '16px' }}>
                    <div className="rate-item">
                      <div className="rate-label-row">
                        <span>Colour Grading</span>
                        <span>{analytics.checklistCompletionRates.colourGrading}%</span>
                      </div>
                      <div className="rate-track">
                        <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.colourGrading}%` }}></div>
                      </div>
                    </div>

                    <div className="rate-item">
                      <div className="rate-label-row">
                        <span>Audio Mix & mastering</span>
                        <span>{analytics.checklistCompletionRates.audioMix}%</span>
                      </div>
                      <div className="rate-track">
                        <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.audioMix}%` }}></div>
                      </div>
                    </div>

                    <div className="rate-item">
                      <div className="rate-label-row">
                        <span>Subtitles Burn-ins</span>
                        <span>{analytics.checklistCompletionRates.subtitle}%</span>
                      </div>
                      <div className="rate-track">
                        <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.subtitle}%` }}></div>
                      </div>
                    </div>

                    <div className="rate-item">
                      <div className="rate-label-row">
                        <span>Format Export Deliveries</span>
                        <span>{analytics.checklistCompletionRates.formatConversion}%</span>
                      </div>
                      <div className="rate-track">
                        <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.formatConversion}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="analytics-card premium-glass-card" style={{ gridColumn: 'span 2' }}>
                  <h3>Client Satisfaction & Feedback Summary</h3>
                  <div style={{ display: 'flex', gap: '32px', marginTop: '16px', flexWrap: 'wrap' }}>
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(251, 191, 36, 0.05)',
                      border: '1px solid rgba(251, 191, 36, 0.25)',
                      borderRadius: '12px',
                      padding: '24px',
                      minWidth: '160px',
                      textAlign: 'center'
                    }}>
                      <span style={{ fontSize: '13px', color: '#FBBF24', fontWeight: '700', textTransform: 'uppercase' }}>Average Rating</span>
                      <span style={{ fontSize: '48px', fontWeight: '800', color: '#FBBF24', margin: '8px 0' }}>
                        {getAverageRating() > 0 ? `${getAverageRating()} / 5` : 'N/A'}
                      </span>
                      <div style={{ display: 'flex', gap: '4px', fontSize: '18px', color: '#FBBF24' }}>
                        {getAverageRating() > 0 ? (
                          [...Array(5)].map((_, i) => (
                            <span key={i}>{i < Math.round(getAverageRating()) ? '★' : '☆'}</span>
                          ))
                        ) : 'No Ratings Yet'}
                      </div>
                    </div>

                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '750', textTransform: 'uppercase' }}>Recent Client Comments</span>
                      {getFeedbackList().length === 0 ? (
                        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', fontStyle: 'italic', padding: '16px 0' }}>
                          No client survey feedback submitted yet.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto', paddingRight: '8px' }}>
                          {getFeedbackList().map(p => (
                            <div key={p.id} style={{
                              background: 'rgba(255, 255, 255, 0.02)',
                              border: '1px solid rgba(255, 255, 255, 0.05)',
                              borderRadius: '8px',
                              padding: '10px 14px'
                            }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{p.clientName} ({p.projectName})</strong>
                                <span style={{ color: '#FBBF24', fontSize: '12px' }}>{'★'.repeat(p.approvalRating)}</span>
                              </div>
                              <p style={{ margin: 0, fontSize: '12.5px', color: 'rgba(240, 244, 255, 0.85)', fontStyle: 'italic' }}>
                                "{p.approvalFeedback}"
                              </p>
                              <small style={{ display: 'block', marginTop: '4px', fontSize: '10px', color: 'var(--text-secondary)', opacity: 0.6 }}>
                                Signed by {p.approverName} ({p.approverDesignation}) on {new Date(p.approvalTimestamp).toLocaleDateString('en-IN')}
                              </small>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ================= VIEW 5: UNIFIED ACTIVITY FEED ================= */}
          {activeTab === 'activity-feed' && (
            <div className="activity-feed-tab animate-fade-in">
              <div className="card premium-glass-card">
                <div className="card-header-with-icon" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Activity className="header-icon" />
                    <h2>Unified Activity Feed</h2>
                  </div>
                  <button 
                    onClick={loadActivityFeed} 
                    className="btn-outline" 
                    style={{ fontSize: '12.5px', padding: '6px 12px' }}
                    disabled={feedLoading}
                  >
                    {feedLoading ? 'Refreshing...' : 'Refresh Feed'}
                  </button>
                </div>

                <div className="feed-list" style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {feedLoading && activityFeed.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      <RefreshCw className="loading-spinner" />
                      <p style={{ marginTop: '8px' }}>Loading activities...</p>
                    </div>
                  ) : activityFeed.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                      No recent activities recorded.
                    </div>
                  ) : (
                    activityFeed.map((item) => {
                      const getTypeDetails = (type) => {
                        switch (type) {
                          case 'audit':
                            return { badgeColor: 'rgba(59, 130, 246, 0.1)', textColor: '#3B82F6', label: 'Audit Trail' };
                          case 'comment':
                            return { badgeColor: 'rgba(168, 85, 247, 0.1)', textColor: '#A855F7', label: 'Discussion' };
                          case 'deliverable':
                            return { badgeColor: 'rgba(16, 245, 160, 0.1)', textColor: '#10F5A0', label: 'Deliverable' };
                          default:
                            return { badgeColor: 'rgba(255, 255, 255, 0.1)', textColor: '#F0F4FF', label: 'System' };
                        }
                      };
                      const details = getTypeDetails(item.type);
                      return (
                        <div key={`${item.type}-${item.itemId}`} style={{
                          background: 'rgba(5, 7, 15, 0.35)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          padding: '14px 18px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '16px'
                        }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{
                                fontSize: '10px',
                                fontWeight: '800',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                background: details.badgeColor,
                                color: details.textColor,
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                              }}>
                                {details.label}
                              </span>
                              <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                                {item.projectName}
                              </strong>
                              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', opacity: 0.7 }}>
                                ({item.clientName})
                              </span>
                            </div>
                            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#F8FAFC', lineHeight: '1.4' }}>
                              {item.message}
                            </p>
                            {item.extraDetail && (
                              <small style={{ color: 'var(--text-secondary)', fontSize: '11px', opacity: 0.8 }}>
                                {item.extraDetail}
                              </small>
                            )}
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
            </div>
          )}

          {/* ================= VIEW 6: USER MANAGEMENT ================= */}
          {activeTab === 'user-management' && (userRole === 'super_admin' || userRole === 'admin') && (
            <UserManagement />
          )}

          {/* ================= VIEW 7: WORKFLOW SETTINGS ================= */}
          {activeTab === 'workflow-settings' && (userRole === 'super_admin' || userRole === 'admin') && (
            <WorkflowConfig />
          )}

          {/* ================= VIEW 8: REGISTRATION REQUESTS ================= */}
          {activeTab === 'registration-requests' && (userRole === 'super_admin' || userRole === 'admin') && (
            <RegistrationRequests />
          )}

        </main>
      </div>

      {/* CREATE PROJECT MODAL */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel-glow" style={{ maxHeight: '85vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h2>Create Deliverable Track</h2>
              <button className="btn-close" onClick={() => setIsModalOpen(false)}>
                <X />
              </button>
            </div>

            <form onSubmit={handleCreateProject}>
              <div className="modal-body">
                {formError && (
                  <div className="form-error-banner">
                    <AlertCircle className="form-error-icon" />
                    <span>{formError}</span>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label htmlFor="projectName">Project Title *</label>
                    <input
                      type="text"
                      id="projectName"
                      placeholder="e.g. Avengers Promo 2026"
                      value={newProject.projectName}
                      onChange={(e) => setNewProject({ ...newProject, projectName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="clientName">Client Studio / Distributor *</label>
                    <select
                      id="clientName"
                      value={newProject.clientName}
                      onChange={(e) => setNewProject({ ...newProject, clientName: e.target.value })}
                      required
                    >
                      <option value="">-- Select Client Studio --</option>
                      {clients.map(c => (
                        <option key={c.id} value={c.clientName}>{c.clientName}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label htmlFor="priority">Priority Level</label>
                    <select
                      id="priority"
                      value={newProject.priority}
                      onChange={(e) => setNewProject({ ...newProject, priority: e.target.value })}
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="coordinatorId">Lead Coordinator</label>
                    <select
                      id="coordinatorId"
                      value={newProject.coordinatorId}
                      onChange={(e) => setNewProject({ ...newProject, coordinatorId: e.target.value })}
                    >
                      <option value="">-- Unassigned --</option>
                      {adminsList.map(a => (
                        <option key={a.id} value={a.id}>{a.username} ({a.designation || 'Coordinator'})</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label htmlFor="estimatedDelivery">Estimated Internal Delivery</label>
                    <input
                      type="date"
                      id="estimatedDelivery"
                      value={newProject.estimatedDelivery}
                      onChange={(e) => setNewProject({ ...newProject, estimatedDelivery: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="deadline">Contractual Distributor SLA Deadline</label>
                    <input
                      type="date"
                      id="deadline"
                      value={newProject.deadline}
                      onChange={(e) => setNewProject({ ...newProject, deadline: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Assign Team Specialty Members</label>
                  <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: '1fr 1fr', 
                    gap: '8px', 
                    background: 'rgba(5, 7, 15, 0.45)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '6px', 
                    padding: '12px', 
                    maxHeight: '120px', 
                    overflowY: 'auto' 
                  }}>
                    {teamList.map((tm) => (
                      <label key={tm.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', margin: 0, color: '#f8fafc' }}>
                        <input 
                          type="checkbox" 
                          checked={newProject.assignedTeam.includes(tm.username)} 
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setNewProject(prev => {
                              const team = checked 
                                ? [...prev.assignedTeam, tm.username]
                                : prev.assignedTeam.filter(name => name !== tm.username);
                              return { ...prev, assignedTeam: team };
                            });
                          }}
                        />
                        <span>{tm.username} ({tm.teamRole || 'Editor'})</span>
                      </label>
                    ))}
                    {teamList.length === 0 && (
                      <span style={{ gridColumn: 'span 2', fontSize: '12.5px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                        No team specialty members registered.
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="notes">Notes & Delivery Specifications</label>
                  <textarea
                    id="notes"
                    rows="3"
                    placeholder="Specify target aspect ratios, audio levels, subtitle file formats, etc."
                    value={newProject.notes}
                    onChange={(e) => setNewProject({ ...newProject, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary-glow" disabled={submitting}>
                  <span>{submitting ? 'Creating...' : 'Create Project Track'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPortal;
