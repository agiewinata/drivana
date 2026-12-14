import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

const ROLE_OPTIONS = [
  { value: 'rentee', title: 'Rent cars', sub: 'Book verified vehicles' },
  { value: 'renter', title: 'List a car', sub: 'Host your own vehicle' },
  { value: 'both',   title: 'List & Rent', sub: 'Both owner and driver' },
];

export default function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', address: '', role: 'rentee' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/register', form);
      try {
        await login(form.email, form.password);
        navigate('/documents');
      } catch {
        navigate('/login', { state: { message: 'Registration successful. Please log in.' } });
      }
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[480px] mx-auto mt-12 px-4 pb-12">
      <Card className="w-full">
        <CardHeader className="border-b border-line pb-5">
          <p className="eyebrow">Onboarding</p>
          <CardTitle className="text-2xl font-semibold tracking-tight mt-1">Create your account</CardTitle>
          <CardDescription>Peer-to-peer car rental with verified identity and escrow</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          {error && (
            <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Account Mode</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ROLE_OPTIONS.map(opt => {
                  const active = form.role === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex flex-col justify-between rounded-md border p-3 cursor-pointer transition-colors ${
                        active
                          ? 'border-orange bg-surface-2 text-soft'
                          : 'border-line bg-field text-muted hover:border-[var(--line-3)] hover:text-soft'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={opt.value}
                        checked={active}
                        onChange={set('role')}
                        className="sr-only"
                      />
                      <span className="text-sm font-medium text-soft">{opt.title}</span>
                      <span className="text-[11px] text-muted mt-0.5 leading-tight">{opt.sub}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="name">Full Name</Label>
              <Input id="name" type="text" placeholder="As shown on KTP / SIM" value={form.name} onChange={set('name')} required />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="name@example.com" value={form.email} onChange={set('email')} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" type="tel" placeholder="0812…" value={form.phone} onChange={set('phone')} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="Minimum 8 characters" value={form.password} onChange={set('password')} minLength={8} required />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address">City / Address</Label>
              <Input id="address" type="text" placeholder="Jakarta Selatan" value={form.address} onChange={set('address')} />
            </div>

            <Button type="submit" className="w-full mt-2" disabled={loading}>
              {loading ? 'Creating account…' : 'Create account'}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="border-t border-line pt-4 justify-between text-xs">
          <span className="text-muted">Already registered?</span>
          <Link to="/login" className="font-mono uppercase tracking-[0.08em] text-soft hover:underline">
            Sign in →
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
