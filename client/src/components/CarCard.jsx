import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { fileUrl, idr } from '../api';

export default function CarCard({ car }) {
  return (
    <Link
      to={`/cars/${car.vehicleVIN}`}
      className="car-card card-interactive group flex flex-col rounded-lg border border-line bg-surface overflow-hidden"
    >
      <div className="p-2.5 pb-0">
        <div className="car-photo relative overflow-hidden rounded-sm aspect-[16/10] bg-surface-2 border border-line">
          {car.photoURL ? (
            <img
              src={fileUrl(car.photoURL)}
              alt={`${car.vehicleMake} ${car.vehicleModel}`}
              className="object-cover w-full h-full"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-faint">
              <svg width="36" height="20" viewBox="0 0 36 20" fill="none" aria-hidden="true">
                <path
                  d="M3 13.5L6.5 6.5C7.2 5.2 8.5 4.5 10 4.5H23.5C25 4.5 26.4 5.3 27.1 6.6L30 11.5L33.5 12.5V16H3V13.5Z"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
                <circle cx="9.5" cy="16" r="2.5" stroke="currentColor" strokeWidth="1.25" />
                <circle cx="26.5" cy="16" r="2.5" stroke="currentColor" strokeWidth="1.25" />
              </svg>
              <span className="font-mono text-[10px] uppercase tracking-[0.08em]">No photo</span>
            </div>
          )}
          {car.vehicleType && (
            <span className="absolute top-2.5 left-2.5 font-mono text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-[rgba(15,13,13,0.78)] backdrop-blur-sm text-soft border border-line">
              {car.vehicleType}
            </span>
          )}
        </div>
      </div>

      <div className="p-4 pt-3.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[16px] font-medium text-soft tracking-[-0.02em] leading-snug">
              {car.vehicleMake} {car.vehicleModel}
            </h3>
            <span className="font-mono text-xs text-muted shrink-0">{car.vehicleYear}</span>
          </div>
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted mt-1">
            {car.vehicleCity}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-line flex items-baseline justify-between">
          <div>
            <span className="font-mono text-[15px] font-medium text-soft">
              {idr(car.vehiclePricePerDay)}
            </span>
            <span className="font-mono text-[11px] text-muted"> / day</span>
          </div>
          <span className="inline-flex items-center gap-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted group-hover:text-soft transition-colors">
            Inspect
            <ArrowUpRight size={13} strokeWidth={1.5} />
          </span>
        </div>
      </div>
    </Link>
  );
}
