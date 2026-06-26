import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import ProjectCard from '../components/ProjectCard';
import { StatusDistributionChart, MonthlyTrendsChart } from '../components/ReportChart';
import { Search, Plus, Filter, LayoutGrid, BarChart3, AlertCircle, RefreshCw, X, Film, Clock, CheckCircle2, ShieldCheck } from 'lucide-react';

const AnimatedCounter = ({ value }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const end = parseInt(value, 10);
    let intervalId;

    const timer = setTimeout(() => {
      if (!active) return;
      if (isNaN(end) || end === 0) {
        setCount(0);
        return;
      }
      let start = 0;
      const duration = 250; // ms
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
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [value]);

  return <span>{count}</span>;
};

const SkeletonCard = () => (
  <div className="project-card skeleton-card">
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

const EmptySearchIllustration = () => (
  <svg width="140" height="100" viewBox="0 0 140 100" fill="none" className="empty-state-svg">
    <rect x="10" y="10" width="120" height="80" rx="8" fill="rgba(255, 255, 255, 0.01)" stroke="rgba(255, 255, 255, 0.03)" strokeWidth="2" />
    <line x1="10" y1="35" x2="130" y2="35" stroke="rgba(255, 255, 255, 0.02)" strokeWidth="1" />
    <line x1="10" y1="60" x2="130" y2="60" stroke="rgba(255, 255, 255, 0.02)" strokeWidth="1" />
    <circle cx="70" cy="48" r="18" stroke="url(#search-glow)" strokeWidth="3" />
    <line x1="83" y1="61" x2="98" y2="76" stroke="url(#search-glow)" strokeWidth="3" strokeLinecap="round" />
    <circle cx="70" cy="48" r="9" fill="rgba(99, 102, 241, 0.08)" />
    <defs>
      <linearGradient id="search-glow" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#6366F1" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
    </defs>
  </svg>
);

const EmptyProjectsIllustration = () => (
  <svg width="180" height="110" viewBox="0 0 180 110" fill="none" className="empty-state-svg">
    <rect x="15" y="25" width="40" height="28" rx="6" fill="rgba(99, 102, 241, 0.03)" stroke="rgba(99, 102, 241, 0.12)" strokeWidth="1.5" />
    <rect x="70" y="25" width="40" height="28" rx="6" fill="rgba(6, 182, 212, 0.03)" stroke="rgba(6, 182, 212, 0.12)" strokeWidth="1.5" />
    <rect x="125" y="25" width="40" height="28" rx="6" fill="rgba(16, 185, 129, 0.03)" stroke="rgba(16, 185, 129, 0.12)" strokeWidth="1.5" />
    
    <path d="M55 39h15M110 39h15" stroke="rgba(255, 255, 255, 0.05)" strokeWidth="1.5" strokeDasharray="3 3" />
    
    <circle cx="145" cy="39" r="4" fill="#10B981" />
    <circle cx="90" cy="39" r="4" fill="#06B6D4" />
    <circle cx="35" cy="39" r="4" fill="#6366F1" />

    <path d="M35 70l4 4 8-8" stroke="#6366F1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M90 70l4 4 8-8" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M145 70l4 4 8-8" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Dashboard = ({ onViewProject }) => {
  // --- States ---
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState({
    totalProjects: 0,
    pendingProjects: 0,
    completedProjects: 0,
    approvedProjects: 0
  });
  const [analytics, setAnalytics] = useState({
    statusDistribution: { Pending: 0, Completed: 0, Approved: 0 },
    monthlyTrends: [],
    checklistCompletionRates: { colourGrading: 0, audioMix: 0, subtitle: 0, formatConversion: 0 }
  });

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProject, setNewProject] = useState({
    projectName: '',
    clientName: '',
    notes: ''
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // --- Fetch Data ---
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Run concurrent requests to speed up loading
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
      setError('Failed to fetch dashboard metrics. Is the API server running on port 5000?');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  // Trigger fetch when search or filter change
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchDashboardData();
    }, 300); // Debounce search changes

    return () => clearTimeout(delayDebounceFn);
  }, [fetchDashboardData]);

  // --- Handlers ---
  const handleOpenModal = () => {
    setIsModalOpen(true);
    setFormError('');
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setNewProject({ projectName: '', clientName: '', notes: '' });
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!newProject.projectName.trim()) {
      setFormError('Project Name is required.');
      return;
    }
    if (!newProject.clientName.trim()) {
      setFormError('Client Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createProject(
        newProject.projectName,
        newProject.clientName,
        newProject.notes
      );
      handleCloseModal();
      // Reload dashboard
      fetchDashboardData();
    } catch (err) {
      setFormError(err.message || 'Failed to create project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-page">
      {/* 1. Statistics Cards */}
      <section className="stats-grid">
        <div className="stat-card total">
          <div className="stat-info">
            <span className="stat-label">Total Projects</span>
            <span className="stat-value"><AnimatedCounter value={stats.totalProjects} /></span>
          </div>
          <div className="stat-icon-wrapper">
            <Film className="stat-card-icon" />
          </div>
          <div className="stat-indicator"></div>
        </div>
        <div className="stat-card pending">
          <div className="stat-info">
            <span className="stat-label">Pending Delivery</span>
            <span className="stat-value"><AnimatedCounter value={stats.pendingProjects} /></span>
          </div>
          <div className="stat-icon-wrapper">
            <Clock className="stat-card-icon" />
          </div>
          <div className="stat-indicator"></div>
        </div>
        <div className="stat-card completed">
          <div className="stat-info">
            <span className="stat-label">Completed (Pending Approval)</span>
            <span className="stat-value"><AnimatedCounter value={stats.completedProjects} /></span>
          </div>
          <div className="stat-icon-wrapper">
            <CheckCircle2 className="stat-card-icon" />
          </div>
          <div className="stat-indicator"></div>
        </div>
        <div className="stat-card approved">
          <div className="stat-info">
            <span className="stat-label">Approved & Signed-off</span>
            <span className="stat-value"><AnimatedCounter value={stats.approvedProjects} /></span>
          </div>
          <div className="stat-icon-wrapper">
            <ShieldCheck className="stat-card-icon" />
          </div>
          <div className="stat-indicator"></div>
        </div>
      </section>

      {/* 2. Search, Filters, and New Project Action Button */}
      <section className="controls-bar">
        <div className="search-input-wrapper">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search by project name or client..."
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
              <option value="Completed">Completed</option>
              <option value="Approved">Approved</option>
            </select>
          </div>

          <button className="btn-primary" onClick={handleOpenModal}>
            <Plus className="btn-icon" />
            <span>New Project</span>
          </button>
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div className="alert-message error">
          <AlertCircle className="alert-icon" />
          <div className="alert-text">
            <p>{error}</p>
            <button onClick={fetchDashboardData} className="btn-retry">
              <RefreshCw className="btn-icon-small" /> Retry
            </button>
          </div>
        </div>
      )}

      {/* 3. Projects Grid List */}
      <section className="projects-list-section">
        <div className="section-header">
          <LayoutGrid className="section-icon" />
          <h2>Post-Production Pipeline</h2>
        </div>

        {loading && !error && projects.length === 0 ? (
          <div className="projects-grid">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : !loading && projects.length === 0 ? (
          search || statusFilter ? (
            <div className="empty-state">
              <EmptySearchIllustration />
              <h3>No matching projects found</h3>
              <p>We couldn't find any projects matching your search term or filter status. Try clearing filters to view other projects.</p>
              <button className="btn-outline-retry" onClick={() => { setSearch(''); setStatusFilter(''); }}>
                Clear Active Filters
              </button>
            </div>
          ) : (
            <div className="empty-state">
              <EmptyProjectsIllustration />
              <h3>No projects in the pipeline</h3>
              <p>Get started by creating your first post-production delivery checklist. Track colour grading, audio mixes, subtitles, and client sign-offs in real-time.</p>
              
              <div className="onboarding-steps">
                <div className="onboarding-step">
                  <span className="step-num">1</span>
                  <p>Click <strong>New Project</strong> to launch a project pipeline.</p>
                </div>
                <div className="onboarding-step">
                  <span className="step-num">2</span>
                  <p>Complete tasks like Color Grading & Audio Mixing.</p>
                </div>
                <div className="onboarding-step">
                  <span className="step-num">3</span>
                  <p>Initiate final Client Sign-off for project approval.</p>
                </div>
              </div>

              <button className="btn-primary" onClick={handleOpenModal} style={{ marginTop: '20px' }}>
                <Plus className="btn-icon" />
                <span>Create New Project</span>
              </button>
            </div>
          )
        ) : (
          <div className="projects-grid">
            {projects.map((project, index) => (
              <ProjectCard
                key={project.id}
                project={project}
                onClick={onViewProject}
                style={{ animationDelay: `${index * 55}ms` }}
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. Analytics & Reports Dashboard Section */}
      <section className="analytics-section">
        <div className="section-header">
          <BarChart3 className="section-icon" />
          <h2>Delivery Insights & Analytics</h2>
        </div>

        <div className="analytics-grid">
          {/* Status Doughnut */}
          <div className="analytics-card">
            <h3>Pipeline Status Distribution</h3>
            {stats.totalProjects === 0 ? (
              <p className="no-analytics-data">Create projects to view status trends.</p>
            ) : (
              <StatusDistributionChart statusData={analytics.statusDistribution} />
            )}
          </div>

          {/* Monthly Trends Bar */}
          <div className="analytics-card">
            <h3>Monthly Delivery Trends</h3>
            {stats.totalProjects === 0 ? (
              <p className="no-analytics-data">Create projects to view monthly trends.</p>
            ) : (
              <MonthlyTrendsChart trends={analytics.monthlyTrends} />
            )}
          </div>

          {/* Completion Rates */}
          <div className="analytics-card checklist-rates-card">
            <h3>Checklist Task Completion Rates</h3>
            {stats.totalProjects === 0 ? (
              <p className="no-analytics-data">Create projects to track completion rates.</p>
            ) : (
              <div className="rates-progress-list">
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
                    <span>Audio Mix</span>
                    <span>{analytics.checklistCompletionRates.audioMix}%</span>
                  </div>
                  <div className="rate-track">
                    <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.audioMix}%` }}></div>
                  </div>
                </div>

                <div className="rate-item">
                  <div className="rate-label-row">
                    <span>Subtitles</span>
                    <span>{analytics.checklistCompletionRates.subtitle}%</span>
                  </div>
                  <div className="rate-track">
                    <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.subtitle}%` }}></div>
                  </div>
                </div>

                <div className="rate-item">
                  <div className="rate-label-row">
                    <span>Format Conversion</span>
                    <span>{analytics.checklistCompletionRates.formatConversion}%</span>
                  </div>
                  <div className="rate-track">
                    <div className="rate-fill" style={{ width: `${analytics.checklistCompletionRates.formatConversion}%` }}></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. Create Project Modal Dialog */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Create New Project</h2>
              <button className="btn-close" onClick={handleCloseModal}>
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

                <div className="form-group">
                  <label htmlFor="projectName">Project Title *</label>
                  <input
                    type="text"
                    id="projectName"
                    placeholder="Enter project name (e.g. Ad Film 2026)"
                    value={newProject.projectName}
                    onChange={(e) => setNewProject({ ...newProject, projectName: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="clientName">Client Studio / Distributor *</label>
                  <input
                    type="text"
                    id="clientName"
                    placeholder="Enter client name (e.g. Disney India)"
                    value={newProject.clientName}
                    onChange={(e) => setNewProject({ ...newProject, clientName: e.target.value })}
                    required
                  />
                  <small className="form-hint">
                    If this client is not in the directory, a record will be created automatically.
                  </small>
                </div>

                <div className="form-group">
                  <label htmlFor="notes">Project Scope & Notes</label>
                  <textarea
                    id="notes"
                    rows="3"
                    placeholder="Enter special scope, notes or instructions..."
                    value={newProject.notes}
                    onChange={(e) => setNewProject({ ...newProject, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
