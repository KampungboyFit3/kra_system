from flask import Blueprint, request
from app.services.db_service import StaffService
from app.services.auth_service import (
    create_token, verify_token, is_admin, check_login_attempts, 
    record_login_attempt, log_audit, get_client_ip, reset_login_attempts
)
from app.utils import api_response, api_error, sha256_hash, handle_exceptions

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@auth_bp.route('/step1', methods=['POST'])
@handle_exceptions
def step1():
    data = request.get_json()
    staff_id = data.get('staff_id', '').strip().upper()
    ip_address = get_client_ip()

    if not staff_id:
        return api_error('Please enter your Staff ID', 400)

    if check_login_attempts(staff_id, ip_address):
        return api_error('Too many failed attempts. Please try again in 15 minutes.', 429)

    staff = StaffService.find_by_staff_id(staff_id)

    if not staff:
        return api_error('Staff ID not found. Please check and try again.', 404)

    if not staff.is_active:
        record_login_attempt(staff_id, False, ip_address)
        return api_error('This account is inactive. Please contact HR.', 403)

    return api_response(data={
        'staff_id': staff.staff_id,
        'full_name': staff.full_name
    }, message='Staff ID verified. Please enter your IC number.')


@auth_bp.route('/step2', methods=['POST'])
@handle_exceptions
def step2():
    data = request.get_json()
    staff_id = data.get('staff_id', '').strip().upper()
    ic_number = data.get('ic_number', '').strip()
    ip_address = get_client_ip()

    if not staff_id:
        return api_error('Please enter your Staff ID', 400)

    if not ic_number:
        return api_error('Please enter your IC number', 400)

    if check_login_attempts(staff_id, ip_address):
        return api_error('Too many failed attempts. Please try again in 15 minutes.', 429)

    ic_hash = sha256_hash(ic_number)
    staff = StaffService.find_by_staff_id_and_ic_hash(staff_id, ic_hash)

    if not staff:
        record_login_attempt(staff_id, False, ip_address)
        return api_error('IC number does not match. Please try again.', 401)

    if not staff.is_active:
        record_login_attempt(staff_id, False, ip_address)
        return api_error('This account is inactive. Please contact HR.', 403)

    reset_login_attempts(staff_id)
    record_login_attempt(staff_id, True, ip_address)

    token = create_token(staff.staff_id, staff.full_name)
    admin_status = is_admin(staff.staff_id)

    log_audit(staff.staff_id, 'LOGIN', 'staff', details='User logged in')

    return api_response(data={
        'staff_id': staff.staff_id,
        'full_name': staff.full_name,
        'token': token,
        'is_admin': admin_status
    }, message='Login successful!')


@auth_bp.route('/logout', methods=['POST'])
@handle_exceptions
def logout():
    auth_header = request.headers.get('Authorization')
    staff_id = None
    
    if auth_header and auth_header.startswith('Bearer '):
        token = auth_header.split(' ')[1]
        payload = verify_token(token)
        if payload:
            staff_id = payload.get('staff_id')
            log_audit(staff_id, 'LOGOUT', 'staff', details='User logged out')

    return api_response(message='Logged out successfully')


@auth_bp.route('/verify', methods=['GET'])
@handle_exceptions
def verify():
    auth_header = request.headers.get('Authorization')
    
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    
    if not payload:
        return api_error('Invalid or expired token', 401)

    admin_status = is_admin(payload.get('staff_id'))
    
    return api_response(data={
        'staff_id': payload.get('staff_id'),
        'full_name': payload.get('full_name'),
        'is_admin': admin_status
    })


@auth_bp.route('/refresh', methods=['POST'])
@handle_exceptions
def refresh_token():
    auth_header = request.headers.get('Authorization')
    
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    
    if not payload:
        return api_error('Invalid or expired token', 401)

    new_token = create_token(payload.get('staff_id'), payload.get('full_name'))
    
    return api_response(data={'token': new_token}, message='Token refreshed')