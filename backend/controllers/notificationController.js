const Notification = require('../models/notificationModel');
const { Project } = require('../models/projectModel');

const notificationController = {
  // Get notifications restricted to the logged in user
  getNotifications: async (req, res, next) => {
    try {
      let recipient = 'admin';
      if (req.user.role === 'CLIENT') {
        recipient = req.user.clientName;
      }

      // Dynamic Alert Check: Check projects for overdue or upcoming deadlines
      const projects = await Project.findAll(req.user.role === 'CLIENT' ? { clientName: recipient } : {});
      const now = new Date();
      
      for (const p of projects) {
        if (p.deadline && p.status !== 'Approved') {
          const deadlineDate = new Date(p.deadline);
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const target = new Date(deadlineDate.getFullYear(), deadlineDate.getMonth(), deadlineDate.getDate());
          const diffTime = target - today;
          const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
          
          if (diffDays < 0) {
            // Overdue Alert
            const msg = `ALERT: Project '${p.projectName}' is overdue by ${Math.abs(diffDays)} days! Deadline was ${p.deadline}.`;
            
            const existingAdmin = await Notification.findAll({ recipient: 'admin' });
            const alreadyNotifiedAdmin = existingAdmin.some(n => n.projectId === p.id && n.message.includes('overdue'));
            if (!alreadyNotifiedAdmin) {
              await Notification.create({
                projectId: p.id,
                message: msg,
                type: 'danger',
                recipient: 'admin'
              });
            }

            const existingClient = await Notification.findAll({ recipient: p.clientName });
            const alreadyNotifiedClient = existingClient.some(n => n.projectId === p.id && n.message.includes('overdue'));
            if (!alreadyNotifiedClient) {
              await Notification.create({
                projectId: p.id,
                message: `ALERT: Your project '${p.projectName}' is overdue by ${Math.abs(diffDays)} days! Please review.`,
                type: 'danger',
                recipient: p.clientName
              });
            }
          } else if (diffDays <= 2 && diffDays >= 0) {
            // Upcoming Deadline Alert
            const msg = `Upcoming Deadline: Project '${p.projectName}' is due in ${diffDays} day(s) (${p.deadline}).`;
            
            const existingAdmin = await Notification.findAll({ recipient: 'admin' });
            const alreadyNotifiedAdmin = existingAdmin.some(n => n.projectId === p.id && n.message.includes('due in'));
            if (!alreadyNotifiedAdmin) {
              await Notification.create({
                projectId: p.id,
                message: msg,
                type: 'warning',
                recipient: 'admin'
              });
            }

            const existingClient = await Notification.findAll({ recipient: p.clientName });
            const alreadyNotifiedClient = existingClient.some(n => n.projectId === p.id && n.message.includes('due in'));
            if (!alreadyNotifiedClient) {
              await Notification.create({
                projectId: p.id,
                message: `Upcoming Deadline: Your project '${p.projectName}' is due in ${diffDays} day(s) (${p.deadline}).`,
                type: 'warning',
                recipient: p.clientName
              });
            }
          }
        }
      }

      const notifications = await Notification.findAll({ recipient });
      res.status(200).json(notifications);
    } catch (err) {
      next(err);
    }
  },

  // Mark notification read after verifying ownership
  markAsRead: async (req, res, next) => {
    try {
      const { id } = req.params;
      const notification = await Notification.findById(id);
      if (!notification) {
        return res.status(404).json({ error: 'Notification not found.' });
      }

      // Verify ownership
      const expectedRecipient = req.user.role === 'ADMIN' ? 'admin' : req.user.clientName;
      if (notification.recipient !== expectedRecipient) {
        return res.status(403).json({ error: 'Forbidden. This notification does not belong to you.' });
      }

      await Notification.markAsRead(id);
      res.status(200).json({ message: 'Notification marked as read.' });
    } catch (err) {
      next(err);
    }
  },

  // Mark all notifications read
  markAllRead: async (req, res, next) => {
    try {
      const recipient = req.user.role === 'ADMIN' ? 'admin' : req.user.clientName;
      await Notification.markAllAsRead(recipient);
      res.status(200).json({ message: 'All notifications marked as read.' });
    } catch (err) {
      next(err);
    }
  },

  // Delete notification after ownership check
  deleteNotification: async (req, res, next) => {
    try {
      const { id } = req.params;
      const notification = await Notification.findById(id);
      if (!notification) {
        return res.status(404).json({ error: 'Notification not found.' });
      }

      // Verify ownership
      const expectedRecipient = req.user.role === 'ADMIN' ? 'admin' : req.user.clientName;
      if (notification.recipient !== expectedRecipient) {
        return res.status(403).json({ error: 'Forbidden. This notification does not belong to you.' });
      }

      await Notification.delete(id);
      res.status(200).json({ message: 'Notification deleted.' });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = notificationController;
