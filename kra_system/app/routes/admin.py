import csv
import io
from flask import Blueprint, request
from app.services.db_service import StaffService, KraService
from app.services.auth_service import is_admin, log_audit, get_client_ip, create_admin, remove_admin, get_all_admins, get_audit_logs
from app.utils import api_response, api_error, sha256_hash, handle_exceptions

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


def require_admin(f):
    from functools import wraps
    from app.services.auth_service import verify_token
    from app.utils import api_error
    
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return api_error('Token required', 401)
        
        token = auth_header.split(' ')[1]
        payload = verify_token(token)
        if not payload:
            return api_error('Invalid or expired token', 401)
        
        if not is_admin(payload.get('staff_id')):
            return api_error('Admin access required', 403)
        
        request.admin_staff_id = payload.get('staff_id')
        return f(*args, **kwargs)
    return decorated


@admin_bp.route('/staff', methods=['GET'])
@handle_exceptions
def get_all_staff():
    staff_id = request.args.get('staff_id', '').strip()

    if not staff_id or not is_admin(staff_id):
        return api_error('Admin access required', 403)

    active_only = request.args.get('active_only', 'false').lower() == 'true'
    staff_list = StaffService.get_all(active_only=active_only)

    staff_data = [s.to_dict() for s in staff_list]
    
    log_audit(staff_id, 'READ', 'staff', details='Viewed staff list')
    
    return api_response(data={
        'staff': staff_data,
        'count': len(staff_data)
    })


@admin_bp.route('/staff', methods=['POST'])
@handle_exceptions
def create_staff():
    data = request.get_json()
    staff_id = data.get('admin_staff_id', '').strip()

    if not staff_id or not is_admin(staff_id):
        return api_error('Admin access required', 403)

    required_fields = ['staff_id', 'full_name', 'ic_number', 'department', 'position']
    for field in required_fields:
        if not data.get(field):
            return api_error(f'{field} is required', 400)

    if StaffService.find_by_staff_id(data['staff_id']):
        return api_error('Staff ID already exists', 409)

    data['ic_hash'] = sha256_hash(data.pop('ic_number'))

    try:
        staff = StaffService.create(data)
        log_audit(staff_id, 'CREATE', 'staff', staff.staff_id, details='Created staff record')
        return api_response(data=staff.to_dict(), message='Staff created successfully!', status_code=201)
    except Exception as e:
        return api_error(str(e), 500)


@admin_bp.route('/staff/<target_staff_id>', methods=['PUT', 'PATCH'])
@handle_exceptions
def update_staff(target_staff_id):
    staff_id = request.args.get('staff_id', '').strip()

    if not staff_id or not is_admin(staff_id):
        return api_error('Admin access required', 403)

    data = request.get_json()
    try:
        staff = StaffService.update(target_staff_id, data)
        if not staff:
            return api_error('Staff not found', 404)

        log_audit(staff_id, 'UPDATE', 'staff', target_staff_id, details='Updated staff record')
        return api_response(data=staff.to_dict(), message='Staff updated successfully!')
    except Exception as e:
        return api_error(str(e), 500)


@admin_bp.route('/staff/<target_staff_id>', methods=['DELETE'])
@handle_exceptions
def delete_staff(target_staff_id):
    staff_id = request.args.get('staff_id', '').strip()

    if not staff_id or not is_admin(staff_id):
        return api_error('Admin access required', 403)

    try:
        success = StaffService.delete(target_staff_id)
        if not success:
            return api_error('Staff not found', 404)

        log_audit(staff_id, 'DELETE', 'staff', target_staff_id, details='Deleted staff record')
        return api_response(message='Staff deleted successfully!')
    except Exception as e:
        return api_error(str(e), 500)


@admin_bp.route('/staff/import', methods=['POST'])
@handle_exceptions
def import_staff():
    staff_id = request.args.get('staff_id', '').strip()

    if not staff_id or not is_admin(staff_id):
        return api_error('Admin access required', 403)

    csv_content = request.get_json().get('csv_content', '')

    if not csv_content:
        return api_error('CSV content is required', 400)

    try:
        reader = csv.DictReader(io.StringIO(csv_content))
        required_fields = ['staff_id', 'full_name', 'ic_number', 'department', 'position']

        for field in required_fields:
            if field not in reader.fieldnames:
                return api_error(f'Missing required column: {field}', 400)

        success_count = 0
        error_count = 0
        errors = []

        for row_num, row in enumerate(reader, start=2):
            try:
                if not all([row.get(f) for f in required_fields]):
                    raise ValueError(f'Missing required fields')

                if StaffService.find_by_staff_id(row['staff_id'].strip().upper()):
                    raise ValueError('Staff ID already exists')

                row['ic_hash'] = sha256_hash(row['ic_number'])
                row['email'] = row.get('email', '')

                StaffService.create(row)
                success_count += 1

            except Exception as e:
                error_count += 1
                errors.append(f'Row {row_num}: {str(e)}')

        log_audit(staff_id, 'IMPORT', 'staff', details=f'Imported {success_count} staff records')
        
        message = f'Imported {success_count} staff records'
        if error_count > 0:
            message += f', {error_count} failed'

        return api_response(
            data={'success': success_count, 'errors': errors[:10]},
            message=message
        )

    except Exception as e:
        return api_error(f'Import failed: {str(e)}', 500)


@admin_bp.route('/users', methods=['GET'])
@handle_exceptions
def get_admins():
    auth_header = request.headers.get('Authorization')
    
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    from app.services.auth_service import verify_token
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    
    if not payload or not is_admin(payload.get('staff_id')):
        return api_error('Admin access required', 403)
    
    admins = get_all_admins()
    admin_data = [a.to_dict() for a in admins]
    
    return api_response(data={'admins': admin_data})


@admin_bp.route('/users', methods=['POST'])
@handle_exceptions
def add_admin():
    auth_header = request.headers.get('Authorization')
    
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    from app.services.auth_service import verify_token
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    
    if not payload or not is_admin(payload.get('staff_id')):
        return api_error('Admin access required', 403)
    
    data = request.get_json()
    target_staff_id = data.get('staff_id', '').strip().upper()
    
    if not target_staff_id:
        return api_error('Staff ID is required', 400)
    
    staff = StaffService.find_by_staff_id(target_staff_id)
    if not staff:
        return api_error('Staff ID not found', 404)
    
    admin = create_admin(target_staff_id, payload.get('staff_id'))
    if not admin:
        return api_error('User is already an admin', 409)
    
    log_audit(payload.get('staff_id'), 'CREATE', 'admin_users', target_staff_id, details='Added admin access')
    
    return api_response(data=admin.to_dict(), message='Admin added successfully!', status_code=201)


@admin_bp.route('/users/<target_staff_id>', methods=['DELETE'])
@handle_exceptions
def remove_admin_user(target_staff_id):
    auth_header = request.headers.get('Authorization')
    
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    from app.services.auth_service import verify_token
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    
    if not payload or not is_admin(payload.get('staff_id')):
        return api_error('Admin access required', 403)
    
    if payload.get('staff_id') == target_staff_id.upper():
        return api_error('Cannot remove yourself', 400)
    
    success = remove_admin(target_staff_id)
    if not success:
        return api_error('Admin not found', 404)
    
    log_audit(payload.get('staff_id'), 'DELETE', 'admin_users', target_staff_id, details='Removed admin access')
    
    return api_response(message='Admin removed successfully!')


@admin_bp.route('/logs', methods=['GET'])
@handle_exceptions
def get_logs():
    auth_header = request.headers.get('Authorization')
    
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    from app.services.auth_service import verify_token
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    
    if not payload or not is_admin(payload.get('staff_id')):
        return api_error('Admin access required', 403)
    
    limit = request.args.get('limit', 100, type=int)
    logs = get_audit_logs(limit)
    log_data = [log.to_dict() for log in logs]
    
    return api_response(data={'logs': log_data})