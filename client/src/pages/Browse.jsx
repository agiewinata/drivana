import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import CarCard from '../components/CarCard';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';

const cardVariants = (shouldAnimate) => ({
  hidden: { opacity: 0, y: shouldAnimate ? 10 : 0 },
  show:   { opacity: 1, y: 0 },
});

export default function Browse() {
  const { user } = useAuth();
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedCity, setSelectedCity] = useState('All');
  const prefersReduced = useReducedMotion();
  const shouldAnimate = !prefersReduced;

  useEffect(() => {
    api.get('/vehicles')
      .then(r => setCars(r.data))
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  const types = useMemo(() => {
    const set = new Set(cars.map(c => c.vehicleType).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [cars]);

  const cities = useMemo(() => {
    const set = new Set(cars.map(c => c.vehicleCity).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [cars]);

  const filteredCars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cars.filter(c => {
      if (selectedType !== 'All' && c.vehicleType !== selectedType) return false;
      if (selectedCity !== 'All' && c.vehicleCity !== selectedCity) return false;
      if (!q) return true;
      const hay = `${c.vehicleMake} ${c.vehicleModel} ${c.vehicleCity} ${c.vehicleYear} ${c.vehicleType}`.toLowerCase();
      return hay.includes(q);
    });
  }, [cars, query, selectedType, selectedCity]);

  const hasFilters = query.trim() !== '' || selectedType !== 'All' || selectedCity !== 'All';

  return (
    <div className="page-shell">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-line mb-6">
        <div>
          <p className="eyebrow">Available Fleet</p>
          <h1 className="text-[32px] font-semibold text-soft mt-1 leading-tight">
            Find your next drive
          </h1>
        </div>
        {!loading && !error && (
          <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted">
            {filteredCars.length} of {cars.length} {cars.length === 1 ? 'vehicle' : 'vehicles'} listed
          </p>
        )}
      </div>

      {user?.renteeID && !user.idVerified && (
        <Alert className="mb-6 flex items-center justify-between gap-4">
          <AlertDescription className="flex flex-wrap items-center justify-between w-full gap-2">
            <span>Identity verification is required before requesting a booking.</span>
            <Link to="/documents" className="font-mono text-xs uppercase tracking-[0.08em] text-soft underline underline-offset-4">
              Verify in Documents →
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {!loading && !error && cars.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-8">
          <div className="relative w-full lg:max-w-xs">
            <Search size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none" />
            <Input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search make, model, or city…"
              className="pl-9 pr-8"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-soft"
                aria-label="Clear search"
              >
                <X size={14} strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {types.length > 2 && (
              <div className="flex flex-wrap items-center gap-1">
                {types.map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedType(t)}
                    className={`font-mono text-[11px] uppercase tracking-[0.08em] px-2.5 py-1 rounded-md border transition-colors ${
                      selectedType === t
                        ? 'bg-surface-2 text-soft border-[var(--line-3)]'
                        : 'bg-transparent text-muted border-transparent hover:text-soft hover:border-line'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            {cities.length > 2 && (
              <select
                value={selectedCity}
                onChange={e => setSelectedCity(e.target.value)}
                aria-label="Filter by city"
                className="h-8 rounded-md border border-[var(--line-2)] bg-field px-2.5 font-mono text-[11px] uppercase tracking-[0.06em] text-soft focus:border-orange"
              >
                {cities.map(c => (
                  <option key={c} value={c}>{c === 'All' ? 'All cities' : c}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-line bg-surface p-2.5">
              <div className="skeleton aspect-[16/10] w-full" />
              <div className="p-2.5 pt-4 space-y-2.5">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-3 w-1/3" />
                <div className="pt-3 border-t border-line flex justify-between">
                  <div className="skeleton h-4 w-28" />
                  <div className="skeleton h-3 w-14" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!loading && !error && cars.length === 0 && (
        <div className="rounded-lg border border-line bg-surface py-16 px-6 text-center">
          <p className="eyebrow mb-1">Empty Fleet</p>
          <p className="text-sm text-muted">No approved vehicles are available right now.</p>
        </div>
      )}

      {!loading && !error && cars.length > 0 && filteredCars.length === 0 && (
        <div className="rounded-lg border border-line bg-surface py-14 px-6 text-center">
          <p className="text-sm text-muted mb-3">No vehicles match your current filters.</p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => { setQuery(''); setSelectedType('All'); setSelectedCity('All'); }}
              className="font-mono text-xs uppercase tracking-[0.08em] text-soft underline underline-offset-4"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {!loading && !error && filteredCars.length > 0 && (
        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          variants={{ show: { transition: { staggerChildren: 0.045 } } }}
          initial="hidden"
          animate="show"
        >
          {filteredCars.map((car) => (
            <motion.div
              key={car.vehicleVIN}
              variants={cardVariants(shouldAnimate)}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <CarCard car={car} />
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
