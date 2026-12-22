-- ============================================================================
-- CampusFind - College Lost and Found Portal
-- MySQL Database Schema & Sample Data
-- Database Name: campusfind_db
-- ============================================================================

CREATE DATABASE IF NOT EXISTS campusfind_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campusfind_db;

-- Drop tables in reverse dependency order for clean re-import
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS admin_logs;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS item_history;
DROP TABLE IF EXISTS feedback;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS claims;
DROP TABLE IF EXISTS found_items;
DROP TABLE IF EXISTS lost_items;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. USERS TABLE
-- ============================================================================
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  campus_id VARCHAR(50) NOT NULL,
  department VARCHAR(100) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'staff', 'admin') NOT NULL DEFAULT 'student',
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  reset_token VARCHAR(255) NULL,
  reset_token_expires DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_status (status),
  INDEX idx_users_campus_id (campus_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 2. LOST ITEMS TABLE
-- ============================================================================
CREATE TABLE lost_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  item_name VARCHAR(150) NOT NULL,
  category ENUM(
    'ID Cards',
    'Mobile Phones',
    'Wallets',
    'Books',
    'Bags',
    'Keys',
    'Electronic Devices',
    'Accessories',
    'Other'
  ) NOT NULL,
  description TEXT NOT NULL,
  colour VARCHAR(60) NOT NULL,
  lost_date DATE NOT NULL,
  lost_location VARCHAR(180) NOT NULL,
  image_path VARCHAR(255) NULL,
  identifying_info TEXT NULL,
  approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  item_status ENUM(
    'Reported',
    'Under Review',
    'Available',
    'Claim Pending',
    'Approved',
    'Returned',
    'Closed'
  ) NOT NULL DEFAULT 'Under Review',
  admin_remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_lost_items_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_lost_category (category),
  INDEX idx_lost_date (lost_date),
  INDEX idx_lost_approval (approval_status),
  INDEX idx_lost_status (item_status)
) ENGINE=InnoDB;

-- ============================================================================
-- 3. FOUND ITEMS TABLE
-- ============================================================================
CREATE TABLE found_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  item_name VARCHAR(150) NOT NULL,
  category ENUM(
    'ID Cards',
    'Mobile Phones',
    'Wallets',
    'Books',
    'Bags',
    'Keys',
    'Electronic Devices',
    'Accessories',
    'Other'
  ) NOT NULL,
  description TEXT NOT NULL,
  colour VARCHAR(60) NOT NULL,
  found_date DATE NOT NULL,
  found_location VARCHAR(180) NOT NULL,
  image_path VARCHAR(255) NULL,
  additional_details TEXT NULL,
  approval_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  item_status ENUM(
    'Reported',
    'Under Review',
    'Available',
    'Claim Pending',
    'Approved',
    'Returned',
    'Closed'
  ) NOT NULL DEFAULT 'Under Review',
  admin_remarks TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_found_items_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_found_category (category),
  INDEX idx_found_date (found_date),
  INDEX idx_found_approval (approval_status),
  INDEX idx_found_status (item_status)
) ENGINE=InnoDB;

-- ============================================================================
-- 4. CLAIMS TABLE
-- ============================================================================
CREATE TABLE claims (
  id INT AUTO_INCREMENT PRIMARY KEY,
  found_item_id INT NOT NULL,
  lost_item_id INT NULL,
  claimant_id INT NOT NULL,
  identifying_details TEXT NOT NULL,
  proof_description TEXT NOT NULL,
  proof_image_path VARCHAR(255) NULL,
  status ENUM('Pending', 'Approved', 'Rejected', 'Returned') NOT NULL DEFAULT 'Pending',
  verification_notes TEXT NULL,
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_claims_found_item FOREIGN KEY (found_item_id) REFERENCES found_items(id) ON DELETE CASCADE,
  CONSTRAINT fk_claims_lost_item FOREIGN KEY (lost_item_id) REFERENCES lost_items(id) ON DELETE SET NULL,
  CONSTRAINT fk_claims_claimant FOREIGN KEY (claimant_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_claims_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_claims_status (status),
  INDEX idx_claims_claimant (claimant_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 5. NOTIFICATIONS TABLE
-- ============================================================================
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('match', 'claim', 'approval', 'rejection', 'returned', 'announcement', 'system') NOT NULL DEFAULT 'system',
  related_item_type ENUM('lost', 'found', 'claim', 'announcement') NULL,
  related_item_id INT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notifications_user_read (user_id, is_read)
) ENGINE=InnoDB;

-- ============================================================================
-- 6. FEEDBACK TABLE
-- ============================================================================
CREATE TABLE feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  rating TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  category VARCHAR(60) NOT NULL DEFAULT 'General',
  comment TEXT NOT NULL,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  admin_response TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_feedback_visible (is_visible)
) ENGINE=InnoDB;

-- ============================================================================
-- 7. ITEM HISTORY TABLE
-- ============================================================================
CREATE TABLE item_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  item_type ENUM('lost', 'found') NOT NULL,
  item_id INT NOT NULL,
  status ENUM(
    'Reported',
    'Under Review',
    'Available',
    'Claim Pending',
    'Approved',
    'Returned',
    'Closed'
  ) NOT NULL,
  remarks TEXT NULL,
  changed_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_history_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_history_item (item_type, item_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 8. REPORTS TABLE
-- ============================================================================
CREATE TABLE reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  report_type ENUM('lost', 'found', 'recovery', 'monthly_summary') NOT NULL,
  reference_item_type ENUM('lost', 'found') NULL,
  reference_item_id INT NULL,
  generated_by INT NULL,
  title VARCHAR(200) NOT NULL,
  summary TEXT NOT NULL,
  status ENUM('open', 'resolved', 'archived') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_user FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_reports_type (report_type),
  INDEX idx_reports_status (status)
) ENGINE=InnoDB;

-- ============================================================================
-- 9. ADMIN LOGS TABLE
-- ============================================================================
CREATE TABLE admin_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  admin_id INT NOT NULL,
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id INT NULL,
  details TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_logs_admin FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_admin_logs_admin (admin_id),
  INDEX idx_admin_logs_created (created_at)
) ENGINE=InnoDB;

-- ============================================================================
-- SAMPLE DATA
-- Demo Passwords:
--   Students: Student@123
--   Staff:    Staff@123
--   Admin:    Admin@123
-- ============================================================================

INSERT INTO users (id, full_name, email, campus_id, department, phone, password_hash, role, status) VALUES
(1, 'Dr. Meera Nair', 'admin@campusfind.edu', 'ADM-001', 'Student Affairs & Security', '+91 98450 10001', '$2b$10$rX7ba3POJQQI7g6a9.2qYu.LBmqNvvcW1SmpLdjQo5HXQZNViJnBG', 'admin', 'active'),
(2, 'Aarav Sharma', 'aarav.sharma@college.edu', 'BCA2024-014', 'Computer Applications (BCA)', '+91 98450 20014', '$2b$10$u0RipITlF3weGAS/Mg3sGuCDxDf1tVIcMgIZxBoHQUbXM9RTmaSB6', 'student', 'active'),
(3, 'Priya Menon', 'priya.menon@college.edu', 'BCA2024-029', 'Computer Applications (BCA)', '+91 98450 20029', '$2b$10$u0RipITlF3weGAS/Mg3sGuCDxDf1tVIcMgIZxBoHQUbXM9RTmaSB6', 'student', 'active'),
(4, 'Rohan Verma', 'rohan.verma@college.edu', 'BBA2023-042', 'Business Administration', '+91 98450 20042', '$2b$10$u0RipITlF3weGAS/Mg3sGuCDxDf1tVIcMgIZxBoHQUbXM9RTmaSB6', 'student', 'active'),
(5, 'Prof. Kavitha Rao', 'kavitha.rao@college.edu', 'STF-CS-108', 'Computer Science Department', '+91 98450 30108', '$2b$10$fBEOFdHdlDYFbGfeqdF64u15Slw3vPLXKC5fpLGk2Tbd4D2A3eoTC', 'staff', 'active'),
(6, 'Suresh Pillai', 'suresh.pillai@college.edu', 'STF-LIB-012', 'Central Library', '+91 98450 30012', '$2b$10$fBEOFdHdlDYFbGfeqdF64u15Slw3vPLXKC5fpLGk2Tbd4D2A3eoTC', 'staff', 'active');

INSERT INTO lost_items (
  id, user_id, item_name, category, description, colour, lost_date, lost_location,
  image_path, identifying_info, approval_status, item_status, admin_remarks, created_at
) VALUES
(1, 2, 'Black Leather Wallet', 'Wallets', 'Bifold leather wallet lost after afternoon reading session near the library entrance.', 'Black', '2026-12-16', 'College Library - Ground Floor', '/uploads/sample-wallet.png', 'Contains a metro pass and a small blue sticker inside the coin flap.', 'approved', 'Available', 'Approved for portal listing.', '2026-12-16 14:30:00'),
(2, 3, 'Samsung Galaxy S23 Phone', 'Mobile Phones', 'Smartphone in a clear silicone case with a cracked corner screen protector.', 'Phantom Black', '2026-12-14', 'Main Canteen - Outdoor Seating', '/uploads/sample-phone.png', 'Lock screen wallpaper shows mountains; IMEI ends in 4829.', 'approved', 'Claim Pending', 'Verified and listed.', '2026-12-14 13:15:00'),
(3, 4, 'Blue HP Laptop Backpack', 'Bags', 'Medium-sized navy blue backpack containing spiral notebooks and a USB-C charger.', 'Navy Blue', '2026-12-12', 'Academic Block B - Room 204', '/uploads/sample-bag.png', 'Silver keychain attached to the front zipper.', 'approved', 'Available', 'Approved by campus admin.', '2026-12-12 16:40:00'),
(4, 2, 'Scientific Calculator fx-991ES', 'Electronic Devices', 'Casio scientific calculator used during mathematics lab exam.', 'Grey', '2026-11-28', 'Computer Lab 2 - Block A', '/uploads/sample-calculator.png', 'Initials A.S. written lightly on the back cover.', 'approved', 'Returned', 'Matched and returned to owner.', '2026-11-28 11:20:00'),
(5, 3, 'College Student ID Card', 'ID Cards', 'Official college ID card with blue lanyard dropped near parking gate.', 'White & Blue', '2026-12-18', 'Main Campus Gate Parking', '/uploads/sample-idcard.png', 'Card number BCA2024-029 with blue department ribbon.', 'pending', 'Under Review', NULL, '2026-12-18 09:45:00'),
(6, 5, 'Data Structures Textbook', 'Books', 'Hardcover Data Structures & Algorithms textbook with yellow sticky notes.', 'Blue', '2026-10-22', 'Seminar Hall 1', '/uploads/sample-book.png', 'Faculty stamp on page 3.', 'approved', 'Available', 'Approved for staff listing.', '2026-10-22 15:10:00');

INSERT INTO found_items (
  id, user_id, item_name, category, description, colour, found_date, found_location,
  image_path, additional_details, approval_status, item_status, admin_remarks, created_at
) VALUES
(1, 6, 'Black Bifold Wallet', 'Wallets', 'Found a black leather wallet on the reading table near the College Library reference desk.', 'Black', '2026-12-16', 'College Library - Reading Room', '/uploads/sample-wallet.png', 'Kept safely at the Central Library Lost & Found locker.', 'approved', 'Available', 'Approved and ready for rightful owner claim.', '2026-12-16 17:00:00'),
(2, 5, 'Black Samsung Smartphone', 'Mobile Phones', 'Found a black smartphone with transparent case left on a bench outside the Main Canteen.', 'Black', '2026-12-14', 'Main Canteen Courtyard', '/uploads/sample-phone.png', 'Battery at 30%; screen protector slightly chipped on top right.', 'approved', 'Claim Pending', 'Claim submitted and under verification.', '2026-12-14 14:20:00'),
(3, 3, 'Silver Bike Key with Tag', 'Keys', 'Set of two keys with a red plastic tag found on the footpath near Sports Complex.', 'Silver', '2026-12-15', 'Sports Complex Pathway', '/uploads/sample-keys.png', 'Submitted to the campus security office.', 'approved', 'Available', 'Approved by admin.', '2026-12-15 10:15:00'),
(4, 6, 'Casio Scientific Calculator', 'Electronic Devices', 'Grey Casio calculator found under workstation #14 in Computer Lab 2.', 'Grey', '2026-11-28', 'Computer Lab 2 - Block A', '/uploads/sample-calculator.png', 'Returned to student after verification.', 'approved', 'Returned', 'Successfully handed over.', '2026-11-28 13:05:00'),
(5, 4, 'Wireless Earbuds Charging Case', 'Accessories', 'White wireless earbuds charging case found in Auditorium row C.', 'White', '2026-12-17', 'College Auditorium', '/uploads/sample-earbuds.png', 'Has a tiny scratch near the hinge.', 'approved', 'Available', 'Approved for portal.', '2026-12-17 16:30:00'),
(6, 5, 'Stainless Steel Water Bottle', 'Other', 'Matte blue insulated water bottle left after morning lecture.', 'Blue', '2026-12-19', 'Block C - Lecture Hall 302', '/uploads/sample-bottle.png', 'Waiting for admin review.', 'pending', 'Under Review', NULL, '2026-12-19 11:00:00');

INSERT INTO claims (
  id, found_item_id, lost_item_id, claimant_id, identifying_details, proof_description,
  proof_image_path, status, verification_notes, reviewed_by, reviewed_at, created_at
) VALUES
(1, 4, 4, 2, 'Initials A.S. scratched lightly on the back battery cover of the Casio fx-991ES.', 'Provided student ID card and lab seat number 14.', NULL, 'Returned', 'Owner verified initials and lab attendance record. Item handed over.', 1, '2026-11-29 10:30:00', '2026-11-28 16:00:00'),
(2, 2, 2, 3, 'Clear case with chipped top-right screen protector and mountain wallpaper; IMEI ends in 4829.', 'Can unlock the phone PIN in front of the administrator and show original box receipt.', NULL, 'Pending', NULL, NULL, NULL, '2026-12-15 09:20:00');

INSERT INTO notifications (id, user_id, title, message, type, related_item_type, related_item_id, is_read, created_at) VALUES
(1, 2, 'Possible Match Found!', 'A found item "Black Bifold Wallet" near College Library matches your lost report "Black Leather Wallet".', 'match', 'found', 1, 0, '2026-12-16 17:05:00'),
(2, 2, 'Item Successfully Returned', 'Your claim for "Casio Scientific Calculator" was approved and marked as Returned.', 'returned', 'claim', 1, 1, '2026-11-29 10:35:00'),
(3, 3, 'Claim Request Submitted', 'Your claim for "Black Samsung Smartphone" is pending administrator verification.', 'claim', 'claim', 2, 0, '2026-12-15 09:21:00'),
(4, 3, 'Possible Match Found!', 'A found item "Black Samsung Smartphone" at Main Canteen Courtyard matches your lost report.', 'match', 'found', 2, 0, '2026-12-14 14:25:00'),
(5, 2, 'Campus Security Notice', 'Please visit the Student Affairs Desk (Room 102) between 10 AM and 4 PM for verified item pickups.', 'announcement', 'announcement', NULL, 0, '2026-12-17 09:00:00'),
(6, 3, 'Campus Security Notice', 'Please visit the Student Affairs Desk (Room 102) between 10 AM and 4 PM for verified item pickups.', 'announcement', 'announcement', NULL, 0, '2026-12-17 09:00:00');

INSERT INTO feedback (id, user_id, rating, category, comment, is_visible, admin_response, created_at) VALUES
(1, 2, 5, 'Recovery Experience', 'Recovered my scientific calculator the very next day! The rule-based matching alert saved me hours of searching across labs.', 1, 'Glad CampusFind helped you recover your calculator quickly!', '2026-11-29 12:00:00'),
(2, 3, 4, 'User Interface', 'Very clean interface and easy to upload photos from my phone. Looking forward to verification of my phone claim.', 1, 'Thank you for the feedback! Your claim is in review.', '2026-12-15 11:10:00'),
(3, 5, 5, 'Staff Workflow', 'As faculty, reporting items left behind in lecture halls is quick and transparent now.', 1, NULL, '2026-12-16 10:00:00');

INSERT INTO item_history (item_type, item_id, status, remarks, changed_by, created_at) VALUES
('lost', 1, 'Reported', 'Lost item reported by student.', 2, '2026-12-16 14:30:00'),
('lost', 1, 'Available', 'Approved by administrator and listed on portal.', 1, '2026-12-16 15:00:00'),
('found', 1, 'Reported', 'Found item submitted by library staff.', 6, '2026-12-16 17:00:00'),
('found', 1, 'Available', 'Approved by administrator and open for claims.', 1, '2026-12-16 17:04:00'),
('lost', 2, 'Reported', 'Lost item reported by student.', 3, '2026-12-14 13:15:00'),
('lost', 2, 'Claim Pending', 'Ownership claim submitted for matching found item.', 3, '2026-12-15 09:20:00'),
('found', 2, 'Reported', 'Found item submitted by faculty.', 5, '2026-12-14 14:20:00'),
('found', 2, 'Claim Pending', 'Claim received from student.', 3, '2026-12-15 09:20:00'),
('lost', 4, 'Reported', 'Lost calculator reported.', 2, '2026-11-28 11:20:00'),
('lost', 4, 'Returned', 'Matched, verified, and returned to owner.', 1, '2026-11-29 10:30:00'),
('found', 4, 'Reported', 'Found calculator reported by library staff.', 6, '2026-11-28 13:05:00'),
('found', 4, 'Returned', 'Handed over after verification.', 1, '2026-11-29 10:30:00');

INSERT INTO reports (report_type, reference_item_type, reference_item_id, generated_by, title, summary, status, created_at) VALUES
('lost', 'lost', 1, 2, 'Lost: Black Leather Wallet', 'Reported lost at College Library - Ground Floor on 2026-12-16.', 'open', '2026-12-16 14:30:00'),
('found', 'found', 1, 6, 'Found: Black Bifold Wallet', 'Reported found at College Library - Reading Room on 2026-12-16.', 'open', '2026-12-16 17:00:00'),
('recovery', 'found', 4, 1, 'Recovered: Casio Scientific Calculator', 'Claim #1 verified and item returned to Aarav Sharma.', 'resolved', '2026-11-29 10:30:00'),
('monthly_summary', NULL, NULL, 1, 'December 2026 Campus Recovery Summary', 'Active lost/found listings and pending verification claims tracked for December 2026.', 'open', '2026-12-18 09:00:00');

INSERT INTO admin_logs (admin_id, action, target_type, target_id, details, created_at) VALUES
(1, 'APPROVE_CLAIM_AND_RETURN', 'claim', 1, 'Verified ownership for Casio Scientific Calculator and marked as Returned.', '2026-11-29 10:30:00'),
(1, 'APPROVE_FOUND_ITEM', 'found_item', 1, 'Approved found item Black Bifold Wallet for public listing.', '2026-12-16 17:04:00'),
(1, 'PUBLISH_ANNOUNCEMENT', 'notification', NULL, 'Published pickup desk hours announcement to all active users.', '2026-12-17 09:00:00');
