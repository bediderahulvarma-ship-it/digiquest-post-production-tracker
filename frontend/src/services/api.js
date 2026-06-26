const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

/**
 * Custom wrapper for fetch requests to handle JSON parsing and clean HTTP error messages
 */
async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const token = localStorage.getItem('token');
  
  // Set default headers
  // If we are sending FormData, do not set Content-Type header to allow browser to generate boundary
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const config = {
    ...options,
    headers
  };

  try {
    const response = await fetch(url, config);
    
    // If download request, return blob or process separately
    if (endpoint.includes('/download')) {
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! Status: ${response.status}`);
      }
      return response;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `HTTP error! Status: ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error(`API Request failed for: ${url}`, error);
    throw error;
  }
}

const api = {
  // --- Auth API ---
  login: async (username, password) => {
    return apiRequest('/users/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
  },

  createClientUser: async (username, password, clientName) => {
    return apiRequest('/users/create-client', {
      method: 'POST',
      body: JSON.stringify({ username, password, clientName })
    });
  },

  getMe: async () => {
    return apiRequest('/users/me');
  },

  // --- Projects API ---
  getProjects: async (search = '', status = '', clientName = '') => {
    let queryParams = [];
    if (search) queryParams.push(`search=${encodeURIComponent(search)}`);
    if (status) queryParams.push(`status=${encodeURIComponent(status)}`);
    if (clientName) queryParams.push(`clientName=${encodeURIComponent(clientName)}`);
    
    const queryString = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
    return apiRequest(`/projects${queryString}`);
  },

  getProjectById: async (id) => {
    return apiRequest(`/projects/${id}`);
  },

  createProject: async (projectName, clientName, notes = '', deadline = '', priority = 'Medium', coordinatorId = null, assignedTeam = null, estimatedDelivery = '') => {
    return apiRequest('/projects', {
      method: 'POST',
      body: JSON.stringify({ projectName, clientName, notes, deadline, priority, coordinatorId, assignedTeam, estimatedDelivery })
    });
  },

  updateProject: async (id, projectData) => {
    return apiRequest(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(projectData)
    });
  },

  patchProjectStatus: async (id, field, value) => {
    return apiRequest(`/projects/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ field, value })
    });
  },

  deleteProject: async (id) => {
    return apiRequest(`/projects/${id}`, {
      method: 'DELETE'
    });
  },

  // --- Client Review Lifecycle API ---
  approveProject: async (id, approvalData) => {
    return apiRequest(`/projects/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(approvalData)
    });
  },

  rejectProject: async (id, comments, category = 'Other') => {
    return apiRequest(`/projects/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ comments, category })
    });
  },

  // --- Deliverables API ---
  getDeliverables: async (projectId) => {
    return apiRequest(`/projects/${projectId}/deliverables`);
  },

  uploadDeliverable: async (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest(`/projects/${projectId}/deliverables`, {
      method: 'POST',
      body: formData
    });
  },

  downloadDeliverable: async (projectId, deliverableId, fileName) => {
    const token = localStorage.getItem('token');
    const url = `${API_BASE_URL}/projects/${projectId}/deliverables/${deliverableId}/download`;
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to download deliverable');
    }

    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  },

  downloadAllDeliverables: async (projectId, projectName) => {
    const token = localStorage.getItem('token');
    const url = `${API_BASE_URL}/projects/${projectId}/deliverables/download-all`;
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to download deliverables ZIP');
    }

    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `project-${projectName.replace(/\s+/g, '_')}-deliverables.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  },

  // --- Customers API ---
  getCustomers: async () => {
    return apiRequest('/customers');
  },

  createCustomer: async (clientName, email = '', phone = '') => {
    return apiRequest('/customers', {
      method: 'POST',
      body: JSON.stringify({ clientName, email, phone })
    });
  },

  // --- Dashboard API ---
  getDashboardSummary: async () => {
    return apiRequest('/dashboard/summary');
  },

  getActivityFeed: async () => {
    return apiRequest('/dashboard/activity-feed');
  },

  // --- Reports API ---
  getReportSummary: async () => {
    return apiRequest('/reports/summary');
  },

  // --- Comments / Feedback API ---
  getComments: async (projectId) => {
    return apiRequest(`/comments?projectId=${projectId}`);
  },

  createComment: async (projectId, content, parentId = null, category = null, isRevisionRequest = 0) => {
    return apiRequest('/comments', {
      method: 'POST',
      body: JSON.stringify({ projectId, content, parentId, category, isRevisionRequest })
    });
  },

  // --- Notifications API ---
  getNotifications: async () => {
    return apiRequest(`/notifications`);
  },

  markNotificationRead: async (id) => {
    return apiRequest(`/notifications/${id}/read`, {
      method: 'PATCH'
    });
  },

  markAllNotificationsRead: async () => {
    return apiRequest('/notifications/read-all', {
      method: 'POST'
    });
  },

  deleteNotification: async (id) => {
    return apiRequest(`/notifications/${id}`, {
      method: 'DELETE'
    });
  },

  // --- Phase 2: User management API ---
  getUsers: async (role = '', clientName = '') => {
    let queryParams = [];
    if (role) queryParams.push(`role=${role}`);
    if (clientName) queryParams.push(`clientName=${clientName}`);
    const qs = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';
    return apiRequest(`/users${qs}`);
  },

  createUser: async (userData) => {
    return apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  },

  deleteUser: async (id) => {
    return apiRequest(`/users/${id}`, {
      method: 'DELETE'
    });
  },

  // --- Phase 2: Company Directory API ---
  updateCustomer: async (id, customerData) => {
    return apiRequest(`/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(customerData)
    });
  },

  deleteCustomer: async (id) => {
    return apiRequest(`/customers/${id}`, {
      method: 'DELETE'
    });
  },

  // --- Phase 2: Company Registration API ---
  registerCompany: async (clientName, email, phone, username, password) => {
    return apiRequest('/registrations/register', {
      method: 'POST',
      body: JSON.stringify({ clientName, email, phone, username, password })
    });
  },

  getRegistrations: async () => {
    return apiRequest('/registrations');
  },

  approveRegistration: async (id) => {
    return apiRequest(`/registrations/${id}/approve`, {
      method: 'POST'
    });
  },

  rejectRegistration: async (id) => {
    return apiRequest(`/registrations/${id}/reject`, {
      method: 'POST'
    });
  },

  // --- Phase 2: Workflow Configs API ---
  getStages: async () => {
    return apiRequest('/workflows/stages');
  },

  createStage: async (name) => {
    return apiRequest('/workflows/stages', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
  },

  renameStage: async (id, name) => {
    return apiRequest(`/workflows/stages/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name })
    });
  },

  deleteStage: async (id) => {
    return apiRequest(`/workflows/stages/${id}`, {
      method: 'DELETE'
    });
  },

  reorderStages: async (stages) => {
    return apiRequest('/workflows/stages/reorder', {
      method: 'POST',
      body: JSON.stringify({ stages })
    });
  },

  getProjectStagesProgress: async (projectId) => {
    return apiRequest(`/workflows/projects/${projectId}/progress`);
  },

  updateProjectStageProgress: async (projectId, stageId, status) => {
    return apiRequest(`/workflows/projects/${projectId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ stageId, status })
    });
  },

  // --- Phase 2: Deliverables soft deletion API ---
  deleteDeliverable: async (projectId, deliverableId) => {
    return apiRequest(`/projects/${projectId}/deliverables/${deliverableId}`, {
      method: 'DELETE'
    });
  }
};

export default api;
