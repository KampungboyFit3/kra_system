import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from app.models import db

app = create_app()


def init_database():
    with app.app_context():
        db.create_all()
        print('Database tables created successfully!')


if __name__ == '__main__':
    init_database()

    port = int(os.getenv('PORT', 5000))
    debug = os.getenv('DEBUG', 'True').lower() == 'true'

    print(f'KRA System API running on http://localhost:{port}')
    app.run(host='0.0.0.0', port=port, debug=debug)