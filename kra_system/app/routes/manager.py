import csv
import io
from flask import Blueprint, request
from app.services.db_service import ManagerService, StaffService, KraService
from app.services.auth_service import verify_token, is_admin, log_audit
from app.models import KraApproval
from app.utils import api_response, api_error, handle_exceptions

manager_bp = Blueprint('manager', __name__, url_prefix='/api/manager')


def require_manager_or_admin(f):
    from functools import wraps
    
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return api_error('Token required', 401)
        
        token = auth_header.split(' ')[1]
        payload = verify_token(token)
        if not payload:
            return api_error('Invalid or expired token', 401)
        
        request.staff_id = payload.get('staff_id')
        request.is_admin = is_admin(request.staff_id)
        
        return f(*args, **kwargs)
    return decorated


@manager_bp.route('/staff', methods=['GET'])
@handle_exceptions
@require_manager_or_admin
def get_staff_for_manager():
    staff_id = request.staff_id
    staff_list = ManagerService.get_staff_for_manager(staff_id)
    
    return api_response(data={'staff': staff_list})


@manager_bp.route('/pending', methods=['GET'])
@handle_exceptions
@require_manager_or_admin
def get_pending_kras():
    staff_id = request.staff_id
    pending_kras = KraService.get_pending_for_manager(staff_id)
    
    kra_data = []
    for kra in pending_kras:
        staff = StaffService.find_by_staff_id(kra.staff_id)
        approval = KraApproval.query.filter_by(kra_record_id=kra.id).order_by(KraApproval.version.desc()).first()
        
        kra_data.append({
            'kra': kra.to_dict(include_months=True),
            'staff_name': staff.full_name if staff else None,
            'submitted_at': approval.submitted_at.isoformat() if approval and approval.submitted_at else None,
            'version': approval.version if approval else 1
        })
    
    return api_response(data={'pending': kra_data})


@manager_bp.route('/assign', methods=['POST'])
@handle_exceptions
@require_manager_or_admin
def assign_manager():
    from app.models import KraApproval
    
    if not request.is_admin:
        return api_error('Admin access required', 403)
    
    data = request.get_json()
    staff_id = data.get('staff_id', '').strip().upper()
    manager_id = data.get('manager_id', '').strip().upper()
    
    if not staff_id or not manager_id:
        return api_error('staff_id and manager_id are required', 400)
    
    staff = StaffService.find_by_staff_id(staff_id)
    if not staff:
        return api_error('Staff not found', 404)
    
    manager = StaffService.find_by_staff_id(manager_id)
    if not manager:
        return api_error('Manager not found', 404)
    
    assignment = ManagerService.assign_manager(staff_id, manager_id, request.staff_id)
    
    return api_response(data=assignment.to_dict(), message='Manager assigned successfully!')


@manager_bp.route('/assign/<int:assignment_id>', methods=['DELETE'])
@handle_exceptions
@require_manager_or_admin
def remove_assignment(assignment_id):
    from app.models import ManagerAssignment
    
    if not request.is_admin:
        return api_error('Admin access required', 403)
    
    assignment = ManagerAssignment.query.get(assignment_id)
    if not assignment:
        return api_error('Assignment not found', 404)
    
    staff_id = assignment.staff_id
    ManagerService.remove_assignment(staff_id)
    
    log_audit(request.staff_id, 'REMOVE_ASSIGNMENT', 'manager_assignments', staff_id,
            details=f'Removed manager assignment for {staff_id}')
    
    return api_response(message='Assignment removed successfully!')


@manager_bp.route('/assign/import', methods=['POST'])
@handle_exceptions
@require_manager_or_admin
def import_assignments():
    from app.models import KraApproval
    
    if not request.is_admin:
        return api_error('Admin access required', 403)
    
    csv_content = request.get_json().get('csv_content', '')
    
    if not csv_content:
        return api_error('CSV content is required', 400)
    
    try:
        reader = csv.DictReader(io.StringIO(csv_content))
        
        if 'manager_id' not in reader.fieldnames or 'staff_id' not in reader.fieldnames:
            return api_error('CSV must have manager_id and staff_id columns', 400)
        
        success_count = 0
        error_count = 0
        errors = []
        
        for row_num, row in enumerate(reader, start=2):
            try:
                manager_id = row['manager_id'].strip().upper()
                staff_id = row['staff_id'].strip().upper()
                
                staff = StaffService.find_by_staff_id(staff_id)
                if not staff:
                    raise ValueError('Staff not found')
                
                manager = StaffService.find_by_staff_id(manager_id)
                if not manager:
                    raise ValueError('Manager not found')
                
                ManagerService.assign_manager(staff_id, manager_id, request.staff_id)
                success_count += 1
                
            except Exception as e:
                error_count += 1
                errors.append(f'Row {row_num}: {str(e)}')
        
        message = f'Assigned {success_count} staff to managers'
        if error_count > 0:
            message += f', {error_count} failed'
        
        log_audit(request.staff_id, 'IMPORT', 'manager_assignments', 
                details=f'Imported {success_count} manager assignments')
        
        return api_response(
            data={'success': success_count, 'errors': errors[:10]},
            message=message
        )
        
    except Exception as e:
        return api_error(f'Import failed: {str(e)}', 500)


@manager_bp.route('/assignments', methods=['GET'])
@handle_exceptions
@require_manager_or_admin
def get_all_assignments():
    if not request.is_admin:
        return api_error('Admin access required', 403)
    
    assignments = ManagerService.get_all_assignments()
    
    return api_response(data={'assignments': assignments})


@manager_bp.route('/staff/list', methods=['GET'])
@handle_exceptions
@require_manager_or_admin
def get_staff_list_for_assignment():
    if not request.is_admin:
        return api_error('Admin access required', 403)
    
    all_staff = StaffService.get_all(active_only=True)
    assigned_staff_ids = [a['staff_id'] for a in ManagerService.get_all_assignments()]
    
    unassigned = [s.to_dict() for s in all_staff if s.staff_id not in assigned_staff_ids]
    
    return api_response(data={'unassigned_staff': unassigned})