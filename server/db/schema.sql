DROP DATABASE IF EXISTS drivana;
CREATE DATABASE drivana CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE drivana;

CREATE TABLE `User` (
    userID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userName VARCHAR(100) NOT NULL,
    userEmail VARCHAR(255) NOT NULL UNIQUE,
    emailVerified BOOLEAN NOT NULL DEFAULT FALSE,
    image VARCHAR(255) NULL,
    userCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    userUpdatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE `Session` (
    sessionID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userID INT UNSIGNED NOT NULL,
    token CHAR(64) NOT NULL UNIQUE,
    sessionExpiresAt DATETIME NOT NULL,
    ipAddress VARCHAR(45) NULL,
    userAgent VARCHAR(255) NULL,
    sessionCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sessionUpdatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userID) REFERENCES `User`(userID) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `Account` (
    accountID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userID INT UNSIGNED NOT NULL,
    providerID VARCHAR(50) NOT NULL,
    password VARCHAR(255) NULL,
    accessToken TEXT NULL,
    refreshToken TEXT NULL,
    idToken TEXT NULL,
    accessTokenExpiresAt DATETIME NULL,
    refreshTokenExpiresAt DATETIME NULL,
    scope VARCHAR(255) NULL,
    FOREIGN KEY (userID) REFERENCES `User`(userID) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `Verification` (
    verificationID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    identifier VARCHAR(255) NOT NULL,
    value VARCHAR(255) NOT NULL,
    expiresAt DATETIME NOT NULL,
    verificationCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verificationUpdatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE `Renter` (
    renterID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userID INT UNSIGNED NOT NULL UNIQUE,
    renterName VARCHAR(100) NOT NULL,
    renterEmail VARCHAR(255) NOT NULL,
    renterPhone VARCHAR(20) NULL,
    renterAddress VARCHAR(255) NULL,
    renterVerificationStatus ENUM('Unverified','Pending','Verified') NOT NULL DEFAULT 'Unverified',
    renterCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    renterUpdatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userID) REFERENCES `User`(userID) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `Rentee` (
    renteeID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userID INT UNSIGNED NOT NULL UNIQUE,
    renteeName VARCHAR(100) NOT NULL,
    renteeEmail VARCHAR(255) NOT NULL,
    renteePhone VARCHAR(20) NULL,
    renteeAddress VARCHAR(255) NULL,
    renteeVerificationStatus ENUM('Unverified','Pending','Verified') NOT NULL DEFAULT 'Unverified',
    renteeCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    renteeUpdatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userID) REFERENCES `User`(userID) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `Admin` (
    adminID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    userID INT UNSIGNED NOT NULL UNIQUE,
    adminName VARCHAR(100) NOT NULL,
    adminEmail VARCHAR(255) NOT NULL,
    adminPermission VARCHAR(50) NOT NULL DEFAULT 'full',
    FOREIGN KEY (userID) REFERENCES `User`(userID) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `Vehicle` (
    vehicleVIN VARCHAR(17) PRIMARY KEY,
    renterID INT UNSIGNED NOT NULL,
    listingCode VARCHAR(12) NOT NULL UNIQUE,
    vehicleMake VARCHAR(50) NOT NULL,
    vehicleModel VARCHAR(50) NOT NULL,
    vehicleYear SMALLINT UNSIGNED NOT NULL,
    vehiclePlateNumber VARCHAR(15) NOT NULL UNIQUE,
    vehicleType VARCHAR(30) NOT NULL,
    vehicleCity VARCHAR(50) NOT NULL,
    vehiclePricePerDay DECIMAL(12,2) NOT NULL,
    vehicleStatus ENUM('Pending','Approved','Rejected','Unavailable') NOT NULL DEFAULT 'Pending',
    vehicleCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (renterID) REFERENCES `Renter`(renterID)
) ENGINE=InnoDB;

-- No-overlap check — param order: [vehicleVIN, newEndDate, newStartDate]
-- SELECT bookingID FROM Booking WHERE vehicleVIN=? AND bookingStatus IN ('Confirmed','Approved','Active') AND bookingStartDate<=? AND bookingEndDate>=?
CREATE TABLE `Booking` (
    bookingID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    vehicleVIN VARCHAR(17) NOT NULL,
    renteeID INT UNSIGNED NOT NULL,
    approvedByAdminID INT UNSIGNED NULL,
    bookingStartDate DATE NOT NULL,
    bookingEndDate DATE NOT NULL,
    bookingStatus ENUM('Pending','Confirmed','Approved','Active','Completed','Declined','Cancelled') NOT NULL DEFAULT 'Pending',
    bookingTotalPrice DECIMAL(12,2) NOT NULL,
    bookingCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_booking_dates CHECK (bookingEndDate >= bookingStartDate),
    FOREIGN KEY (vehicleVIN) REFERENCES `Vehicle`(vehicleVIN),
    FOREIGN KEY (renteeID) REFERENCES `Rentee`(renteeID),
    FOREIGN KEY (approvedByAdminID) REFERENCES `Admin`(adminID)
) ENGINE=InnoDB;

CREATE TABLE `Payment` (
    paymentID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bookingID INT UNSIGNED NOT NULL UNIQUE,
    paymentAmount DECIMAL(12,2) NOT NULL,
    paymentMethod VARCHAR(30) NOT NULL,
    paymentStatus ENUM('Pending','Held','Released','Failed') NOT NULL DEFAULT 'Pending',
    paidAt DATETIME NULL,
    escrowReleaseDate DATETIME NULL,
    FOREIGN KEY (bookingID) REFERENCES `Booking`(bookingID)
) ENGINE=InnoDB;

CREATE TABLE `Document` (
    documentID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    vehicleVIN VARCHAR(17) NULL,
    renterID INT UNSIGNED NULL,
    renteeID INT UNSIGNED NULL,
    verifiedByAdminID INT UNSIGNED NULL,
    documentType ENUM('KTP','SIM','STNK','Insurance','Photo') NOT NULL,
    fileURL VARCHAR(255) NOT NULL,
    documentVerificationStatus ENUM('Pending','Verified','Rejected') NOT NULL DEFAULT 'Pending',
    verifiedAt DATETIME NULL,
    documentCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicleVIN) REFERENCES `Vehicle`(vehicleVIN),
    FOREIGN KEY (renterID) REFERENCES `Renter`(renterID),
    FOREIGN KEY (renteeID) REFERENCES `Rentee`(renteeID),
    FOREIGN KEY (verifiedByAdminID) REFERENCES `Admin`(adminID)
) ENGINE=InnoDB;

CREATE TABLE `LocationLog` (
    logID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bookingID INT UNSIGNED NOT NULL,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    recordedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    speedKph DECIMAL(5,1) NULL,
    FOREIGN KEY (bookingID) REFERENCES `Booking`(bookingID)
) ENGINE=InnoDB;

CREATE TABLE `Dispute` (
    disputeID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bookingID INT UNSIGNED NOT NULL,
    resolvedByAdminID INT UNSIGNED NULL,
    raisedBy ENUM('Renter','Rentee') NOT NULL,
    disputeDescription TEXT NOT NULL,
    disputeStatus ENUM('Open','Resolved','Closed') NOT NULL DEFAULT 'Open',
    resolvedAt DATETIME NULL,
    disputeCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bookingID) REFERENCES `Booking`(bookingID),
    FOREIGN KEY (resolvedByAdminID) REFERENCES `Admin`(adminID)
) ENGINE=InnoDB;

CREATE TABLE `DisputeAttachment` (
    attachmentID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    disputeID INT UNSIGNED NOT NULL,
    uploadedByUserID INT UNSIGNED NOT NULL,
    attachmentType ENUM('image','document','booking_chat','direct_chat') NOT NULL,
    fileURL VARCHAR(255) NULL,
    fileName VARCHAR(255) NULL,
    mimeType VARCHAR(100) NULL,
    chatSnapshot JSON NULL,
    attachmentCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dispute_attachment (disputeID, attachmentID),
    FOREIGN KEY (disputeID) REFERENCES `Dispute`(disputeID) ON DELETE CASCADE,
    FOREIGN KEY (uploadedByUserID) REFERENCES `User`(userID) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `Message` (
    messageID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bookingID INT UNSIGNED NOT NULL,
    senderUserID INT UNSIGNED NOT NULL,
    messageText TEXT NOT NULL,
    messageCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_message_booking (bookingID, messageID),
    FOREIGN KEY (bookingID) REFERENCES `Booking`(bookingID),
    FOREIGN KEY (senderUserID) REFERENCES `User`(userID)
) ENGINE=InnoDB;

CREATE TABLE `DirectMessage` (
    dmID INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    senderUserID INT UNSIGNED NOT NULL,
    recipientUserID INT UNSIGNED NOT NULL,
    vehicleVIN VARCHAR(17) NULL,
    messageText TEXT NOT NULL,
    isRead BOOLEAN NOT NULL DEFAULT FALSE,
    dmCreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_dm_not_self CHECK (senderUserID <> recipientUserID),
    INDEX idx_dm_pair (senderUserID, recipientUserID, dmID),
    INDEX idx_dm_recipient_unread (recipientUserID, isRead),
    FOREIGN KEY (senderUserID) REFERENCES `User`(userID) ON DELETE CASCADE,
    FOREIGN KEY (recipientUserID) REFERENCES `User`(userID) ON DELETE CASCADE,
    FOREIGN KEY (vehicleVIN) REFERENCES `Vehicle`(vehicleVIN) ON DELETE SET NULL
) ENGINE=InnoDB;
