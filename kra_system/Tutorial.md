# KRA System Setup Guide (Complete Beginner's Tutorial)

## What is This?

This guide will help you set up a complete KRA (Key Results Area) management system using:

- **Frontend** - Your existing HTML/JS interface
- **Backend** - Python Flask API with JWT authentication
- **Database** - MySQL (using XAMPP)

```
Browser (index.html) ──→ Flask API (Python) ──→ MySQL Database
     UI              Server + JWT            Data Storage
```

---

## New Production Features (v2.0)

This version includes security improvements:

| Feature | Description |
|---------|-------------|
| **JWT Authentication** | Secure token-based login (not just stored ID) |
| **Admin in Database** | Admin list stored in MySQL, not hardcoded |
| **Audit Logging** | Track all actions (who did what, when) |
| **Rate Limiting** | Lock after 5 failed login attempts |
| **Login Tracking** | Log all login attempts (success/failed) |

---

## Prerequisites You Already Have

- Windows computer
- Python installed
- Access to the internet (to download XAMPP)

---

## Step 1: Install MySQL with XAMPP

XAMPP is the easiest way to get MySQL - it includes everything in one package.

### 1.1 Download XAMPP

1. Open your browser
2. Go to: https://www.apachefriends.org/
3. Click the big **Download** button (Windows version)
4. Wait for download to complete

### 1.2 Install XAMPP

1. Find the downloaded file (usually in Downloads folder)
2. Right-click → **Run as Administrator**
3. Click through the wizard:
   - Click **Next** multiple times
   - Deselect all components EXCEPT **MySQL** (to save space)
   - Install to folder: `C:\xampp`
4. Wait for installation to complete

### 1.3 Start MySQL

1. Go to `C:\xampp` folder
2. Double-click **xampp-control.exe**
3. A small panel will appear
4. Click **Start** button next to "MySQL"
5. You should see "Running" in green text

> Keep this window open while using the KRA system!

### 1.4 Create the Database

1. In XAMPP Control Panel, click **Admin** next to MySQL
2. This opens phpMyAdmin in your browser
3. Click the **SQL** tab (in the top menu)
4. Copy and paste the ENTIRE content from `schema.sql` file:

```sql
-- Copy all content from kra_system/schema.sql and paste here
-- This creates all tables including the new security tables
```

5. Click **Go** button

You should see "OK" or multiple success messages.

---

## Step 2: Set Up Python

### 2.1 Install Required Packages

1. Click Start Menu, search **Command Prompt**, press Enter
2. Copy and paste this command:

```bash
cd C:\Users\muhammadfitri\Desktop\KRA_NETLIFY\Kra_migration\kra_system
```

3. Press Enter
4. Copy and paste:

```bash
pip install -r requirements.txt
```

5. Press Enter and wait for installation to complete

> Note: If you get "pip is not recognized", you need to add Python to Windows PATH. Let me know if this happens.

---

## Step 3: Create Configuration File

The `.env` file contains all the settings your app needs to connect to MySQL.

### 3.1 Create the .env File

1. Go to `C:\Users\muhammadfitri\Desktop\KRA_NETLIFY\Kra_migration\kra_system`
2. Right-click → New → Text Document
3. Name it exactly: `.env` (not `.env.txt`)
4. Right-click → Open with → Notepad
5. Copy and paste this:

```
# Flask Configuration
FLASK_ENV=development
SECRET_KEY=any-random-key-change-this
DEBUG=True
PORT=5000

# MySQL Database (XAMPP default settings)
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=kra_system

# CORS (allows browser to connect)
CORS_ORIGINS=*
```

6. Save and close Notepad

---

## Step 4: Run the API Server

### 4.1 Start the Server

1. Open Command Prompt
2. Go to the folder:

```bash
cd C:\Users\muhammadfitri\Desktop\KRA_NETLIFY\Kra_migration\kra_system
```

3. Press Enter
4. Run:

```bash
python run.py
```

5. You should see a message like:

```
Database tables created successfully!
KRA System API running on http://localhost:5000
```

> **IMPORTANT:** Keep this Command Prompt window open! If you close it, the API stops.

---

## Step 5: Create Your First Admin

Before you can login as admin, you need to create a staff record AND add them as admin.

### 5.1 Create Staff Record

1. Go to phpMyAdmin (XAMPP → Admin)
2. Click on `kra_system` database
3. Click **SQL** tab
4. Run this (replace with your details):

```sql
-- Create staff member (use empty IC hash for now - hash of empty string)
INSERT INTO staff (id, staff_id, full_name, email, department, position, is_active, ic_hash)
VALUES (UUID(), 'ADMIN001', 'System Admin', 'admin@company.com', 'IT', 'Administrator', true, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b562ca8a02c339df92fc2');
```

5. Click **Go**

### 5.2 Add as Admin

```sql
-- Add as admin user
INSERT INTO admin_users (staff_id, role, created_by)
VALUES ('ADMIN001', 'admin', 'SYSTEM');
```

---

## Step 6: Open the KRA System

### 6.1 Start a Simple Web Server

1. Open a NEW Command Prompt window
2. Go to the main folder:

```bash
cd C:\Users\muhammadfitri\Desktop\KRA_NETLIFY\Kra_migration
```

3. Press Enter
4. Run:

```bash
python -m http.server 8080
```

5. Don't close this window either

### 6.2 Open in Browser

1. Open Google Chrome (or any browser)
2. Go to: `http://localhost:8080`
3. You should see the KRA System login page

---

## Understanding the New Features

### JWT Authentication (How it works now)

**Before (v1):** Browser saved staff ID, server didn't verify
```
Login → Save ID in browser → Done!
```

**Now (v2):** Server gives a "ticket" that expires
```
Login → Server gives ticket (JWT) → Ticket expires in 24 hours
         → Browser sends ticket with every request
         → Server verifies ticket is valid
```

### Admin in Database

**Before:** Admin IDs hardcoded in JavaScript file
```javascript
const adminStaffIds = ['ADMIN001', 'ADMIN002'];  // Anyone can see this!
```

**Now:** Admin list stored in database
```
Database table: admin_users
├── Can add/remove admins via admin panel
├── More secure
├── Audit trail of who added whom
```

### Audit Logging

All actions are now tracked:

| Action | What's Logged |
|--------|---------------|
| Login | User, time, IP address |
| Logout | User, time |
| Create KRA | Who created, when |
| Update KRA | Who updated, what changed |
| Delete KRA | Who deleted, when |
| Import Staff | How many imported |

View logs in admin panel or directly in database.

---

## Quick Reference

### Starting the System (Every Time)

1. Open XAMPP Control Panel (`C:\xampp\xampp-control.exe`)
2. Click **Start** next to MySQL
3. Open Command Prompt → `cd kra_system` → `python run.py`
4. Open NEW Command Prompt → `python -m http.server 8080`
5. Open browser → `http://localhost:8080`

### Stopping the System

1. Close all Command Prompt windows
2. In XAMPP, click **Stop** next to MySQL
3. That's it!

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "pip is not recognized" | Add Python to Windows PATH (Google how to do this) |
| "Can't connect to MySQL" | Make sure XAMPP MySQL is running |
| "Access denied for user 'root'@'localhost'" | Make sure password is empty in .env |
| "Database doesn't exist" | Go to phpMyAdmin and create the database |
| "The system doesn't load" | Make sure BOTH servers are running |
| "Port already in use" | Close other programs using port 5000 or 8080 |
| "Token is missing/invalid" | Your session expired, please login again |
| "Admin access required" | User is not in admin_users table |

---

## Managing Admins

### Add a New Admin

You need to be an admin first, then:

1. Login as admin (ADMIN001)
2. Go to Admin Panel
3. (Future feature) Add admin button

### Manual SQL (Now)

```sql
-- First create the staff
INSERT INTO staff (id, staff_id, full_name, department, position, is_active, ic_hash)
VALUES (UUID(), 'EMP001', 'John Doe', 'Sales', 'Manager', true, 'hash_here');

-- Then add as admin
INSERT INTO admin_users (staff_id, role, created_by)
VALUES ('EMP001', 'admin', 'ADMIN001');
```

### Remove Admin

```sql
DELETE FROM admin_users WHERE staff_id = 'EMP001';
```

---

## Viewing Audit Logs

### Via Admin Panel
(Coming soon in UI)

### Via Database

```sql
-- View recent actions
SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50;

-- View actions by specific user
SELECT * FROM audit_logs WHERE user_id = 'ADMIN001' ORDER BY created_at DESC;

-- View login attempts
SELECT * FROM login_attempts ORDER BY created_at DESC LIMIT 20;
```

---

## Moving to Production (Later)

Right now you're in "development mode" - testing on your computer.

When you move to a real server (not your computer), you'll need to:

1. Upload `kra_system` folder to your server
2. Update `.env` with server's MySQL credentials
3. Change `API_BASE` in `js/api-service.js` to your website URL
4. Set `DEBUG=False` in `.env`
5. **Get an SSL certificate** (for HTTPS)
6. Update `SECRET_KEY` to a secure random value

### Production Checklist

- [ ] SSL/HTTPS enabled
- [ ] Secure SECRET_KEY
- [ ] DEBUG = False
- [ ] CORS_ORIGINS set to your domain only
- [ ] MySQL credentials updated
- [ ] Backup system in place

---

---

## KRA Approval Workflow (v3.0)

This version adds manager approval workflow:

### How It Works

```
Staff creates KRA → Staff fills self-rating → Click "Submit for Approval"
         → Manager reviews → Manager gives rating (1-10) + comments
         → Approved or Rejected
         → If Rejected → Staff can Resubmit
```

### New Features

| Feature | Description |
|---------|-------------|
| **Status Column** | Draft → Submitted → Approved/Rejected |
| **Manager Rating** | 1-10 rating from manager |
| **Submit Button** | Staff submits for approval |
| **Resubmit Button** | Available after rejection |
| **My Staff Button** | Managers see their staff's KRAs |

### Assign Managers to Staff

Admin can assign managers via Admin panel:

```sql
-- First create the staff and manager
INSERT INTO staff (id, staff_id, full_name, department, position, is_active, ic_hash)
VALUES (UUID(), 'EMP001', 'John Doe', 'Sales', 'Staff', true, 'hash_here');

INSERT INTO staff (id, staff_id, full_name, department, position, is_active, ic_hash)
VALUES (UUID(), 'MGR001', 'Jane Manager', 'Sales', 'Manager', true, 'hash_here');

-- Then assign manager to staff
INSERT INTO manager_assignments (staff_id, manager_id)
VALUES ('EMP001', 'MGR001');
```

### Manually Create Manager Assignments (SQL)

```sql
-- View all assignments
SELECT * FROM manager_assignments;

-- Delete assignment
DELETE FROM manager_assignments WHERE staff_id = 'EMP001';
```

### View Pending Reviews (For Managers)

```sql
-- View submitted KRAs for your staff
SELECT k.kra_code, k.kra, k.self_rating, k.submission_status
FROM kra_records k
JOIN manager_assignments m ON k.staff_id = m.staff_id
WHERE m.manager_id = 'MGR001' AND k.submission_status = 'submitted';
```

### View Approval History

```sql
-- View all approvals for a KRA
SELECT * FROM kra_approvals WHERE kra_record_id = 'UUID-HERE' ORDER BY version DESC;
```

### Status Meanings

| Status | Color | What it means |
|--------|-------|--------------|
| Draft | Gray | Not yet submitted |
| Submitted | Yellow | Waiting for manager |
| Approved | Green | Manager approved |
| Rejected | Red | Manager rejected, can resubmit |

---

## Need Help?

If something doesn't work, let me know:
- What step you're on
- What error message you see
- Take a screenshot if possible