// Team Chat — Real-time messaging for hackathon teams
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { chatAPI, teamAPI } from '../utils/api';
import { connectSocket, disconnectSocket } from '../utils/socket';
import { useAuth } from '../context/AuthContext';
import '../styles/TeamChat.css';

const TeamChat = () => {
  const { teamId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [team, setTeam] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Input state
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);

  // Real-time state
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [notification, setNotification] = useState('');

  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isAtBottomRef = useRef(true);

  // Scroll to bottom
  const scrollToBottom = useCallback((force = false) => {
    if (force || isAtBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: force ? 'auto' : 'smooth' });
    }
  }, []);

  // Track if user is at bottom of chat
  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const { scrollTop, scrollHeight, clientHeight } = container;
    isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 60;
  }, []);

  // Load team info + initial messages
  useEffect(() => {
    const init = async () => {
      try {
        const [teamRes, msgRes] = await Promise.all([
          teamAPI.getTeamDetails(teamId),
          chatAPI.getMessages(teamId)
        ]);
        setTeam(teamRes.data.team);
        setMessages(msgRes.data.messages);
        setHasMore(msgRes.data.hasMore);
        setLoading(false);

        // Scroll to bottom after initial load
        setTimeout(() => scrollToBottom(true), 100);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load chat');
        setLoading(false);
      }
    };
    init();
  }, [teamId, scrollToBottom]);

  // Setup socket connection
  useEffect(() => {
    if (!user || loading || error) return;

    const socket = connectSocket();
    socketRef.current = socket;

    // Join the team room
    socket.emit('join-team', teamId);

    // Listen for new messages
    socket.on('new-message', (msg) => {
      setMessages(prev => [...prev, msg]);
      
      // Show notification if message is from someone else and user isn't at bottom
      if (msg.senderID._id !== user.userId && !isAtBottomRef.current) {
        setNotification(`New message from ${msg.senderID.firstName}`);
        setTimeout(() => setNotification(''), 3000);
      }

      setTimeout(() => scrollToBottom(), 50);
    });

    // Online users
    socket.on('online-users', (users) => {
      setOnlineUsers(users);
    });

    // Typing indicators
    socket.on('user-typing', ({ userId, firstName, isTyping }) => {
      if (userId === user.userId) return; // Ignore own typing
      setTypingUsers(prev => {
        if (isTyping) {
          if (!prev.find(u => u.userId === userId)) {
            return [...prev, { userId, firstName }];
          }
          return prev;
        } else {
          return prev.filter(u => u.userId !== userId);
        }
      });
    });

    // Error handling
    socket.on('error', (data) => {
      console.error('Socket error:', data.message);
    });

    return () => {
      socket.emit('leave-team', teamId);
      socket.off('new-message');
      socket.off('online-users');
      socket.off('user-typing');
      socket.off('error');
    };
  }, [teamId, user, loading, error, scrollToBottom]);

  // Load older messages (pagination)
  const loadMoreMessages = async () => {
    if (loadingHistory || !hasMore || messages.length === 0) return;
    setLoadingHistory(true);

    try {
      const oldestMsg = messages[0];
      const res = await chatAPI.getMessages(teamId, oldestMsg.createdAt);

      const container = messagesContainerRef.current;
      const prevScrollHeight = container?.scrollHeight || 0;

      setMessages(prev => [...res.data.messages, ...prev]);
      setHasMore(res.data.hasMore);

      // Maintain scroll position after prepending
      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight;
        }
      });
    } catch (err) {
      console.error('Failed to load more messages');
    } finally {
      setLoadingHistory(false);
    }
  };

  // Send message
  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim() || sending) return;

    const socket = socketRef.current;
    if (!socket) return;

    setSending(true);
    socket.emit('send-message', {
      teamId,
      content: inputText.trim(),
      type: 'text'
    });

    setInputText('');
    setSending(false);

    // Stop typing indicator
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    socket.emit('typing-stop', teamId);
  };

  // Handle input with typing indicator
  const handleInputChange = (e) => {
    setInputText(e.target.value);

    const socket = socketRef.current;
    if (!socket) return;

    socket.emit('typing-start', teamId);

    // Auto-stop typing after 2s of no input
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing-stop', teamId);
    }, 2000);
  };

  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  // File upload handler
  const handleShareFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 10MB limit
    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be under 10MB');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await chatAPI.uploadFile(teamId, formData);
      const { fileUrl, fileName } = res.data;

      const socket = socketRef.current;
      if (socket) {
        socket.emit('send-message', {
          teamId,
          content: fileName,
          type: 'file',
          fileUrl,
          fileName
        });
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to upload file');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // Key handler for Enter to send
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  // Format timestamp
  const formatTime = (dateStr) => {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();

    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    if (isToday) return time;
    if (isYesterday) return `Yesterday ${time}`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + time;
  };

  // Check if we should show date separator
  const shouldShowDateSeparator = (msg, prevMsg) => {
    if (!prevMsg) return true;
    const d1 = new Date(msg.createdAt).toDateString();
    const d2 = new Date(prevMsg.createdAt).toDateString();
    return d1 !== d2;
  };

  const formatDateSeparator = (dateStr) => {
    const d = new Date(dateStr);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  };

  // Check if a user is online
  const isUserOnline = (userId) => onlineUsers.includes(userId);

  // Render message content based on type
  const renderContent = (msg) => {
    if (msg.type === 'file') {
      return (
        <div className="msg-file">
          <a href={msg.fileUrl || msg.content} target="_blank" rel="noopener noreferrer" className="file-link">
            {msg.fileName || 'Shared File'}
          </a>
          {msg.content !== msg.fileUrl && <p className="msg-text">{msg.content}</p>}
        </div>
      );
    }

    if (msg.type === 'link') {
      // auto-linkify URLs in text
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      const parts = msg.content.split(urlRegex);
      return (
        <p className="msg-text">
          {parts.map((part, i) =>
            urlRegex.test(part) ? (
              <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="msg-link">
                {part}
              </a>
            ) : (
              <span key={i}>{part}</span>
            )
          )}
        </p>
      );
    }

    if (msg.type === 'system') {
      return <p className="msg-system">{msg.content}</p>;
    }

    // Default text — also auto-linkify
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    if (urlRegex.test(msg.content)) {
      const parts = msg.content.split(urlRegex);
      return (
        <p className="msg-text">
          {parts.map((part, i) =>
            /(https?:\/\/[^\s]+)/.test(part) ? (
              <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="msg-link">
                {part}
              </a>
            ) : (
              <span key={i}>{part}</span>
            )
          )}
        </p>
      );
    }

    return <p className="msg-text">{msg.content}</p>;
  };

  if (loading) return <div className="loading">Loading chat...</div>;
  if (error) return <div className="container"><div className="error-message">{error}</div></div>;
  if (!team) return null;

  return (
    <div className="team-chat-page">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-header-left">
          <button className="btn-back-chat" onClick={() => navigate(`/team/${teamId}`)}>←</button>
          <div className="chat-header-info">
            <h2>{team.teamName}</h2>
            <span className="chat-event-name">{team.eventID?.name}</span>
          </div>
        </div>
        <div className="chat-header-right">
          <div className="online-indicator">
            <span className="online-dot"></span>
            <span className="online-count">{onlineUsers.length} online</span>
          </div>
          <div className="chat-members-avatars">
            {team.members.map(m => (
              <div
                key={m.userID._id}
                className={`chat-avatar ${isUserOnline(m.userID._id) ? 'avatar-online' : 'avatar-offline'}`}
                title={`${m.userID.firstName} ${m.userID.lastName}${isUserOnline(m.userID._id) ? ' (online)' : ' (offline)'}`}
              >
                {m.userID.firstName?.charAt(0)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div
        className="chat-messages"
        ref={messagesContainerRef}
        onScroll={handleScroll}
      >
        {/* Load more button */}
        {hasMore && (
          <div className="load-more">
            <button
              className="btn-load-more"
              onClick={loadMoreMessages}
              disabled={loadingHistory}
            >
              {loadingHistory ? 'Loading...' : '↑ Load older messages'}
            </button>
          </div>
        )}

        {messages.length === 0 && (
          <div className="chat-empty">
            <div className="chat-empty-icon">💬</div>
            <h3>No messages yet</h3>
            <p>Start the conversation with your team!</p>
          </div>
        )}

        {messages.map((msg, index) => {
          const isOwn = msg.senderID?._id === user?.userId;
          const prevMsg = index > 0 ? messages[index - 1] : null;
          const showDateSep = shouldShowDateSeparator(msg, prevMsg);
          const showAvatar = !prevMsg || prevMsg.senderID?._id !== msg.senderID?._id || showDateSep;

          return (
            <div key={msg._id}>
              {showDateSep && (
                <div className="date-separator">
                  <span>{formatDateSeparator(msg.createdAt)}</span>
                </div>
              )}
              {msg.type === 'system' ? (
                <div className="system-message">
                  <span>{msg.content}</span>
                </div>
              ) : (
                <div className={`message-row ${isOwn ? 'own' : 'other'} ${showAvatar ? 'with-avatar' : 'continuation'}`}>
                  {!isOwn && showAvatar && (
                    <div className={`msg-avatar ${isUserOnline(msg.senderID?._id) ? 'avatar-online' : ''}`}>
                      {msg.senderID?.firstName?.charAt(0)}
                    </div>
                  )}
                  {!isOwn && !showAvatar && <div className="msg-avatar-spacer"></div>}
                  <div className="msg-bubble-wrapper">
                    {!isOwn && showAvatar && (
                      <span className="msg-sender-name">{msg.senderID?.firstName} {msg.senderID?.lastName}</span>
                    )}
                    <div className={`msg-bubble ${isOwn ? 'bubble-own' : 'bubble-other'}`}>
                      {renderContent(msg)}
                      <span className="msg-time">{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div className="typing-indicator">
          <div className="typing-dots">
            <span></span><span></span><span></span>
          </div>
          <span className="typing-text">
            {typingUsers.length === 1
              ? `${typingUsers[0].firstName} is typing...`
              : `${typingUsers.map(u => u.firstName).join(', ')} are typing...`}
          </span>
        </div>
      )}

      {/* New message notification */}
      {notification && (
        <div className="new-msg-notification" onClick={() => scrollToBottom(true)}>
          ↓ {notification}
        </div>
      )}

      {/* Input Area */}
      <form className="chat-input-bar" onSubmit={handleSend}>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelected}
          style={{ display: 'none' }}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar,.csv"
        />
        <button
          type="button"
          className="btn-attach"
          onClick={handleShareFile}
          title="Upload file from device"
          disabled={uploading}
        >
          {uploading ? '...' : 'Attach'}
        </button>
        <textarea
          className="chat-input"
          value={inputText}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          rows={1}
          maxLength={5000}
        />
        <button
          type="submit"
          className="btn-send"
          disabled={!inputText.trim() || sending}
        >
          ➤
        </button>
      </form>
    </div>
  );
};

export default TeamChat;
