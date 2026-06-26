import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../services/api';
import { Send, MessageSquare, Clock, CornerDownRight, X, AlertTriangle } from 'lucide-react';

const CommentsSection = ({ projectId, currentRole }) => {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeReplyId, setActiveReplyId] = useState(null);
  const [replyTargetUser, setReplyTargetUser] = useState('');
  const [isRevision, setIsRevision] = useState(false);
  const [category, setCategory] = useState('Audio');
  const messagesEndRef = useRef(null);

  const fetchComments = useCallback(async () => {
    try {
      const data = await api.getComments(projectId);
      setComments(data);
    } catch (err) {
      console.error('Failed to load comments:', err);
    }
  }, [projectId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchComments();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchComments]);

  // Scroll to bottom on updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setLoading(true);
    try {
      await api.createComment(
        projectId, 
        newComment.trim(), 
        activeReplyId, 
        isRevision && !activeReplyId ? category : null, 
        isRevision && !activeReplyId ? 1 : 0
      );
      setNewComment('');
      setActiveReplyId(null);
      setReplyTargetUser('');
      setIsRevision(false);
      await fetchComments();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatCommentDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const handleReplyClick = (commentId, authorName) => {
    setActiveReplyId(commentId);
    setReplyTargetUser(authorName);
    setIsRevision(false); // Replies cannot be direct top-level revision requests
  };

  const cancelReply = () => {
    setActiveReplyId(null);
    setReplyTargetUser('');
  };

  // Group comments: Root comments vs Replies
  const rootComments = comments.filter(c => !c.parentId);
  const repliesByParent = comments.reduce((acc, c) => {
    if (c.parentId) {
      if (!acc[c.parentId]) acc[c.parentId] = [];
      acc[c.parentId].push(c);
    }
    return acc;
  }, {});

  const renderCommentBubble = (comment, isReply = false) => {
    const isAdmin = comment.role === 'admin';
    const isRev = comment.isRevisionRequest === 1;
    
    return (
      <div 
        key={comment.id} 
        className={`comment-bubble-wrapper ${isAdmin ? 'admin-msg' : 'client-msg'} ${isRev ? 'revision-req-msg' : ''}`}
        style={isReply ? { marginLeft: '20px', borderLeft: '2px solid rgba(124, 58, 237, 0.3)', paddingLeft: '12px' } : {}}
      >
        <div className="comment-meta" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {isReply && <CornerDownRight size={12} style={{ color: 'rgba(255,255,255,0.4)' }} />}
            <span className="comment-author" style={{ fontWeight: '600', fontSize: '13px' }}>{comment.author}</span>
            <span className={`comment-role-tag ${isAdmin ? 'role-admin' : 'role-client'}`}>
              {isAdmin ? 'DQ Studio' : 'Client'}
            </span>
          </div>

          {!isReply && (
            <button 
              type="button" 
              onClick={() => handleReplyClick(comment.id, comment.author)}
              className="btn-reply-link"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--cyan-glow)',
                fontSize: '11px',
                cursor: 'pointer',
                opacity: 0.8,
                textDecoration: 'underline'
              }}
            >
              Reply
            </button>
          )}
        </div>
        
        <div className="comment-bubble" style={{ position: 'relative' }}>
          {isRev && (
            <div className="revision-category-badge" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'rgba(244, 63, 94, 0.15)',
              border: '1px solid rgba(244, 63, 94, 0.4)',
              color: '#FDA4AF',
              fontSize: '10px',
              fontWeight: '800',
              padding: '2px 6px',
              borderRadius: '4px',
              marginBottom: '6px',
              textTransform: 'uppercase'
            }}>
              <AlertTriangle size={10} />
              <span>Revision Request: {comment.category}</span>
            </div>
          )}
          <p className="comment-content" style={{ margin: '0', fontSize: '12.5px', lineHeight: '1.4' }}>{comment.content}</p>
          <span className="comment-time" style={{ display: 'flex', alignItems: 'center', marginTop: '4px' }}>
            <Clock size={10} style={{ marginRight: '4px' }} />
            {formatCommentDate(comment.timestamp)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="comments-section-wrapper" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="comments-header" style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MessageSquare size={16} className="comments-header-icon" style={{ color: 'var(--primary)' }} />
        <h3>Project Collaboration Timeline</h3>
      </div>

      <div className="comments-chat-body" style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
        {comments.length === 0 ? (
          <div className="empty-comments-state" style={{ textAlign: 'center', padding: '32px 16px' }}>
            <MessageSquare size={32} className="empty-comments-icon" style={{ opacity: 0.5, margin: '0 auto 8px auto' }} />
            <p style={{ margin: '0', fontSize: '14px', fontWeight: '600' }}>Timeline empty</p>
            <span style={{ fontSize: '12px', opacity: 0.6 }}>No comments or revision requests registered yet.</span>
          </div>
        ) : (
          <div className="comments-list" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {rootComments.map((comment) => (
              <div key={comment.id} className="comment-thread-block">
                {/* Render parent comment */}
                {renderCommentBubble(comment, false)}
                
                {/* Render threaded replies */}
                {repliesByParent[comment.id] && (
                  <div className="replies-container" style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                    {repliesByParent[comment.id].map(reply => renderCommentBubble(reply, true))}
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Reply Context Banner */}
      {activeReplyId && (
        <div className="reply-context-banner" style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'rgba(124, 58, 237, 0.1)',
          borderTop: '1px solid rgba(124, 58, 237, 0.2)',
          padding: '6px 16px',
          fontSize: '11px',
          color: 'var(--text-primary)'
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <CornerDownRight size={12} />
            <span>Replying to <strong>{replyTargetUser}</strong></span>
          </span>
          <button type="button" onClick={cancelReply} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '2px' }}>
            <X size={12} />
          </button>
        </div>
      )}

      {/* Client Feedback Options */}
      {currentRole === 'client' && !activeReplyId && (
        <div className="comments-input-options" style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '4px 16px',
          borderTop: '1px solid var(--border-color)',
          background: 'rgba(5,7,15,0.4)',
          fontSize: '11.5px'
        }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              checked={isRevision} 
              onChange={(e) => setIsRevision(e.target.checked)} 
              style={{ cursor: 'pointer' }}
            />
            <span style={{ color: isRevision ? '#FDA4AF' : 'var(--text-secondary)', fontWeight: isRevision ? '700' : 'normal' }}>
              Submit as Revision Request
            </span>
          </label>

          {isRevision && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: 'auto' }}>
              <span style={{ opacity: 0.6 }}>Category:</span>
              <select 
                value={category} 
                onChange={(e) => setCategory(e.target.value)}
                style={{
                  background: 'rgba(15,23,42,0.8)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  fontSize: '10.5px',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  outline: 'none'
                }}
              >
                <option value="Audio">Audio</option>
                <option value="Subtitle">Subtitle</option>
                <option value="Color Grading">Color Grading</option>
                <option value="Format Conversion">Format Conversion</option>
                <option value="Other">Other</option>
              </select>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="comments-footer" style={{ borderTop: '1px solid var(--border-color)', padding: '10px 16px', display: 'flex', gap: '8px' }}>
        <input
          type="text"
          placeholder={activeReplyId ? "Write a reply..." : (isRevision ? "Provide explicit details about the changes required..." : "Type feedback, suggestions, or comments...")}
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          disabled={loading}
          style={{
            flex: 1,
            background: 'rgba(255,255,255,0.03)',
            border: isRevision && !activeReplyId ? '1px solid rgba(244, 63, 94, 0.4)' : '1px solid var(--border-color)',
            borderRadius: '6px',
            padding: '8px 12px',
            color: 'var(--text-primary)',
            fontSize: '13px',
            outline: 'none'
          }}
        />
        <button 
          type="submit" 
          className="btn-send-comment" 
          disabled={loading || !newComment.trim()}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isRevision && !activeReplyId ? 'linear-gradient(135deg, #F43F5E 0%, #E11D48 100%)' : 'var(--primary-gradient)',
            border: 'none',
            borderRadius: '6px',
            width: '36px',
            height: '36px',
            color: 'white',
            cursor: 'pointer',
            opacity: (loading || !newComment.trim()) ? 0.5 : 1
          }}
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
};

export default CommentsSection;
