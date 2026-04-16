from flask import Blueprint, request
from app.services.db_service import KraService, ManagerService
from app.services.auth_service import verify_token
from app.models import KraApproval, Staff
from app.utils import api_response, api_error, handle_exceptions, MONTHS_CONFIG

kra_bp = Blueprint('kra', __name__, url_prefix='/api/kra')


@kra_bp.route('', methods=['GET'])
@handle_exceptions
def get_kra():
    staff_id = request.args.get('staff_id', '').strip()
    if not staff_id:
        return api_error('Staff ID is required', 400)

    kra_records = KraService.get_by_staff_id(staff_id)
    records_data = [kra.to_dict() for kra in kra_records]

    return api_response(data={
        'records': records_data,
        'count': len(records_data)
    })


@kra_bp.route('/<kra_id>', methods=['GET'])
@handle_exceptions
def get_kra_by_id(kra_id):
    kra = KraService.get_by_id(kra_id)
    if not kra:
        return api_error('KRA record not found', 404)

    return api_response(data=kra.to_dict())


@kra_bp.route('', methods=['POST'])
@handle_exceptions
def create_kra():
    data = request.get_json()
    staff_id = data.get('staff_id', '').strip().upper()

    if not staff_id:
        return api_error('Staff ID is required', 400)

    if not data.get('kra'):
        return api_error('KRA description is required', 400)

    existing_count = KraService.get_month_count(staff_id)
    data['number'] = data.get('number', existing_count + 1)

    try:
        kra = KraService.create(data)
        return api_response(data=kra.to_dict(), message='KRA added successfully!', status_code=201)
    except Exception as e:
        return api_error(str(e), 500)


@kra_bp.route('/<kra_id>', methods=['PUT', 'PATCH'])
@handle_exceptions
def update_kra(kra_id):
    data = request.get_json()
    if not data.get('kra'):
        return api_error('KRA description is required', 400)

    try:
        kra = KraService.update(kra_id, data)
        if not kra:
            return api_error('KRA record not found', 404)

        return api_response(data=kra.to_dict(), message='KRA updated successfully!')
    except Exception as e:
        return api_error(str(e), 500)


@kra_bp.route('/<kra_id>', methods=['DELETE'])
@handle_exceptions
def delete_kra(kra_id):
    staff_id = request.args.get('staff_id', '').strip().upper()

    try:
        success = KraService.delete(kra_id)
        if not success:
            return api_error('KRA record not found', 404)

        if staff_id:
            KraService.resequence(staff_id)

        return api_response(message='KRA deleted successfully!')
    except Exception as e:
        return api_error(str(e), 500)


@kra_bp.route('/sequence/<staff_id>', methods=['GET'])
@handle_exceptions
def get_next_sequence(staff_id):
    count = KraService.get_month_count(staff_id.upper())
    return api_response(data={'next_sequence': count + 1})


@kra_bp.route('/<kra_id>/submit', methods=['POST'])
@handle_exceptions
def submit_kra(kra_id):
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    if not payload:
        return api_error('Invalid or expired token', 401)
    
    staff_id = payload.get('staff_id')
    kra = KraService.get_by_id(kra_id)
    
    if not kra:
        return api_error('KRA record not found', 404)
    
    if kra.staff_id != staff_id.upper():
        return api_error('You can only submit your own KRA', 403)
    
    if kra.submission_status == 'approved':
        return api_error('Already approved by manager', 400)
    
    result = KraService.submit_for_approval(kra_id, staff_id)
    
    if result and isinstance(result, dict) and result.get('error'):
        return api_error(result['error'], 400)
    
    if not result:
        return api_error('Failed to submit', 500)
    
    return api_response(message='KRA submitted for approval!')


@kra_bp.route('/<kra_id>/approve', methods=['POST'])
@handle_exceptions
def approve_kra(kra_id):
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    if not payload:
        return api_error('Invalid or expired token', 401)
    
    manager_id = payload.get('staff_id')
    data = request.get_json()
    rating = data.get('rating', '').strip()
    comments = data.get('comments', '').strip()
    
    if not rating:
        return api_error('Rating is required', 400)
    
    try:
        rating_num = int(rating)
        if rating_num < 1 or rating_num > 10:
            return api_error('Rating must be between 1 and 10', 400)
    except ValueError:
        return api_error('Rating must be a number', 400)
    
    result = KraService.approve(kra_id, manager_id, rating, comments)
    
    if not result:
        return api_error('KRA record not found', 404)
    
    if isinstance(result, dict) and result.get('error'):
        return api_error(result['error'], 403)
    
    return api_response(data=result.to_dict(), message='KRA approved!')


@kra_bp.route('/<kra_id>/reject', methods=['POST'])
@handle_exceptions
def reject_kra(kra_id):
    auth_header = request.headers.get('Authorization')
    if not auth_header or not auth_header.startswith('Bearer '):
        return api_error('Token required', 401)
    
    token = auth_header.split(' ')[1]
    payload = verify_token(token)
    if not payload:
        return api_error('Invalid or expired token', 401)
    
    manager_id = payload.get('staff_id')
    data = request.get_json()
    rating = data.get('rating', '').strip()
    comments = data.get('comments', '').strip()
    
    result = KraService.reject(kra_id, manager_id, rating, comments)
    
    if not result:
        return api_error('KRA record not found', 404)
    
    if isinstance(result, dict) and result.get('error'):
        return api_error(result['error'], 403)
    
    return api_response(data=result.to_dict(), message='KRA rejected!')