import jwt
import os
from datetime import datetime, timedelta
from functools import wraps
from flask import request, current_app
from app.models import db, Staff, AdminUser, LoginAttempt, AuditLog


def create_token(staff_id, full_name):
    payload = {
        'staff_id': staff_id,
        'full_name': full_name,
        'exp': datetime.utcnow() + timedelta(hours=24),
        'iat': datetime.utcnow()
    }
    token = jwt.encode(payload, current_app.config['SECRET_KEY'], algorithm='HS256')
    return token


def verify_token(token):
    try:
        payload = jwt.decode(token, current_app.config['SECRET_KEY'], algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            if auth_header.startswith('Bearer '):
                token = auth_header.split(' ')[1]
        
        if not token:
            return {'success': False, 'message': 'Token is missing'}, 401
        
        payload = verify_token(token)
        if not payload:
            return {'success': False, 'message': 'Token is invalid or expired'}, 401
        
        request.staff_id = payload.get('staff_id')
        request.full_name = payload.get('full_name')
        
        return f(*args, **kwargs)
    return decorated


def is_admin(staff_id):
    admin = AdminUser.query.filter_by(staff_id=staff_id.upper()).first()
    return admin is not None


def check_login_attempts(staff_id, ip_address=None):
    from datetime import datetime, timedelta
    
    cutoff = datetime.utcnow() - timedelta(minutes=15)
    attempts = LoginAttempt.query.filter(
        LoginAttempt.staff_id == staff_id.upper(),
        LoginAttempt.created_at >= cutoff,
        LoginAttempt.success == False
    ).count()
    
    return attempts >= 5


def record_login_attempt(staff_id, success, ip_address=None):
    attempt = LoginAttempt(
        staff_id=staff_id.upper(),
        success=success,
        ip_address=ip_address
    )
    db.session.add(attempt)
    db.session.commit()


def log_audit(user_id, action, table_name, record_id=None, details=None, ip_address=None):
    log = AuditLog(
        user_id=user_id,
        action=action,
        table_name=table_name,
        record_id=record_id,
        details=details,
        ip_address=ip_address
    )
    db.session.add(log)
    db.session.commit()


def get_client_ip():
    if request.headers.get('X-Forwarded-For'):
        return request.headers.get('X-Forwarded-For').split(',')[0].strip()
    return request.remote_addr


def create_admin(staff_id, created_by=None):
    existing = AdminUser.query.filter_by(staff_id=staff_id.upper()).first()
    if existing:
        return None
    
    admin = AdminUser(
        staff_id=staff_id.upper(),
        created_by=created_by
    )
    db.session.add(admin)
    db.session.commit()
    return admin


def remove_admin(staff_id):
    admin = AdminUser.query.filter_by(staff_id=staff_id.upper()).first()
    if not admin:
        return False
    db.session.delete(admin)
    db.session.commit()
    return True


def get_all_admins():
    return AdminUser.query.order_by(AdminUser.created_at.desc()).all()


def get_audit_logs(limit=100):
    return AuditLog.query.order_by(AuditLog.created_at.desc()).limit(limit).all()


def reset_login_attempts(staff_id):
    LoginAttempt.query.filter_by(staff_id=staff_id.upper()).delete()
    db.session.commit()