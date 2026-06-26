import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { UserCheck, Check, X, ShieldAlert, Mail, Phone, Calendar, RefreshCw } from 'lucide-react';

const RegistrationRequests = () => {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getRegistrations();
      // Keep only Pending requests first, or list all
      setRequests(data);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch company onboarding requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleApprove = async (id, clientName) => {
    if (!window.confirm(`Approve registration request for "${clientName}"?\nThis will create a new Client Company record and set up the corresponding Coordinator user account.`)) {
      return;
    }
    setError('');
    setSuccess('');

    try {
      await api.approveRegistration(id);
      setSuccess(`Registration for "${clientName}" has been approved. Company and User Account are active.`);
      // Remove from list
      setRequests(requests.filter(r => r.id !== id));
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to approve registration.');
    }
  };

  const handleReject = async (id, clientName) => {
    if (!window.confirm(`Reject registration request for "${clientName}"?\nThis request will be deleted.`)) {
      return;
    }
    setError('');
    setSuccess('');

    try {
      await api.rejectRegistration(id);
      setSuccess(`Registration request for "${clientName}" has been rejected.`);
      // Remove from list
      setRequests(requests.filter(r => r.id !== id));
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to reject registration.');
    }
  };

  return (
    <div className="customers-page animate-fade-in" style={{ padding: '0' }}>
      <div className="card list-card premium-glass-card" style={{ width: '100%' }}>
        <div className="card-header-with-icon" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <UserCheck className="header-icon" />
            <div>
              <h2>Studio Onboarding Applications</h2>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Review and approve client registration requests from distributors wanting to sign-off and review deliverables.
              </p>
            </div>
          </div>
          <button onClick={loadRequests} className="btn-outline" style={{ padding: '6px 12px', fontSize: '12px' }} disabled={loading}>
            <RefreshCw size={13} style={{ marginRight: '6px' }} className={loading ? 'loading-spinner' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        {error && (
          <div className="form-error-banner" style={{ marginTop: '16px' }}>
            <ShieldAlert size={14} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="form-success-banner" style={{ marginTop: '16px' }}>
            <span>{success}</span>
          </div>
        )}

        <div className="table-responsive" style={{ marginTop: '20px' }}>
          <table className="customers-table">
            <thead>
              <tr>
                <th>Company / Studio Name</th>
                <th>Desired Coordinator</th>
                <th>Email Contact</th>
                <th>Contact Phone</th>
                <th>Received Time</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && requests.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                    Loading pending requests...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    No pending onboarding applications.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: '600', color: '#F8FAFC' }}>{r.clientName}</td>
                    <td>
                      <span style={{ fontSize: '13px', background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'monospace' }}>
                        {r.coordinatorUsername}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Mail size={13} style={{ color: 'var(--primary)', opacity: 0.8 }} />
                        <span>{r.email}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={13} style={{ color: 'var(--cyan-accent)', opacity: 0.8 }} />
                        <span>{r.phone || <span className="no-contact">N/A</span>}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px' }}>
                        <Calendar size={13} style={{ color: 'var(--text-secondary)' }} />
                        <span>
                          {new Date(r.createdAt).toLocaleString('en-IN', {
                            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                          })}
                        </span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => handleApprove(r.id, r.clientName)}
                          className="btn-primary-glow"
                          style={{ padding: '6px 12px', fontSize: '12px', height: '30px', display: 'flex', alignItems: 'center', gap: '4px' }}
                          title="Approve and Create Account"
                        >
                          <Check size={14} />
                          <span>Approve</span>
                        </button>
                        <button 
                          onClick={() => handleReject(r.id, r.clientName)}
                          className="btn-outline"
                          style={{ padding: '6px 12px', fontSize: '12px', height: '30px', borderColor: 'rgba(244,63,94,0.4)', color: '#FDA4AF', display: 'flex', alignItems: 'center', gap: '4px' }}
                          title="Reject Request"
                        >
                          <X size={14} />
                          <span>Reject</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default RegistrationRequests;
