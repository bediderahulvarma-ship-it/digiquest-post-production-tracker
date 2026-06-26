import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { Film, Lock, User, Eye, EyeOff, ChevronRight, ArrowLeft } from 'lucide-react';

const PortalSelector = () => {
  const [mode, setMode] = useState('select'); // 'select', 'login', 'register'
  const [selectedPortal, setSelectedPortal] = useState(''); // 'admin' or 'client'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Registration States
  const [regStudioName, setRegStudioName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regSuccess, setRegSuccess] = useState(false);

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!regStudioName.trim() || !regEmail.trim() || !regUsername.trim() || !regPassword.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setLoading(true);
    try {
      await api.registerCompany(
        regStudioName.trim(),
        regEmail.trim(),
        regPhone.trim(),
        regUsername.trim(),
        regPassword.trim()
      );
      setRegSuccess(true);
      setError('');
    } catch (err) {
      console.error(err);
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Clear old credentials on mount
    localStorage.removeItem('token');
    localStorage.removeItem('clientName');
    localStorage.removeItem('role');
    localStorage.removeItem('userName');
  }, []);

  const [particles] = useState(() => 
    [...Array(15)].map((_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      delay: `${Math.random() * 8}s`,
      duration: `${12 + Math.random() * 10}s`
    }))
  );

  const handlePortalSelect = (portal) => {
    setSelectedPortal(portal);
    setMode('login');
    setError('');
    setUsername('');
    setPassword('');
  };

  const handleBack = () => {
    setMode('select');
    setSelectedPortal('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login(username.trim(), password.trim());
      
      // Save details to localStorage
      localStorage.setItem('token', res.token);
      localStorage.setItem('role', res.user.role.toLowerCase());
      localStorage.setItem('userName', res.user.username);
      if (res.user.clientName) {
        localStorage.setItem('clientName', res.user.clientName);
      } else {
        localStorage.removeItem('clientName');
      }

      // Check if selected portal matches role
      const userRole = res.user.role.toLowerCase();
      const isAdminPortalRole = ['super_admin', 'admin', 'team_member'].includes(userRole);
      const isClientPortalRole = ['client_coordinator', 'client_reviewer', 'client'].includes(userRole);

      if (selectedPortal === 'admin' && !isAdminPortalRole) {
        throw new Error('Access denied: You do not have administrator or team permissions.');
      }
      if (selectedPortal === 'client' && !isClientPortalRole) {
        throw new Error('Access denied: Please use the Client Portal login with client credentials.');
      }

      // Redirect based on role
      if (isAdminPortalRole) {
        navigate('/admin/dashboard');
      } else {
        navigate('/client/dashboard');
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Invalid username or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen-wrapper">
      {/* Floating particles */}
      <div className="particles-container">
        {particles.map((p) => (
          <div key={p.id} className="particle" style={{
            left: p.left,
            top: p.top,
            animationDelay: p.delay,
            animationDuration: p.duration
          }}></div>
        ))}
      </div>

      <div className="login-center-panel">
        {/* Brand Banner */}
        <div className="brand-logo-section">
          <div className="brand-hexagon">
            <Film className="logo-svg" />
          </div>
          <div className="brand-title">
            <h2 className="logo-text">DIGIQUEST STUDIO</h2>
            <p>Post-Production Delivery & Approvals</p>
          </div>
        </div>

        {mode === 'select' ? (
          /* Selection Screen: Two Portals side-by-side */
          <div className="portals-cards-container animate-fade-in" style={{ width: '100%' }}>
            {/* Card 1: Admin Portal */}
            <div 
              className="portal-selection-card admin-card glass-panel-glow" 
              onClick={() => handlePortalSelect('admin')}
              style={{ cursor: 'pointer' }}
            >
              <div className="icon-badge admin">
                <Lock size={20} />
              </div>
              <div className="card-header-selection">
                <div className="badge-premium">INTERNAL NETWORK</div>
                <h3 style={{ marginTop: '8px' }}>Admin Console</h3>
                <p style={{ marginTop: '6px', fontSize: '13px' }}>
                  Manage delivery pipelines, register client coordinator credentials, audit operations timelines, and review status reports.
                </p>
              </div>
              <button 
                type="button"
                className="btn-portal-enter admin" 
                onClick={(e) => {
                  e.stopPropagation();
                  handlePortalSelect('admin');
                }}
                style={{ marginTop: 'auto' }}
              >
                <span>Enter Admin Console</span>
                <ChevronRight size={14} />
              </button>
            </div>

            {/* Card 2: Client Portal */}
            <div 
              className="portal-selection-card client-card glass-panel-glow" 
              onClick={() => handlePortalSelect('client')}
              style={{ cursor: 'pointer' }}
            >
              <div className="icon-badge client">
                <User size={20} />
              </div>
              <div className="card-header-selection">
                <div className="badge-premium cyan">DISTRIBUTOR SHIELD</div>
                <h3 style={{ marginTop: '8px' }}>Client Portal</h3>
                <p style={{ marginTop: '6px', fontSize: '13px' }}>
                  Access assigned movie assets print checklist, view task updates, leave feedback comments, and authorize final release sign-offs.
                </p>
              </div>
              <button 
                type="button"
                className="btn-portal-enter client" 
                onClick={(e) => {
                  e.stopPropagation();
                  handlePortalSelect('client');
                }}
                style={{ marginTop: 'auto' }}
              >
                <span>Enter Client Portal</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        ) : mode === 'login' ? (
          /* Login Form Screen */
          <div className="portal-selection-card admin-card glass-panel-glow" style={{ maxWidth: '420px', width: '100%', margin: '0 auto' }}>
            <div className="card-header" style={{ textAlign: 'center', marginBottom: '24px', position: 'relative' }}>
              <button 
                onClick={handleBack} 
                className="btn-back" 
                style={{ position: 'absolute', left: '-12px', top: '-10px', background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
              <div className={`badge-premium ${selectedPortal === 'client' ? 'cyan' : ''}`}>
                {selectedPortal === 'client' ? 'CLIENT SHIELD' : 'ADMIN CONSOLE'}
              </div>
              <h3 style={{ marginTop: '12px' }}>{selectedPortal === 'client' ? 'Client Sign In' : 'Admin Sign In'}</h3>
              <p>Enter your authorization credentials to access the console.</p>
            </div>

            <form onSubmit={handleSubmit} className="portal-login-form">
              {error && (
                <div className="auth-error-lbl" style={{ display: 'block', padding: '10px 14px', background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: '6px', color: '#FDA4AF', marginBottom: '18px', fontSize: '13px' }}>
                  {error}
                </div>
              )}

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label htmlFor="login-username" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={14} style={{ color: 'var(--primary)' }} />
                  <span>Username</span>
                </label>
                <input 
                  type="text" 
                  id="login-username"
                  name="username"
                  placeholder="Enter username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  disabled={loading}
                  style={{ paddingLeft: '12px' }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: '24px', position: 'relative' }}>
                <label htmlFor="login-password" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Lock size={14} style={{ color: 'var(--primary)' }} />
                  <span>Password</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input 
                    type={showPassword ? "text" : "password"} 
                    id="login-password"
                    name="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                    style={{ paddingRight: '40px', paddingLeft: '12px' }}
                  />
                  <button
                    type="button"
                    id="btn-toggle-password"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', padding: '0', display: 'flex', alignItems: 'center' }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button 
                type="submit" 
                id="btn-login-submit" 
                className={`btn-portal-enter ${selectedPortal === 'client' ? 'client' : 'admin'}`} 
                disabled={loading} 
                style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
              >
                <span>{loading ? 'Authenticating...' : 'Sign In to Portal'}</span>
                {!loading && <ChevronRight size={14} />}
              </button>

              <button 
                type="button" 
                onClick={() => handlePortalSelect(selectedPortal === 'client' ? 'admin' : 'client')} 
                className="toggle-client-mode-btn"
                style={{ justifySelf: 'center', margin: '8px auto 0 auto' }}
              >
                <span>Switch to {selectedPortal === 'client' ? 'Admin Login' : 'Client Login'}</span>
              </button>

              {selectedPortal === 'client' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setRegSuccess(false);
                    setError('');
                    setRegStudioName('');
                    setRegEmail('');
                    setRegPhone('');
                    setRegUsername('');
                    setRegPassword('');
                  }}
                  className="toggle-client-mode-btn"
                  style={{ justifySelf: 'center', margin: '4px auto 0 auto', color: 'var(--cyan-accent)', opacity: 0.95 }}
                >
                  <span>Need a studio account? Register Company</span>
                </button>
              )}
            </form>
          </div>
        ) : (
          /* Client Registration Form Screen */
          <div className="portal-selection-card client-card glass-panel-glow" style={{ maxWidth: '440px', width: '100%', margin: '0 auto' }}>
            <div className="card-header" style={{ textAlign: 'center', marginBottom: '20px', position: 'relative' }}>
              <button 
                onClick={() => setMode('login')} 
                className="btn-back" 
                style={{ position: 'absolute', left: '-12px', top: '-10px', background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
              >
                <ArrowLeft size={14} />
                <span>Cancel</span>
              </button>
              <div className="badge-premium cyan">REGISTRATION FORM</div>
              <h3 style={{ marginTop: '12px' }}>Studio Onboarding</h3>
              <p>Register your company and coordinator login details.</p>
            </div>

            {regSuccess ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'rgba(16, 245, 160, 0.15)', color: '#10F5A0', display: 'flex', alignItems: 'center', justifycontent: 'center', margin: '0 auto 16px auto', fontSize: '20px', fontWeight: 'bold' }}>✓</div>
                <h4 style={{ color: '#ffffff', marginBottom: '8px' }}>Registration Submitted!</h4>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px', lineHeight: 1.5 }}>
                  Your request has been successfully queued. An administrator will review your application. You will be able to log in once your credentials have been activated.
                </p>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="btn-portal-enter client"
                  style={{ width: '100%' }}
                >
                  <span>Back to Login</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="portal-login-form">
                {error && (
                  <div className="auth-error-lbl" style={{ display: 'block', padding: '10px 14px', background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: '6px', color: '#FDA4AF', marginBottom: '14px', fontSize: '13px' }}>
                    {error}
                  </div>
                )}

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label htmlFor="reg-client-name">Company Name *</label>
                  <input 
                    type="text" 
                    id="reg-client-name"
                    placeholder="e.g. Paramount Studios"
                    value={regStudioName}
                    onChange={(e) => setRegStudioName(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label htmlFor="reg-email">Contact Email *</label>
                  <input 
                    type="email" 
                    id="reg-email"
                    placeholder="e.g. delivery@paramount.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label htmlFor="reg-phone">Contact Phone</label>
                  <input 
                    type="text" 
                    id="reg-phone"
                    placeholder="e.g. +1-555-0100"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    disabled={loading}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label htmlFor="reg-username">Desired Coordinator Username *</label>
                  <input 
                    type="text" 
                    id="reg-username"
                    placeholder="e.g. paramount_ops"
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label htmlFor="reg-password">Password *</label>
                  <input 
                    type="password" 
                    id="reg-password"
                    placeholder="Enter coordinator password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <button 
                  type="submit" 
                  id="btn-register-submit" 
                  className="btn-portal-enter client" 
                  disabled={loading} 
                  style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  <span>{loading ? 'Submitting Application...' : 'Submit Registration'}</span>
                  {!loading && <ChevronRight size={14} />}
                </button>
              </form>
            )}
          </div>
        )}

        <div className="login-footer">
          <p>© 2026 DigiQuest Post-Production Pipeline System. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};

export default PortalSelector;
