import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Upload, ExternalLink } from 'lucide-react';
import api, { errMsg, fileUrl } from '../api';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { fieldClass } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusPill } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

const IDENTITY_TYPES = ['KTP', 'SIM'];
const VEHICLE_TYPES = ['STNK', 'Insurance', 'Photo'];

export default function Documents() {
  const { user, refreshUser } = useAuth();
  const hasRenterID = !!user?.renterID;
  const hasRenteeID = !!user?.renteeID;

  const typeOptions = hasRenterID && hasRenteeID
    ? [...IDENTITY_TYPES, ...VEHICLE_TYPES]
    : hasRenterID ? [...IDENTITY_TYPES, ...VEHICLE_TYPES] : IDENTITY_TYPES;

  const [docType, setDocType] = useState(() => typeOptions[0]);
  const [vehicleVIN, setVehicleVIN] = useState('');
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [docs, setDocs] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const fileRef = useRef(null);

  const handleDrop = e => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  };

  const loadDocs = () =>
    api.get('/documents/mine').then(r => setDocs(r.data)).catch(e => setErr(errMsg(e)));

  const loadVehicles = () =>
    hasRenterID
      ? api.get('/vehicles/mine').then(r => setVehicles(r.data)).catch(e => setErr(errMsg(e)))
      : Promise.resolve();

  useEffect(() => {
    refreshUser();
    setLoading(true);
    Promise.all([loadDocs(), loadVehicles()]).finally(() => setLoading(false));
  }, [hasRenterID]);

  useEffect(() => {
    if (!typeOptions.includes(docType)) setDocType(typeOptions[0]);
  }, [hasRenterID, hasRenteeID]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setSuccess(false);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('documentType', docType);
      if (hasRenterID && VEHICLE_TYPES.includes(docType) && vehicleVIN) {
        fd.append('vehicleVIN', vehicleVIN);
      }
      fd.append('file', file);
      await api.post('/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setSuccess(true);
      loadDocs();
    } catch (uploadErr) {
      setErr(errMsg(uploadErr));
    } finally {
      setBusy(false);
    }
  };

  const identityDocs = docs.filter(d => IDENTITY_TYPES.includes(d.documentType));
  const vehicleDocs = docs.filter(d => VEHICLE_TYPES.includes(d.documentType));
  const showVehicleSection = hasRenterID;
  const showVehicleSelect = hasRenterID && VEHICLE_TYPES.includes(docType);

  return (
    <div className="page-shell space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-line">
        <div>
          <p className="eyebrow">Compliance & Verification</p>
          <h1 className="text-[30px] font-semibold text-soft mt-1 leading-tight">Documents</h1>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-muted">Identity Gate:</span>
            <StatusPill status={user.idVerified ? 'Verified' : 'Unverified'} />
          </div>
        )}
      </div>

      {!loading && user?.idVerified === false && identityDocs.length === 0 && (
        <Alert>
          <AlertDescription>
            Upload a valid <span className="font-mono text-soft">KTP</span> or <span className="font-mono text-soft">SIM</span> to unlock vehicle bookings and listings once verified by an administrator.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-line pb-4">
            <p className="eyebrow">New Submission</p>
            <CardTitle className="text-lg mt-1">Upload document</CardTitle>
            <CardDescription>Accepted formats: JPG, PNG, or PDF up to 5 MB</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {err && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{err}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert variant="success" className="mb-4">
                <AlertDescription>Document uploaded and queued for admin review.</AlertDescription>
              </Alert>
            )}

            {!loading && showVehicleSelect && vehicles.length === 0 ? (
              <div className="rounded-md border border-line bg-field p-4 text-sm text-muted">
                You have no listed vehicles yet.{' '}
                <Link to="/list-vehicle" className="text-soft underline underline-offset-4">
                  List a vehicle first →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="docType">Document Type</Label>
                  <select
                    id="docType"
                    value={docType}
                    onChange={e => setDocType(e.target.value)}
                    required
                    className={fieldClass}
                  >
                    {typeOptions.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                {showVehicleSelect && (
                  <div className="space-y-1.5">
                    <Label htmlFor="vehicle">Target Vehicle</Label>
                    <select
                      id="vehicle"
                      value={vehicleVIN}
                      onChange={e => setVehicleVIN(e.target.value)}
                      required
                      className={fieldClass}
                    >
                      <option value="">Select vehicle…</option>
                      {vehicles.map(v => (
                        <option key={v.vehicleVIN} value={v.vehicleVIN}>
                          {v.vehicleMake} {v.vehicleModel} ({v.vehiclePlateNumber})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label>File Attachment</Label>
                  <label
                    className="flex flex-col items-center justify-center gap-2 rounded-md bg-field p-6 text-center cursor-pointer transition-colors hover:border-[var(--line-3)]"
                    style={{ border: '1px dashed var(--line-2)' }}
                    onDragOver={e => e.preventDefault()}
                    onDrop={handleDrop}
                  >
                    <Upload size={20} strokeWidth={1.5} aria-hidden className="text-muted" />
                    <span className="text-sm text-soft font-medium">
                      {file ? file.name : 'Choose file or drag here'}
                    </span>
                    <span className="font-mono text-[11px] text-faint">
                      JPG · PNG · PDF (MAX 5MB)
                    </span>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      required
                      className="sr-only"
                      onChange={e => setFile(e.target.files[0] || null)}
                    />
                  </label>
                </div>

                <Button type="submit" className="w-full" disabled={busy || !file}>
                  {busy ? 'Uploading…' : 'Submit Document'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="eyebrow">Identity Documents (KTP / SIM)</p>
              <span className="font-mono text-xs text-muted">{identityDocs.length} uploaded</span>
            </div>
            {loading ? (
              <DocTableSkeleton />
            ) : identityDocs.length === 0 ? (
              <EmptyState label="No identity documents uploaded yet." />
            ) : (
              <DocTable rows={identityDocs} showVehicle={false} />
            )}
          </section>

          {showVehicleSection && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="eyebrow">Vehicle Documents (STNK / Insurance / Photo)</p>
                <span className="font-mono text-xs text-muted">{vehicleDocs.length} uploaded</span>
              </div>
              {loading ? (
                <DocTableSkeleton />
              ) : vehicleDocs.length === 0 ? (
                <EmptyState label="No vehicle documents uploaded yet." />
              ) : (
                <DocTable rows={vehicleDocs} showVehicle />
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function DocTable({ rows, showVehicle }) {
  return (
    <div className="bg-surface border border-line rounded-lg overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>Type</th>
            {showVehicle && <th>Vehicle</th>}
            <th>Status</th>
            <th>Uploaded</th>
            <th>File</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(d => (
            <tr
              key={d.documentID}
              style={d.documentVerificationStatus === 'Verified'
                ? { borderLeft: '2px solid var(--ok-ink)', background: 'rgba(0,133,115,0.04)' }
                : undefined}
            >
              <td className="font-mono text-xs text-soft">{d.documentType}</td>
              {showVehicle && (
                <td className="text-soft">{d.vehicleMake ? `${d.vehicleMake} ${d.vehicleModel}` : '—'}</td>
              )}
              <td><StatusPill status={d.documentVerificationStatus} /></td>
              <td><span className="font-mono text-xs text-muted">{d.documentCreatedAt?.slice(0, 10)}</span></td>
              <td>
                <a
                  href={fileUrl(d.fileURL)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-xs text-soft hover:underline"
                >
                  Open
                  <ExternalLink size={12} strokeWidth={1.5} />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EmptyState({ label }) {
  return (
    <div className="rounded-lg border border-line bg-surface py-10 px-6 text-center">
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

function DocTableSkeleton() {
  return (
    <div className="bg-surface border border-line rounded-lg overflow-x-auto">
      <table className="data-table">
        <tbody>
          {Array.from({ length: 3 }).map((_, i) => (
            <tr key={i}>
              <td colSpan={5}><div className="skeleton h-9 rounded" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
