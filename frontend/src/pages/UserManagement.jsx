import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { Users, Plus, Trash2, Shield, User, Briefcase, Mail, AlertCircle, RefreshCw } from 'lucide-react';

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('TEAM_MEMBER'); // TEAM_MEMBER, CLIENT_COORDINATOR, CLIENT_REVIEWER, ADMIN (only for superadmin)
  const [clientName, setClientName] = useState('');
  const [designation, setDesignation] = useState('');
  const [teamRole, setTeamRole] = useState('Editor'); // Editor, QA, Audio Engineer, Colourist, Subtitle Team

  const currentUserRole = localStorage.getItem('role') || 'admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersData, customersData] = await Promise.all([
        api.getUsers(),
        api.getCustomers()
      ]);
      setUsers(usersData);
      setCustomers(customersData);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch users and client database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username.trim() || !password.trim()) {
      setError('Username and password are required.');
      return;
    }

    // Validation for client users
    if (['CLIENT_COORDINATOR', 'CLIENT_REVIEWER'].includes(role) && !clientName) {
      setError('Please select an associated Client Company.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        username: username.trim(),
        password: password.trim(),
        role,
        clientName: ['CLIENT_COORDINATOR', 'CLIENT_REVIEWER'].includes(role) ? clientName : null,
        designation: designation.trim() || null,
        teamRole: role === 'TEAM_MEMBER' ? teamRole : null
      };

      await api.createUser(payload);
      setSuccess(`User "${username}" created successfully.`);
      
      // Reset form
      setUsername('');
      setPassword('');
      setDesignation('');
      
      // Reload user list
      const usersData = await api.getUsers();
      setUsers(usersData);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to create user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (id, name) => {
    if (name === 'superadmin' || name === 'admin') {
      alert('Default system administration accounts cannot be deleted.');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete the user account "${name}"?`)) {
      return;
    }

    try {
      await api.deleteUser(id);
      setSuccess(`User account "${name}" has been deleted.`);
      setUsers(users.filter(u => u.id !== id));
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to delete user.');
    }
  };

  return (
    <div className="customers-page animate-fade-in" style={{ padding: '0' }}>
      <div className="customers-layout-grid">
        
        {/* Left Side: Users List Table */}
        <div className="customers-main-panel">
          <div className="card list-card premium-glass-card">
            <div className="card-header-with-icon" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Users className="header-icon" />
                <h2>Platform User Directory</h2>
              </div>
              <button onClick={loadData} className="btn-outline" style={{ padding: '6px 12px', fontSize: '12px' }} disabled={loading}>
                <RefreshCw size={13} style={{ marginRight: '6px' }} className={loading ? 'loading-spinner' : ''} />
                <span>Reload</span>
              </button>
            </div>

            {error && (
              <div className="form-error-banner" style={{ margin: '14px 0 0 0' }}>
                <AlertCircle size={14} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="form-success-banner" style={{ margin: '14px 0 0 0' }}>
                <span>{success}</span>
              </div>
            )}

            <div className="table-responsive" style={{ marginTop: '16px' }}>
              <table className="customers-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Security Role</th>
                    <th>Associated Studio</th>
                    <th>Detail / Designation</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && users.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>
                        Loading users...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                        No user accounts registered.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id}>
                        <td style={{ fontWeight: '600' }}>{u.username}</td>
                        <td>
                          <span className={`badge-role ${u.role.toLowerCase()}`} style={{
                            fontSize: '11px',
                            fontWeight: '800',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            textTransform: 'uppercase',
                            background: u.role === 'SUPER_ADMIN' ? 'rgba(239, 68, 68, 0.15)' : u.role === 'ADMIN' ? 'rgba(59, 130, 246, 0.15)' : u.role === 'TEAM_MEMBER' ? 'rgba(168, 85, 247, 0.15)' : 'rgba(16, 245, 160, 0.15)',
                            color: u.role === 'SUPER_ADMIN' ? '#EF4444' : u.role === 'ADMIN' ? '#3B82F6' : u.role === 'TEAM_MEMBER' ? '#A855F7' : '#10F5A0'
                          }}>
                            {u.role.replace('_', ' ')}
                          </span>
                        </td>
                        <td style={{ opacity: 0.85 }}>{u.clientName || <span className="no-contact">Internal Studio</span>}</td>
                        <td style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)' }}>
                          {u.role === 'TEAM_MEMBER' ? `Team Role: ${u.teamRole || 'Editor'}` : u.designation || 'N/A'}
                        </td>
                        <td>
                          {u.username !== 'superadmin' && u.username !== 'admin' ? (
                            <button 
                              onClick={() => handleDeleteUser(u.id, u.username)}
                              className="btn-action-delete"
                              style={{ background: 'none', border: 'none', color: '#FDA4AF', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', padding: '4px' }}
                              title="Delete Account"
                            >
                              <Trash2 size={15} />
                            </button>
                          ) : (
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>System Lock</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Side: Create User Form */}
        <div className="customers-side-panel">
          <div className="card form-card premium-glass-card">
            <div className="card-header-with-icon">
              <Plus className="header-icon" />
              <h2>Create User Account</h2>
            </div>

            <form onSubmit={handleCreateUser} className="customer-form" style={{ marginTop: '16px' }}>
              <div className="form-group">
                <label>Security Role *</label>
                <select 
                  value={role} 
                  onChange={(e) => {
                    setRole(e.target.value);
                    if (e.target.value === 'TEAM_MEMBER') {
                      setClientName('');
                    } else if (customers.length > 0 && !clientName) {
                      setClientName(customers[0].clientName);
                    }
                  }}
                  required
                >
                  <option value="TEAM_MEMBER">Team Member (Internal)</option>
                  <option value="CLIENT_COORDINATOR">Client Coordinator (Studio Owner)</option>
                  <option value="CLIENT_REVIEWER">Client Reviewer (Distributor)</option>
                  {currentUserRole === 'super_admin' && (
                    <option value="ADMIN">Studio Admin (Full Control)</option>
                  )}
                </select>
              </div>

              <div className="form-group">
                <label>Username *</label>
                <input
                  type="text"
                  placeholder="e.g. johan_editor"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Password *</label>
                <input
                  type="password"
                  placeholder="Create user password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {/* Show Team role selection if Team Member */}
              {role === 'TEAM_MEMBER' && (
                <div className="form-group">
                  <label>Team Specialty *</label>
                  <select 
                    value={teamRole} 
                    onChange={(e) => setTeamRole(e.target.value)}
                    required
                  >
                    <option value="Editor">Editor</option>
                    <option value="QA">QA / Inspector</option>
                    <option value="Audio Engineer">Audio Engineer</option>
                    <option value="Colourist">Colourist</option>
                    <option value="Subtitle Team">Subtitle Team</option>
                  </select>
                </div>
              )}

              {/* Show Client selector if client roles */}
              {['CLIENT_COORDINATOR', 'CLIENT_REVIEWER'].includes(role) && (
                <div className="form-group">
                  <label>Client Studio Company *</label>
                  <select 
                    value={clientName} 
                    onChange={(e) => setClientName(e.target.value)}
                    required
                  >
                    <option value="">-- Select Studio --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.clientName}>{c.clientName}</option>
                    ))}
                  </select>
                  {customers.length === 0 && (
                    <small style={{ color: '#FDA4AF', display: 'block', marginTop: '4px' }}>
                      Warning: Please create companies in the Client Directory first.
                    </small>
                  )}
                </div>
              )}

              <div className="form-group">
                <label>Designation / Title (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Chief Video Editor, VP Distribution"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </div>

              <button type="submit" className="btn-primary-block" disabled={submitting || (['CLIENT_COORDINATOR', 'CLIENT_REVIEWER'].includes(role) && !clientName)}>
                <span>{submitting ? 'Creating account...' : 'Generate User Credentials'}</span>
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
};

export default UserManagement;
