import { useState, useEffect, useCallback } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { Button } from '@/components/ui/button';
import { Menu, X } from 'lucide-react';

const ROLE_LABELS = {
  admin: 'Admin',
  renter: 'Owner',
  rentee: 'Driver',
  both: 'Owner · Driver',
};

export default function NavBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnread = useCallback(() => {
    if (!user) return;
    api.get('/messages/unread-count')
      .then(r => setUnreadCount(r.data.unreadCount || 0))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadUnread();
    const timer = setInterval(loadUnread, 10000);
    window.addEventListener('drivana:dm-updated', loadUnread);
    return () => {
      clearInterval(timer);
      window.removeEventListener('drivana:dm-updated', loadUnread);
    };
  }, [user, loadUnread]);

  const badgeCount = user ? unreadCount : 0;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);
    try { await logout(); } finally { navigate('/'); }
  };

  const navLinkClass = ({ isActive }) =>
    `relative px-3 py-1.5 text-sm transition-colors duration-[120ms] ${
      isActive ? 'text-soft font-medium' : 'text-muted hover:text-soft'
    }`;

  const links = (
    <>
      <NavLink to="/" end className={navLinkClass} onClick={() => setMenuOpen(false)}>Fleet</NavLink>
      {(user?.renterID || user?.renteeID) && (
        <NavLink to="/bookings" className={navLinkClass} onClick={() => setMenuOpen(false)}>Bookings</NavLink>
      )}
      {user?.renterID && (
        <NavLink to="/list-vehicle" className={navLinkClass} onClick={() => setMenuOpen(false)}>List a Car</NavLink>
      )}
      {(user?.renterID || user?.renteeID) && (
        <NavLink to="/documents" className={navLinkClass} onClick={() => setMenuOpen(false)}>Documents</NavLink>
      )}
      {user && (
        <NavLink to="/messages" className={navLinkClass} onClick={() => setMenuOpen(false)}>
          <span className="inline-flex items-center gap-1.5">
            Messages
            {badgeCount > 0 && (
              <span className="h-4 min-w-[16px] px-1 rounded-full bg-orange text-ink font-mono text-[10px] font-semibold inline-flex items-center justify-center">
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </span>
        </NavLink>
      )}
      {user?.role === 'admin' && (
        <NavLink to="/admin" className={navLinkClass} onClick={() => setMenuOpen(false)}>Admin</NavLink>
      )}
    </>
  );

  return (
    <header
      className="sticky top-0 z-50 w-full border-b border-line"
      style={{
        background: scrolled ? 'rgba(15,13,13,0.88)' : 'rgba(15,13,13,0.72)',
        backdropFilter: 'blur(12px)',
        transition: 'background var(--dur-base) var(--ease-std)',
      }}
    >
      <div className="max-w-[1160px] mx-auto px-6 flex items-center justify-between h-14">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-baseline gap-2 text-soft tracking-tight">
            <span className="text-[17px] font-semibold tracking-[-0.03em]">Drivana</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-faint">ID</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {links}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <div className="flex items-center gap-2 pr-1">
                <span className="text-sm text-soft">{user.userName}</span>
                {ROLE_LABELS[user.role] && (
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted border border-line bg-surface px-2 py-0.5 rounded-full">
                    {ROLE_LABELS[user.role]}
                  </span>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>Sign out</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild><Link to="/login">Sign in</Link></Button>
              <Button variant="outline" size="sm" asChild><Link to="/register">Create account</Link></Button>
            </>
          )}
        </div>

        <button
          className="md:hidden text-soft p-2 -mr-2"
          onClick={() => setMenuOpen(o => !o)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden border-t border-line bg-ground px-6 py-4 flex flex-col gap-1"
          >
            {links}
            <div className="border-t border-line mt-3 pt-3 flex flex-col gap-2">
              {user ? (
                <>
                  <div className="flex items-center justify-between px-3 py-1">
                    <span className="text-sm text-soft">{user.userName}</span>
                    {ROLE_LABELS[user.role] && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                        {ROLE_LABELS[user.role]}
                      </span>
                    )}
                  </div>
                  <Button variant="outline" size="sm" onClick={handleLogout} className="w-full">Sign out</Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="sm" asChild className="w-full justify-start">
                    <Link to="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild className="w-full">
                    <Link to="/register" onClick={() => setMenuOpen(false)}>Create account</Link>
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
