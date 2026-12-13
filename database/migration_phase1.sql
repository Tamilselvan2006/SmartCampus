USE smart_campus;

-- Safe one-time migration: existing accounts remain approved and retain their roles.
ALTER TABLE users
  ADD COLUMN staff_id VARCHAR(40) NULL,
  ADD COLUMN department VARCHAR(100) NULL,
  ADD COLUMN staff_role ENUM('faculty','hod') NULL,
  ADD COLUMN approval_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved',
  ADD UNIQUE KEY uq_users_staff_id (staff_id);

ALTER TABLE students MODIFY year_level TINYINT NULL;

CREATE TABLE IF NOT EXISTS admin_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by INT NULL,
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admin_request_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_admin_request_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
);
