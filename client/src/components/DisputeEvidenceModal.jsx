import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Paperclip,
  Upload,
  X,
} from 'lucide-react';
import api, { errMsg, fileUrl, idr } from '../api';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

const ACCEPT_ATTR =
  'image/jpeg,image/png,image/webp,application/pdf,text/plain,.doc,.docx';

export function EvidenceSummary({ attachments = [] }) {
  const images = attachments.filter(a => a.attachmentType === 'image').length;
  const docs = attachments.filter(a => a.attachmentType === 'document').length;
  const chats = attachments.filter(
    a => a.attachmentType === 'booking_chat' || a.attachmentType === 'direct_chat'
  ).length;

  if (attachments.length === 0) {
    return <span className="font-mono text-xs text-faint">None</span>;
  }

  const parts = [];
  if (images > 0) parts.push(`${images} img`);
  if (docs > 0) parts.push(`${docs} doc`);
  if (chats > 0) parts.push(`${chats} chat`);

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-soft">
      <Paperclip size={11} strokeWidth={1.75} className="text-muted" />
      {parts.join(' · ')}
    </span>
  );
}

export default function DisputeEvidenceModal({
  dispute,
  canAddEvidence = false,
  isAdmin = false,
  busy = false,
  onClose,
  onResolve,
  onEvidenceAdded,
}) {
  const attachments = dispute.attachments || [];
  const images = attachments.filter(a => a.attachmentType === 'image');
  const documents = attachments.filter(a => a.attachmentType === 'document');
  const chats = attachments.filter(
    a => a.attachmentType === 'booking_chat' || a.attachmentType === 'direct_chat'
  );

  const [files, setFiles] = useState([]);
  const [chatSummary, setChatSummary] = useState(null);
  const [includeBookingChat, setIncludeBookingChat] = useState(false);
  const [includeDirectChat, setIncludeDirectChat] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!canAddEvidence || dispute.disputeStatus !== 'Open') return;
    let active = true;
    api.get(`/disputes/booking/${dispute.bookingID}/chat-summary`)
      .then(r => { if (active) setChatSummary(r.data); })
      .catch(() => {});
    return () => { active = false; };
  }, [canAddEvidence, dispute.bookingID, dispute.disputeStatus]);

  function addFiles(incoming) {
    const list = Array.from(incoming || []);
    if (!list.length) return;
    setFiles(prev => [...prev, ...list].slice(0, 5));
    setErr('');
  }

  function removeFile(idx) {
    setFiles(prev => prev.filter((_, i) => i !== idx));
  }

  async function handleAddEvidence(e) {
    e.preventDefault();
    if (files.length === 0 && !includeBookingChat && !includeDirectChat) {
      setErr('Choose at least one file or chat log to attach.');
      return;
    }
    setUploading(true);
    setErr('');
    try {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      if (includeBookingChat) fd.append('includeBookingChat', 'true');
      if (includeDirectChat) fd.append('includeDirectChat', 'true');
      await api.post(`/disputes/${dispute.disputeID}/attachments`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFiles([]);
      setIncludeBookingChat(false);
      setIncludeDirectChat(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (onEvidenceAdded) await onEvidenceAdded();
    } catch (uploadErr) {
      setErr(errMsg(uploadErr));
    } finally {
      setUploading(false);
    }
  }

  const showAddForm = canAddEvidence && dispute.disputeStatus === 'Open';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-modal-title"
      onClick={e => { if (e.target === e.currentTarget && !uploading && !busy) onClose(); }}
    >
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-lg border border-[var(--line-2)] bg-surface overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 border-b border-line flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <p className="eyebrow">Dispute #{dispute.disputeID} · Booking #{dispute.bookingID}</p>
              <StatusPill status={dispute.disputeStatus} />
            </div>
            <h2 id="evidence-modal-title" className="text-lg font-semibold text-soft mt-1">
              {dispute.vehicleMake} {dispute.vehicleModel}{' '}
              <span className="font-mono text-sm font-normal text-muted">{dispute.vehiclePlateNumber}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading || busy}
            className="text-muted hover:text-soft p-1 -mr-1"
            aria-label="Close case details"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-md border border-line bg-field p-4 text-xs">
            <div>
              <p className="eyebrow">Owner</p>
              <p className="text-sm text-soft mt-1 font-medium">
                {dispute.renterName}
                {dispute.raisedBy === 'Renter' && (
                  <span className="ml-1.5 font-mono text-[10px] uppercase text-[var(--err-ink)]">Filed</span>
                )}
              </p>
            </div>
            <div>
              <p className="eyebrow">Driver</p>
              <p className="text-sm text-soft mt-1 font-medium">
                {dispute.renteeName}
                {dispute.raisedBy === 'Rentee' && (
                  <span className="ml-1.5 font-mono text-[10px] uppercase text-[var(--err-ink)]">Filed</span>
                )}
              </p>
            </div>
            <div>
              <p className="eyebrow">Trip & Total</p>
              <p className="font-mono text-soft mt-1">
                {dispute.bookingStartDate} → {dispute.bookingEndDate}
              </p>
              {dispute.bookingTotalPrice != null && (
                <p className="font-mono text-muted mt-0.5">{idr(dispute.bookingTotalPrice)}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="eyebrow">Statement</p>
            <div className="rounded-md border border-line bg-field px-4 py-3 text-sm text-soft whitespace-pre-wrap break-words">
              {dispute.disputeDescription}
            </div>
            <p className="font-mono text-[11px] text-faint">
              Filed {dispute.disputeCreatedAt?.slice(0, 16)}
              {dispute.resolvedAt && (
                <> · {dispute.disputeStatus} {dispute.resolvedAt.slice(0, 16)}
                  {dispute.resolvedByAdminName ? ` by ${dispute.resolvedByAdminName}` : ''}
                </>
              )}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Attached Evidence</p>
              <span className="font-mono text-xs text-muted">{attachments.length} item{attachments.length === 1 ? '' : 's'}</span>
            </div>

            {attachments.length === 0 ? (
              <div className="rounded-md border border-line bg-field py-6 px-4 text-center text-xs text-muted">
                No photos, documents, or chat logs attached yet.
              </div>
            ) : (
              <div className="space-y-5">
                {images.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted flex items-center gap-1.5">
                      <ImageIcon size={12} strokeWidth={1.5} />
                      Photos ({images.length})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {images.map(img => (
                        <a
                          key={img.attachmentID}
                          href={fileUrl(img.fileURL)}
                          target="_blank"
                          rel="noreferrer"
                          className="group rounded-md border border-line bg-field overflow-hidden hover:border-[var(--line-3)] transition-colors flex flex-col"
                        >
                          <div className="aspect-[4/3] bg-surface-2 overflow-hidden">
                            <img
                              src={fileUrl(img.fileURL)}
                              alt={img.fileName || 'Dispute evidence'}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          </div>
                          <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 text-[11px]">
                            <div className="min-w-0">
                              <p className="text-soft truncate">{img.fileName}</p>
                              <p className="font-mono text-[10px] text-faint truncate">by {img.uploadedByName}</p>
                            </div>
                            <ExternalLink size={11} strokeWidth={1.5} className="text-muted shrink-0" />
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {documents.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted flex items-center gap-1.5">
                      <FileText size={12} strokeWidth={1.5} />
                      Documents ({documents.length})
                    </p>
                    <div className="divide-y divide-line rounded-md border border-line bg-field">
                      {documents.map(doc => (
                        <div key={doc.attachmentID} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText size={15} strokeWidth={1.5} className="text-muted shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm text-soft truncate">{doc.fileName}</p>
                              <p className="font-mono text-[10px] text-faint">
                                Uploaded by {doc.uploadedByName} · {doc.attachmentCreatedAt?.slice(0, 10)}
                              </p>
                            </div>
                          </div>
                          <a
                            href={fileUrl(doc.fileURL)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-xs text-soft hover:underline shrink-0"
                          >
                            Open
                            <ExternalLink size={12} strokeWidth={1.5} />
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {chats.length > 0 && (
                  <div className="space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted flex items-center gap-1.5">
                      <MessageSquare size={12} strokeWidth={1.5} />
                      Chat Transcripts ({chats.length})
                    </p>
                    {chats.map(chat => {
                      const entries = Array.isArray(chat.chatSnapshot) ? chat.chatSnapshot : [];
                      return (
                        <div key={chat.attachmentID} className="rounded-md border border-line bg-field overflow-hidden">
                          <div className="px-3.5 py-2 border-b border-line bg-surface-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-soft">{chat.fileName}</span>
                            <span className="font-mono text-[10px] text-faint">
                              Snapshot by {chat.uploadedByName} · {chat.attachmentCreatedAt?.slice(0, 16)}
                            </span>
                          </div>
                          <div className="p-3.5 space-y-2.5 max-h-60 overflow-y-auto">
                            {entries.length === 0 ? (
                              <p className="text-xs text-muted">Empty transcript.</p>
                            ) : (
                              entries.map((msg, i) => (
                                <div key={msg.messageID || msg.dmID || i} className="rounded border border-line bg-surface px-3 py-2 text-xs">
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="font-medium text-soft">{msg.senderName}</span>
                                    <span className="font-mono text-[10px] text-faint">
                                      {String(msg.createdAt || '').slice(0, 16)}
                                    </span>
                                  </div>
                                  {msg.vehicleLabel && (
                                    <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-muted mb-1">
                                      Re: {msg.vehicleLabel}
                                    </p>
                                  )}
                                  <p className="text-soft whitespace-pre-wrap break-words">{msg.text}</p>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {showAddForm && (
            <form onSubmit={handleAddEvidence} className="pt-5 border-t border-line space-y-4">
              <p className="eyebrow">Add More Evidence</p>

              <label
                className="flex flex-col items-center justify-center gap-1.5 rounded-md bg-field p-4 text-center cursor-pointer transition-colors hover:border-[var(--line-3)]"
                style={{ border: '1px dashed var(--line-2)' }}
                onDragOver={e => e.preventDefault()}
                onDrop={e => {
                  e.preventDefault();
                  addFiles(e.dataTransfer.files);
                }}
              >
                <Upload size={16} strokeWidth={1.5} className="text-muted" />
                <span className="text-xs text-soft font-medium">
                  Drop photos or documents here, or click to browse
                </span>
                <span className="font-mono text-[10px] text-faint">
                  JPG · PNG · WEBP · PDF · DOC · TXT (UP TO 5 FILES, 5MB EACH)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ACCEPT_ATTR}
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

              {chatSummary && (chatSummary.bookingChatCount > 0 || chatSummary.directChatCount > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label
                    className={`flex items-start gap-2.5 rounded-md border p-3 text-xs transition-colors ${
                      chatSummary.bookingChatCount === 0
                        ? 'border-line bg-field opacity-50 cursor-not-allowed'
                        : includeBookingChat
                          ? 'border-orange bg-surface-2 cursor-pointer'
                          : 'border-line bg-field hover:border-[var(--line-2)] cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={chatSummary.bookingChatCount === 0}
                      checked={includeBookingChat}
                      onChange={e => setIncludeBookingChat(e.target.checked)}
                      className="mt-0.5 accent-[var(--orange)]"
                    />
                    <div>
                      <p className="text-soft font-medium">Attach Booking Chat</p>
                      <p className="font-mono text-[10px] text-muted mt-0.5">
                        {chatSummary.bookingChatCount} message{chatSummary.bookingChatCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  </label>

                  <label
                    className={`flex items-start gap-2.5 rounded-md border p-3 text-xs transition-colors ${
                      chatSummary.directChatCount === 0
                        ? 'border-line bg-field opacity-50 cursor-not-allowed'
                        : includeDirectChat
                          ? 'border-orange bg-surface-2 cursor-pointer'
                          : 'border-line bg-field hover:border-[var(--line-2)] cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={chatSummary.directChatCount === 0}
                      checked={includeDirectChat}
                      onChange={e => setIncludeDirectChat(e.target.checked)}
                      className="mt-0.5 accent-[var(--orange)]"
                    />
                    <div>
                      <p className="text-soft font-medium">Attach Direct Messages</p>
                      <p className="font-mono text-[10px] text-muted mt-0.5">
                        {chatSummary.directChatCount} with {chatSummary.otherPartyName}
                      </p>
                    </div>
                  </label>
                </div>
              )}

              {err && (
                <Alert variant="destructive">
                  <AlertDescription>{err}</AlertDescription>
                </Alert>
              )}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={uploading || (files.length === 0 && !includeBookingChat && !includeDirectChat)}
                >
                  {uploading ? 'Uploading…' : 'Attach Evidence'}
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-line bg-field flex items-center justify-between gap-3 shrink-0">
          <Button variant="outline" size="sm" onClick={onClose} disabled={uploading || busy}>
            Close Window
          </Button>
          {isAdmin && dispute.disputeStatus === 'Open' && onResolve && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => onResolve(dispute.disputeID, 'Closed')}
              >
                Close Dispute
              </Button>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => onResolve(dispute.disputeID, 'Resolved')}
              >
                Resolve Dispute
              </Button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
