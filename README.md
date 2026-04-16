/**
 * 📚 KRA SYSTEM - ARCHITECTURE DOCUMENTATION
 *
 * VERSION HISTORY:
 * - v1: Original (JS + Supabase) - Legacy
 * - v2: Migration to Python Flask + MySQL + JWT + Admin in DB
 * - v3: Added KRA Approval Workflow (Manager Review)
 */

# ============================================
# NEW ARCHITECTURE (v2 + v3)
# ============================================

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│ BROWSER (Frontend)                                       │
│  ├── index.html    - UI markup                             │
│  ├── js/app.js     - Main application logic                  │
│  ├── js/admin.js   - Admin panel logic                     │
│  ├── js/api-service.js - API calls to backend            │
│  └── assets/style.css - Styling                            │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP/JSON
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ FLASK API (Backend) - kra_system/                          │
│  ├── app/routes/auth.py   - Login, JWT tokens              │
│  ├── app/routes/kra.py     - KRA CRUD + approval             │
│  ├── app/routes/admin.py   - Staff management              │
│  ├── app/routes/manager.py - Manager assignments           │
│  └── app/services/        - Business logic                 │
└──────────────────────────┬──────────────────────────────────┘
                           │ SQLAlchemy
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ MYSQL DATABASE                                            │
│  ├── staff            - Staff records + IC hash          │
│  ├── kra_records      - KRA entries + submission_status  │
│  ├── kra_months      - Monthly values (normalized)       │
│  ├── admin_users     - Admin list (not hardcoded)       │
│  ├── manager_assignments - Staff → Manager mapping       │
│  ├── kra_approvals   - Approval history (v3)           │
│  ├── audit_logs      - Action tracking                  │
│  └── login_attempts - Rate limiting                    │
└─────────────────────────────────────────────────────────────┘
```

## Project Structure

```
KRA_NETLIFY/
├── index.html              # Main HTML
├── style.css              # Styling
├── js/                    # Frontend JavaScript
│   ├── config.js
│   ├── utils.js
│   ├── api-service.js     # API calls (Flask backend)
│   ├── admin.js
│   └── app.js
├── assets/               # Static files
├── kra_system/            # Flask Backend (Python)
│   ├── app/
│   │   ├── __init__.py   # Flask app factory
│   │   ├── config.py     # Configuration
│   │   ├── models.py     # SQLAlchemy models
│   │   ├── utils.py      # Helper functions
│   │   ├── routes/      # API endpoints
│   │   └── services/    # Business logic
│   ├── run.py            # Entry point
│   ├── requirements.txt # Python dependencies
│   ├── schema.sql        # MySQL schema
│   └── Tutorial.md       # Setup guide
└── README.md             # This file
```

---

## Version Features

### v1: Original (Legacy)
- JavaScript + Supabase
- Hardcoded admin list
- No authentication tokens

### v2: Migration to Flask + MySQL ✅
- Flask REST API
- MySQL database (normalized)
- JWT authentication
- Admin in database (not hardcoded)
- Audit logging
- Rate limiting

### v3: Approval Workflow ✅
- Staff submits KRA for approval
- Manager reviews and rates (1-10)
- Manager can approve/reject with comments
- Staff can resubmit after rejection
- Full approval history tracking

---

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/step1 | Validate staff ID |
| POST | /api/auth/step2 | Verify IC & get JWT |
| GET | /api/auth/verify | Verify token |
| POST | /api/auth/logout | Logout |

### KRA Operations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/kra | Get staff KRAs |
| POST | /api/kra | Create KRA |
| PUT | /api/kra/{id} | Update KRA |
| DELETE | /api/kra/{id} | Delete KRA |
| POST | /api/kra/{id}/submit | Submit for approval |
| POST | /api/kra/{id}/approve | Manager approves |
| POST | /api/kra/{id}/reject | Manager rejects |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/admin/staff | List staff |
| POST | /api/admin/staff/import | Import CSV |
| GET | /api/admin/users | List admins |
| POST | /api/admin/users | Add admin |

### Manager
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/manager/staff | My assigned staff |
| GET | /api/manager/pending | Pending KRAs |
| POST | /api/manager/assign | Assign manager |

---

# ============================================
# FRONTEND FILES (js/)
# ============================================

## 1. config.js
- Frontend constants, messages, storage keys

## 2. utils.js
- DOM helpers, escapeHTML, showToast, showAlert

## 3. api-service.js (v2-v3)
- API calls to Flask backend
- Login, KRA CRUD, approval functions
- Replaces supabase-service.js

## 4. admin.js
- Admin panel, staff import

## 5. app.js
- Main application logic, table rendering, approval workflow

---

# ============================================
# BACKEND FILES (kra_system/)
# ============================================

## app/__init__.py
Flask app factory, blueprint registration

## app/config.py
Database and Flask configuration

## app/models.py
SQLAlchemy models - Staff, KraRecord, KraMonth, AdminUser, ManagerAssignment, KraApproval, AuditLog, LoginAttempt

## app/services/
- db_service.py - Database operations
- auth_service.py - JWT, admin checks, audit logging

## app/routes/
- auth.py - Authentication endpoints
- kra.py - KRA CRUD + approval
- admin.py - Admin operations
- manager.py - Manager assignments

---

# ============================================
# DATABASE SCHEMA (Summary)
# ============================================

| Table | Description |
|-------|-------------|
| staff | Employee records |
| kra_records | KRA entries + status |
| kra_months | Monthly values (normalized) |
| admin_users | Admin list (v2) |
| manager_assignments | Staff → Manager mapping (v3) |
| kra_approvals | Approval history (v3) |
| audit_logs | Action tracking |
| login_attempts | Rate limiting |

---

# ============================================
# QUICK START
# ============================================

## Setup (See Tutorial.md for details)

1. Install XAMPP → Start MySQL
2. `cd kra_system`
3. `pip install -r requirements.txt`
4. Create .env file
5. Run schema.sql in phpMyAdmin
6. `python run.py`

## Run

1. XAMPP → Start MySQL
2. `cd kra_system` → `python run.py`
3. `python -m http.server 8080` (main folder)
4. Browser → http://localhost:8080

---

# ============================================
# MIGRATION COMPLETE ✅
# ============================================

Current Version: v3 (Approval Workflow)

- ✅ Flask REST API
- ✅ MySQL (normalized)
- ✅ JWT Authentication
- ✅ Admin in Database
- ✅ Audit Logging
- ✅ Rate Limiting
- ✅ Manager Approval Workflow

Happy coding! 🚀