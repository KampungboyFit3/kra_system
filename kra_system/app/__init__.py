from flask import Flask
from flask_cors import CORS
from app.models import db
from app.config import get_config


def create_app(config=None):
    app = Flask(__name__)

    if config:
        app.config.from_object(config)
    else:
        app.config.from_object(get_config())

    CORS(app, origins=app.config['CORS_ORIGINS'], supports_credentials=True)

    db.init_app(app)

    from app.routes.auth import auth_bp
    from app.routes.kra import kra_bp
    from app.routes.admin import admin_bp
    from app.routes.manager import manager_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(kra_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(manager_bp)

    @app.route('/api/health', methods=['GET'])
    def health_check():
        return {'status': 'healthy', 'service': 'KRA System API'}

    return app