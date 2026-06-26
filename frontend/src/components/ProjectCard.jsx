import { ChevronRight, FileText, User } from 'lucide-react';

const ProjectCard = ({ project, onClick, style }) => {
  const {
    id,
    projectName,
    clientName,
    colourGrading,
    audioMix,
    subtitle,
    formatConversion,
    clientSignoff,
    status,
    notes,
    updatedAt
  } = project;

  // Calculate completion percentage
  const checklistItems = [colourGrading, audioMix, subtitle, formatConversion, clientSignoff];
  const completedCount = checklistItems.filter(item => item === 1).length;
  const progressPercent = Math.round((completedCount / 5) * 100);

  // Status-based badge styling class
  const getStatusClass = (status) => {
    switch (status) {
      case 'Approved': return 'status-approved';
      case 'Completed': return 'status-completed';
      default: return 'status-pending';
    }
  };

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const standardizedStr = dateStr.includes(' ') && !dateStr.includes('T')
        ? dateStr.replace(' ', 'T')
        : dateStr;
      const date = new Date(standardizedStr);
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  return (
    <div className="project-card" onClick={() => onClick(id)} style={style}>
      <div className="card-header">
        <span className={`status-badge ${getStatusClass(status)}`}>{status}</span>
        <span className="card-date">{formatDate(updatedAt)}</span>
      </div>

      <div className="card-body">
        <div className="card-title-row">
          <h3 className="project-title" title={projectName}>{projectName}</h3>
          
          <div className="progress-ring-container" title={`Overall Progress: ${progressPercent}%`}>
            <svg className={`progress-ring ${status === 'Approved' ? 'pulse-approved' : ''}`} width="38" height="38">
              <defs>
                <linearGradient id={`ring-gradient-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#818CF8" />
                  <stop offset="100%" stopColor={status === 'Approved' ? '#34D399' : '#6366F1'} />
                </linearGradient>
              </defs>
              <circle
                className="progress-ring__background track"
                strokeWidth="2.5"
                fill="transparent"
                r={radius}
                cx="19"
                cy="19"
              />
              <circle
                className="progress-ring__circle fill"
                stroke={`url(#ring-gradient-${id})`}
                strokeWidth="2.5"
                fill="transparent"
                r={radius}
                cx="19"
                cy="19"
                style={{
                  strokeDasharray: `${circumference} ${circumference}`,
                  strokeDashoffset: strokeDashoffset,
                }}
              />
            </svg>
            <span className="progress-ring-text">{progressPercent}%</span>
          </div>
        </div>

        <div className="project-client-name">
          <User className="card-icon" />
          <span>{clientName}</span>
        </div>

        {notes && (
          <p className="project-notes-snippet">
            <FileText className="card-icon" />
            <span>{notes.length > 70 ? `${notes.substring(0, 70)}...` : notes}</span>
          </p>
        )}

        {/* Checklist Icons Visual Status Map */}
        <div className="checklist-visual-indicators">
          <div className={`indicator-pill ${colourGrading ? 'active' : ''}`} title="Colour Grading">
            CG
          </div>
          <div className={`indicator-pill ${audioMix ? 'active' : ''}`} title="Audio Mix">
            AM
          </div>
          <div className={`indicator-pill ${subtitle ? 'active' : ''}`} title="Subtitles">
            SUB
          </div>
          <div className={`indicator-pill ${formatConversion ? 'active' : ''}`} title="Format Conversion">
            FC
          </div>
          <div className={`indicator-pill ${clientSignoff ? 'active' : ''}`} title="Client Sign-off">
            SO
          </div>
        </div>
      </div>

      <div className="card-footer">
        <span className="track-link">Track Delivery</span>
        <ChevronRight className="action-arrow" />
      </div>
    </div>
  );
};

export default ProjectCard;
