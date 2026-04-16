-- KRA System MySQL Database Schema
-- Run this SQL to create the database and tables

-- Create database
CREATE DATABASE IF NOT EXISTS kra_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE kra_system;

-- Staff table
CREATE TABLE IF NOT EXISTS staff (
    id VARCHAR(36) PRIMARY KEY,
    staff_id VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    department VARCHAR(50),
    position VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    ic_hash VARCHAR(64) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    INDEX idx_staff_id (staff_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- KRA Records table (updated with submission_status)
CREATE TABLE IF NOT EXISTS kra_records (
    id VARCHAR(36) PRIMARY KEY,
    kra_code VARCHAR(10) NOT NULL UNIQUE,
    staff_id VARCHAR(20) NOT NULL,
    number INT,
    kra TEXT,
    kpi_meet TEXT,
    kpi_exceed TEXT,
    weightage VARCHAR(10),
    self_rating VARCHAR(10),
    submission_status VARCHAR(20) DEFAULT 'draft' NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    INDEX idx_staff_id (staff_id),
    INDEX idx_kra_code (kra_code),
    INDEX idx_submission_status (submission_status),
    INDEX idx_created_at (created_at),
    FOREIGN KEY (staff_id) REFERENCES staff(staff_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- KRA Months table (normalized)
CREATE TABLE IF NOT EXISTS kra_months (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kra_record_id VARCHAR(36) NOT NULL,
    month_key VARCHAR(10) NOT NULL,
    value VARCHAR(20),
    UNIQUE KEY uix_kra_month (kra_record_id, month_key),
    INDEX idx_kra_record_id (kra_record_id),
    FOREIGN KEY (kra_record_id) REFERENCES kra_records(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- KRA Code tracker (for generating sequential codes)
CREATE TABLE IF NOT EXISTS kra_codes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    last_code VARCHAR(10) DEFAULT 'KRA0000' NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert initial KraCode entry
INSERT INTO kra_codes (last_code) VALUES ('KRA0000') ON DUPLICATE KEY UPDATE last_code = last_code;

-- Admin Users table (for production - replaces hardcoded list)
CREATE TABLE IF NOT EXISTS admin_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id VARCHAR(20) NOT NULL UNIQUE,
    role VARCHAR(20) DEFAULT 'admin' NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by VARCHAR(20),
    INDEX idx_staff_id (staff_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Audit Logs table (tracks all actions)
CREATE TABLE IF NOT EXISTS audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(20),
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    record_id VARCHAR(36),
    details TEXT,
    ip_address VARCHAR(45),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    INDEX idx_user_id (user_id),
    INDEX idx_action (action),
    INDEX idx_table_name (table_name),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Login Attempts table (for rate limiting)
CREATE TABLE IF NOT EXISTS login_attempts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id VARCHAR(20) NOT NULL,
    success BOOLEAN NOT NULL,
    ip_address VARCHAR(45),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    INDEX idx_staff_id (staff_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Manager Assignments table (staff to manager mapping)
CREATE TABLE IF NOT EXISTS manager_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    staff_id VARCHAR(20) NOT NULL,
    manager_id VARCHAR(20) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    UNIQUE KEY uix_manager_staff (staff_id),
    INDEX idx_staff_id (staff_id),
    INDEX idx_manager_id (manager_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- KRA Approvals table (history of all manager reviews)
CREATE TABLE IF NOT EXISTS kra_approvals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kra_record_id VARCHAR(36) NOT NULL,
    manager_id VARCHAR(20) NOT NULL,
    manager_rating VARCHAR(10),
    manager_comments TEXT,
    status VARCHAR(20) NOT NULL,
    submitted_at DATETIME,
    reviewed_at DATETIME,
    version INT DEFAULT 1 NOT NULL,
    INDEX idx_kra_record_id (kra_record_id),
    INDEX idx_manager_id (manager_id),
    INDEX idx_status (status),
    FOREIGN KEY (kra_record_id) REFERENCES kra_records(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;