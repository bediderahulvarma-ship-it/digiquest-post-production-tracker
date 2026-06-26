import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';
import { Bell, AlertTriangle, CheckCircle2, Info, Trash2 } from 'lucide-react';

const NotificationsCenter = ({ recipient }) => {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await api.getNotifications(recipient);
      setNotifications(data);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  }, [recipient]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchNotifications();
    }, 0);
    // Poll notifications every 30 seconds for dynamic alerts
    const interval = setInterval(fetchNotifications, 30000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [fetchNotifications]);

  // Handle clicking outside of dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => n.read === 0).length;

  const handleMarkAsRead = async (e, id) => {
    e.stopPropagation();
    try {
      await api.markNotificationRead(id);
      fetchNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead(recipient);
      fetchNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    try {
      await api.deleteNotification(id);
      fetchNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'danger':
        return <AlertTriangle className="noti-icon danger" />;
      case 'warning':
        return <AlertTriangle className="noti-icon warning" />;
      case 'success':
        return <CheckCircle2 className="noti-icon success" />;
      default:
        return <Info className="noti-icon info" />;
    }
  };

  return (
    <div className="notifications-center" ref={dropdownRef}>
      <button 
        className={`noti-trigger-btn ${unreadCount > 0 ? 'has-unread' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        title="Notifications Center"
      >
        <Bell className="bell-svg" />
        {unreadCount > 0 && <span className="noti-badge">{unreadCount}</span>}
      </button>

      {isOpen && (
        <div className="noti-dropdown">
          <div className="noti-header">
            <h3>Notifications</h3>
            {unreadCount > 0 && (
              <button className="btn-mark-all-read" onClick={handleMarkAllRead}>
                Mark all as read
              </button>
            )}
          </div>

          <div className="noti-list">
            {notifications.length === 0 ? (
              <div className="empty-noti-state">
                <Bell className="empty-bell" />
                <p>All caught up!</p>
                <span>No alerts or notifications recorded.</span>
              </div>
            ) : (
              notifications.map((noti) => (
                <div 
                  key={noti.id} 
                  className={`noti-item ${noti.read === 0 ? 'unread' : ''}`}
                  onClick={(e) => noti.read === 0 && handleMarkAsRead(e, noti.id)}
                >
                  <div className="noti-icon-container">
                    {getIcon(noti.type)}
                  </div>
                  <div className="noti-content">
                    <p className="noti-message">{noti.message}</p>
                    {noti.projectName && (
                      <span className="noti-project-tag">Project: {noti.projectName}</span>
                    )}
                    <span className="noti-time">
                      {new Date(noti.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="noti-actions">
                    {noti.read === 0 && (
                      <button 
                        className="btn-noti-action" 
                        onClick={(e) => handleMarkAsRead(e, noti.id)}
                        title="Mark as read"
                      >
                        <CheckCircle2 size={13} />
                      </button>
                    )}
                    <button 
                      className="btn-noti-action delete" 
                      onClick={(e) => handleDelete(e, noti.id)}
                      title="Delete notification"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsCenter;
