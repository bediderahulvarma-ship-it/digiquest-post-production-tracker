const { Project } = require('../models/projectModel');

// Controller for Reports and Analytics endpoints
const reportController = {
  // Get summary of metrics for charting in frontend, restricted by client if role is CLIENT
  getReportSummary: async (req, res, next) => {
    try {
      let clientName = null;
      if (req.user.role === 'CLIENT') {
        clientName = req.user.clientName;
      }

      // 1. Get status counts
      const counts = await Project.getStatusCounts(clientName);
      const statusDistribution = {
        Pending: counts.pendingProjects,
        'In Progress': counts.inProgressProjects,
        'Ready For Review': counts.readyForReviewProjects,
        Approved: counts.approvedProjects,
        'Revision Required': counts.revisionRequiredProjects
      };

      // 2. Get monthly trend of Completed vs Approved
      const monthlyTrends = await Project.getMonthlyTrends(clientName);

      // 3. Get individual checklist item completion rates
      const checklistCompletionRates = await Project.getChecklistCompletionRates(clientName);

      res.status(200).json({
        statusDistribution,
        monthlyTrends,
        checklistCompletionRates
      });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = reportController;
