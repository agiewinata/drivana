import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api, { idr, errMsg } from '../api';
import { StatusPill } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function BookingChat() {
  const { id } = useParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [chatClosed, setChatClosed] = useState(false);

  const bottomRef = useRef(null);

  async function loadBooking() {
    try {
      const { data } = await api.get('/bookings');
      const found = data.find(b => String(b.bookingID) === id);
      setBooking(found || null);
    } catch (e) {
      setError(errMsg(e));
    }
  }

  const loadMessages = useCallback(async () => {
    try {
      const { data } = await api.get(`/bookings/${id}/messages`);
      setMessages(prev => prev.length !== data.length ? data : prev);
    } catch (e) {
      const msg = errMsg(e);
      setError(msg);
      setChatClosed(true);
    }
  }, [id]);

  useEffect(() => { loadBooking(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (chatClosed) return;
    loadMessages();
    const interval = setInterval(loadMessages, 4000);
    return () => clearInterval(interval);
  }, [loadMessages, chatClosed]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  async function handleSend() {
    if (!text.trim()) return;
    setSending(true);
    try {
      await api.post(`/bookings/${id}/messages`, { text: text.trim() });
      setText('');
      const { data } = await api.get(`/bookings/${id}/messages`);
      setMessages(data);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-6 py-9">
      <Link
        to="/bookings"
        className="font-mono text-xs uppercase tracking-[0.08em] text-muted hover:text-soft transition-colors"
      >
        ← Back to bookings
      </Link>

      <div className="mt-4 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Direct Channel</p>
          <h1 className="text-2xl font-semibold text-soft mt-1">Booking #{id}</h1>
        </div>
        {booking && <StatusPill status={booking.bookingStatus} />}
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-lg border border-line bg-surface overflow-hidden flex flex-col">
        {booking && (
          <div className="px-5 py-3.5 border-b border-line bg-surface-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="font-medium text-soft text-sm">
                {booking.vehicleMake} {booking.vehicleModel}
              </span>
              <span className="font-mono text-muted">{booking.vehiclePlateNumber}</span>
            </div>
            <div className="flex items-center gap-4 font-mono text-muted">
              <span>{booking.bookingStartDate} → {booking.bookingEndDate}</span>
              <span className="text-soft font-medium">{idr(booking.bookingTotalPrice)}</span>
            </div>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-3 h-[54vh]">
          {messages.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-faint">
              <MessageSquare size={24} strokeWidth={1.5} aria-hidden />
              <span className="text-sm text-muted">No messages yet. Coordinate pickup and handover details below.</span>
            </div>
          )}

          {messages.map(m => {
            const isOwn = m.senderUserID === user?.userID;
            const timeLabel = m.messageCreatedAt ? m.messageCreatedAt.slice(0, 16) : '';
            return (
              <div key={m.messageID} className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[78%] rounded-lg px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${
                    isOwn
                      ? 'bg-surface-2 text-soft border border-[var(--line-2)]'
                      : 'bg-field text-soft border border-line'
                  }`}
                >
                  {m.messageText}
                </div>
                <span className="font-mono text-[10px] text-faint mt-1 px-1">
                  {isOwn ? 'You' : m.senderName} · {timeLabel}
                </span>
              </div>
            );
          })}

          <div ref={bottomRef} />
        </div>

        {!chatClosed && (
          <div className="p-3.5 border-t border-line bg-field flex items-center gap-2">
            <Input
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              maxLength={1000}
              placeholder="Write a message… (Enter to send)"
              disabled={sending}
              className="flex-1 bg-surface"
            />
            <Button
              onClick={handleSend}
              disabled={sending || !text.trim()}
            >
              <Send size={14} strokeWidth={1.75} />
              Send
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
