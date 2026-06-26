const { Project } = require('../models/projectModel');
const db = require('../database/db');

const dashboardController = {
  // Get summary of projects by status for dashboard cards, filtering by client if role is CLIENT
  getDashboardSummary: async (req, res, next) => {
    try {
      let clientName = null;
      if (req.user.role === 'CLIENT') {
        clientName = req.user.clientName;
      }
      const summary = await Project.getStatusCounts(clientName);
      res.status(200).json(summary);
    } catch (err) {
      next(err);
    }
  },

  // Get interleaved recent activity feed across comments, audit logs, and deliverables
  getActivityFeed: async (req, res, next) => {
    try {
      let clientFilter = '';
      const params = [];
      
      if (req.user.role === 'CLIENT') {
        clientFilter = 'WHERE p.clientName = ?';
        params.push(req.user.clientName, req.user.clientName, req.user.clientName);
      }

      const query = `
        SELECT * FROM (
          SELECT 
            'audit' as type,
            a.id as itemId,
            a.projectId,
            p.projectName,
            p.clientName,
            a.action as message,
            null as extraDetail,
            a.timestamp
          FROM auditLogs a
          JOIN projects p ON a.projectId = p.id
          ${clientFilter}

          UNION ALL

          SELECT 
            'comment' as type,
            c.id as itemId,
            c.projectId,
            p.projectName,
            p.clientName,
            c.author || ' (' || c.role || '): ' || c.content as message,
            CASE WHEN c.category IS NOT NULL THEN 'Category: ' || c.category ELSE null END as extraDetail,
            c.timestamp
          FROM comments c
          JOIN projects p ON c.projectId = p.id
          ${clientFilter}

          UNION ALL

          SELECT 
            'deliverable' as type,
            d.id as itemId,
            d.projectId,
            p.projectName,
            p.clientName,
            'New release uploaded: ' || d.fileName as message,
            'Version: v' || d.versionNumber || ' by ' || d.uploadedBy as extraDetail,
            d.uploadDate as timestamp
          FROM deliverables d
          JOIN projects p ON d.projectId = p.id
          ${clientFilter}
        )
        ORDER BY timestamp DESC
        LIMIT 50
      `;

      db.all(query, params, (err, rows) => {
        if (err) {
          return next(err);
        }
        res.status(200).json(rows);
      });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = dashboardController;
