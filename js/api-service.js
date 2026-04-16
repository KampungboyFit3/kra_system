/**
 * api-service.js
 * 
 * API layer for Flask backend with JWT authentication.
 */

const API_BASE = 'http://localhost:5000/api';

let authToken = localStorage.getItem('kra_token');

function setAuthToken(token) {
    authToken = token;
    if (token) {
        localStorage.setItem('kra_token', token);
    } else {
        localStorage.removeItem('kra_token');
    }
}

function getAuthToken() {
    return authToken || localStorage.getItem('kra_token');
}

async function apiRequest(endpoint, method = 'GET', data = null) {
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json'
        }
    };

    const token = getAuthToken();
    if (token) {
        options.headers['Authorization'] = `Bearer ${token}`;
    }

    if (data) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(`${API_BASE}${endpoint}`, options);
    const result = await response.json();

    if (!response.ok) {
        if (response.status === 401) {
            handleLogout();
            throw new Error('Session expired. Please login again.');
        }
        throw new Error(result.message || `HTTP ${response.status}`);
    }

    if (!result.success) {
        throw new Error(result.message || 'Request failed');
    }

    return result;
}

async function findStaffById(staffId) {
    const result = await apiRequest('/auth/step1', 'POST', { staff_id: staffId });
    return {
        staff_id: result.data.staff_id,
        full_name: result.data.full_name,
        is_active: true
    };
}

async function verifyStaffWithIC(staffId, icNumber) {
    const result = await apiRequest('/auth/step2', 'POST', { 
        staff_id: staffId, 
        ic_number: icNumber
    });
    
    if (result.data.token) {
        setAuthToken(result.data.token);
    }
    
    return {
        staff_id: result.data.staff_id,
        full_name: result.data.full_name,
        is_active: true,
        is_admin: result.data.is_admin
    };
}

async function verifyToken() {
    const token = getAuthToken();
    if (!token) return null;
    
    try {
        const result = await apiRequest('/auth/verify', 'GET');
        return result.data;
    } catch {
        return null;
    }
}

async function logout() {
    try {
        await apiRequest('/auth/logout', 'POST');
    } catch {}
    handleLogout();
}

function handleLogout() {
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEYS.STAFF_ID);
    localStorage.removeItem(STORAGE_KEYS.STAFF_NAME);
}

async function loadKRARecordsForStaff(staffId) {
    const result = await apiRequest(`/kra?staff_id=${encodeParam(staffId)}`);
    return result.data.records || [];
}

async function loadKRARecord(kraId) {
    const result = await apiRequest(`/kra/${kraId}`);
    return result.data;
}

async function createKRA(kraData) {
    const result = await apiRequest('/kra', 'POST', kraData);
    return result.data;
}

async function updateKRA(kraId, updateData) {
    const result = await apiRequest(`/kra/${kraId}`, 'PUT', updateData);
    return result.data;
}

async function deleteKRA(kraId) {
    return await apiRequest(`/kra/${kraId}`, 'DELETE');
}

async function getNextSequenceNumber(staffId) {
    const result = await apiRequest(`/kra/sequence/${staffId}`);
    return result.data.next_sequence;
}

async function generateNextKRACode() {
    return 'AUTO';
}

async function loadStaffList() {
    const result = await apiRequest(`/admin/staff`);
    return result.data.staff || [];
}

async function toggleStaffActive(targetStaffId, currentStatus) {
    const result = await apiRequest(`/admin/staff/${targetStaffId}`, 'PUT', {
        is_active: !currentStatus
    });
    return result.data;
}

async function deleteStaffRecord(targetStaffId) {
    return await apiRequest(`/admin/staff/${targetStaffId}`, 'DELETE');
}

async function importStaffData(csvContent) {
    const result = await apiRequest(`/admin/staff/import`, 'POST', {
        csv_content: csvContent
    });
    return result.data;
}

async function getAdminList() {
    const result = await apiRequest(`/admin/users`);
    return result.data.admins || [];
}

async function addAdmin(staffId) {
    const result = await apiRequest(`/admin/users`, 'POST', { staff_id: staffId });
    return result.data;
}

async function removeAdmin(staffId) {
    return await apiRequest(`/admin/users/${staffId}`, 'DELETE');
}

async function getAuditLogs(limit = 100) {
    const result = await apiRequest(`/admin/logs?limit=${limit}`);
    return result.data.logs || [];
}

async function submitKRA(kraId) {
    const result = await apiRequest(`/kra/${kraId}/submit`, 'POST');
    return result.data;
}

async function approveKRA(kraId, rating, comments) {
    const result = await apiRequest(`/kra/${kraId}/approve`, 'POST', {
        rating: rating,
        comments: comments || ''
    });
    return result.data;
}

async function rejectKRA(kraId, rating, comments) {
    const result = await apiRequest(`/kra/${kraId}/reject`, 'POST', {
        rating: rating || '',
        comments: comments || ''
    });
    return result.data;
}

async function getMyStaff() {
    const result = await apiRequest(`/manager/staff`);
    return result.data.staff || [];
}

async function getPendingKRAs() {
    const result = await apiRequest(`/manager/pending`);
    return result.data.pending || [];
}

async function assignManager(staffId, managerId) {
    const result = await apiRequest(`/manager/assign`, 'POST', {
        staff_id: staffId,
        manager_id: managerId
    });
    return result.data;
}

async function getManagerAssignments() {
    const result = await apiRequest(`/manager/assignments`);
    return result.data.assignments || [];
}

async function getUnassignedStaff() {
    const result = await apiRequest(`/manager/staff/list`);
    return result.data.unassigned_staff || [];
}

async function importManagerAssignments(csvContent) {
    const result = await apiRequest(`/manager/assign/import`, 'POST', {
        csv_content: csvContent
    });
    return result.data;
}