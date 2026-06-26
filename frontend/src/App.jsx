import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import PortalSelector from './pages/PortalSelector';
import AdminPortal from './pages/AdminPortal';
import ClientPortal from './pages/ClientPortal';
import ProjectDetails from './pages/ProjectDetails';

// Import CSS Stylesheets
import './styles/Variables.css';
import './styles/App.css';
import './styles/Dashboard.css';
import './styles/ProjectDetails.css';

function App() {
  return (
    <Router>
      <Routes>
        {/* Entry Login Select Page */}
        <Route path="/" element={<PortalSelector />} />

        {/* Admin Portal Area */}
        <Route path="/admin/dashboard" element={<AdminPortal />} />
        <Route path="/admin/projects/:id" element={<ProjectDetails />} />

        {/* Client Portal Area */}
        <Route path="/client/dashboard" element={<ClientPortal />} />
        <Route path="/client/projects/:id" element={<ProjectDetails />} />

        {/* Catch-all Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
