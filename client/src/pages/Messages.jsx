import { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  Check,
  CheckCheck,
  MessageSquare,
  Plus,
  Search,
  Send,
  X,
} from 'lucide-react';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';

const ROLE_LABELS = {
  admin: 'Admin',
  renter: 'Owner',
  rentee: 'Driver',
  both: 'Owner · Driver',
};

function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

function formatTime(ts) {
  if (!ts) return '';
  const str = String(ts);
  const todayStr = new Date().toLocaleDateString('en-CA');
  if (str.startsWith(todayStr)) return str.slice(11, 16);
  return str.slice(5, 16);
}

export default function Messages() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialUserParam = searchParams.get('user');
  const initialVinParam = searchParams.get('vin');

  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState(() =>
    initialUserParam ? Number(initialUserParam) : null
  );
  const [activeUser, setActiveUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingThread, setLoadingThread] = useState(() => Boolean(initialUserParam));

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [convFilter, setConvFilter] = useState('');
  const [vehicleContext, setVehicleContext] = useState(null);

  const bottomRef = useRef(null);
  const lastMsgCountRef = useRef(0);

  const fetchConversations = useCallback(async () => {
    try {
      const { data } = await api.get('/messages/conversations');
      setConversations(data);
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    if (initialVinParam) {
      api.get(`/vehicles/${initialVinParam}`)
        .then(r => setVehicleContext(r.data))
        .catch(() => setVehicleContext(null));
    }
  }, [initialVinParam]);

  useEffect(() => {
    let active = true;
    const poll = () => {
      api.get('/messages/conversations')
        .then(r => { if (active) setConversations(r.data); })
        .catch(e => { if (active) setError(errMsg(e)); })
        .finally(() => { if (active) setLoadingConvs(false); });
    };
    poll();
    const timer = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!selectedUserId) return;
    let active = true;
    const load = (silent) => {
      api.get(`/messages/with/${selectedUserId}`)
        .then(({ data }) => {
          if (!active) return;
          setActiveUser(data.otherUser);
          setMessages(data.messages);
          setError('');
          window.dispatchEvent(new Event('drivana:dm-updated'));
        })
        .catch(e => { if (active) setError(errMsg(e)); })
        .finally(() => { if (active && !silent) setLoadingThread(false); });
    };
    load(false);
    const timer = setInterval(() => load(true), 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [selectedUserId]);

  useEffect(() => {
    if (messages.length > lastMsgCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    lastMsgCountRef.current = messages.length;
  }, [messages]);

  useEffect(() => {
    if (!pickerOpen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoadingUsers(true);
      api.get('/messages/users', { params: userQuery.trim() ? { q: userQuery.trim() } : {} })
        .then(r => { if (!cancelled) setUserResults(r.data); })
        .catch(e => { if (!cancelled) setError(errMsg(e)); })
        .finally(() => { if (!cancelled) setLoadingUsers(false); });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pickerOpen, userQuery]);

  function openConversation(uid) {
    if (uid !== selectedUserId) {
      setLoadingThread(true);
      setActiveUser(null);
      setMessages([]);
      lastMsgCountRef.current = 0;
    }
    setSelectedUserId(uid);
    setPickerOpen(false);
    setUserQuery('');
    setSearchParams({ user: String(uid) }, { replace: true });
    setConversations(prev =>
      prev.map(c => c.otherUserID === uid ? { ...c, unreadCount: 0 } : c)
    );
  }

  function closeMobileThread() {
    setSelectedUserId(null);
    setActiveUser(null);
    setMessages([]);
    lastMsgCountRef.current = 0;
    setSearchParams({}, { replace: true });
  }

  async function handleSend(e) {
    if (e) e.preventDefault();
    if (!selectedUserId || !text.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const payload = { text: text.trim() };
      if (vehicleContext?.vehicleVIN) {
        payload.vehicleVIN = vehicleContext.vehicleVIN;
      }
      const { data: created } = await api.post(`/messages/with/${selectedUserId}`, payload);
      setText('');
      setVehicleContext(null);
      setMessages(prev => [...prev, created]);
      fetchConversations();
      window.dispatchEvent(new Event('drivana:dm-updated'));
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSending(false);
    }
  }

  const filteredConversations = conversations.filter(c => {
    const q = convFilter.trim().toLowerCase();
    if (!q) return true;
    return c.otherUserName.toLowerCase().includes(q) || c.lastMessageText.toLowerCase().includes(q);
  });

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);

  return (
    <div className="page-shell space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div>
          <p className="eyebrow">Direct Messaging</p>
          <h1 className="text-[30px] font-semibold text-soft mt-1 leading-tight">Messages</h1>
        </div>
        <div className="flex items-center gap-3">
          {totalUnread > 0 && (
            <span className="font-mono text-xs text-muted">
              <span className="text-orange font-semibold">{totalUnread}</span> unread
            </span>
          )}
          <Button
            size="sm"
            variant={pickerOpen ? 'outline' : 'default'}
            onClick={() => setPickerOpen(o => !o)}
          >
            {pickerOpen ? <X size={14} strokeWidth={1.75} /> : <Plus size={14} strokeWidth={1.75} />}
            {pickerOpen ? 'Close directory' : 'New message'}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-lg border border-line bg-surface overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-240px)] min-h-[500px]">
        <aside
          className={`md:col-span-4 border-r border-line flex flex-col min-h-0 ${
            selectedUserId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-line bg-field">
            {pickerOpen ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">Start a conversation</span>
                  <button
                    type="button"
                    onClick={() => { setPickerOpen(false); setUserQuery(''); }}
                    className="text-muted hover:text-soft"
                    aria-label="Close user search"
                  >
                    <X size={14} strokeWidth={1.5} />
                  </button>
                </div>
                <div className="relative">
                  <Search size={14} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none" />
                  <Input
                    value={userQuery}
                    onChange={e => setUserQuery(e.target.value)}
                    placeholder="Search people by name…"
                    className="pl-8 h-9 bg-surface"
                    autoFocus
                  />
                </div>
              </div>
            ) : (
              <div className="relative">
                <Search size={14} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none" />
                <Input
                  value={convFilter}
                  onChange={e => setConvFilter(e.target.value)}
                  placeholder="Filter conversations…"
                  className="pl-8 h-9 bg-surface"
                />
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-line">
            {pickerOpen ? (
              loadingUsers ? (
                <div className="p-4 space-y-2.5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="skeleton h-12 rounded-md" />
                  ))}
                </div>
              ) : userResults.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  No users match &ldquo;{userQuery}&rdquo;.
                </div>
              ) : (
                userResults.map(u => (
                  <button
                    key={u.userID}
                    type="button"
                    onClick={() => openConversation(u.userID)}
                    className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-surface-2 transition-colors"
                  >
                    <div className="h-9 w-9 rounded-full bg-surface-2 border border-line flex items-center justify-center font-mono text-xs text-soft shrink-0">
                      {initials(u.userName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-soft truncate">{u.userName}</p>
                      {ROLE_LABELS[u.role] && (
                        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                          {ROLE_LABELS[u.role]}
                        </p>
                      )}
                    </div>
                    <MessageSquare size={14} strokeWidth={1.5} className="text-faint shrink-0" />
                  </button>
                ))
              )
            ) : loadingConvs ? (
              <div className="p-4 space-y-2.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="skeleton h-14 rounded-md" />
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <MessageSquare size={24} strokeWidth={1.5} className="mx-auto text-faint" />
                <p className="text-sm text-muted">
                  {conversations.length === 0 ? 'No direct messages yet.' : 'No matching conversations.'}
                </p>
                {conversations.length === 0 && (
                  <Button size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
                    Start a chat
                  </Button>
                )}
              </div>
            ) : (
              filteredConversations.map(c => {
                const isActive = c.otherUserID === selectedUserId;
                const isLastMine = c.lastSenderUserID === user?.userID;
                return (
                  <button
                    key={c.otherUserID}
                    type="button"
                    onClick={() => openConversation(c.otherUserID)}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors border-l-2 ${
                      isActive
                        ? 'bg-surface-2 border-l-orange'
                        : 'border-l-transparent hover:bg-[rgba(238,236,230,0.03)]'
                    }`}
                  >
                    <div className="h-9 w-9 rounded-full bg-field border border-line flex items-center justify-center font-mono text-xs text-soft shrink-0 mt-0.5">
                      {initials(c.otherUserName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-soft truncate">{c.otherUserName}</span>
                        <span className="font-mono text-[10px] text-faint shrink-0">
                          {formatTime(c.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className={`text-xs truncate ${c.unreadCount > 0 ? 'text-soft font-medium' : 'text-muted'}`}>
                          {isLastMine ? `You: ${c.lastMessageText}` : c.lastMessageText}
                        </p>
                        {c.unreadCount > 0 && (
                          <span className="h-4 min-w-[16px] px-1 rounded-full bg-orange text-ink font-mono text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
                            {c.unreadCount > 99 ? '99+' : c.unreadCount}
                          </span>
                        )}
                      </div>
                      {c.vehicleMake && (
                        <p className="font-mono text-[10px] text-faint mt-1 truncate">
                          {c.vehicleMake} {c.vehicleModel}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section
          className={`md:col-span-8 flex flex-col min-h-0 ${
            selectedUserId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!selectedUserId ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="h-12 w-12 rounded-full border border-line bg-field flex items-center justify-center text-faint">
                <MessageSquare size={22} strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-sm font-medium text-soft">Select a conversation</p>
                <p className="text-xs text-muted mt-1">
                  Pick an existing thread or message a host or driver directly.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setPickerOpen(true)}>
                <Plus size={14} strokeWidth={1.75} />
                New message
              </Button>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-line bg-surface-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={closeMobileThread}
                    className="md:hidden text-muted hover:text-soft -ml-1 p-1"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={16} strokeWidth={1.75} />
                  </button>
                  <div className="h-9 w-9 rounded-full bg-field border border-line flex items-center justify-center font-mono text-xs text-soft shrink-0">
                    {initials(activeUser?.userName)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-medium text-soft truncate">
                      {activeUser?.userName || 'Loading…'}
                    </h2>
                    {activeUser?.role && ROLE_LABELS[activeUser.role] && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                        {ROLE_LABELS[activeUser.role]}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {loadingThread ? (
                  <div className="space-y-3">
                    <div className="skeleton h-12 w-2/3 rounded-lg" />
                    <div className="skeleton h-12 w-1/2 rounded-lg ml-auto" />
                    <div className="skeleton h-12 w-3/5 rounded-lg" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full gap-2 text-center text-faint">
                    <MessageSquare size={22} strokeWidth={1.5} />
                    <p className="text-sm text-muted">
                      Start the conversation with {activeUser?.userName || 'this user'}.
                    </p>
                  </div>
                ) : (
                  messages.map(m => {
                    const isOwn = m.senderUserID === user?.userID;
                    return (
                      <div key={m.dmID} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                        {m.vehicleVIN && m.vehicleMake && (
                          <Link
                            to={`/cars/${m.vehicleVIN}`}
                            className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted hover:text-soft mb-1 px-2 py-0.5 rounded border border-line bg-field transition-colors"
                          >
                            <Car size={11} strokeWidth={1.5} />
                            {m.vehicleMake} {m.vehicleModel} →
                          </Link>
                        )}
                        <div
                          className={`max-w-[78%] rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${
                            isOwn
                              ? 'bg-surface-2 text-soft border border-[var(--line-2)]'
                              : 'bg-field text-soft border border-line'
                          }`}
                        >
                          {m.messageText}
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-faint mt-1 px-1">
                          {isOwn ? 'You' : m.senderName} · {formatTime(m.dmCreatedAt)}
                          {isOwn && (
                            m.isRead
                              ? <CheckCheck size={11} strokeWidth={1.75} className="text-orange" aria-label="Read" />
                              : <Check size={11} strokeWidth={1.75} className="text-faint" aria-label="Sent" />
                          )}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {vehicleContext && (
                <div className="px-4 py-2 border-t border-line bg-surface-2 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0 text-muted">
                    <Car size={14} strokeWidth={1.5} className="text-orange shrink-0" />
                    <span className="truncate">
                      Asking about{' '}
                      <span className="text-soft font-medium">
                        {vehicleContext.vehicleMake} {vehicleContext.vehicleModel}
                      </span>{' '}
                      <span className="font-mono text-[11px]">{vehicleContext.vehiclePlateNumber}</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVehicleContext(null)}
                    className="text-faint hover:text-soft shrink-0"
                    aria-label="Remove vehicle reference"
                  >
                    <X size={14} strokeWidth={1.5} />
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="p-3.5 border-t border-line bg-field flex items-center gap-2">
                <Input
                  value={text}
                  onChange={e => setText(e.target.value)}
                  maxLength={1000}
                  placeholder={`Message ${activeUser?.userName || ''}…`}
                  disabled={sending}
                  className="flex-1 bg-surface"
                />
                <Button type="submit" disabled={sending || !text.trim()}>
                  <Send size={14} strokeWidth={1.75} />
                  Send
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
