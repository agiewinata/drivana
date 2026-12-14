import { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion, LayoutGroup, useReducedMotion } from 'framer-motion';
import { ExternalLink } from 'lucide-react';
import api, { fileUrl, errMsg, idr } from '../api.js';
import DisputeEvidenceModal, { EvidenceSummary } from '@/components/DisputeEvidenceModal';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

const TABS = ['Vehicles', 'Documents', 'Bookings', 'Payments', 'Disputes'];

function EmptyPanel({ text }) {
  return (
    <div className="rounded-lg border border-line bg-surface py-12 px-6 text-center">
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}

function VehiclesTab() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loadingID, setLoadingID] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allVehicles, setAllVehicles] = useState([]);
  const [loadingAll, setLoadingAll] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    return api.get('/vehicles/pending')
      .then(r => { setRows(r.data); setError(''); })
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  const loadAllVehicles = useCallback(() => {
    setLoadingAll(true);
    return api.get('/vehicles/all')
      .then(r => { setAllVehicles(r.data.filter(v => v.vehicleStatus !== 'Pending')); setError(''); })
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoadingAll(false));
  }, []);

  useEffect(() => { load(); loadAllVehicles(); }, [load, loadAllVehicles]);

  async function action(vin, status) {
    if (status === 'Rejected' && !window.confirm('Are you sure you want to reject this vehicle?')) return;
    setLoadingID(vin);
    try { await api.patch(`/vehicles/${vin}/status`, { status }); load(); loadAllVehicles(); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoadingID(null); }
  }

  async function handleVehicleAvailability(vin, newStatus) {
    if (newStatus === 'Unavailable' && !window.confirm('Hide this car from Browse? Existing bookings are not cancelled.')) return;
    setLoadingID(vin);
    try { await api.patch(`/vehicles/${vin}/status`, { status: newStatus }); load(); loadAllVehicles(); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoadingID(null); }
  }

  return (
    <div className="space-y-10">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="eyebrow">Pending Vehicle Approvals</p>
          <span className="font-mono text-xs text-muted">{rows.length} queued</span>
        </div>

        {loading && (
          <div className="bg-surface border border-line rounded-lg overflow-x-auto">
            <table className="data-table">
              <tbody>
                {Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i}><td colSpan={7}><div className="skeleton h-9 rounded" /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && rows.length === 0 && <EmptyPanel text="No pending vehicle listings to review." />}
        {!loading && rows.length > 0 && (
          <div className="bg-surface border border-line rounded-lg overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Listing Code</th>
                  <th>Vehicle</th>
                  <th>Plate</th>
                  <th>City</th>
                  <th>Rate / Day</th>
                  <th>Owner</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(v => (
                  <tr key={v.vehicleVIN}>
                    <td><span className="font-mono text-xs text-muted">{v.listingCode}</span></td>
                    <td className="font-medium text-soft">{v.vehicleMake} {v.vehicleModel} <span className="font-mono text-xs text-muted">{v.vehicleYear}</span></td>
                    <td><span className="font-mono text-xs text-soft">{v.vehiclePlateNumber}</span></td>
                    <td className="text-muted">{v.vehicleCity}</td>
                    <td><span className="font-mono text-soft">{idr(v.vehiclePricePerDay)}</span></td>
                    <td className="text-soft">{v.renterName}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Button size="sm" disabled={loadingID === v.vehicleVIN} onClick={() => action(v.vehicleVIN, 'Approved')}>Approve</Button>
                        <Button size="sm" variant="destructive" disabled={loadingID === v.vehicleVIN} onClick={() => action(v.vehicleVIN, 'Rejected')}>Reject</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="eyebrow">All Reviewed Vehicles</p>
          <span className="font-mono text-xs text-muted">{allVehicles.length} total</span>
        </div>

        {loadingAll && (
          <div className="bg-surface border border-line rounded-lg overflow-x-auto">
            <table className="data-table">
              <tbody>
                {Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i}><td colSpan={6}><div className="skeleton h-9 rounded" /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loadingAll && allVehicles.length === 0 && <EmptyPanel text="No reviewed vehicles yet." />}
        {!loadingAll && allVehicles.length > 0 && (
          <div className="bg-surface border border-line rounded-lg overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Listing Code</th>
                  <th>Vehicle</th>
                  <th>Plate</th>
                  <th>Owner</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allVehicles.map(v => (
                  <tr key={v.vehicleVIN}>
                    <td><span className="font-mono text-xs text-muted">{v.listingCode}</span></td>
                    <td className="font-medium text-soft">{v.vehicleMake} {v.vehicleModel} <span className="font-mono text-xs text-muted">{v.vehicleYear}</span></td>
                    <td><span className="font-mono text-xs text-soft">{v.vehiclePlateNumber}</span></td>
                    <td className="text-soft">{v.renterName}</td>
                    <td><StatusPill status={v.vehicleStatus} /></td>
                    <td>
                      {v.vehicleStatus === 'Approved' && (
                        <Button variant="outline" size="sm" disabled={loadingID === v.vehicleVIN} onClick={() => handleVehicleAvailability(v.vehicleVIN, 'Unavailable')}>Mark unavailable</Button>
                      )}
                      {v.vehicleStatus === 'Unavailable' && (
                        <Button variant="secondary" size="sm" disabled={loadingID === v.vehicleVIN} onClick={() => handleVehicleAvailability(v.vehicleVIN, 'Approved')}>Make available</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function DocumentsTab() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loadingID, setLoadingID] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    return api.get('/documents')
      .then(r => { setRows(r.data); setError(''); })
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function action(id, status) {
    if (status === 'Verified' && !window.confirm('Are you sure you want to verify this document?')) return;
    if (status === 'Rejected' && !window.confirm('Are you sure you want to reject this document?')) return;
    setLoadingID(id);
    try { await api.patch(`/documents/${id}/verify`, { status }); load(); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoadingID(null); }
  }

  return (
    <section className="space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center justify-between">
        <p className="eyebrow">Document Verification Queue</p>
        <span className="font-mono text-xs text-muted">{rows.length} pending</span>
      </div>

      {loading && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <tbody>
              {Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}><td colSpan={6}><div className="skeleton h-9 rounded" /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && rows.length === 0 && <EmptyPanel text="No pending documents require verification." />}
      {!loading && rows.length > 0 && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Owner</th>
                <th>Uploaded</th>
                <th>Status</th>
                <th>File</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(d => (
                <tr key={d.documentID}>
                  <td className="font-mono text-xs text-soft">{d.documentType}</td>
                  <td className="text-soft">{d.renteeName || d.renterName || '—'}</td>
                  <td><span className="font-mono text-xs text-muted">{d.documentCreatedAt ? d.documentCreatedAt.slice(0, 10) : '—'}</span></td>
                  <td><StatusPill status={d.documentVerificationStatus} /></td>
                  <td>
                    <a
                      href={fileUrl(d.fileURL)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-soft hover:underline"
                    >
                      Inspect
                      <ExternalLink size={12} strokeWidth={1.5} />
                    </a>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Button size="sm" disabled={loadingID === d.documentID} onClick={() => action(d.documentID, 'Verified')}>Verify</Button>
                      <Button size="sm" variant="destructive" disabled={loadingID === d.documentID} onClick={() => action(d.documentID, 'Rejected')}>Reject</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const BOOKING_HIDE = new Set(['Completed', 'Declined', 'Cancelled']);

function BookingsTab() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookingFilter, setBookingFilter] = useState('open');

  const load = useCallback(() => {
    setLoading(true);
    return api.get('/bookings')
      .then(r => { setRows(r.data); setError(''); })
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const visibleRows = bookingFilter === 'open'
    ? rows.filter(b => !BOOKING_HIDE.has(b.bookingStatus))
    : rows;

  return (
    <section className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setBookingFilter('open')}
            className={`font-mono text-[11px] uppercase tracking-[0.08em] rounded-md px-3 py-1.5 border transition-colors ${
              bookingFilter === 'open'
                ? 'bg-surface-2 text-soft border-[var(--line-3)]'
                : 'text-muted border-transparent hover:text-soft'
            }`}
          >
            Open
          </button>
          <button
            onClick={() => setBookingFilter('all')}
            className={`font-mono text-[11px] uppercase tracking-[0.08em] rounded-md px-3 py-1.5 border transition-colors ${
              bookingFilter === 'all'
                ? 'bg-surface-2 text-soft border-[var(--line-3)]'
                : 'text-muted border-transparent hover:text-soft'
            }`}
          >
            All ({rows.length})
          </button>
        </div>
        <span className="font-mono text-xs text-muted">Read-only ledger</span>
      </div>

      {loading && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <tbody>
              {Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}><td colSpan={5}><div className="skeleton h-9 rounded" /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && visibleRows.length === 0 && (
        <EmptyPanel text={bookingFilter === 'open' ? 'No open bookings right now.' : 'No bookings recorded yet.'} />
      )}
      {!loading && visibleRows.length > 0 && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Dates</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(b => (
                <tr key={b.bookingID}>
                  <td className="font-medium text-soft">{b.vehicleMake} {b.vehicleModel}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="text-soft">{b.renteeName}</span>
                      <StatusPill status={b.renteeVerificationStatus} />
                    </div>
                  </td>
                  <td><span className="font-mono text-xs text-soft">{b.bookingStartDate} → {b.bookingEndDate}</span></td>
                  <td><span className="font-mono text-soft">{idr(b.bookingTotalPrice)}</span></td>
                  <td><StatusPill status={b.bookingStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PaymentsTab() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loadingID, setLoadingID] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    return api.get('/payments')
      .then(r => { setRows(r.data); setError(''); })
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function release(id) {
    setLoadingID(id);
    try { await api.patch(`/payments/${id}/release`); load(); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoadingID(null); }
  }

  return (
    <section className="space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center justify-between">
        <p className="eyebrow">Escrow Ledger</p>
        <span className="font-mono text-xs text-muted">{rows.length} transactions</span>
      </div>

      {loading && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <tbody>
              {Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}><td colSpan={10}><div className="skeleton h-9 rounded" /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && rows.length === 0 && <EmptyPanel text="No escrow payments recorded yet." />}
      {!loading && rows.length > 0 && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Vehicle</th>
                <th>Dates</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Escrow</th>
                <th>Booking</th>
                <th>Paid</th>
                <th>Released</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(p => {
                const canRelease = p.paymentStatus === 'Held';
                const hasDispute = (p.openDisputeCount || 0) > 0;
                const canClick   = canRelease && p.bookingStatus === 'Completed' && !hasDispute;
                const blockReason = hasDispute
                  ? 'Resolve open dispute before releasing escrow'
                  : 'Booking must be Completed';
                return (
                  <tr key={p.paymentID}>
                    <td><span className="font-mono text-xs text-muted">#{p.paymentID}</span></td>
                    <td className="font-medium text-soft">
                      <div>{p.vehicleMake} {p.vehicleModel}</div>
                      {hasDispute && (
                        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--err-ink)]">
                          Open dispute
                        </span>
                      )}
                    </td>
                    <td><span className="font-mono text-xs text-soft">{p.bookingStartDate} → {p.bookingEndDate}</span></td>
                    <td><span className="font-mono text-soft">{idr(p.paymentAmount)}</span></td>
                    <td className="font-mono text-xs text-muted">{p.paymentMethod}</td>
                    <td><StatusPill status={p.paymentStatus} /></td>
                    <td><StatusPill status={p.bookingStatus} /></td>
                    <td><span className="font-mono text-xs text-muted">{p.paidAt ? p.paidAt.slice(0, 10) : '—'}</span></td>
                    <td><span className="font-mono text-xs text-muted">{p.escrowReleaseDate ? p.escrowReleaseDate.slice(0, 10) : '—'}</span></td>
                    <td>
                      {canRelease ? (
                        <Button
                          size="sm"
                          disabled={!canClick || loadingID === p.paymentID}
                          title={canClick ? undefined : blockReason}
                          onClick={() => canClick && release(p.paymentID)}
                        >
                          Release
                        </Button>
                      ) : (
                        <span className="font-mono text-xs text-faint">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function DisputesTab() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loadingID, setLoadingID] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('open');
  const [inspectID, setInspectID] = useState(null);

  const refresh = useCallback(() => {
    return api.get('/disputes')
      .then(r => { setRows(r.data); setError(''); })
      .catch(e => setError(errMsg(e)));
  }, []);

  useEffect(() => {
    let active = true;
    api.get('/disputes')
      .then(r => { if (active) { setRows(r.data); setError(''); } })
      .catch(e => { if (active) setError(errMsg(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function handleResolve(id, status) {
    if (!window.confirm(`Mark dispute #${id} as ${status}?`)) return;
    setLoadingID(id);
    try {
      await api.patch(`/disputes/${id}/status`, { status });
      await refresh();
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoadingID(null);
    }
  }

  const openCount = rows.filter(d => d.disputeStatus === 'Open').length;
  const visibleRows = filter === 'open'
    ? rows.filter(d => d.disputeStatus === 'Open')
    : rows;
  const inspected = rows.find(d => d.disputeID === inspectID) || null;

  return (
    <section className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setFilter('open')}
            className={`font-mono text-[11px] uppercase tracking-[0.08em] rounded-md px-3 py-1.5 border transition-colors ${
              filter === 'open'
                ? 'bg-surface-2 text-soft border-[var(--line-3)]'
                : 'text-muted border-transparent hover:text-soft'
            }`}
          >
            Open ({openCount})
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`font-mono text-[11px] uppercase tracking-[0.08em] rounded-md px-3 py-1.5 border transition-colors ${
              filter === 'all'
                ? 'bg-surface-2 text-soft border-[var(--line-3)]'
                : 'text-muted border-transparent hover:text-soft'
            }`}
          >
            All ({rows.length})
          </button>
        </div>
        <span className="font-mono text-xs text-muted">Dispute resolution queue</span>
      </div>

      {loading && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <tbody>
              {Array.from({ length: 3 }).map((_, i) => (
                <tr key={i}><td colSpan={7}><div className="skeleton h-9 rounded" /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && visibleRows.length === 0 && (
        <EmptyPanel text={filter === 'open' ? 'No open disputes right now.' : 'No disputes have been filed yet.'} />
      )}
      {!loading && visibleRows.length > 0 && (
        <div className="bg-surface border border-line rounded-lg overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Booking & Vehicle</th>
                <th>Parties</th>
                <th>Description</th>
                <th>Evidence</th>
                <th>Status</th>
                <th>Filed</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(d => (
                <tr key={d.disputeID}>
                  <td><span className="font-mono text-xs text-muted">#{d.disputeID}</span></td>
                  <td>
                    <div className="font-medium text-soft">
                      {d.vehicleMake} {d.vehicleModel}{' '}
                      <span className="font-mono text-xs text-muted">#{d.bookingID}</span>
                    </div>
                    <div className="font-mono text-xs text-muted">
                      {d.bookingStartDate} → {d.bookingEndDate}
                    </div>
                  </td>
                  <td className="text-xs space-y-0.5 whitespace-nowrap">
                    <div>
                      <span className="font-mono text-faint">Owner: </span>
                      <span className={d.raisedBy === 'Renter' ? 'text-soft font-medium' : 'text-muted'}>
                        {d.renterName}
                      </span>
                      {d.raisedBy === 'Renter' && (
                        <span className="ml-1 font-mono text-[10px] uppercase text-[var(--err-ink)]">Filed</span>
                      )}
                    </div>
                    <div>
                      <span className="font-mono text-faint">Driver: </span>
                      <span className={d.raisedBy === 'Rentee' ? 'text-soft font-medium' : 'text-muted'}>
                        {d.renteeName}
                      </span>
                      {d.raisedBy === 'Rentee' && (
                        <span className="ml-1 font-mono text-[10px] uppercase text-[var(--err-ink)]">Filed</span>
                      )}
                    </div>
                  </td>
                  <td className="max-w-xs">
                    <p className="text-sm text-soft whitespace-pre-wrap break-words line-clamp-2">{d.disputeDescription}</p>
                    {d.resolvedAt && (
                      <p className="font-mono text-[11px] text-faint mt-1">
                        {d.disputeStatus} {d.resolvedAt.slice(0, 10)}
                        {d.resolvedByAdminName ? ` · ${d.resolvedByAdminName}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1.5">
                      <EvidenceSummary attachments={d.attachments} />
                      <Button size="sm" variant="outline" onClick={() => setInspectID(d.disputeID)}>
                        Inspect
                      </Button>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      <StatusPill status={d.disputeStatus} />
                      {d.paymentStatus && <StatusPill status={d.paymentStatus} />}
                    </div>
                  </td>
                  <td className="whitespace-nowrap font-mono text-xs text-muted">
                    {d.disputeCreatedAt?.slice(0, 10)}
                  </td>
                  <td>
                    {d.disputeStatus === 'Open' ? (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          disabled={loadingID === d.disputeID}
                          onClick={() => handleResolve(d.disputeID, 'Resolved')}
                        >
                          Resolve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={loadingID === d.disputeID}
                          onClick={() => handleResolve(d.disputeID, 'Closed')}
                        >
                          Close
                        </Button>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-faint">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AnimatePresence>
        {inspected && (
          <DisputeEvidenceModal
            dispute={inspected}
            isAdmin
            busy={loadingID === inspected.disputeID}
            onClose={() => setInspectID(null)}
            onResolve={handleResolve}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

const TAB_COMPONENTS = {
  Vehicles: VehiclesTab,
  Documents: DocumentsTab,
  Bookings: BookingsTab,
  Payments: PaymentsTab,
  Disputes: DisputesTab,
};

export default function AdminDashboard() {
  const [active, setActive] = useState('Vehicles');
  const Active = TAB_COMPONENTS[active];
  const reduced = useReducedMotion();

  return (
    <div className="page-shell">
      <div className="pb-6">
        <p className="eyebrow">Operations & Trust</p>
        <h1 className="text-[30px] font-semibold text-soft mt-1 leading-tight">Admin Console</h1>
      </div>

      <LayoutGroup>
        <div className="flex border-b border-line mb-8 gap-2">
          {TABS.map(t => (
            <button
              key={t}
              onClick={() => setActive(t)}
              className={`relative px-3.5 py-2.5 font-mono text-xs uppercase tracking-[0.08em] transition-colors ${
                active === t ? 'text-soft' : 'text-muted hover:text-soft'
              }`}
            >
              {t}
              {active === t && (
                reduced
                  ? <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-orange" />
                  : <motion.span
                      layoutId="tab-underline"
                      className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-orange"
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    />
              )}
            </button>
          ))}
        </div>
      </LayoutGroup>

      <Active />
    </div>
  );
}
