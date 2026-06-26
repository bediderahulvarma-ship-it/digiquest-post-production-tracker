import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/api';
import AuditLogsList from '../components/AuditLogsList';
import CommentsSection from '../components/CommentsSection';
import ThemeSelector from '../components/ThemeSelector';
import { jsPDF } from 'jspdf';
import { 
  ArrowLeft, Edit2, Trash2, Calendar, User, FileText, AlertCircle, 
  RefreshCw, Eye, Paperclip, Download, Upload, Circle, Clock, Check, X, ShieldCheck, Users
} from 'lucide-react';

const ProjectDetails = () => {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  
  // --- Role & Username Resolution ---
  const userRole = localStorage.getItem('role') || 'admin';
  const isAdmin = ['super_admin', 'admin', 'team_member'].includes(userRole);
  const isClient = ['client_coordinator', 'client_reviewer', 'client'].includes(userRole);
  const clientName = localStorage.getItem('clientName') || '';
  const currentUser = localStorage.getItem('userName') || (isAdmin ? 'Producer' : 'Client');

  // --- Enforce Route Protection ---
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/');
    }
  }, [navigate]);

  // --- States ---
  const [project, setProject] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [deliverables, setDeliverables] = useState([]);
  const [projectStages, setProjectStages] = useState([]); // Dynamic stages progress list
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Video preview states
  const [previewVideoUrl, setPreviewVideoUrl] = useState(null);
  const [previewVideoName, setPreviewVideoName] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);

  // User list states
  const [adminsList, setAdminsList] = useState([]);
  const [teamList, setTeamList] = useState([]);

  // File Upload states
  const [uploading, setUploading] = useState(false);

  // Reject Modal states
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectComment, setRejectComment] = useState('');
  const [rejectCategory, setRejectCategory] = useState('Audio');
  const [actionLoading, setActionLoading] = useState(false);

  // Status Change state
  const [statusChanging, setStatusChanging] = useState(false);

  // Edit settings state (Admin only)
  const [isEditing, setIsEditing] = useState(false);
  const [editedProject, setEditedProject] = useState({
    projectName: '',
    clientName: '',
    notes: '',
    deadline: '',
    priority: 'Medium',
    coordinatorId: '',
    assignedTeam: [],
    estimatedDelivery: ''
  });
  const [saveLoading, setSaveLoading] = useState(false);
  const [editError, setEditError] = useState('');

  // Business Alert notification
  const [alert, setAlert] = useState({ type: '', message: '' });

  // Client Approve / Sign-off states
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [approverName, setApproverName] = useState('');
  const [approverDesignation, setApproverDesignation] = useState('Client Coordinator');
  const [surveyRating, setSurveyRating] = useState(5);
  const [surveyFeedback, setSurveyFeedback] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  // Signature canvas drawing hooks
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const lastX = useRef(0);
  const lastY = useRef(0);

  // --- Fetch Data ---
  const fetchProjectDetails = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const data = await api.getProjectById(projectId);
      
      // Security guard: Clients cannot view other client projects
      if (isClient && data.project.clientName !== clientName) {
        setError('Unauthorized access: This project does not belong to your studio.');
        setLoading(false);
        return;
      }

      setProject(data.project);
      setAuditLogs(data.auditLogs);
      setReviews(data.reviews || []);
      setProjectStages(data.stagesProgress || []);

      try {
        const delivs = await api.getDeliverables(projectId);
        setDeliverables(delivs || []);
      } catch (err) {
        console.error('Failed to load deliverables:', err);
      }

      setInternalNotes(data.project.internalNotes || '');
      setApproverName(currentUser);

      setEditedProject({
        projectName: data.project.projectName,
        clientName: data.project.clientName,
        notes: data.project.notes || '',
        deadline: data.project.deadline || '',
        priority: data.project.priority || 'Medium',
        coordinatorId: data.project.coordinatorId || '',
        assignedTeam: (() => {
          try {
            return JSON.parse(data.project.assignedTeam || '[]');
          } catch {
            return data.project.assignedTeam ? [data.project.assignedTeam] : [];
          }
        })(),
        estimatedDelivery: data.project.estimatedDelivery || ''
      });
    } catch (err) {
      console.error(err);
      setError('Failed to load project details.');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [projectId, userRole, clientName, currentUser, isClient]);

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
    loadUsersList();
  }, [loadUsersList]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProjectDetails();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchProjectDetails]);

  // Flash alert helper
  const showAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => {
      setAlert({ type: '', message: '' });
    }, 5000);
  };

  // Canvas Signature pad draw logic
  useEffect(() => {
    if (approveModalOpen && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = '#F0F4FF';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const startDrawing = (e) => {
        isDrawing.current = true;
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        lastX.current = clientX - rect.left;
        lastY.current = clientY - rect.top;
      };

      const draw = (e) => {
        if (!isDrawing.current) return;
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        ctx.beginPath();
        ctx.moveTo(lastX.current, lastY.current);
        ctx.lineTo(x, y);
        ctx.stroke();

        lastX.current = x;
        lastY.current = y;
      };

      const stopDrawing = () => {
        isDrawing.current = false;
      };

      canvas.addEventListener('mousedown', startDrawing);
      canvas.addEventListener('mousemove', draw);
      canvas.addEventListener('mouseup', stopDrawing);
      canvas.addEventListener('mouseleave', stopDrawing);

      canvas.addEventListener('touchstart', startDrawing, { passive: false });
      canvas.addEventListener('touchmove', draw, { passive: false });
      canvas.addEventListener('touchend', stopDrawing);

      return () => {
        canvas.removeEventListener('mousedown', startDrawing);
        canvas.removeEventListener('mousemove', draw);
        canvas.removeEventListener('mouseup', stopDrawing);
        canvas.removeEventListener('mouseleave', stopDrawing);
        canvas.removeEventListener('touchstart', startDrawing);
        canvas.removeEventListener('touchmove', draw);
        canvas.removeEventListener('touchend', stopDrawing);
      };
    }
  }, [approveModalOpen]);

  // --- Client Actions: Approve Project ---
  const handleApproveProject = async (approvalData) => {
    setActionLoading(true);
    try {
      await api.approveProject(projectId, approvalData);
      showAlert('success', 'Project approved and signed off successfully!');
      setApproveModalOpen(false);
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Failed to approve project.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveForm = (e) => {
    e.preventDefault();
    if (!approverName.trim()) {
      showAlert('error', 'Approver name is required.');
      return;
    }
    
    // Export Canvas to Base64 image
    let signatureDataUrl = null;
    if (canvasRef.current) {
      signatureDataUrl = canvasRef.current.toDataURL('image/png');
    }

    handleApproveProject({
      comments: surveyFeedback.trim() || 'Approved & Signed off',
      approverName: approverName.trim(),
      approverDesignation: approverDesignation.trim(),
      signature: signatureDataUrl,
      rating: surveyRating,
      surveyFeedback: surveyFeedback.trim()
    });
  };

  const handleClearSignature = () => {
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  // --- Client Actions: Reject Project ---
  const handleRejectProject = async (e) => {
    e.preventDefault();
    if (!rejectComment.trim()) {
      showAlert('error', 'Rejection feedback is required.');
      return;
    }
    setActionLoading(true);
    try {
      await api.rejectProject(projectId, rejectComment.trim(), rejectCategory);
      showAlert('success', 'Revision request submitted successfully.');
      setRejectModalOpen(false);
      setRejectComment('');
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Failed to submit revision request.');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Admin Save Internal notes ---
  const handleSaveInternalNotes = async () => {
    try {
      await api.updateProject(projectId, {
        projectName: project.projectName,
        clientName: project.clientName,
        colourGrading: project.colourGrading,
        audioMix: project.audioMix,
        subtitle: project.subtitle,
        formatConversion: project.formatConversion,
        clientSignoff: project.clientSignoff,
        notes: project.notes,
        deadline: project.deadline,
        status: project.status,
        internalNotes: internalNotes
      });
      showAlert('success', 'Internal team notes updated successfully!');
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Failed to update internal notes.');
    }
  };

  // --- Download all deliverables ZIP ---
  const handleDownloadAll = async () => {
    try {
      showAlert('success', 'Compiling deliverables ZIP package...');
      await api.downloadAllDeliverables(projectId, project.projectName);
    } catch (err) {
      showAlert('error', err.message || 'Failed to compile deliverables ZIP.');
    }
  };

  // --- SLA Alerts Widget Calculation ---
  const getSLAAlertWidget = () => {
    if (!project || !project.deadline) return null;
    const deadlineDate = new Date(project.deadline);
    const today = new Date();
    today.setHours(0,0,0,0);
    deadlineDate.setHours(0,0,0,0);

    const diffTime = deadlineDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const isApproved = project.status === 'Approved';

    if (isApproved) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          background: 'rgba(16, 245, 160, 0.05)',
          border: '1px solid rgba(16, 245, 160, 0.25)',
          borderRadius: '8px',
          color: '#10F5A0',
          fontSize: '12.5px',
          fontWeight: '600',
          marginBottom: '16px'
        }}>
          <Check size={16} />
          <span>SLA Fulfilled: Project completed and approved before delivery deadline.</span>
        </div>
      );
    }

    if (diffDays < 0) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          background: 'rgba(244, 63, 94, 0.08)',
          border: '1px solid rgba(244, 63, 94, 0.3)',
          borderRadius: '8px',
          color: '#FDA4AF',
          fontSize: '12.5px',
          fontWeight: '600',
          marginBottom: '16px'
        }}>
          <AlertCircle size={16} />
          <span>⚠️ SLA OVERDUE: This project is overdue by {Math.abs(diffDays)} day(s)! Immediate delivery review is required.</span>
        </div>
      );
    }

    if (diffDays <= 2) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          background: 'rgba(251, 191, 36, 0.08)',
          border: '1px solid rgba(251, 191, 36, 0.3)',
          borderRadius: '8px',
          color: '#FBBF24',
          fontSize: '12.5px',
          fontWeight: '600',
          marginBottom: '16px'
        }}>
          <Clock size={16} />
          <span>⏰ SLA WARNING: Project is due in {diffDays} day(s). Completion scheduled for format export.</span>
        </div>
      );
    }

    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '10px 14px',
        background: 'rgba(0, 212, 255, 0.05)',
        border: '1px solid rgba(0, 212, 255, 0.25)',
        borderRadius: '8px',
        color: '#00D4FF',
        fontSize: '12.5px',
        fontWeight: '600',
        marginBottom: '16px'
      }}>
        <Calendar size={16} />
        <span>📅 Project SLA Status: Safe ({diffDays} days remaining to deadline).</span>
      </div>
    );
  };

  // --- Professional Approval PDF Certificate ---
  const generateCertificatePdf = () => {
    if (!project) return;
    
    // Create new A4 document
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const w = 210;
    const h = 297;

    // Draw premium dark void background borders
    doc.setFillColor(7, 8, 15);
    doc.rect(0, 0, w, h, 'F');

    // Draw primary border
    doc.setDrawColor(124, 58, 237); // primary #7C3AED
    doc.setLineWidth(1.5);
    doc.rect(10, 10, w - 20, h - 20, 'D');

    // Draw secondary border
    doc.setDrawColor(0, 212, 255); // secondary #00D4FF
    doc.setLineWidth(0.5);
    doc.rect(12, 12, w - 24, h - 24, 'D');

    // Header title
    doc.setTextColor(240, 244, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('DIGIQUEST STUDIO', w / 2, 35, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(124, 58, 237);
    doc.text('POST-PRODUCTION RELEASE & DELIVERY CONFORMANCE', w / 2, 41, { align: 'center' });

    // Decorative line
    doc.setDrawColor(255, 255, 255, 0.1);
    doc.setLineWidth(0.5);
    doc.line(20, 48, w - 20, 48);

    // Title
    doc.setTextColor(240, 244, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('CERTIFICATE OF FINAL APPROVAL', w / 2, 60, { align: 'center' });

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(150, 160, 185);
    doc.text('This document certifies that the media asset described below has completed all required', w / 2, 68, { align: 'center' });
    doc.text('post-production quality gates and is officially signed off by the distributor coordinator.', w / 2, 73, { align: 'center' });

    // Project Details Panel
    doc.setFillColor(255, 255, 255, 0.03);
    doc.rect(20, 82, w - 40, 46, 'F');
    doc.setDrawColor(255, 255, 255, 0.08);
    doc.rect(20, 82, w - 40, 46, 'D');

    doc.setTextColor(0, 212, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('PROJECT METADATA', 25, 90);

    doc.setTextColor(240, 244, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Project Title:', 25, 98);
    doc.setFont('Helvetica', 'normal');
    doc.text(project.projectName, 55, 98);

    doc.setFont('Helvetica', 'bold');
    doc.text('Distributor Client:', 25, 105);
    doc.setFont('Helvetica', 'normal');
    doc.text(project.clientName, 55, 105);

    doc.setFont('Helvetica', 'bold');
    doc.text('Completion Date:', 25, 112);
    doc.setFont('Helvetica', 'normal');
    const appTime = project.approvalTimestamp ? new Date(project.approvalTimestamp).toLocaleString('en-IN') : new Date().toLocaleString('en-IN');
    doc.text(appTime, 55, 112);

    doc.setFont('Helvetica', 'bold');
    doc.text('Satisfaction Rating:', 25, 119);
    doc.setFont('Helvetica', 'normal');
    const stars = project.approvalRating ? '★'.repeat(project.approvalRating) + '☆'.repeat(5 - project.approvalRating) : '5 / 5 Stars';
    doc.text(stars, 55, 119);

    // Quality Checklist table
    doc.setTextColor(124, 58, 237);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('COMPLETED QUALITY CHECKS', 25, 142);

    const checklistItems = [
      { name: 'Colour Grading Conformance', val: project.colourGrading },
      { name: 'Audio Mix & mastering (Loudness compliance)', val: project.audioMix },
      { name: 'Subtitles & Captions synchronization', val: project.subtitle },
      { name: 'Master Format conversion & delivery encode', val: project.formatConversion },
      { name: 'Client sign-off authorization', val: project.clientSignoff }
    ];

    let checkY = 150;
    checklistItems.forEach(item => {
      if (item.val === 1) {
        doc.setTextColor(16, 245, 160); // green
        doc.setFont('Helvetica', 'bold');
        doc.text('[ PASS ]', 25, checkY);
      } else {
        doc.setTextColor(244, 63, 94); // red
        doc.setFont('Helvetica', 'bold');
        doc.text('[ PEND ]', 25, checkY);
      }
      doc.setTextColor(240, 244, 255);
      doc.setFont('Helvetica', 'normal');
      doc.text(item.name, 45, checkY);
      checkY += 8;
    });

    // Sign-off panel
    doc.setFillColor(255, 255, 255, 0.03);
    doc.rect(20, 196, w - 40, 48, 'F');
    doc.rect(20, 196, w - 40, 48, 'D');

    doc.setTextColor(0, 212, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('AUTHORIZED DISTRIBUTOR SIGNATURE', 25, 203);

    doc.setTextColor(240, 244, 255);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Signee Name:  ${project.approverName || 'N/A'}`, 25, 211);
    doc.text(`Designation:   ${project.approverDesignation || 'N/A'}`, 25, 218);
    doc.text(`Timestamp:     ${appTime}`, 25, 225);

    // Signature PNG
    if (project.approvalSignature) {
      try {
        doc.addImage(project.approvalSignature, 'PNG', 120, 200, 50, 20);
      } catch (e) {
        console.error('Failed to embed signature in PDF:', e);
      }
    }

    // Digital Seal
    const sealX = w - 45;
    const sealY = 90;
    doc.setDrawColor(251, 191, 36); // Gold
    doc.setLineWidth(1);
    doc.circle(sealX, sealY, 18, 'D');

    doc.setDrawColor(251, 191, 36);
    doc.setLineWidth(0.5);
    doc.circle(sealX, sealY, 15, 'D');

    doc.setTextColor(251, 191, 36);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7);
    doc.text('DIGIQUEST', sealX, sealY - 4, { align: 'center' });
    doc.setFontSize(6);
    doc.text('VERIFIED', sealX, sealY + 1, { align: 'center' });
    doc.setFontSize(5);
    doc.text('DELIVERY SEAL', sealX, sealY + 6, { align: 'center' });

    doc.save(`digiquest-approval-certificate-${project.projectName.replace(/\s+/g, '_')}.pdf`);
  };

  // --- Admin Actions: Upload Deliverable ---
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Check extension
    const allowedExtensions = ['mov', 'mp4', 'wav', 'pdf', 'srt'];
    const fileExtension = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.includes(fileExtension)) {
      showAlert('error', 'Unsupported file type. Allowed: MOV, MP4, WAV, PDF, SRT.');
      return;
    }

    setUploading(true);
    try {
      await api.uploadDeliverable(projectId, file);
      showAlert('success', `File "${file.name}" uploaded successfully!`);
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Failed to upload deliverable.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // --- Secure Deliverable Download ---
  const handleFileDownload = async (deliverableId, fileName) => {
    try {
      showAlert('success', `Starting secure download of "${fileName}"...`);
      await api.downloadDeliverable(projectId, deliverableId, fileName);
    } catch (err) {
      showAlert('error', err.message || 'Failed to download file.');
    }
  };

  // --- Admin Actions: Manual Status Change ---
  const handleStatusChange = async (newStatus) => {
    setStatusChanging(true);
    try {
      await api.updateProject(projectId, {
        projectName: project.projectName,
        clientName: project.clientName,
        colourGrading: project.colourGrading,
        audioMix: project.audioMix,
        subtitle: project.subtitle,
        formatConversion: project.formatConversion,
        clientSignoff: project.clientSignoff,
        notes: project.notes,
        deadline: project.deadline,
        status: newStatus,
        priority: project.priority,
        coordinatorId: project.coordinatorId,
        assignedTeam: project.assignedTeam,
        estimatedDelivery: project.estimatedDelivery,
        actualDelivery: project.actualDelivery,
        revisionCount: project.revisionCount
      });
      showAlert('success', `Status transitioned to "${newStatus}"!`);
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Invalid transition or update error.');
    } finally {
      setStatusChanging(false);
    }
  };

  // --- Dynamic Stages Progress Toggle ---
  const handleToggleStage = async (stageId, currentStatus) => {
    if (isClient) {
      showAlert('error', 'Unauthorized: Only DigiQuest producers can toggle delivery checklist items.');
      return;
    }

    const nextStatus = currentStatus === 'Completed' ? 'Pending' : 'Completed';

    try {
      await api.updateProjectStageProgress(projectId, stageId, nextStatus);
      showAlert('success', 'Project milestone updated successfully.');
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Failed to update checklist.');
    }
  };

  // --- Soft Delete Deliverable ---
  const handleDeleteDeliverable = async (deliverableId, name, version) => {
    if (!window.confirm(`Are you sure you want to delete "${name}" (v${version})?`)) {
      return;
    }
    try {
      await api.deleteDeliverable(projectId, deliverableId);
      showAlert('success', `Deliverable "${name}" v${version} deleted.`);
      fetchProjectDetails(false);
    } catch (err) {
      showAlert('error', err.message || 'Failed to delete deliverable.');
    }
  };

  // --- Cinematic Video Preview ---
  const handlePreviewVideo = async (deliverableId, fileName) => {
    setPreviewLoading(true);
    setPreviewVideoName(fileName);
    setPreviewVideoUrl(null);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'}/projects/${projectId}/deliverables/${deliverableId}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Failed to load video file for preview.');
      const blob = await response.blob();
      const objUrl = URL.createObjectURL(blob);
      setPreviewVideoUrl(objUrl);
    } catch (err) {
      console.error(err);
      showAlert('error', 'Failed to stream video preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleClosePreview = () => {
    if (previewVideoUrl) {
      URL.revokeObjectURL(previewVideoUrl);
    }
    setPreviewVideoUrl(null);
    setPreviewVideoName('');
  };

  // --- Delete Project ---
  const handleDeleteProject = async () => {
    const confirmDelete = window.confirm(`Are you sure you want to permanently delete project "${project.projectName}"?`);
    if (!confirmDelete) return;

    try {
      await api.deleteProject(projectId);
      showAlert('success', 'Project deleted.');
      setTimeout(() => {
        navigate('/admin/dashboard');
      }, 1000);
    } catch (err) {
      showAlert('error', err.message || 'Failed to delete project.');
    }
  };

  // --- Project settings save ---
  const handleSaveChanges = async (e) => {
    e.preventDefault();
    setEditError('');

    if (!editedProject.projectName.trim()) {
      setEditError('Project Title is required.');
      return;
    }
    if (!editedProject.clientName.trim()) {
      setEditError('Client Name is required.');
      return;
    }

    setSaveLoading(true);
    try {
      await api.updateProject(projectId, {
        projectName: editedProject.projectName,
        clientName: editedProject.clientName,
        colourGrading: project.colourGrading,
        audioMix: project.audioMix,
        subtitle: project.subtitle,
        formatConversion: project.formatConversion,
        clientSignoff: project.clientSignoff,
        notes: editedProject.notes,
        deadline: editedProject.deadline,
        priority: editedProject.priority,
        coordinatorId: editedProject.coordinatorId ? parseInt(editedProject.coordinatorId, 10) : null,
        assignedTeam: JSON.stringify(editedProject.assignedTeam),
        estimatedDelivery: editedProject.estimatedDelivery
      });
      setIsEditing(false);
      showAlert('success', 'Project settings updated successfully!');
      fetchProjectDetails(false);
    } catch (err) {
      setEditError(err.message || 'Failed to update project settings.');
    } finally {
      setSaveLoading(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Approved': return 'status-approved';
      case 'Ready For Review': return 'status-completed';
      case 'In Progress': return 'status-pending';
      case 'Revision Required': return 'status-pending'; // red colored badge handled by CSS/theme
      default: return 'status-pending';
    }
  };

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return 'No Deadline Set';
    try {
      const standardizedStr = dateStr.includes(' ') && !dateStr.includes('T')
        ? dateStr.replace(' ', 'T')
        : dateStr;
      const date = new Date(standardizedStr);
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const getMilestones = () => {
    try {
      if (project.milestones) {
        return JSON.parse(project.milestones);
      }
    } catch {
      // fallback
    }
    return [
      { id: 1, title: 'Colour Grading Completed', status: project.colourGrading ? 'Completed' : 'Pending' },
      { id: 2, title: 'Audio Mix Rendered', status: project.audioMix ? 'Completed' : 'Pending' },
      { id: 3, title: 'Subtitles Burn-in validated', status: project.subtitle ? 'Completed' : 'Pending' },
      { id: 4, title: 'Master Formats Exported', status: project.formatConversion ? 'Completed' : 'Pending' },
      { id: 5, title: 'Distributor Sign-off Received', status: project.clientSignoff ? 'Completed' : 'Pending' }
    ];
  };

  const handleBack = () => {
    if (userRole === 'admin') {
      navigate('/admin/dashboard');
    } else {
      navigate('/client/dashboard');
    }
  };

  if (loading) {
    return (
      <div className="loading-state-details">
        <RefreshCw className="loading-spinner" />
        <p>Loading project workspace details...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="alert-message error" style={{ margin: '32px' }}>
        <AlertCircle className="alert-icon" />
        <div className="alert-text">
          <p>{error || 'Project not found.'}</p>
          <button onClick={handleBack} className="btn-outline">Go back to Workspace</button>
        </div>
      </div>
    );
  }

  return (
    <div className="project-details-page animate-fade-in">
      {/* Top action toolbar */}
      <div className="details-toolbar premium-glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn-back" onClick={handleBack}>
          <ArrowLeft className="toolbar-icon" />
          <span>Back to Workspace</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <ThemeSelector />
          <div style={{ height: '20px', width: '1px', background: 'var(--border-color)' }}></div>
          <div style={{ display: 'flex', gap: '10px' }}>
            {userRole === 'admin' && (
              <>
                {!isEditing ? (
                  <button className="btn-outline" onClick={() => setIsEditing(true)}>
                    <Edit2 className="toolbar-icon" />
                    <span>Edit Details</span>
                  </button>
                ) : (
                  <button className="btn-outline" onClick={() => { setIsEditing(false); setEditError(''); }}>
                    <Eye className="toolbar-icon" />
                    <span>View Details</span>
                  </button>
                )}

                <button 
                  className="btn-outline delete-btn-outline" 
                  onClick={handleDeleteProject}
                  style={{ borderColor: 'rgba(244, 63, 94, 0.4)', color: '#F43F5E' }}
                >
                  <Trash2 className="toolbar-icon" style={{ color: '#F43F5E' }} />
                  <span>Delete Track</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Toast notifications */}
      {alert.message && (
        <div className={`notification-toast ${alert.type} animate-slide-up`}>
          <AlertCircle className="toast-icon" />
          <span>{alert.message}</span>
        </div>
      )}

      {/* Standalone SLA Alert Banner */}
      {getSLAAlertWidget()}

      {/* Main Content Grid */}
      <div className="details-grid">
        
        {/* Left Hand Column: Info, Checklist, Milestones */}
        <div className="details-main-column">
          
          {/* A. Info Card */}
          <div className="card details-info-card premium-glass-card">
            {!isEditing ? (
              <div className="view-info-container">
                <div className="info-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <h2 className="project-name-detail" style={{ margin: '0' }}>{project.projectName}</h2>
                  {userRole === 'admin' ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="meta-label" style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: '750', opacity: 0.8 }}>Workflow:</span>
                      <select
                        value={project.status}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        disabled={statusChanging}
                        style={{
                          background: 'rgba(15, 23, 42, 0.7)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-primary)',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '12.5px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          outline: 'none'
                        }}
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Ready For Review">Ready For Review</option>
                        <option value="Approved">Approved</option>
                        <option value="Revision Required">Revision Required</option>
                      </select>
                    </div>
                  ) : (
                    <span className={`status-badge large ${getStatusBadgeClass(project.status)}`}>
                      {project.status}
                    </span>
                  )}
                </div>

                <div className="metadata-rows">
                  <div className="meta-row">
                    <User className="meta-icon" />
                    <span className="meta-label">Project UID:</span>
                    <strong className="meta-value" style={{ color: 'var(--primary)' }}>{project.projectUid || 'N/A'}</strong>
                  </div>
                  <div className="meta-row">
                    <AlertCircle className="meta-icon" />
                    <span className="meta-label">Priority:</span>
                    <strong className="meta-value" style={{ 
                      color: project.priority === 'Critical' ? '#EF4444' : project.priority === 'High' ? '#FBBF24' : '#10F5A0' 
                    }}>{project.priority || 'Medium'}</strong>
                  </div>
                  <div className="meta-row">
                    <User className="meta-icon" />
                    <span className="meta-label">Client Studio:</span>
                    <strong className="meta-value">{project.clientName}</strong>
                  </div>
                  <div className="meta-row">
                    <Calendar className="meta-icon" />
                    <span className="meta-label">Estimated Delivery:</span>
                    <strong className="meta-value">{formatDate(project.estimatedDelivery)}</strong>
                  </div>
                  <div className="meta-row">
                    <Calendar className="meta-icon" />
                    <span className="meta-label">Contractual SLA Deadline:</span>
                    <strong className="meta-value" style={{ color: '#818CF8' }}>{formatDate(project.deadline)}</strong>
                  </div>
                  <div className="meta-row">
                    <User className="meta-icon" />
                    <span className="meta-label">Lead Coordinator:</span>
                    <strong className="meta-value">
                      {adminsList.find(a => a.id === project.coordinatorId)?.username || (project.coordinatorId ? `ID: ${project.coordinatorId}` : 'Unassigned')}
                    </strong>
                  </div>
                  <div className="meta-row">
                    <Users className="meta-icon" />
                    <span className="meta-label">Assigned Team:</span>
                    <strong className="meta-value">
                      {(() => {
                        try {
                          const t = JSON.parse(project.assignedTeam || '[]');
                          return t.length > 0 ? t.join(', ') : 'Unassigned';
                        } catch {
                          return project.assignedTeam || 'Unassigned';
                        }
                      })()}
                    </strong>
                  </div>
                  <div className="meta-row">
                    <Clock className="meta-icon" />
                    <span className="meta-label">Last Synchronization:</span>
                    <span className="meta-value">
                      {new Date(project.updatedAt).toLocaleString('en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>

                {project.notes && (
                  <div className="notes-box">
                    <h4>
                      <FileText className="notes-header-icon" />
                      Scope Details & Technical Specifications
                    </h4>
                    <p>{project.notes}</p>
                  </div>
                )}
              </div>
            ) : (
              // Edit Info Form (Admin Only)
              <form onSubmit={handleSaveChanges} className="edit-info-form">
                <h2>Edit Track Information</h2>

                {editError && (
                  <div className="form-error-banner">
                    <AlertCircle className="form-error-icon" />
                    <span>{editError}</span>
                  </div>
                )}

                <div className="form-group">
                  <label>Project Title *</label>
                  <input
                    type="text"
                    value={editedProject.projectName}
                    onChange={(e) => setEditedProject({ ...editedProject, projectName: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Client Studio Name *</label>
                  <input
                    type="text"
                    value={editedProject.clientName}
                    onChange={(e) => setEditedProject({ ...editedProject, clientName: e.target.value })}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label>Priority Level</label>
                    <select
                      value={editedProject.priority}
                      onChange={(e) => setEditedProject({ ...editedProject, priority: e.target.value })}
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Lead Coordinator</label>
                    <select
                      value={editedProject.coordinatorId}
                      onChange={(e) => setEditedProject({ ...editedProject, coordinatorId: e.target.value })}
                    >
                      <option value="">-- Unassigned --</option>
                      {adminsList.map(a => (
                        <option key={a.id} value={a.id}>{a.username}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label>Estimated Internal Delivery</label>
                    <input
                      type="date"
                      value={editedProject.estimatedDelivery}
                      onChange={(e) => setEditedProject({ ...editedProject, estimatedDelivery: e.target.value })}
                    />
                  </div>

                  <div className="form-group">
                    <label>Contractual SLA Deadline</label>
                    <input
                      type="date"
                      value={editedProject.deadline}
                      onChange={(e) => setEditedProject({ ...editedProject, deadline: e.target.value })}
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
                          checked={editedProject.assignedTeam.includes(tm.username)} 
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setEditedProject(prev => {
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
                  </div>
                </div>

                <div className="form-group">
                  <label>Scope Specifications & Notes</label>
                  <textarea
                    rows="3"
                    value={editedProject.notes}
                    onChange={(e) => setEditedProject({ ...editedProject, notes: e.target.value })}
                  />
                </div>

                <div className="edit-form-actions">
                  <button type="button" className="btn-secondary" onClick={() => { setIsEditing(false); setEditError(''); }}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary-glow" disabled={saveLoading}>
                    <span>{saveLoading ? 'Saving Changes...' : 'Save Settings'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* B. Milestones Timeline Visual */}
          <div className="card details-timeline-visual-card premium-glass-card">
            <h3>Delivery Milestones Timeline</h3>
            <div className="milestone-visual-timeline">
              {getMilestones().map((m, idx) => {
                const isCompleted = m.status === 'Completed';
                return (
                  <div key={idx} className={`milestone-node ${isCompleted ? 'active' : ''}`}>
                    <div className="node-icon-circle">
                      {isCompleted ? <Check size={12} /> : <Circle size={8} />}
                    </div>
                    <div className="node-content">
                      <h4>{m.title}</h4>
                      {m.date ? (
                        <span className="node-date">Done: {formatDate(m.date)}</span>
                      ) : (
                        <span className="node-date pending">Pending Sync</span>
                      )}
                    </div>
                    {idx < getMilestones().length - 1 && <div className="timeline-segment-line"></div>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Internal Team Notes (Admin only) */}
          {['super_admin', 'admin'].includes(userRole) && (
            <div className="card admin-notes-card premium-glass-card" style={{ marginBottom: '24px' }}>
              <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', color: 'var(--text-primary)' }}>Internal Coordinator Notes</h3>
              <p className="checklist-subtext" style={{ margin: '0 0 12px 0' }}>These notes are strictly internal and are never visible to clients.</p>
              <textarea
                rows="4"
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Add internal production notes, reminders, or coordinator sync details here..."
                style={{
                  width: '100%',
                  background: 'rgba(5, 7, 15, 0.5)',
                  border: '1px solid var(--border-glass)',
                  color: 'var(--text-primary)',
                  padding: '10px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  outline: 'none',
                  resize: 'vertical'
                }}
              />
              <button
                onClick={handleSaveInternalNotes}
                className="btn-primary"
                style={{
                  marginTop: '12px',
                  fontSize: '12.5px',
                  padding: '6px 14px',
                  background: 'linear-gradient(135deg, var(--violet-glow) 0%, #6D28D9 100%)',
                  border: 'none',
                  borderRadius: '6px',
                  color: '#F0F4FF',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                Save Internal Notes
              </button>
            </div>
          )}

          {/* Certificate Download Card */}
          {project.status === 'Approved' && (
            <div className="card details-certificate-download-card premium-glass-card animate-fade-in" style={{
              background: 'rgba(251, 191, 36, 0.03)',
              border: '1px solid rgba(251, 191, 36, 0.2)',
              padding: '20px',
              marginBottom: '24px'
            }}>
              <h3 style={{ color: '#FBBF24', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 8px 0', fontSize: '15px' }}>
                <ShieldCheck size={18} />
                <span>Media Release Conformance Certified</span>
              </h3>
              <p style={{ fontSize: '13px', margin: '0 0 16px 0', opacity: 0.85, lineHeight: '1.4' }}>
                This asset was officially approved and digitally signed off by <strong>{project.approverName}</strong> ({project.approverDesignation}) on {project.approvalTimestamp ? new Date(project.approvalTimestamp).toLocaleString('en-IN') : 'Completion Date'}. A verified quality seal has been appended.
              </p>
              <button 
                onClick={generateCertificatePdf} 
                className="btn-primary" 
                style={{
                  background: 'linear-gradient(135deg, #FBBF24 0%, #D97706 100%)',
                  border: 'none',
                  color: '#07080F',
                  fontWeight: '700',
                  boxShadow: '0 2px 8px rgba(251, 191, 36, 0.2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Download size={14} />
                <span>Download Conformance Certificate (PDF)</span>
              </button>
            </div>
          )}

          {/* Client Review Panel */}
          {isClient && project.status === 'Ready For Review' && (
            <div className="card client-review-action-card premium-glass-card animate-slide-up" style={{ border: '1px solid rgba(168, 85, 247, 0.3)', background: 'rgba(168, 85, 247, 0.05)', padding: '20px', marginBottom: '24px' }}>
              <h3 style={{ color: '#C084FC', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 10px 0', fontSize: '15px', fontWeight: '700' }}>
                <AlertCircle size={18} />
                <span>Review Required: Approve Print or Request Revisions</span>
              </h3>
              <p style={{ fontSize: '13px', margin: '0 0 16px 0', opacity: '0.85', lineHeight: '1.4' }}>
                The post-production team has marked this project as <strong>Ready for Review</strong>. Please inspect the deliverables below. You can choose to approve and sign off, or submit detailed revision feedback.
              </p>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                {userRole === 'client_reviewer' ? (
                  <>
                    <button 
                      className="btn-primary disabled" 
                      disabled
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', cursor: 'not-allowed', color: 'rgba(255,255,255,0.3)' }}
                      title="Final Sign-off is restricted to Client Coordinators"
                    >
                      <span>Approve & Sign-off</span>
                    </button>
                    <span style={{ color: '#FDA4AF', fontSize: '12.5px' }}>⚠️ Sign-off restricted to coordinators.</span>
                  </>
                ) : (
                  <button 
                    className="btn-primary" 
                    onClick={() => setApproveModalOpen(true)}
                    disabled={actionLoading}
                    style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', border: 'none', boxShadow: '0 2px 8px rgba(16, 185, 129, 0.2)' }}
                  >
                    <span>Approve & Sign-off</span>
                  </button>
                )}
                <button 
                  className="btn-outline" 
                  onClick={() => setRejectModalOpen(true)}
                  disabled={actionLoading}
                  style={{ borderColor: 'rgba(244, 63, 94, 0.4)', color: '#F43F5E' }}
                >
                  <span>Request Revisions...</span>
                </button>
              </div>
            </div>
          )}

          {/* C. Checklist Controls Panel */}
          <div className="card details-checklist-card premium-glass-card">
            <h2>Post-Production Quality Gates Checklist</h2>
            <p className="checklist-subtext">
              {isAdmin 
                ? 'Toggle individual items to update checklist status.' 
                : 'View checklist task states. Only Client Coordinator is authorized to sign off.'}
            </p>

            <div className="checklist-items-list">
              {projectStages.map((stage, idx) => {
                const orderNum = String(idx + 1).padStart(2, '0');
                const isSliderActive = stage.status === 'Completed';
                const isSliderDisabled = isClient;
                
                return (
                  <div key={stage.stageId} className="checklist-toggle-item">
                    <div className="task-info">
                      <span className="task-index">{orderNum}</span>
                      <div>
                        <h4>{stage.name}</h4>
                        <p>
                          {stage.completedAt 
                            ? `Completed by ${stage.completedBy || 'System'} on ${new Date(stage.completedAt).toLocaleDateString('en-IN')}` 
                            : 'Status: Pending completion.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`toggle-slider ${isSliderActive ? 'active' : ''} ${isSliderDisabled ? 'disabled' : ''}`}
                      onClick={() => handleToggleStage(stage.stageId, stage.status)}
                      disabled={isSliderDisabled}
                    >
                      <div className="slider-handle"></div>
                    </button>
                  </div>
                );
              })}
              {projectStages.length === 0 && (
                <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic', padding: '16px 0', fontSize: '13px' }}>
                  No stages loaded for this project track.
                </div>
              )}
            </div>
          </div>

          {/* D. Deliverables & Attachments Section */}
          <div className="card details-attachments-card premium-glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
              <div>
                <h3 style={{ margin: 0 }}>Project Deliverables & Master Releases</h3>
                <p className="checklist-subtext" style={{ margin: 0 }}>Official master file releases. Supported format files: MOV, MP4, WAV, PDF, SRT.</p>
              </div>
              {deliverables.length > 0 && (
                <button 
                  onClick={handleDownloadAll} 
                  className="btn-outline" 
                  style={{ fontSize: '12.5px', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={13} />
                  <span>Download All (ZIP)</span>
                </button>
              )}
            </div>
            
            {deliverables.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', opacity: '0.6', padding: '16px 0' }}>
                <Paperclip size={16} />
                <span style={{ fontSize: '13px', fontStyle: 'italic' }}>No deliverable assets uploaded yet.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
                {Object.entries(
                  deliverables.reduce((acc, curr) => {
                    if (curr.status === 'Deleted') return acc;
                    if (!acc[curr.fileName]) acc[curr.fileName] = [];
                    acc[curr.fileName].push(curr);
                    return acc;
                  }, {})
                ).map(([name, versions]) => {
                  if (versions.length === 0) return null;
                  versions.sort((a, b) => b.versionNumber - a.versionNumber);
                  const latest = versions[0];
                  
                  return (
                    <div key={name} style={{
                      background: 'rgba(5, 7, 15, 0.35)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Paperclip size={16} style={{ color: 'var(--primary)' }} />
                          <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-primary)' }}>{name}</span>
                          <span style={{
                            fontSize: '9.5px',
                            fontWeight: '800',
                            padding: '1.5px 5px',
                            borderRadius: '4px',
                            background: 'rgba(99, 102, 241, 0.15)',
                            color: '#818CF8'
                          }}>
                            v{latest.versionNumber} (LATEST)
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {/* Video Preview */}
                          {['mp4', 'webm', 'ogg'].includes(latest.fileName.split('.').pop().toLowerCase()) && (
                            <button 
                              onClick={() => handlePreviewVideo(latest.id, latest.fileName)}
                              title="Preview video asset"
                              style={{
                                background: 'rgba(59, 130, 246, 0.15)',
                                border: '1px solid rgba(59, 130, 246, 0.25)',
                                borderRadius: '50%',
                                width: '28px',
                                height: '28px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                color: '#3B82F6'
                              }}
                            >
                              <Eye size={13} />
                            </button>
                          )}
                          {/* Soft Delete */}
                          {isAdmin && (
                            <button 
                              onClick={() => handleDeleteDeliverable(latest.id, latest.fileName, latest.versionNumber)}
                              title="Soft delete version"
                              style={{
                                background: 'rgba(244, 63, 94, 0.05)',
                                border: '1px solid rgba(244, 63, 94, 0.2)',
                                borderRadius: '50%',
                                width: '28px',
                                height: '28px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                                color: '#FDA4AF'
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                          <button 
                            className="btn-file-dl" 
                            onClick={() => handleFileDownload(latest.id, latest.fileName)}
                            title="Download latest version"
                            style={{
                              background: 'rgba(255, 255, 255, 0.03)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '50%',
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              color: 'var(--text-primary)'
                            }}
                          >
                            <Download size={13} />
                          </button>
                        </div>
                      </div>

                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', opacity: '0.8' }}>
                        Uploaded by <strong>{latest.uploadedBy}</strong> on {new Date(latest.uploadDate).toLocaleDateString('en-IN', {
                          day: '2-digit', month: 'short', year: 'numeric'
                        })}
                      </div>

                      {/* Version History Collapsible / List if there are older versions */}
                      {versions.length > 1 && (
                        <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed rgba(255,255,255,0.06)' }}>
                          <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
                            Version History:
                          </span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                            {versions.slice(1).map(v => (
                              <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', padding: '4px 6px', background: 'rgba(255,255,255,0.01)', borderRadius: '4px' }}>
                                <span style={{ color: 'var(--text-secondary)' }}>
                                  v{v.versionNumber} — Uploaded by {v.uploadedBy} on {new Date(v.uploadDate).toLocaleDateString('en-IN')}
                                </span>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                  {['mp4', 'webm', 'ogg'].includes(v.fileName.split('.').pop().toLowerCase()) && (
                                    <button 
                                      onClick={() => handlePreviewVideo(v.id, v.fileName)}
                                      style={{ background: 'none', border: 'none', color: '#3B82F6', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline' }}
                                    >
                                      Preview
                                    </button>
                                  )}
                                  {isAdmin && (
                                    <button 
                                      onClick={() => handleDeleteDeliverable(v.id, v.fileName, v.versionNumber)}
                                      style={{ background: 'none', border: 'none', color: '#FDA4AF', cursor: 'pointer', fontSize: '11px', textDecoration: 'underline' }}
                                    >
                                      Delete
                                    </button>
                                  )}
                                  <button 
                                    onClick={() => handleFileDownload(v.id, v.fileName)}
                                    style={{
                                      background: 'none',
                                      border: 'none',
                                      color: 'var(--primary)',
                                      cursor: 'pointer',
                                      padding: '0',
                                      fontSize: '11px',
                                      textDecoration: 'underline'
                                    }}
                                  >
                                    Download
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Admin Upload block */}
            {isAdmin && (
              <div style={{ marginTop: '20px', borderTop: '1px dashed rgba(255,255,255,0.08)', paddingTop: '16px' }}>
                <h4 style={{ fontSize: '12.5px', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '8px' }}>Upload Master Deliverable</h4>
                <div style={{ position: 'relative' }}>
                  <div className="attachment-file-pill upload-placeholder" style={{ cursor: 'pointer', position: 'relative', display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(99, 102, 241, 0.03)', border: '1px dashed rgba(99, 102, 241, 0.25)', padding: '12px', borderRadius: '8px' }}>
                    <Upload size={16} className="file-icon" style={{ color: 'var(--primary)' }} />
                    <div className="file-info-col" style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ color: 'var(--primary)', fontWeight: '650', fontSize: '13px' }}>
                        {uploading ? 'Processing File Upload...' : 'Select or drop master package file'}
                      </span>
                      <small style={{ fontSize: '11px', color: 'var(--text-secondary)', opacity: '0.6' }}>Supported: MOV, MP4, WAV, PDF, SRT (v1, v2 auto-incremented)</small>
                    </div>
                    <input
                      type="file"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        opacity: 0,
                        cursor: 'pointer'
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Right Hand Column: Feedback comments & Audit Log History */}
        <div className="details-side-column">
          {/* A. Revision Comments Section */}
          <div className="card details-comments-card premium-glass-card" style={{ padding: '0', overflow: 'hidden' }}>
            <CommentsSection 
              projectId={projectId} 
              currentRole={userRole} 
            />
          </div>

          {/* B. Client Review History */}
          <div className="card details-reviews-card premium-glass-card">
            <h2>Client Review History</h2>
            <p className="logs-subtext">Official approvals and change requests submitted by studio coordinators.</p>
            
            {reviews.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', opacity: '0.6', padding: '12px 0' }}>
                <Clock size={16} />
                <span style={{ fontSize: '13px', fontStyle: 'italic' }}>No official reviews submitted yet.</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '14px' }}>
                {reviews.map((rev) => (
                  <div key={rev.id} style={{
                    background: 'rgba(5, 7, 15, 0.35)',
                    border: `1px solid ${rev.action === 'Approved' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)'}`,
                    borderRadius: '8px',
                    padding: '12px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>{rev.reviewerName}</strong>
                      <span style={{
                        fontSize: '9.5px',
                        fontWeight: '700',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: rev.action === 'Approved' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)',
                        color: rev.action === 'Approved' ? '#34D399' : '#FB7185'
                      }}>
                        {rev.action.toUpperCase()}
                      </span>
                    </div>
                    {rev.comments && (
                      <p style={{ fontSize: '12.5px', margin: '8px 0 0 0', color: 'rgba(255,255,255,0.85)', lineHeight: '1.4' }}>
                        "{rev.comments}"
                      </p>
                    )}
                    <small style={{ display: 'block', marginTop: '6px', fontSize: '11px', color: 'var(--text-secondary)', opacity: '0.6' }}>
                      Submitted on: {new Date(rev.reviewDate).toLocaleString('en-IN', {
                        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* C. Audit logs list */}
          <div className="card details-logs-card premium-glass-card">
            <h2>Activity Audit Trail</h2>
            <p className="logs-subtext">Chronological track of project creation, edits, and checklist changes.</p>
            <AuditLogsList logs={auditLogs} />
          </div>
        </div>

      </div>

      {/* Reject Modal dialog */}
      {rejectModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel-glow">
            <div className="modal-header">
              <h2>Submit Revision Request</h2>
              <button className="btn-close" onClick={() => setRejectModalOpen(false)}>
                <X />
              </button>
            </div>
            <form onSubmit={handleRejectProject}>
              <div className="modal-body">
                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label>Revision Category *</label>
                  <select
                    value={rejectCategory}
                    onChange={(e) => setRejectCategory(e.target.value)}
                    style={{
                      width: '100%',
                      background: 'rgba(5, 7, 15, 0.8)',
                      border: '1px solid var(--border-glass)',
                      color: 'var(--text-primary)',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      fontSize: '13px',
                      outline: 'none',
                      marginTop: '6px'
                    }}
                  >
                    <option value="Audio">Audio</option>
                    <option value="Subtitle">Subtitle</option>
                    <option value="Color Grading">Color Grading</option>
                    <option value="Format Conversion">Format Conversion</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Revision Feedback & Comments *</label>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px', lineHeight: '1.4' }}>
                    Provide explicit notes regarding what elements require correction (e.g., color grade adjustment, subtitle timing alignment, sound mix levels).
                  </p>
                  <textarea
                    rows="4"
                    value={rejectComment}
                    onChange={(e) => setRejectComment(e.target.value)}
                    placeholder="Provide details about the requested changes..."
                    required
                    style={{ background: 'rgba(5,7,15,0.6)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setRejectModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ background: 'linear-gradient(135deg, #F43F5E 0%, #E11D48 100%)', border: 'none' }} disabled={actionLoading}>
                  <span>{actionLoading ? 'Submitting Revisions...' : 'Request Revisions'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Sign-off / Approve Modal */}
      {approveModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content glass-panel-glow" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2>Digital Client Sign-Off & Survey</h2>
              <button className="btn-close" onClick={() => setApproveModalOpen(false)}>
                <X />
              </button>
            </div>
            <form onSubmit={handleApproveForm}>
              <div className="modal-body">
                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <label>Approver Name *</label>
                  <input
                    type="text"
                    value={approverName}
                    onChange={(e) => setApproverName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                    style={{ background: 'rgba(5,7,15,0.6)', color: 'var(--text-primary)' }}
                  />
                </div>
                
                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <label>Designation *</label>
                  <input
                    type="text"
                    value={approverDesignation}
                    onChange={(e) => setApproverDesignation(e.target.value)}
                    placeholder="e.g. Lead Producer, Client Coordinator"
                    required
                    style={{ background: 'rgba(5,7,15,0.6)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <label>Satisfaction Rating *</label>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setSurveyRating(star)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          fontSize: '24px',
                          color: star <= surveyRating ? '#FBBF24' : 'rgba(255,255,255,0.25)',
                          transition: 'color 0.2s',
                          padding: '0 4px'
                        }}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '12px' }}>
                  <label>Optional Survey Feedback</label>
                  <textarea
                    rows="2"
                    value={surveyFeedback}
                    onChange={(e) => setSurveyFeedback(e.target.value)}
                    placeholder="Tell us about your experience..."
                    style={{ background: 'rgba(5,7,15,0.6)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <label>Draw Digital Signature *</label>
                  <div style={{
                    background: 'rgba(5, 7, 15, 0.8)',
                    border: '1px dashed var(--border-glass)',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    marginTop: '6px',
                    position: 'relative'
                  }}>
                    <canvas
                      ref={canvasRef}
                      width={450}
                      height={120}
                      style={{
                        display: 'block',
                        width: '100%',
                        height: '120px',
                        cursor: 'crosshair',
                        touchAction: 'none'
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleClearSignature}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        bottom: '8px',
                        background: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid var(--border-glass)',
                        color: 'var(--text-primary)',
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '10px',
                        cursor: 'pointer'
                      }}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setApproveModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', border: 'none' }} disabled={actionLoading}>
                  <span>{actionLoading ? 'Approving...' : 'Sign-Off & Approve'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIDEO PREVIEW MODAL */}
      {previewVideoUrl && (
        <div className="modal-backdrop" style={{ zIndex: 9999 }}>
          <div className="modal-content glass-panel-glow" style={{ maxWidth: '800px', width: '90%', padding: '20px', background: 'rgba(5, 7, 15, 0.95)', border: '1px solid var(--primary)' }}>
            <div className="modal-header" style={{ marginBottom: '16px' }}>
              <h2 style={{ fontSize: '16px' }}>Cinematic Preview: {previewVideoName}</h2>
              <button className="btn-close" onClick={handleClosePreview}>
                <X />
              </button>
            </div>
            <div className="modal-body" style={{ padding: 0 }}>
              {previewLoading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <RefreshCw className="loading-spinner" />
                  <p style={{ marginTop: '8px' }}>Streaming file from studio...</p>
                </div>
              ) : (
                <video 
                  src={previewVideoUrl} 
                  controls 
                  autoPlay 
                  style={{ width: '100%', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.1)' }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDetails;
