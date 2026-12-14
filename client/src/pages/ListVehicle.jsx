import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Upload } from 'lucide-react';
import api, { errMsg, idr } from '../api';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input, fieldClass } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { StatusPill } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

const TYPES = ['Sedan', 'SUV', 'MPV', 'Hatchback', 'Pickup', 'Other'];

const blank = {
  vehicleVIN: '',
  vehicleMake: '',
  vehicleModel: '',
  vehicleYear: '',
  vehiclePlateNumber: '',
  vehicleType: 'Sedan',
  vehicleCity: '',
  vehiclePricePerDay: '',
};

export default function ListVehicle() {
  const { user } = useAuth();
  const [form, setForm] = useState(blank);
  const [photo, setPhoto] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const fileRef = useRef(null);

  const loadVehicles = () => {
    setLoading(true);
    api.get('/vehicles/mine')
      .then(r => setVehicles(r.data))
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadVehicles(); }, []);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const { data } = await api.post('/vehicles', {
        ...form,
        vehicleYear: Number(form.vehicleYear),
        vehiclePricePerDay: Number(form.vehiclePricePerDay),
      });
      const vin = data.vehicleVIN;
      try {
        const fd = new FormData();
        fd.append('documentType', 'Photo');
        fd.append('vehicleVIN', vin);
        fd.append('file', photo);
        await api.post('/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        setMsg({ text: 'Submitted. Your car is pending admin approval.' });
        setForm(blank);
        setPhoto(null);
        if (fileRef.current) fileRef.current.value = '';
        loadVehicles();
      } catch (photoErr) {
        setMsg({ text: errMsg(photoErr) + ' Your car was created. Please add the photo from Documents.', warn: true });
        loadVehicles();
      }
    } catch (carErr) {
      setMsg({ text: errMsg(carErr), warn: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-shell space-y-8">
      <div className="pb-6 border-b border-line">
        <p className="eyebrow">Host Management</p>
        <h1 className="text-[30px] font-semibold text-soft mt-1 leading-tight">List a vehicle</h1>
      </div>

      {user && !user.idVerified && (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>A verified KTP or SIM is required before listing a vehicle.</span>
            <Link to="/documents" className="font-mono text-xs uppercase tracking-[0.08em] text-soft underline underline-offset-4">
              Verify in Documents →
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-line pb-4">
            <p className="eyebrow">Vehicle Specification</p>
            <CardTitle className="text-lg mt-1">New listing</CardTitle>
            <CardDescription>Listings go live after administrator verification</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {msg && (
              <Alert variant={msg.warn ? 'destructive' : 'success'} className="mb-4">
                <AlertDescription>{msg.text}</AlertDescription>
              </Alert>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <Label htmlFor="vin">17-Character VIN</Label>
                <Input
                  id="vin"
                  value={form.vehicleVIN}
                  onChange={set('vehicleVIN')}
                  maxLength={17}
                  placeholder="e.g. MHF11KF40N0012345"
                  className="font-mono"
                  required
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="make">Make</Label>
                  <Input id="make" placeholder="Toyota" value={form.vehicleMake} onChange={set('vehicleMake')} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="model">Model</Label>
                  <Input id="model" placeholder="Innova Zenix" value={form.vehicleModel} onChange={set('vehicleModel')} required />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="year">Year</Label>
                  <Input
                    id="year"
                    type="number"
                    placeholder="2024"
                    value={form.vehicleYear}
                    onChange={set('vehicleYear')}
                    min="1980"
                    max={new Date().getFullYear() + 1}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plate">Plate Number</Label>
                  <Input
                    id="plate"
                    placeholder="B 1234 ABC"
                    value={form.vehiclePlateNumber}
                    onChange={set('vehiclePlateNumber')}
                    className="font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="type">Category</Label>
                  <select
                    id="type"
                    value={form.vehicleType}
                    onChange={set('vehicleType')}
                    required
                    className={fieldClass}
                  >
                    {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city">City</Label>
                  <Input id="city" placeholder="Jakarta" value={form.vehicleCity} onChange={set('vehicleCity')} required />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="price">Daily Rate (IDR)</Label>
                <Input
                  id="price"
                  type="number"
                  min={1}
                  placeholder="450000"
                  value={form.vehiclePricePerDay}
                  onChange={set('vehiclePricePerDay')}
                  className="font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="photo">Primary Vehicle Photo</Label>
                <label
                  htmlFor="photo"
                  className="flex flex-col items-center justify-center gap-1.5 rounded-md bg-field p-5 text-center cursor-pointer transition-colors hover:border-[var(--line-3)]"
                  style={{ border: '1px dashed var(--line-2)' }}
                >
                  <Upload size={18} strokeWidth={1.5} aria-hidden className="text-muted" />
                  <span className="text-sm text-soft font-medium">
                    {photo ? photo.name : 'Select JPG or PNG photo'}
                  </span>
                  <span className="font-mono text-[11px] text-faint">16:10 landscape recommended</span>
                  <input
                    id="photo"
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    required
                    className="sr-only"
                    onChange={e => setPhoto(e.target.files[0] || null)}
                  />
                </label>
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? 'Submitting…' : 'Submit listing'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <p className="eyebrow">My Fleet</p>
            <span className="font-mono text-xs text-muted">{vehicles.length} listed</span>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {!loading && vehicles.length === 0 && (
            <div className="rounded-lg border border-line bg-surface py-14 px-6 text-center text-muted text-sm">
              You haven&apos;t listed any vehicles yet.
            </div>
          )}

          {(loading || vehicles.length > 0) && (
            <div className="bg-surface border border-line rounded-lg overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Listing Code</th>
                    <th>Vehicle</th>
                    <th>Plate</th>
                    <th>Rate</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? Array.from({ length: 3 }).map((_, i) => (
                        <tr key={i}>
                          <td colSpan={5}><div className="skeleton h-9 rounded" /></td>
                        </tr>
                      ))
                    : vehicles.map(v => (
                        <tr key={v.vehicleVIN}>
                          <td><span className="font-mono text-xs text-muted">{v.listingCode}</span></td>
                          <td>
                            <div className="font-medium text-soft">{v.vehicleMake} {v.vehicleModel}</div>
                            {v.vehicleCity && <div className="font-mono text-[11px] text-muted">{v.vehicleCity}</div>}
                          </td>
                          <td><span className="font-mono text-xs text-soft">{v.vehiclePlateNumber}</span></td>
                          <td>
                            <span className="font-mono text-xs text-soft">
                              {v.vehiclePricePerDay ? idr(v.vehiclePricePerDay) : '—'}
                            </span>
                          </td>
                          <td><StatusPill status={v.vehicleStatus} /></td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
