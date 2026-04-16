import hashlib
from functools import wraps
from flask import jsonify


def sha256_hash(text):
    return hashlib.sha256(text.strip().encode('utf-8')).hexdigest()


def api_response(data=None, message=None, success=True, status_code=200):
    response = {
        'success': success
    }
    if message:
        response['message'] = message
    if data is not None:
        response['data'] = data

    return jsonify(response), status_code


def api_error(message, status_code=400):
    return api_response(message=message, success=False, status_code=status_code)


def handle_exceptions(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except Exception as e:
            return api_error(str(e), 500)
    return wrapper


MONTHS_CONFIG = [
    {'key': 'apr_26', 'label': 'Apr 26'},
    {'key': 'may_26', 'label': 'May 26'},
    {'key': 'jun_26', 'label': 'Jun 26'},
    {'key': 'jul_26', 'label': 'Jul 26'},
    {'key': 'aug_26', 'label': 'Aug 26'},
    {'key': 'sep_26', 'label': 'Sep 26'},
    {'key': 'oct_26', 'label': 'Oct 26'},
    {'key': 'nov_26', 'label': 'Nov 26'},
    {'key': 'dec_26', 'label': 'Dec 26'},
    {'key': 'jan_27', 'label': 'Jan 27'},
    {'key': 'feb_27', 'label': 'Feb 27'},
    {'key': 'mar_27', 'label': 'Mar 27'}
]