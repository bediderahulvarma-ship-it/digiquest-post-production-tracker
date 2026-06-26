import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { Users, Plus, Mail, Phone, UserPlus, AlertCircle, RefreshCw } from 'lucide-react';

const Customers = () => {
  // --- States ---
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // New customer form state
  const [newCustomer, setNewCustomer] = useState({
    clientName: '',
    email: '',
    phone: ''
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState('');

  // --- Fetch Customers ---
  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCustomers();
      setCustomers(data);
    } catch (err) {
      console.error(err);
      setError('Failed to load the client directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await api.getCustomers();
        if (active) {
          setCustomers(data);
          setError(null);
        }
      } catch (err) {
        console.error(err);
        if (active) {
          setError('Failed to load the client directory.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, []);

  // --- Submit Customer ---
  const handleAddCustomer = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!newCustomer.clientName.trim()) {
      setFormError('Client Name is required.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createCustomer(
        newCustomer.clientName,
        newCustomer.email,
        newCustomer.phone
      );
      setNewCustomer({ clientName: '', email: '', phone: '' });
      setFormSuccess('Client registered successfully!');
      fetchCustomers();
    } catch (err) {
      setFormError(err.message || 'Failed to register client.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="customers-page">
      <div className="customers-layout-grid">
        
        {/* Left Column: Directory Table */}
        <div className="customers-main-panel">
          <div className="card list-card">
            <div className="card-header-with-icon">
              <Users className="header-icon" />
              <h2>Client Studio Directory</h2>
            </div>
            
            {loading && customers.length === 0 ? (
              <div className="loading-state">
                <RefreshCw className="loading-spinner" />
                <p>Loading client directory...</p>
              </div>
            ) : error ? (
              <div className="alert-message error">
                <AlertCircle className="alert-icon" />
                <div className="alert-text">
                  <p>{error}</p>
                  <button onClick={fetchCustomers} className="btn-outline-retry">Retry</button>
                </div>
              </div>
            ) : customers.length === 0 ? (
              <div className="empty-state">
                <Users className="empty-icon" />
                <p>No clients registered in the directory yet.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="customers-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Client Name</th>
                      <th>Email Contact</th>
                      <th>Phone Number</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c, index) => (
                      <tr key={c.id}>
                        <td>{index + 1}</td>
                        <td className="client-name-cell">{c.clientName}</td>
                        <td>
                          {c.email ? (
                            <span className="contact-link">
                              <Mail className="table-link-icon" />
                              {c.email}
                            </span>
                          ) : (
                            <span className="no-contact">No Email</span>
                          )}
                        </td>
                        <td>
                          {c.phone ? (
                            <span className="contact-link">
                              <Phone className="table-link-icon" />
                              {c.phone}
                            </span>
                          ) : (
                            <span className="no-contact">No Phone</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Add Client Form */}
        <div className="customers-side-panel">
          <div className="card form-card">
            <div className="card-header-with-icon">
              <UserPlus className="header-icon" />
              <h2>Register New Client</h2>
            </div>

            <form onSubmit={handleAddCustomer} className="customer-form">
              {formError && (
                <div className="form-error-banner">
                  <AlertCircle className="form-error-icon" />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div className="form-success-banner">
                  <span className="success-text">{formSuccess}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="clientName">Client Name *</label>
                <input
                  type="text"
                  id="clientName"
                  placeholder="e.g. Disney India"
                  value={newCustomer.clientName}
                  onChange={(e) => setNewCustomer({ ...newCustomer, clientName: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email"
                  id="email"
                  placeholder="e.g. deliver@disney.com"
                  value={newCustomer.email}
                  onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label htmlFor="phone">Phone Number</label>
                <input
                  type="text"
                  id="phone"
                  placeholder="e.g. +91-22-1234-5678"
                  value={newCustomer.phone}
                  onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                />
              </div>

              <button type="submit" className="btn-primary-block" disabled={submitting}>
                <Plus className="btn-icon" />
                <span>{submitting ? 'Registering...' : 'Register Client'}</span>
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Customers;
