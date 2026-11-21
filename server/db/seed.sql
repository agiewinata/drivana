USE drivana;

-- Users
INSERT INTO User (userID, userName, userEmail, emailVerified) VALUES
(1, 'Admin Drivana',  'admin@drivana.test',  TRUE),
(2, 'Budi Santoso',   'budi@drivana.test',   TRUE),
(3, 'Sari Wijaya',    'sari@drivana.test',   TRUE),
(4, 'Andi Pratama',   'andi@drivana.test',   TRUE),
(5, 'Dewi Lestari',   'dewi@drivana.test',   TRUE);

-- Accounts (all use credential provider with password123 hash)
INSERT INTO Account (accountID, userID, providerID, password) VALUES
(1, 1, 'credential', '$2a$10$fKabUkMvKwysVR1oT4PsKeMapl.tP6T3/jAF0rvqXGbYNMEjAdHLq'),
(2, 2, 'credential', '$2a$10$fKabUkMvKwysVR1oT4PsKeMapl.tP6T3/jAF0rvqXGbYNMEjAdHLq'),
(3, 3, 'credential', '$2a$10$fKabUkMvKwysVR1oT4PsKeMapl.tP6T3/jAF0rvqXGbYNMEjAdHLq'),
(4, 4, 'credential', '$2a$10$fKabUkMvKwysVR1oT4PsKeMapl.tP6T3/jAF0rvqXGbYNMEjAdHLq'),
(5, 5, 'credential', '$2a$10$fKabUkMvKwysVR1oT4PsKeMapl.tP6T3/jAF0rvqXGbYNMEjAdHLq');

-- Admin
INSERT INTO Admin (adminID, userID, adminName, adminEmail) VALUES
(1, 1, 'Admin Drivana', 'admin@drivana.test');

-- Renters
INSERT INTO Renter (renterID, userID, renterName, renterEmail, renterPhone, renterAddress, renterVerificationStatus) VALUES
(1, 2, 'Budi Santoso', 'budi@drivana.test', '081234567890', 'Jl. Sudirman No. 1, Jakarta Pusat, DKI Jakarta', 'Verified'),
(2, 3, 'Sari Wijaya',  'sari@drivana.test', '081234567891', 'Jl. Dago No. 45, Bandung, Jawa Barat',           'Unverified');

-- Rentees
INSERT INTO Rentee (renteeID, userID, renteeName, renteeEmail, renteePhone, renteeAddress, renteeVerificationStatus) VALUES
(1, 4, 'Andi Pratama', 'andi@drivana.test', '081234567892', 'Jl. Pemuda No. 10, Surabaya, Jawa Timur', 'Verified'),
(2, 5, 'Dewi Lestari', 'dewi@drivana.test', '081234567893', 'Jl. Malioboro No. 5, Yogyakarta, DIY',    'Pending');

-- Vehicles
INSERT INTO Vehicle (vehicleVIN, renterID, listingCode, vehicleMake, vehicleModel, vehicleYear, vehiclePlateNumber, vehicleType, vehicleCity, vehiclePricePerDay, vehicleStatus) VALUES
('MHKA1BA1JKK000001', 1, 'DRV-A1B2C3', 'Toyota',     'Avanza',   2019, 'B 1234 ABC', 'MPV',      'Jakarta',  350000.00, 'Approved'),
('MHRGK5850LJ000002', 1, 'DRV-D4E5F6', 'Honda',      'Brio',     2020, 'D 5678 DEF', 'Hatchback', 'Bandung',  300000.00, 'Approved'),
('MHFAB8EM0K0000003', 2, 'DRV-0A1B2C', 'Mitsubishi', 'Xpander',  2021, 'L 9012 GHI', 'MPV',      'Surabaya', 450000.00, 'Pending');

-- Bookings
INSERT INTO Booking (bookingID, vehicleVIN, renteeID, approvedByAdminID, bookingStartDate, bookingEndDate, bookingStatus, bookingTotalPrice) VALUES
(1, 'MHKA1BA1JKK000001', 1, 1, '2026-12-01', '2026-12-03', 'Confirmed',  1050000.00),
(2, 'MHRGK5850LJ000002', 2, NULL, '2026-12-10', '2026-12-11', 'Pending',  600000.00),
(3, 'MHKA1BA1JKK000001', 2, 1, '2026-11-01', '2026-11-02', 'Completed',  700000.00);

-- Verified identity docs so the F-2 gate passes for Andi, Dewi (rentees) and Budi (renter). Sari has none (gate-negative fixture).
INSERT INTO Document (documentID, renterID, renteeID, verifiedByAdminID, documentType, fileURL, documentVerificationStatus, verifiedAt) VALUES
(1, NULL, 1, 1, 'KTP', '/uploads/seed-ktp-andi.jpg', 'Verified', '2026-11-01 09:00:00'),
(2, NULL, 2, 1, 'KTP', '/uploads/seed-ktp-dewi.jpg', 'Verified', '2026-11-01 09:00:00'),
(3, 1, NULL, 1, 'KTP', '/uploads/seed-ktp-budi.jpg', 'Verified', '2026-11-01 09:00:00');

-- Payments
INSERT INTO Payment (paymentID, bookingID, paymentAmount, paymentMethod, paymentStatus, paidAt, escrowReleaseDate) VALUES
(1, 1, 1050000.00, 'Simulated', 'Held',     '2026-11-15 10:00:00', NULL),
(2, 3,  700000.00, 'Simulated', 'Released', '2026-10-25 10:00:00', '2026-11-03 10:00:00');
