import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, FileText, Image as ImageIcon, MessageSquare, Upload, X } from 'lucide-react';
import api, { idr, errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import DisputeEvidenceModal, { EvidenceSummary } from '@/components/DisputeEvidenceModal';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

const CHAT_STATUSES = ['Pending', 'Approved', 'Active'];
const DISPUTABLE_STATUSES = ['Confirmed', 'Active', 'Completed'];
const ISSUE_TOPICS = [
  'Vehicle condition',
  'Handover issue',
  'Late return',
  'Payment / escrow',
  'Other',
];

function ChatCell({ b }) {
  if (!CHAT_STATUSES.includes(b.bookingStatus)) {
    return <td className="text-faint font-mono text-xs">—</td>;
  }
  return (
    <td>
      <Link
        to={`/bookings/${b.bookingID}/chat`}
        className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] px-2.5 py-1 rounded-md border border-line bg-surface-2 text-soft hover:border-[var(--line-3)] transition-colors"
        aria-label="Open chat"
      >
        <MessageSquare size={12} strokeWidth={1.5} />
        Chat
      </Link>
    </td>
  );
}

function TripsTable({ rows, loading, loadingID, openDisputes, onPay, onCancel, onDispute }) {
  return (
    <div className="bg-surface border border-line rounded-lg overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>Vehicle</th>
            <th>Dates</th>
            <th>Total</th>
            <th>Booking</th>
            <th>Escrow</th>
            <th>Chat</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}><td colSpan={7}><div className="skeleton h-9 rounded" /></td></tr>
              ))
            : rows.length === 0
              ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted text-sm">
                    No trips requested yet.{' '}
                    <Link to="/" className="text-soft underline underline-offset-4">Browse available cars →</Link>
                  </td>
                </tr>
              )
              : rows.map((b) => {
                  const busy = loadingID === b.bookingID;
                  const canPay = b.bookingStatus === 'Approved';
                  const canCancel = b.bookingStatus === 'Pending' || b.bookingStatus === 'Approved';
                  const hasOpenDispute = openDisputes.has(b.bookingID);
                  const canDispute = DISPUTABLE_STATUSES.includes(b.bookingStatus) && !hasOpenDispute;
                  const hasAnyAction = canPay || canCancel || canDispute || hasOpenDispute;
                  return (
                    <tr key={b.bookingID}>
                      <td>
                        <div className="font-medium text-soft">{b.vehicleMake} {b.vehicleModel}</div>
                        <div className="font-mono text-xs text-muted">{b.vehiclePlateNumber}</div>
                      </td>
                      <td className="whitespace-nowrap">
                        <span className="font-mono text-xs text-soft">{b.bookingStartDate}</span>
                        <span className="font-mono text-xs text-muted"> → </span>
                        <span className="font-mono text-xs text-soft">{b.bookingEndDate}</span>
                      </td>
                      <td className="whitespace-nowrap"><span className="font-mono text-soft">{idr(b.bookingTotalPrice)}</span></td>
                      <td><StatusPill status={b.bookingStatus} /></td>
                      <td>{b.paymentStatus ? <StatusPill status={b.paymentStatus} /> : <span className="text-faint font-mono text-xs">—</span>}</td>
                      <ChatCell b={b} />
                      <td>
                        <div className="flex items-center gap-2 flex-wrap">
                          {canPay && <Button size="sm" disabled={busy} onClick={() => onPay(b)}>Pay Now</Button>}
                          {canCancel && <Button size="sm" variant="outline" disabled={busy} onClick={() => onCancel(b)}>Cancel</Button>}
                          {hasOpenDispute && <StatusPill status="Open" />}
                          {canDispute && (
                            <Button size="sm" variant="destructive" disabled={busy} onClick={() => onDispute(b)}>
                              <AlertTriangle size={12} strokeWidth={1.75} />
                              Dispute
                            </Button>
                          )}
                          {!hasAnyAction && <span className="text-faint font-mono text-xs">—</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
        </tbody>
      </table>
    </div>
  );
}

function RenterTable({ rows, loading, loadingID, openDisputes, onRenterAction, onDispute }) {
  return (
    <div className="bg-surface border border-line rounded-lg overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>Vehicle</th>
            <th>Driver</th>
            <th>Dates</th>
            <th>Total</th>
            <th>Booking</th>
            <th>Escrow</th>
            <th>Chat</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}><td colSpan={8}><div className="skeleton h-9 rounded" /></td></tr>
              ))
            : rows.length === 0
              ? <tr><td colSpan={8} className="text-center py-12 text-muted text-sm">No incoming reservations on your vehicles yet.</td></tr>
              : rows.map((b) => {
                  const busy = loadingID === b.bookingID;
                  const hasLifecycle = ['Pending', 'Confirmed', 'Active'].includes(b.bookingStatus);
                  const hasOpenDispute = openDisputes.has(b.bookingID);
                  const canDispute = DISPUTABLE_STATUSES.includes(b.bookingStatus) && !hasOpenDispute;
                  const hasAnyAction = hasLifecycle || hasOpenDispute || canDispute;
                  return (
                    <tr key={b.bookingID}>
                      <td>
                        <div className="font-medium text-soft">{b.vehicleMake} {b.vehicleModel}</div>
                        <div className="font-mono text-xs text-muted">{b.vehiclePlateNumber}</div>
                      </td>
                      <td className="text-soft">{b.renteeName}</td>
                      <td className="whitespace-nowrap">
                        <span className="font-mono text-xs text-soft">{b.bookingStartDate}</span>
                        <span className="font-mono text-xs text-muted"> → </span>
                        <span className="font-mono text-xs text-soft">{b.bookingEndDate}</span>
                      </td>
                      <td className="whitespace-nowrap"><span className="font-mono text-soft">{idr(b.bookingTotalPrice)}</span></td>
                      <td><StatusPill status={b.bookingStatus} /></td>
                      <td>{b.paymentStatus ? <StatusPill status={b.paymentStatus} /> : <span className="text-faint font-mono text-xs">—</span>}</td>
                      <ChatCell b={b} />
                      <td>
                        <div className="flex items-center gap-2 flex-wrap">
                          {b.bookingStatus === 'Pending' && (
                            <>
                              <Button size="sm" disabled={busy} onClick={() => onRenterAction(b, 'Approved')}>Approve</Button>
                              <Button size="sm" variant="outline" disabled={busy} onClick={() => onRenterAction(b, 'Cancelled')}>Decline</Button>
                            </>
                          )}
                          {b.bookingStatus === 'Confirmed' && (
                            <Button size="sm" variant="secondary" disabled={busy} onClick={() => onRenterAction(b, 'Active')}>Start Trip</Button>
                          )}
                          {b.bookingStatus === 'Active' && (
                            <Button size="sm" variant="secondary" disabled={busy} onClick={() => onRenterAction(b, 'Completed')}>Complete</Button>
                          )}
                          {hasOpenDispute && <StatusPill status="Open" />}
                          {canDispute && (
                            <Button size="sm" variant="destructive" disabled={busy} onClick={() => onDispute(b)}>
                              <AlertTriangle size={12} strokeWidth={1.75} />
                              Dispute
                            </Button>
                          )}
                          {!hasAnyAction && <span className="text-faint font-mono text-xs">—</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
        </tbody>
      </table>
    </div>
  );
}

function DisputesSection({ rows, user, onInspect }) {
  if (rows.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="eyebrow">Disputes</p>
        <span className="font-mono text-xs text-muted">{rows.length} total</span>
      </div>
      <div className="bg-surface border border-line rounded-lg overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Booking & Vehicle</th>
              <th>Raised By</th>
              <th>Description</th>
              <th>Evidence</th>
              <th>Status</th>
              <th>Filed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(d => {
              const raisedByMe =
                (d.raisedBy === 'Rentee' && d.renteeID === user?.renteeID) ||
                (d.raisedBy === 'Renter' && d.renterID === user?.renterID);
              return (
                <tr key={d.disputeID}>
                  <td className="font-mono text-xs text-muted whitespace-nowrap">#{d.disputeID}</td>
                  <td>
                    <div className="font-medium text-soft">
                      {d.vehicleMake} {d.vehicleModel}{' '}
                      <span className="font-mono text-xs text-muted">#{d.bookingID}</span>
                    </div>
                    <div className="font-mono text-xs text-muted">
                      {d.bookingStartDate} → {d.bookingEndDate}
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    <span className="font-mono text-xs text-soft">
                      {d.raisedBy === 'Renter' ? 'Owner' : 'Driver'}
                    </span>
                    {raisedByMe && (
                      <span className="ml-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
                        (You)
                      </span>
                    )}
                  </td>
                  <td className="max-w-sm">
                    <p className="text-sm text-soft whitespace-pre-wrap break-words line-clamp-2">{d.disputeDescription}</p>
                    {d.resolvedAt && (
                      <p className="font-mono text-[11px] text-faint mt-1">
                        {d.disputeStatus} on {d.resolvedAt.slice(0, 10)}
                        {d.resolvedByAdminName ? ` by ${d.resolvedByAdminName}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1.5">
                      <EvidenceSummary attachments={d.attachments} />
                      <Button size="sm" variant="outline" onClick={() => onInspect(d.disputeID)}>
                        {d.disputeStatus === 'Open' ? 'View / Attach' : 'View Case'}
                      </Button>
                    </div>
                  </td>
                  <td><StatusPill status={d.disputeStatus} /></td>
                  <td className="whitespace-nowrap font-mono text-xs text-muted">
                    {d.disputeCreatedAt?.slice(0, 10)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const DISPUTE_FILE_ACCEPT =
  'image/jpeg,image/png,image/webp,application/pdf,text/plain,.doc,.docx';

function RaiseDisputeModal({ booking, onClose, onSubmitted }) {
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [chatSummary, setChatSummary] = useState(null);
  const [includeBookingChat, setIncludeBookingChat] = useState(false);
  const [includeDirectChat, setIncludeDirectChat] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    let active = true;
    api.get(`/disputes/booking/${booking.bookingID}/chat-summary`)
      .then(r => {
        if (!active) return;
        setChatSummary(r.data);
        if (r.data.bookingChatCount > 0) setIncludeBookingChat(true);
        if (r.data.directChatCount > 0) setIncludeDirectChat(true);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [booking.bookingID]);

  function addFiles(incoming) {
    const list = Array.from(incoming || []);
    if (!list.length) return;
    setFiles(prev => [...prev, ...list].slice(0, 5));
    setErr('');
  }

  function removeFile(idx) {
    setFiles(prev => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const fullText = topic ? `[${topic}] ${description.trim()}` : description.trim();
    if (fullText.length < 10) {
      setErr('Please provide at least 10 characters explaining the issue.');
      return;
    }
    setSubmitting(true);
    setErr('');
    try {
      const fd = new FormData();
      fd.append('bookingID', String(booking.bookingID));
      fd.append('description', fullText);
      if (includeBookingChat) fd.append('includeBookingChat', 'true');
      if (includeDirectChat) fd.append('includeDirectChat', 'true');
      for (const f of files) fd.append('files', f);

      const { data } = await api.post('/disputes', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onSubmitted(data);
    } catch (e2) {
      setErr(errMsg(e2));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispute-modal-title"
      onClick={e => { if (e.target === e.currentTarget && !submitting) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-lg border border-[var(--line-2)] bg-surface overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="eyebrow">Booking #{booking.bookingID} · Resolution</p>
            <h2 id="dispute-modal-title" className="text-lg font-semibold text-soft mt-0.5">
              Raise a dispute
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="text-muted hover:text-soft p-1 -mr-1"
            aria-label="Close modal"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          <div className="rounded-md border border-line bg-field px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="text-sm font-medium text-soft">
                {booking.vehicleMake} {booking.vehicleModel}
              </p>
              <p className="font-mono text-muted">{booking.vehiclePlateNumber}</p>
            </div>
            <div className="text-right font-mono">
              <p className="text-soft">{booking.bookingStartDate} → {booking.bookingEndDate}</p>
              <p className="text-muted">{idr(booking.bookingTotalPrice)}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Issue Category (Optional)</Label>
            <div className="flex flex-wrap gap-1.5">
              {ISSUE_TOPICS.map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(prev => prev === t ? '' : t)}
                  className={`font-mono text-[11px] uppercase tracking-[0.06em] px-2.5 py-1 rounded-md border transition-colors ${
                    topic === t
                      ? 'bg-surface-2 text-soft border-orange'
                      : 'bg-field text-muted border-line hover:text-soft hover:border-[var(--line-2)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="disputeDescription">What happened?</Label>
              <span className="font-mono text-[11px] text-faint">
                {description.length} / 2000
              </span>
            </div>
            <textarea
              id="disputeDescription"
              rows={4}
              maxLength={1950}
              required
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe the issue clearly (dates, vehicle condition, communication, or handover details)…"
              className="w-full rounded-md border border-[var(--line-2)] bg-field px-3 py-2.5 text-sm text-soft placeholder:text-faint transition-colors hover:border-[var(--line-3)] focus:border-orange focus:outline-none resize-y"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <Label>Photos & Documents (Optional)</Label>
              <span className="font-mono text-[11px] text-faint">{files.length} / 5 files</span>
            </div>
            <label
              className="flex flex-col items-center justify-center gap-1.5 rounded-md bg-field p-4 text-center cursor-pointer transition-colors hover:border-[var(--line-3)]"
              style={{ border: '1px dashed var(--line-2)' }}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }}
            >
              <Upload size={17} strokeWidth={1.5} className="text-muted" />
              <span className="text-xs text-soft font-medium">
                Drop photos or documents here, or click to select
              </span>
              <span className="font-mono text-[10px] text-faint">
                JPG · PNG · WEBP · PDF · DOC · TXT (MAX 5MB EACH)
              </span>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={DISPUTE_FILE_ACCEPT}
                className="sr-only"
                onChange={e => addFiles(e.target.files)}
              />
            </label>

            {files.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {files.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--line-2)] bg-surface-2 px-2.5 py-1 text-xs text-soft"
                  >
                    {f.type.startsWith('image/')
                      ? <ImageIcon size={12} strokeWidth={1.5} className="text-orange" />
                      : <FileText size={12} strokeWidth={1.5} className="text-muted" />}
                    <span className="max-w-[180px] truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="text-muted hover:text-soft"
                      aria-label={`Remove ${f.name}`}
                    >
                      <X size={12} strokeWidth={1.75} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label>Attach Chat Conversations</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label
                className={`flex items-start gap-2.5 rounded-md border p-3 text-xs transition-colors ${
                  !chatSummary || chatSummary.bookingChatCount === 0
                    ? 'border-line bg-field opacity-50 cursor-not-allowed'
                    : includeBookingChat
                      ? 'border-orange bg-surface-2 cursor-pointer'
                      : 'border-line bg-field hover:border-[var(--line-2)] cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!chatSummary || chatSummary.bookingChatCount === 0}
                  checked={includeBookingChat}
                  onChange={e => setIncludeBookingChat(e.target.checked)}
                  className="mt-0.5 accent-[var(--orange)]"
                />
                <div className="min-w-0">
                  <p className="text-soft font-medium">Booking Chat</p>
                  <p className="font-mono text-[10px] text-muted mt-0.5">
                    {chatSummary
                      ? chatSummary.bookingChatCount > 0
                        ? `${chatSummary.bookingChatCount} message${chatSummary.bookingChatCount === 1 ? '' : 's'} available`
                        : 'No messages yet'
                      : 'Checking…'}
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 rounded-md border p-3 text-xs transition-colors ${
                  !chatSummary || chatSummary.directChatCount === 0
                    ? 'border-line bg-field opacity-50 cursor-not-allowed'
                    : includeDirectChat
                      ? 'border-orange bg-surface-2 cursor-pointer'
                      : 'border-line bg-field hover:border-[var(--line-2)] cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!chatSummary || chatSummary.directChatCount === 0}
                  checked={includeDirectChat}
                  onChange={e => setIncludeDirectChat(e.target.checked)}
                  className="mt-0.5 accent-[var(--orange)]"
                />
                <div className="min-w-0">
                  <p className="text-soft font-medium">Direct Messages</p>
                  <p className="font-mono text-[10px] text-muted mt-0.5 truncate">
                    {chatSummary
                      ? chatSummary.directChatCount > 0
                        ? `${chatSummary.directChatCount} with ${chatSummary.otherPartyName}`
                        : 'No messages yet'
                      : 'Checking…'}
                  </p>
                </div>
              </label>
            </div>
          </div>

          <p className="text-xs text-muted leading-relaxed">
            An open dispute notifies Drivana administrators and pauses escrow payout release until the case is reviewed and resolved.
          </p>

          {err && (
            <Alert variant="destructive">
              <AlertDescription>{err}</AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || description.trim().length === 0}>
              {submitting ? 'Submitting…' : 'Submit Dispute'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

export default function MyBookings() {
  const { user } = useAuth();
  const isRentee = !!user?.renteeID;
  const isRenter = !!user?.renterID;

  const [bookings, setBookings] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadingID, setLoadingID] = useState(null);
  const [loading, setLoading] = useState(true);
  const [disputeBooking, setDisputeBooking] = useState(null);
  const [inspectDisputeID, setInspectDisputeID] = useState(null);

  async function loadAll() {
    try {
      const [bookingsRes, disputesRes] = await Promise.all([
        api.get('/bookings'),
        api.get('/disputes'),
      ]);
      setBookings(bookingsRes.data);
      setDisputes(disputesRes.data);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/bookings'), api.get('/disputes')])
      .then(([bRes, dRes]) => {
        if (!active) return;
        setBookings(bRes.data);
        setDisputes(dRes.data);
        setError('');
      })
      .catch(e => { if (active) setError(errMsg(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function handlePay(b) {
    if (!window.confirm('Simulated payment of ' + idr(b.bookingTotalPrice) + '. No real money is charged. Continue?')) return;
    setLoadingID(b.bookingID);
    try {
      await api.post(`/bookings/${b.bookingID}/pay`, {});
      await loadAll();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoadingID(null);
    }
  }

  async function handleCancel(b) {
    if (!window.confirm('Cancel this booking?')) return;
    setLoadingID(b.bookingID);
    try {
      await api.patch(`/bookings/${b.bookingID}/status`, { status: 'Cancelled' });
      await loadAll();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoadingID(null);
    }
  }

  async function handleRenterAction(b, status) {
    if (!window.confirm(`Mark booking as ${status}?`)) return;
    setLoadingID(b.bookingID);
    try {
      await api.patch(`/bookings/${b.bookingID}/status`, { status });
      await loadAll();
    } catch (e) { setError(errMsg(e)); }
    finally { setLoadingID(null); }
  }

  function handleDisputeSubmitted(created) {
    setDisputeBooking(null);
    setNotice(`Dispute #${created.disputeID} filed for Booking #${created.bookingID}. Administrators will review it shortly.`);
    loadAll();
  }

  const openDisputes = new Set(
    disputes.filter(d => d.disputeStatus === 'Open').map(d => d.bookingID)
  );
  const inspectedDispute = disputes.find(d => d.disputeID === inspectDisputeID) || null;
  const myTrips = bookings.filter(b => b.renteeID === user?.renteeID);
  const onMyCars = bookings.filter(b => b.renterID === user?.renterID);

  return (
    <div className="page-shell space-y-10">
      <div className="pb-6 border-b border-line">
        <p className="eyebrow">Reservations & Escrow</p>
        <h1 className="text-[30px] font-semibold text-soft mt-1 leading-tight">Bookings</h1>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {notice && (
        <Alert variant="success">
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="text-current opacity-70 hover:opacity-100"
              aria-label="Dismiss notice"
            >
              <X size={14} strokeWidth={1.5} />
            </button>
          </AlertDescription>
        </Alert>
      )}

      {isRentee && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="eyebrow">My Trips</p>
            <span className="font-mono text-xs text-muted">{myTrips.length} total</span>
          </div>
          <TripsTable
            rows={myTrips}
            loading={loading}
            loadingID={loadingID}
            openDisputes={openDisputes}
            onPay={handlePay}
            onCancel={handleCancel}
            onDispute={setDisputeBooking}
          />
        </section>
      )}

      {isRenter && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="eyebrow">Bookings on My Cars</p>
            <span className="font-mono text-xs text-muted">{onMyCars.length} total</span>
          </div>
          <RenterTable
            rows={onMyCars}
            loading={loading}
            loadingID={loadingID}
            openDisputes={openDisputes}
            onRenterAction={handleRenterAction}
            onDispute={setDisputeBooking}
          />
        </section>
      )}

      <DisputesSection rows={disputes} user={user} onInspect={setInspectDisputeID} />

      {!isRentee && !isRenter && !loading && (
        <div className="rounded-lg border border-line bg-surface py-16 text-center text-muted text-sm">
          No bookings available for this account.
        </div>
      )}

      <AnimatePresence>
        {disputeBooking && (
          <RaiseDisputeModal
            booking={disputeBooking}
            onClose={() => setDisputeBooking(null)}
            onSubmitted={handleDisputeSubmitted}
          />
        )}
        {inspectedDispute && (
          <DisputeEvidenceModal
            dispute={inspectedDispute}
            canAddEvidence={inspectedDispute.disputeStatus === 'Open'}
            onClose={() => setInspectDisputeID(null)}
            onEvidenceAdded={loadAll}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
