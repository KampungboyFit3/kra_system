from app.models import db, Staff, KraRecord, KraMonth, KraCode, ManagerAssignment, KraApproval
from app.services.auth_service import log_audit
from datetime import datetime


class DBService:
    @staticmethod
    def init_db():
        db.create_all()

    @staticmethod
    def reset_db():
        db.drop_all()
        db.create_all()


class StaffService:
    @staticmethod
    def find_by_staff_id(staff_id):
        return Staff.query.filter_by(staff_id=staff_id.upper()).first()

    @staticmethod
    def find_by_staff_id_and_ic_hash(staff_id, ic_hash):
        return Staff.query.filter_by(
            staff_id=staff_id.upper(),
            ic_hash=ic_hash
        ).first()

    @staticmethod
    def get_all(active_only=False):
        query = Staff.query
        if active_only:
            query = query.filter_by(is_active=True)
        return query.order_by(Staff.created_at.asc()).all()

    @staticmethod
    def create(data, created_by=None):
        staff = Staff(
            staff_id=data['staff_id'].upper(),
            full_name=data['full_name'],
            email=data.get('email'),
            department=data.get('department'),
            position=data.get('position'),
            is_active=data.get('is_active', True),
            ic_hash=data['ic_hash']
        )
        db.session.add(staff)
        db.session.commit()
        
        if created_by:
            log_audit(created_by, 'CREATE', 'staff', staff.staff_id, details='Created staff record')
        
        return staff

    @staticmethod
    def update(staff_id, data, updated_by=None):
        staff = StaffService.find_by_staff_id(staff_id)
        if not staff:
            return None

        for key, value in data.items():
            if hasattr(staff, key) and value is not None:
                setattr(staff, key, value)

        db.session.commit()
        
        if updated_by:
            log_audit(updated_by, 'UPDATE', 'staff', staff_id, details='Updated staff record')
        
        return staff

    @staticmethod
    def delete(staff_id, deleted_by=None):
        staff = StaffService.find_by_staff_id(staff_id)
        if not staff:
            return False
        db.session.delete(staff)
        db.session.commit()
        
        if deleted_by:
            log_audit(deleted_by, 'DELETE', 'staff', staff_id, details='Deleted staff record')
        
        return True


class KraService:
    @staticmethod
    def get_by_staff_id(staff_id):
        return KraRecord.query.filter_by(staff_id=staff_id.upper()).order_by(KraRecord.created_at.asc()).all()

    @staticmethod
    def get_by_id(kra_id):
        return KraRecord.query.filter_by(id=kra_id).first()

    @staticmethod
    def create(data, created_by=None):
        kra_code = KraCode.get_next_code()

        kra = KraRecord(
            kra_code=kra_code,
            staff_id=data['staff_id'].upper(),
            number=data.get('number'),
            kra=data.get('kra'),
            kpi_meet=data.get('kpi_meet'),
            kpi_exceed=data.get('kpi_exceed'),
            weightage=data.get('weightage')
        )
        db.session.add(kra)
        db.session.flush()

        months_data = data.get('months', {})
        for month_key, value in months_data.items():
            if value:
                month = KraMonth(
                    kra_record_id=kra.id,
                    month_key=month_key,
                    value=value
                )
                db.session.add(month)

        if data.get('self_rating'):
            kra.self_rating = data['self_rating']

        KraCode.increment_code()
        db.session.commit()
        
        if created_by:
            log_audit(created_by, 'CREATE', 'kra_records', kra.id, details=f'Created KRA {kra_code}')
        
        return kra

    @staticmethod
    def update(kra_id, data, updated_by=None):
        kra = KraService.get_by_id(kra_id)
        if not kra:
            return None

        for key in ['number', 'kra', 'kpi_meet', 'kpi_exceed', 'weightage', 'self_rating']:
            if key in data and data[key] is not None:
                setattr(kra, key, data[key])

        if 'months' in data:
            KraService._update_months(kra, data['months'])

        db.session.commit()
        
        if updated_by:
            log_audit(updated_by, 'UPDATE', 'kra_records', kra_id, details=f'Updated KRA {kra.kra_code}')
        
        return kra

    @staticmethod
    def _update_months(kra, months_data):
        existing_months = {m.month_key: m for m in kra.months}

        for month_key, value in months_data.items():
            if month_key in existing_months:
                if value:
                    existing_months[month_key].value = value
                else:
                    db.session.delete(existing_months[month_key])
            elif value:
                month = KraMonth(
                    kra_record_id=kra.id,
                    month_key=month_key,
                    value=value
                )
                db.session.add(month)

    @staticmethod
    def delete(kra_id, deleted_by=None):
        kra = KraService.get_by_id(kra_id)
        if not kra:
            return False
        kra_code = kra.kra_code
        db.session.delete(kra)
        db.session.commit()
        
        if deleted_by:
            log_audit(deleted_by, 'DELETE', 'kra_records', kra_id, details=f'Deleted KRA {kra_code}')
        
        return True

    @staticmethod
    def resequence(staff_id):
        kra_records = KraService.get_by_staff_id(staff_id)
        for idx, kra in enumerate(kra_records, start=1):
            kra.number = idx
        db.session.commit()

    @staticmethod
    def get_month_count(staff_id):
        return KraRecord.query.filter_by(staff_id=staff_id.upper()).count()

    @staticmethod
    def submit_for_approval(kra_id, staff_id):
        kra = KraService.get_by_id(kra_id)
        if not kra or kra.staff_id != staff_id.upper():
            return None
        
        if kra.submission_status == 'approved':
            return {'error': 'Already approved, cannot resubmit'}
        
        kra.submission_status = 'submitted'
        
        last_approval = KraApproval.query.filter_by(kra_record_id=kra_id).order_by(KraApproval.version.desc()).first()
        version = (last_approval.version + 1) if last_approval else 1
        
        approval = KraApproval(
            kra_record_id=kra_id,
            status='submitted',
            submitted_at=datetime.utcnow(),
            version=version
        )
        db.session.add(approval)
        db.session.commit()
        
        log_audit(staff_id, 'SUBMIT', 'kra_records', kra_id, details=f'Submitted KRA {kra.kra_code} for approval')
        
        return kra

    @staticmethod
    def get_pending_for_manager(manager_id):
        assignments = ManagerAssignment.query.filter_by(manager_id=manager_id.upper()).all()
        staff_ids = [a.staff_id for a in assignments]
        
        if not staff_ids:
            return []
        
        return KraRecord.query.filter(
            KraRecord.staff_id.in_(staff_ids),
            KraRecord.submission_status == 'submitted'
        ).order_by(KraRecord.created_at.asc()).all()

    @staticmethod
    def approve(kra_id, manager_id, rating, comments):
        kra = KraService.get_by_id(kra_id)
        if not kra:
            return None
        
        assignment = ManagerAssignment.query.filter_by(
            manager_id=manager_id.upper(),
            staff_id=kra.staff_id
        ).first()
        
        if not assignment:
            return {'error': 'You are not the manager of this staff member'}
        
        last_approval = KraApproval.query.filter_by(kra_record_id=kra_id).order_by(KraApproval.version.desc()).first()
        version = (last_approval.version + 1) if last_approval else 1
        
        approval = KraApproval(
            kra_record_id=kra_id,
            manager_id=manager_id.upper(),
            manager_rating=rating,
            manager_comments=comments,
            status='approved',
            submitted_at=last_approval.submitted_at if last_approval else datetime.utcnow(),
            reviewed_at=datetime.utcnow(),
            version=version
        )
        
        kra.submission_status = 'approved'
        
        db.session.add(approval)
        db.session.commit()
        
        log_audit(manager_id, 'APPROVE', 'kra_records', kra_id, 
                details=f'Approved KRA {kra.kra_code} - Rating: {rating}')
        
        return kra

    @staticmethod
    def reject(kra_id, manager_id, rating, comments):
        kra = KraService.get_by_id(kra_id)
        if not kra:
            return None
        
        assignment = ManagerAssignment.query.filter_by(
            manager_id=manager_id.upper(),
            staff_id=kra.staff_id
        ).first()
        
        if not assignment:
            return {'error': 'You are not the manager of this staff member'}
        
        last_approval = KraApproval.query.filter_by(kra_record_id=kra_id).order_by(KraApproval.version.desc()).first()
        version = (last_approval.version + 1) if last_approval else 1
        
        approval = KraApproval(
            kra_record_id=kra_id,
            manager_id=manager_id.upper(),
            manager_rating=rating,
            manager_comments=comments,
            status='rejected',
            submitted_at=last_approval.submitted_at if last_approval else datetime.utcnow(),
            reviewed_at=datetime.utcnow(),
            version=version
        )
        
        kra.submission_status = 'rejected'
        
        db.session.add(approval)
        db.session.commit()
        
        log_audit(manager_id, 'REJECT', 'kra_records', kra_id,
                details=f'Rejected KRA {kra.kra_code} - Comments: {comments}')
        
        return kra


class ManagerService:
    @staticmethod
    def get_staff_for_manager(manager_id):
        assignments = ManagerAssignment.query.filter_by(manager_id=manager_id.upper()).all()
        staff_list = []
        for a in assignments:
            staff = StaffService.find_by_staff_id(a.staff_id)
            if staff:
                staff_list.append({
                    'staff': staff.to_dict(),
                    'assigned_at': a.created_at.isoformat() if a.created_at else None
                })
        return staff_list

    @staticmethod
    def assign_manager(staff_id, manager_id, created_by=None):
        existing = ManagerAssignment.query.filter_by(staff_id=staff_id.upper()).first()
        if existing:
            existing.manager_id = manager_id.upper()
            db.session.commit()
            return existing
        
        assignment = ManagerAssignment(
            staff_id=staff_id.upper(),
            manager_id=manager_id.upper()
        )
        db.session.add(assignment)
        db.session.commit()
        
        if created_by:
            log_audit(created_by, 'ASSIGN_MANAGER', 'manager_assignments', staff_id,
                    details=f'Assigned {staff_id} to manager {manager_id}')
        
        return assignment

    @staticmethod
    def remove_assignment(staff_id):
        assignment = ManagerAssignment.query.filter_by(staff_id=staff_id.upper()).first()
        if not assignment:
            return False
        db.session.delete(assignment)
        db.session.commit()
        return True

    @staticmethod
    def get_all_assignments():
        assignments = ManagerAssignment.query.all()
        result = []
        for a in assignments:
            staff = StaffService.find_by_staff_id(a.staff_id)
            manager = StaffService.find_by_staff_id(a.manager_id)
            result.append({
                'id': a.id,
                'staff_id': a.staff_id,
                'staff_name': staff.full_name if staff else None,
                'manager_id': a.manager_id,
                'manager_name': manager.full_name if manager else None,
                'created_at': a.created_at.isoformat() if a.created_at else None
            })
        return result

    @staticmethod
    def get_manager_for_staff(staff_id):
        assignment = ManagerAssignment.query.filter_by(staff_id=staff_id.upper()).first()
        if not assignment:
            return None
        return StaffService.find_by_staff_id(assignment.manager_id)