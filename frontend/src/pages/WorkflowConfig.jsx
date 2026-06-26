import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { Settings, Plus, Trash2, ArrowUp, ArrowDown, Edit3, CheckCircle, RefreshCw, AlertCircle } from 'lucide-react';

const WorkflowConfig = () => {
  const [stages, setStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  
  // New stage input
  const [newStageName, setNewStageName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit inline stage state
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');

  const loadStages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getStages();
      // Sort by orderIndex ascending
      const sorted = [...data].sort((a, b) => a.orderIndex - b.orderIndex);
      setStages(sorted);
    } catch (err) {
      console.error(err);
      setError('Failed to load global workflow settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStages();
  }, [loadStages]);

  const handleAddStage = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!newStageName.trim()) return;

    setSubmitting(true);
    try {
      await api.createStage(newStageName.trim());
      setSuccess(`Stage "${newStageName}" has been appended to the pipeline.`);
      setNewStageName('');
      await loadStages();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to create stage.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenameStage = async (id) => {
    if (!editingName.trim()) return;
    setError('');
    setSuccess('');

    try {
      await api.renameStage(id, editingName.trim());
      setSuccess('Stage renamed successfully.');
      setEditingId(null);
      setEditingName('');
      await loadStages();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to rename stage.');
    }
  };

  const handleDeleteStage = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete the stage "${name}"?\nWarning: This will remove this stage configuration from all projects!`)) {
      return;
    }
    setError('');
    setSuccess('');

    try {
      await api.deleteStage(id);
      setSuccess(`Stage "${name}" has been deleted.`);
      await loadStages();
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to delete stage.');
    }
  };

  // Reordering stages logic
  const moveStage = async (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === stages.length - 1) return;

    const newStages = [...stages];
    const swapWithIndex = direction === 'up' ? index - 1 : index + 1;

    // Swap items
    const temp = newStages[index];
    newStages[index] = newStages[swapWithIndex];
    newStages[swapWithIndex] = temp;

    // Update orderIndex
    const updatedStages = newStages.map((stage, idx) => ({
      id: stage.id,
      orderIndex: idx + 1
    }));

    // Update local state temporarily for smooth UI feel
    setStages(newStages.map((s, idx) => ({ ...s, orderIndex: idx + 1 })));

    try {
      await api.reorderStages(updatedStages);
      setSuccess('Pipeline stage priority list saved.');
    } catch (err) {
      console.error(err);
      setError('Failed to update stage ordering on the server.');
      // Revert if error
      await loadStages();
    }
  };

  return (
    <div className="customers-page animate-fade-in" style={{ padding: '0' }}>
      <div className="customers-layout-grid">
        
        {/* Left Side: Stages list and reorder panel */}
        <div className="customers-main-panel">
          <div className="card list-card premium-glass-card">
            <div className="card-header-with-icon" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Settings className="header-icon" />
                <h2>Pipeline Stages Configuration</h2>
              </div>
              <button onClick={loadStages} className="btn-outline" style={{ padding: '6px 12px', fontSize: '12px' }} disabled={loading}>
                <RefreshCw size={13} style={{ marginRight: '6px' }} className={loading ? 'loading-spinner' : ''} />
                <span>Reload List</span>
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

            <div className="stages-list-container" style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {loading && stages.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  Loading pipeline stages...
                </div>
              ) : stages.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                  No pipeline stages seeded in system database.
                </div>
              ) : (
                stages.map((stage, idx) => (
                  <div 
                    key={stage.id} 
                    className="stage-item-row premium-glass-card" 
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'space-between', 
                      padding: '12px 18px', 
                      borderRadius: '8px', 
                      background: 'rgba(5, 7, 15, 0.35)', 
                      border: '1px solid var(--border-color)',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1 }}>
                      <span style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        width: '26px', 
                        height: '26px', 
                        borderRadius: '50%', 
                        background: 'rgba(59, 130, 246, 0.12)', 
                        color: 'var(--primary)', 
                        fontWeight: '700', 
                        fontSize: '12.5px' 
                      }}>
                        {idx + 1}
                      </span>

                      {editingId === stage.id ? (
                        <div style={{ display: 'flex', gap: '8px', flex: 1, maxWidth: '300px' }}>
                          <input 
                            type="text" 
                            value={editingName} 
                            onChange={(e) => setEditingName(e.target.value)} 
                            style={{ margin: 0, padding: '4px 8px', height: '32px', fontSize: '13px' }}
                            required 
                          />
                          <button 
                            type="button" 
                            className="btn-primary-glow" 
                            style={{ padding: '0 12px', height: '32px', display: 'flex', alignItems: 'center' }} 
                            onClick={() => handleRenameStage(stage.id)}
                          >
                            <CheckCircle size={14} />
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontWeight: '600', color: '#F8FAFC', fontSize: '14.5px' }}>{stage.name}</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {/* Reorder Buttons */}
                      <button 
                        onClick={() => moveStage(idx, 'up')}
                        disabled={idx === 0}
                        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '4px', color: 'white', padding: '6px', cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.3 : 0.8 }}
                        title="Move Up"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button 
                        onClick={() => moveStage(idx, 'down')}
                        disabled={idx === stages.length - 1}
                        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '4px', color: 'white', padding: '6px', cursor: idx === stages.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === stages.length - 1 ? 0.3 : 0.8 }}
                        title="Move Down"
                      >
                        <ArrowDown size={14} />
                      </button>

                      {/* Edit Button */}
                      {editingId !== stage.id && (
                        <button 
                          onClick={() => {
                            setEditingId(stage.id);
                            setEditingName(stage.name);
                          }}
                          style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', padding: '6px' }}
                          title="Rename Stage"
                        >
                          <Edit3 size={14} />
                        </button>
                      )}

                      {/* Delete Button */}
                      <button 
                        onClick={() => handleDeleteStage(stage.id, stage.name)}
                        style={{ background: 'none', border: 'none', color: '#FDA4AF', cursor: 'pointer', padding: '6px' }}
                        title="Delete Stage"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Side: Form add global stage */}
        <div className="customers-side-panel">
          <div className="card form-card premium-glass-card">
            <div className="card-header-with-icon">
              <Plus className="header-icon" />
              <h2>Add Pipeline Stage</h2>
            </div>

            <form onSubmit={handleAddStage} className="customer-form" style={{ marginTop: '16px' }}>
              <div className="form-group">
                <label>New Stage Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Colour Grading Redux"
                  value={newStageName}
                  onChange={(e) => setNewStageName(e.target.value)}
                  required
                  disabled={submitting}
                />
                <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '6px', fontSize: '11.5px', lineHeight: 1.4 }}>
                  Adding a stage inserts it at the end of the global delivery pipeline sequence. It will automatically apply to all new projects.
                </small>
              </div>

              <button type="submit" className="btn-primary-block" disabled={submitting || !newStageName.trim()}>
                <span>{submitting ? 'Adding...' : 'Append Stage to Pipeline'}</span>
              </button>
            </form>
          </div>
        </div>

      </div>
    </div>
  );
};

export default WorkflowConfig;
