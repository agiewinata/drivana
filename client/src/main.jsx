import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import Browse from './pages/Browse';
import CarDetail from './pages/CarDetail';
import Login from './pages/Login';
import Register from './pages/Register';
import MyBookings from './pages/MyBookings';
import ListVehicle from './pages/ListVehicle';
import Documents from './pages/Documents';
import AdminDashboard from './pages/AdminDashboard';
import BookingChat from './pages/BookingChat';
import Messages from './pages/Messages';

function AnimatedRoutes() {
  const location = useLocation();
  const reduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: reduced ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: reduced ? 0 : 8 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      >
        <Routes location={location} key={location.pathname}>
          <Route path="/" element={<Browse />} />
          <Route path="/cars/:vin" element={<CarDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/bookings" element={
            <ProtectedRoute roles={['rentee', 'renter', 'both']}><MyBookings /></ProtectedRoute>
          } />
          <Route path="/list-vehicle" element={
            <ProtectedRoute roles={['renter', 'both']}><ListVehicle /></ProtectedRoute>
          } />
          <Route path="/documents" element={
            <ProtectedRoute roles={['renter', 'rentee', 'both']}><Documents /></ProtectedRoute>
          } />
          <Route path="/bookings/:id/chat" element={
            <ProtectedRoute roles={['rentee', 'renter', 'both']}><BookingChat /></ProtectedRoute>
          } />
          <Route path="/messages" element={
            <ProtectedRoute roles={['admin', 'rentee', 'renter', 'both']}><Messages /></ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>
          } />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen">
          <NavBar />
          <main>
            <AnimatedRoutes />
          </main>
        </div>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
