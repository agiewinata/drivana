import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay, parseISO, addDays } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, MessageSquare } from 'lucide-react';
import api, { fileUrl, idr, errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { 'en-US': enUS } });
const today = format(new Date(), 'yyyy-MM-dd');

export default function CarDetail() {
  const { vin } = useParams();
  const { user } = useAuth();
  const [car, setCar] = useState(null);
  const [bookedDates, setBookedDates] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [bookingMsg, setBookingMsg] = useState('');
  const [bookingErr, setBookingErr] = useState('');
  const [booking, setBooking] = useState(false);

  const fetchBooked = () =>
    api.get(`/vehicles/${vin}/booked-dates`).then(r => setBookedDates(r.data));

  useEffect(() => {
    Promise.all([
      api.get(`/vehicles/${vin}`),
      api.get(`/vehicles/${vin}/booked-dates`).catch(() => ({ data: [] })),
    ])
      .then(([carRes, datesRes]) => {
        setCar(carRes.data);
        setBookedDates(datesRes.data);
      })
      .catch(e => {
        if (e.response?.status === 404) setNotFound(true);
        else setLoadErr(errMsg(e));
      });
  }, [vin]);

  if (notFound) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link to="/" className="font-mono text-xs uppercase tracking-[0.08em] text-muted hover:text-soft">
          ← Back to fleet
        </Link>
        <div className="mt-6 rounded-lg border border-line bg-surface p-10 text-center">
          <p className="eyebrow mb-1">404</p>
          <p className="text-sm text-muted">Vehicle not found.</p>
        </div>
      </div>
    );
  }

  if (loadErr) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Alert variant="destructive"><AlertDescription>{loadErr}</AlertDescription></Alert>
      </div>
    );
  }

  if (!car) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton aspect-[16/9] w-full rounded-lg" />
        <div className="skeleton h-8 w-2/3" />
        <div className="skeleton h-20 w-full rounded-lg" />
      </div>
    );
  }

  const days = startDate && endDate
    ? Math.max(0, (Date.parse(endDate) - Date.parse(startDate)) / 86400000 + 1)
    : 0;

  const events = [
    ...bookedDates.map(d => ({
      title: 'Reserved',
      start: parseISO(d.start),
      end: addDays(parseISO(d.end), 1),
      allDay: true,
      kind: 'booked',
    })),
    ...(days > 0 ? [{
      title: 'Selected',
      start: parseISO(startDate),
      end: addDays(parseISO(endDate), 1),
      allDay: true,
      kind: 'selected',
    }] : []),
  ];

  const eventPropGetter = (event) => ({
    className: event.kind === 'selected' ? 'rbc-event-selected' : 'rbc-event-booked',
  });

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingMsg('');
    setBookingErr('');
    setBooking(true);
    try {
      await api.post('/bookings', { vehicleVIN: vin, startDate, endDate });
      setBookingMsg("Booking requested. Waiting for the owner's approval.");
      setStartDate('');
      setEndDate('');
      fetchBooked();
    } catch (err) {
      setBookingErr(errMsg(err));
    } finally {
      setBooking(false);
    }
  };

  const isOwnCar = user?.renteeID && user?.renterID && car?.renterID === user.renterID;
  const photos = car.photos || [];

  return (
    <div className="max-w-3xl mx-auto px-6 py-9 space-y-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/"
            className="font-mono text-xs uppercase tracking-[0.08em] text-muted hover:text-soft transition-colors"
          >
            ← Back to fleet
          </Link>
          {user && car.renterUserID && user.userID !== car.renterUserID && (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/messages?user=${car.renterUserID}&vin=${car.vehicleVIN}`}>
                <MessageSquare size={14} strokeWidth={1.5} />
                Message Host
              </Link>
            </Button>
          )}
        </div>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="eyebrow">
              {car.vehicleType || 'Vehicle'} · {car.vehicleCity}
            </p>
            <h1 className="text-[30px] font-semibold text-soft mt-1 leading-tight">
              {car.vehicleMake} {car.vehicleModel}{' '}
              <span className="font-mono text-xl font-normal text-muted">{car.vehicleYear}</span>
            </h1>
          </div>
          <div className="sm:text-right">
            <p className="eyebrow">Daily Rate</p>
            <p className="mt-1">
              <span className="font-mono text-2xl font-semibold text-soft">{idr(car.vehiclePricePerDay)}</span>
              <span className="font-mono text-xs text-muted"> / day</span>
            </p>
          </div>
        </div>
      </div>

      {photos.length > 0 ? (
        <div className={`grid gap-3 ${photos.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
          {photos.map((p, i) => (
            <div
              key={i}
              className={`car-photo overflow-hidden rounded-lg border border-line bg-surface-2 ${
                i === 0 && photos.length % 2 === 1 ? 'sm:col-span-2 aspect-[16/9]' : 'aspect-[16/10]'
              }`}
            >
              <img
                src={fileUrl(p)}
                alt={`${car.vehicleMake} ${car.vehicleModel}`}
                className="object-cover w-full h-full"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="w-full aspect-[16/8] rounded-lg border border-line bg-surface-2 flex flex-col items-center justify-center gap-2 text-faint">
          <svg width="44" height="24" viewBox="0 0 36 20" fill="none" aria-hidden="true">
            <path
              d="M3 13.5L6.5 6.5C7.2 5.2 8.5 4.5 10 4.5H23.5C25 4.5 26.4 5.3 27.1 6.6L30 11.5L33.5 12.5V16H3V13.5Z"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <circle cx="9.5" cy="16" r="2.5" stroke="currentColor" strokeWidth="1.25" />
            <circle cx="26.5" cy="16" r="2.5" stroke="currentColor" strokeWidth="1.25" />
          </svg>
          <span className="font-mono text-xs uppercase tracking-[0.08em]">No vehicle photo uploaded</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 rounded-lg border border-line bg-surface divide-y sm:divide-y-0 sm:divide-x divide-line">
        <div className="p-4">
          <p className="eyebrow">City</p>
          <p className="text-sm text-soft mt-1 font-medium">{car.vehicleCity}</p>
        </div>
        <div className="p-4">
          <p className="eyebrow">Plate Number</p>
          <p className="font-mono text-sm text-soft mt-1">{car.vehiclePlateNumber}</p>
        </div>
        <div className="p-4">
          <p className="eyebrow">Host / Owner</p>
          <p className="text-sm text-soft mt-1 font-medium">{car.renterName}</p>
        </div>
        <div className="p-4">
          <p className="eyebrow">Listing Ref</p>
          <p className="font-mono text-sm text-muted mt-1">{car.listingCode || car.vehicleVIN}</p>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="eyebrow">Availability Schedule</p>
          <span className="font-mono text-[11px] text-muted">
            {bookedDates.length === 0 ? 'All dates open' : `${bookedDates.length} reserved block${bookedDates.length > 1 ? 's' : ''}`}
          </span>
        </div>
        <div className="drivana-calendar bg-surface border border-line rounded-lg p-5">
          <div className="h-[380px]">
            <Calendar
              localizer={localizer}
              events={events}
              date={calendarDate}
              onNavigate={setCalendarDate}
              views={['month']}
              defaultView="month"
              popup
              components={{ toolbar: CalendarToolbar }}
              eventPropGetter={eventPropGetter}
              style={{ height: '100%' }}
            />
          </div>
          <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center gap-5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-orange" />
              Today
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-3.5 rounded-[3px] border border-[var(--err)] bg-[rgba(209,52,21,0.22)]" />
              Reserved
            </span>
            {days > 0 && (
              <span className="inline-flex items-center gap-2 text-soft">
                <span className="h-2.5 w-3.5 rounded-[3px] border border-orange bg-[rgba(239,90,0,0.22)]" />
                Selected
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-6 space-y-5">
        <div className="border-b border-line pb-4">
          <p className="eyebrow">Reservation</p>
          <h2 className="text-lg font-medium text-soft mt-1">Request to book</h2>
        </div>

        {isOwnCar ? (
          <p className="text-muted text-sm">You are the registered owner of this vehicle.</p>
        ) : user?.renteeID && !user.idVerified ? (
          <Alert>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>Identity verification is required before requesting a booking.</span>
              <Link to="/documents" className="font-mono text-xs uppercase tracking-[0.08em] underline text-soft">
                Upload KTP / SIM →
              </Link>
            </AlertDescription>
          </Alert>
        ) : user?.renteeID ? (
          <form onSubmit={handleBook} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Pick-up Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  min={today}
                  required
                  onChange={e => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (val) setCalendarDate(parseISO(val));
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">Return Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  min={startDate || today}
                  required
                  onChange={e => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <AnimatePresence>
              {days > 0 && (
                <motion.div
                  key="price-summary"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-md border border-line bg-field px-4 py-3 flex items-center justify-between text-sm"
                >
                  <span className="font-mono text-muted">
                    {days} day{days > 1 ? 's' : ''} &times; {idr(car.vehiclePricePerDay)}
                  </span>
                  <span className="font-mono text-base font-semibold text-soft">
                    {idr(days * car.vehiclePricePerDay)}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {bookingErr && (
              <Alert variant="destructive">
                <AlertDescription>{bookingErr}</AlertDescription>
              </Alert>
            )}

            {bookingMsg && (
              <div className="bg-[rgba(0,133,115,0.12)] border border-[rgba(0,133,115,0.30)] rounded-lg p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <svg width="32" height="32" viewBox="0 0 40 40" fill="none" className="shrink-0">
                    <circle cx="20" cy="20" r="18" stroke="var(--ok-ink)" strokeWidth="1.5" />
                    <path
                      d="M13 20l5 5 9-9"
                      stroke="var(--ok-ink)"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="check-path"
                    />
                  </svg>
                  <p className="text-[var(--ok-ink)] text-sm">{bookingMsg}</p>
                </div>
                <Link
                  to="/bookings"
                  className="font-mono text-xs uppercase tracking-[0.08em] text-soft underline underline-offset-4 shrink-0"
                >
                  View bookings →
                </Link>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={booking}>
              {booking ? 'Submitting request…' : 'Request to book'}
            </Button>
          </form>
        ) : user ? (
          <p className="text-muted text-sm">Only driver (rentee) accounts can request a booking.</p>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted">Sign in with a verified driver account to reserve this vehicle.</p>
            <Button variant="outline" size="sm" asChild>
              <Link to="/login">Sign in →</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}

function CalendarToolbar({ label, onNavigate }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
      <h3 className="text-[15px] font-medium text-soft tracking-[-0.02em]">
        {label}
      </h3>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onNavigate('TODAY')}
          className="h-7 px-2.5 rounded-md border border-[var(--line-2)] bg-transparent font-mono text-[11px] uppercase tracking-[0.06em] text-muted hover:text-soft hover:bg-surface-2 hover:border-[var(--line-3)] transition-colors"
        >
          Today
        </button>
        <div className="inline-flex items-center rounded-md border border-[var(--line-2)] overflow-hidden">
          <button
            type="button"
            onClick={() => onNavigate('PREV')}
            aria-label="Previous month"
            className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-soft hover:bg-surface-2 transition-colors border-r border-[var(--line-2)]"
          >
            <ChevronLeft size={14} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('NEXT')}
            aria-label="Next month"
            className="h-7 w-7 inline-flex items-center justify-center text-muted hover:text-soft hover:bg-surface-2 transition-colors"
          >
            <ChevronRight size={14} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
