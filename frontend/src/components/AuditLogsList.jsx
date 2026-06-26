import { Clock, PlusCircle, CheckCircle, RefreshCw, UserCheck } from 'lucide-react';

const AuditLogsList = ({ logs }) => {
  // Format datetime helper
  const formatDateTime = (dateStr) => {
    if (!dateStr) return '';
    try {
      const standardizedStr = dateStr.includes(' ') && !dateStr.includes('T')
        ? dateStr.replace(' ', 'T')
        : dateStr;
      const date = new Date(standardizedStr);
      return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch {
      return dateStr;
    }
  };

  // Get matching timeline icon based on action keywords
  const getLogIcon = (action) => {
    const act = action.toLowerCase();
    if (act.includes('created')) {
      return <PlusCircle className="log-type-icon create" />;
    } else if (act.includes('completed') || act.includes('approved')) {
      return <CheckCircle className="log-type-icon complete" />;
    } else if (act.includes('revert') || act.includes('pending')) {
      return <RefreshCw className="log-type-icon revert" />;
    } else if (act.includes('sign-off')) {
      return <UserCheck className="log-type-icon signoff" />;
    } else {
      return <Clock className="log-type-icon default" />;
    }
  };

  if (!logs || logs.length === 0) {
    return (
      <div className="empty-logs-placeholder">
        <Clock className="placeholder-icon" />
        <p>No activity logs recorded yet.</p>
      </div>
    );
  }

  return (
    <div className="audit-timeline">
      <div className="timeline-line"></div>
      {logs.map((log) => (
        <div key={log.id} className="timeline-item">
          <div className="timeline-icon-container">
            {getLogIcon(log.action)}
          </div>
          <div className="timeline-content">
            {log.action.startsWith('Event: ') ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginBottom: '2px' }}>
                <span style={{
                  display: 'inline-block',
                  fontSize: '9px',
                  fontWeight: '800',
                  color: 'var(--primary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.6px',
                  background: 'rgba(99, 102, 241, 0.12)',
                  padding: '1px 5px',
                  borderRadius: '3px',
                  width: 'fit-content'
                }}>
                  Notification Event
                </span>
                <p className="log-action" style={{ fontWeight: '650', color: 'var(--text-primary)' }}>
                  {log.action.replace('Event: ', '')}
                </p>
              </div>
            ) : (
              <p className="log-action">{log.action}</p>
            )}
            <span className="log-timestamp">{formatDateTime(log.timestamp)}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AuditLogsList;
