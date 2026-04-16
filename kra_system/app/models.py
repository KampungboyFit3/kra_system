from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import uuid


db = SQLAlchemy()


def generate_uuid():
    return str(uuid.uuid4())


class Staff(db.Model):
    __tablename__ = 'staff'

    id = db.Column(db.String(36), primary_key=True, default=generate_uuid)
    staff_id = db.Column(db.String(20), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(100), nullable=True)
    department = db.Column(db.String(50), nullable=True)
    position = db.Column(db.String(50), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    ic_hash = db.Column(db.String(64), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    kra_records = db.relationship('KraRecord', backref='staff', lazy='dynamic', cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'staff_id': self.staff_id,
            'full_name': self.full_name,
            'email': self.email,
            'department': self.department,
            'position': self.position,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

    def __repr__(self):
        return f'<Staff {self.staff_id}>'


class KraRecord(db.Model):
    __tablename__ = 'kra_records'

    id = db.Column(db.String(36), primary_key=True, default=generate_uuid)
    kra_code = db.Column(db.String(10), unique=True, nullable=False, index=True)
    staff_id = db.Column(db.String(20), db.ForeignKey('staff.staff_id'), nullable=False, index=True)
    number = db.Column(db.Integer, nullable=True)
    kra = db.Column(db.Text, nullable=True)
    kpi_meet = db.Column(db.Text, nullable=True)
    kpi_exceed = db.Column(db.Text, nullable=True)
    weightage = db.Column(db.String(10), nullable=True)
    self_rating = db.Column(db.String(10), nullable=True)
    submission_status = db.Column(db.String(20), nullable=False, default='draft')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    months = db.relationship('KraMonth', backref='kra_record', lazy='dynamic', cascade='all, delete-orphan',
                            order_by='KraMonth.month_key')

    def to_dict(self, include_months=True, include_approval=False):
        result = {
            'id': self.id,
            'kra_code': self.kra_code,
            'staff_id': self.staff_id,
            'number': self.number,
            'kra': self.kra,
            'kpi_meet': self.kpi_meet,
            'kpi_exceed': self.kpi_exceed,
            'weightage': self.weightage,
            'self_rating': self.self_rating,
            'submission_status': self.submission_status,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

        if include_approval:
            approvals = KraApproval.query.filter_by(kra_record_id=self.id).order_by(KraApproval.version.desc()).all()
            if approvals:
                result['latest_approval'] = approvals[0].to_dict()
                result['approval_history'] = [a.to_dict() for a in approvals]

        if include_months:
            months_dict = {}
            for month in self.months:
                months_dict[month.month_key] = month.value
            result.update(months_dict)

        return result

    def __repr__(self):
        return f'<KraRecord {self.kra_code}>'


class KraMonth(db.Model):
    __tablename__ = 'kra_months'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kra_record_id = db.Column(db.String(36), db.ForeignKey('kra_records.id'), nullable=False, index=True)
    month_key = db.Column(db.String(10), nullable=False)
    value = db.Column(db.String(20), nullable=True)

    __table_args__ = (
        db.UniqueConstraint('kra_record_id', 'month_key', name='uix_kra_month'),
    )

    def to_dict(self):
        return {
            'id': self.id,
            'kra_record_id': self.kra_record_id,
            'month_key': self.month_key,
            'value': self.value
        }

    def __repr__(self):
        return f'<KraMonth {self.month_key}>'


class KraCode(db.Model):
    __tablename__ = 'kra_codes'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    last_code = db.Column(db.String(10), nullable=False, default='KRA0000')
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    @staticmethod
    def get_next_code():
        code_record = KraCode.query.first()
        if not code_record:
            code_record = KraCode(last_code='KRA0000')
            db.session.add(code_record)
            db.session.commit()

        num = int(code_record.last_code.replace('KRA', ''))
        new_code = f'KRA{num + 1:04d}'
        return new_code

    @staticmethod
    def increment_code():
        code_record = KraCode.query.first()
        if not code_record:
            code_record = KraCode(last_code='KRA0000')
            db.session.add(code_record)

        num = int(code_record.last_code.replace('KRA', ''))
        code_record.last_code = f'KRA{num + 1:04d}'
        db.session.commit()
        return code_record.last_code


class AdminUser(db.Model):
    __tablename__ = 'admin_users'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    staff_id = db.Column(db.String(20), unique=True, nullable=False, index=True)
    role = db.Column(db.String(20), nullable=False, default='admin')
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    created_by = db.Column(db.String(20), nullable=True)

    def to_dict(self):
        return {
            'id': self.id,
            'staff_id': self.staff_id,
            'role': self.role,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'created_by': self.created_by
        }

    def __repr__(self):
        return f'<AdminUser {self.staff_id}>'


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.String(20), nullable=True, index=True)
    action = db.Column(db.String(50), nullable=False, index=True)
    table_name = db.Column(db.String(50), nullable=False)
    record_id = db.Column(db.String(36), nullable=True)
    details = db.Column(db.Text, nullable=True)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)

    def to_dict(self):
        return {
            'id': self.id,
            'user_id': self.user_id,
            'action': self.action,
            'table_name': self.table_name,
            'record_id': self.record_id,
            'details': self.details,
            'ip_address': self.ip_address,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

    def __repr__(self):
        return f'<AuditLog {self.action} on {self.table_name}>'


class LoginAttempt(db.Model):
    __tablename__ = 'login_attempts'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    staff_id = db.Column(db.String(20), nullable=False, index=True)
    success = db.Column(db.Boolean, nullable=False)
    ip_address = db.Column(db.String(45), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False, index=True)

    def __repr__(self):
        return f'<LoginAttempt {self.staff_id} - {self.success}>'


class ManagerAssignment(db.Model):
    __tablename__ = 'manager_assignments'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    staff_id = db.Column(db.String(20), nullable=False, index=True)
    manager_id = db.Column(db.String(20), nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        db.UniqueConstraint('staff_id', name='uix_manager_staff'),
    )

    staff = db.relationship('Staff', foreign_keys=[staff_id], backref='manager_assignments')
    manager = db.relationship('Staff', foreign_keys=[manager_id], backref='direct_reports')

    def to_dict(self):
        return {
            'id': self.id,
            'staff_id': self.staff_id,
            'manager_id': self.manager_id,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

    def __repr__(self):
        return f'<ManagerAssignment {self.staff_id} -> {self.manager_id}>'


class KraApproval(db.Model):
    __tablename__ = 'kra_approvals'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    kra_record_id = db.Column(db.String(36), db.ForeignKey('kra_records.id'), nullable=False, index=True)
    manager_id = db.Column(db.String(20), nullable=False, index=True)
    manager_rating = db.Column(db.String(10), nullable=True)
    manager_comments = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(20), nullable=False)
    submitted_at = db.Column(db.DateTime, nullable=True)
    reviewed_at = db.Column(db.DateTime, nullable=True)
    version = db.Column(db.Integer, nullable=False, default=1)

    kra_record = db.relationship('KraRecord', backref='approvals')

    def to_dict(self):
        return {
            'id': self.id,
            'kra_record_id': self.kra_record_id,
            'manager_id': self.manager_id,
            'manager_rating': self.manager_rating,
            'manager_comments': self.manager_comments,
            'status': self.status,
            'submitted_at': self.submitted_at.isoformat() if self.submitted_at else None,
            'reviewed_at': self.reviewed_at.isoformat() if self.reviewed_at else None,
            'version': self.version
        }

    def __repr__(self):
        return f'<KraApproval {self.kra_record_id} - {self.status}>'