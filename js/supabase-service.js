/**
 * supabase-service.js
 * 
 * This module encapsulates all Supabase database operations.
 * It provides a clean API for CRUD operations on KRA and Staff tables.
 * 
 * This separation of concerns makes it easier to:
 * - Test database operations
 * - Switch database providers if needed
 * - Debug data flow issues
 * - Reuse across different parts of the application
 */

// ============================================
// LOW-LEVEL SUPABASE API CALLS
// ============================================

/**
 * Make a GET request to Supabase
 * @param {string} tableName - Table name
 * @param {string} query - Optional Supabase query string (e.g., 'staff_id=eq.123')
 * @returns {Promise<Array>} - Array of records
 * @throws {Error} - If request fails
 */
async function supabaseGet(tableName, query = '') {
  const url = `${SUPABASE_CONFIG.url}/rest/v1/${tableName}${query ? '?' + query : ''}`;
  
  debugLog(`GET ${tableName} ${query}`, 'SUPABASE');
  
  try {
    const response = await fetch(url, {
      headers: SUPABASE_HEADERS
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const data = await response.json();
    debugLog(`GET ${tableName} - Success (${data.length || 0} records)`, 'SUPABASE');
    return data;
  } catch (error) {
    logError(`GET ${tableName} failed`, error, 'SUPABASE');
    throw error;
  }
}

/**
 * Make a POST request to insert records into Supabase
 * @param {string} tableName - Table name
 * @param {object} recordData - Object with record fields
 * @returns {Promise<object>} - The inserted record
 * @throws {Error} - If request fails
 */
async function supabaseInsert(tableName, recordData) {
  const url = `${SUPABASE_CONFIG.url}/rest/v1/${tableName}`;
  
  debugLog(`INSERT into ${tableName}`, 'SUPABASE', recordData);
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: SUPABASE_HEADERS,
      body: JSON.stringify(recordData)
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const data = await response.json();
    debugLog(`INSERT into ${tableName} - Success`, 'SUPABASE');
    return data;
  } catch (error) {
    logError(`INSERT into ${tableName} failed`, error, 'SUPABASE');
    throw error;
  }
}

/**
 * Make a PATCH request to update records in Supabase
 * @param {string} tableName - Table name
 * @param {string} query - Supabase filter query (e.g., 'id=eq.123')
 * @param {object} updateData - Object with fields to update
 * @returns {Promise<object>} - The updated record
 * @throws {Error} - If request fails
 */
async function supabaseUpdate(tableName, query, updateData) {
  const url = `${SUPABASE_CONFIG.url}/rest/v1/${tableName}?${query}`;
  
  debugLog(`UPDATE ${tableName} where ${query}`, 'SUPABASE', updateData);
  
  try {
    const response = await fetch(url, {
      method: 'PATCH',
      headers: SUPABASE_HEADERS,
      body: JSON.stringify(updateData)
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    const data = await response.json();
    debugLog(`UPDATE ${tableName} - Success`, 'SUPABASE');
    return data;
  } catch (error) {
    logError(`UPDATE ${tableName} failed`, error, 'SUPABASE');
    throw error;
  }
}

/**
 * Make a DELETE request to remove records from Supabase
 * @param {string} tableName - Table name
 * @param {string} query - Supabase filter query (e.g., 'id=eq.123')
 * @returns {Promise<boolean>} - True if successful
 * @throws {Error} - If request fails
 */
async function supabaseDelete(tableName, query) {
  const url = `${SUPABASE_CONFIG.url}/rest/v1/${tableName}?${query}`;
  
  debugLog(`DELETE from ${tableName} where ${query}`, 'SUPABASE');
  
  try {
    const response = await fetch(url, {
      method: 'DELETE',
      headers: SUPABASE_HEADERS
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    debugLog(`DELETE from ${tableName} - Success`, 'SUPABASE');
    return true;
  } catch (error) {
    logError(`DELETE from ${tableName} failed`, error, 'SUPABASE');
    throw error;
  }
}

// ============================================
// STAFF OPERATIONS
// ============================================

/**
 * Find a staff member by ID
 * @param {string} staffId - The staff ID to search for
 * @returns {Promise<object|null>} - Staff record or null if not found
 */
async function findStaffById(staffId) {
  const query = `staff_id=eq.${encodeParam(staffId)}&select=staff_id,full_name,is_active`;
  const results = await supabaseGet(DATABASE.TABLES.STAFF, query);
  return getFirst(results);
}

/**
 * Verify staff credentials using IC hash
 * @param {string} staffId - The staff ID
 * @param {string} icHash - The SHA-256 hash of the IC number
 * @returns {Promise<object|null>} - Staff record or null if not verified
 */
async function verifyStaffWithIC(staffId, icHash) {
  const query = `staff_id=eq.${encodeParam(staffId)}&ic_hash=eq.${encodeParam(icHash)}&select=staff_id,full_name,is_active`;
  const results = await supabaseGet(DATABASE.TABLES.STAFF, query);
  return getFirst(results);
}

// ============================================
// KRA OPERATIONS
// ============================================

/**
 * Load all KRA records for a staff member
 * @param {string} staffId - The staff ID
 * @returns {Promise<Array>} - Array of KRA records
 */
async function loadKRARecordsForStaff(staffId) {
  const query = `staff_id=eq.${encodeParam(staffId)}&order=created_at.asc`;
  return await supabaseGet(DATABASE.TABLES.KRA_RECORDS, query);
}

/**
 * Load a single KRA record by ID
 * @param {string} kraId - The KRA record ID (UUID)
 * @returns {Promise<object|null>} - KRA record or null if not found
 */
async function loadKRARecord(kraId) {
  const query = `id=eq.${kraId}`;
  const results = await supabaseGet(DATABASE.TABLES.KRA_RECORDS, query);
  return getFirst(results);
}

/**
 * Create a new KRA record
 * @param {object} kraData - KRA record data
 * @returns {Promise<object>} - The created record
 */
async function createKRA(kraData) {
  return await supabaseInsert(DATABASE.TABLES.KRA_RECORDS, kraData);
}

/**
 * Update an existing KRA record
 * @param {string} kraId - The KRA record ID
 * @param {object} updateData - Fields to update
 * @returns {Promise<object>} - The updated record
 */
async function updateKRA(kraId, updateData) {
  const query = `id=eq.${kraId}`;
  return await supabaseUpdate(DATABASE.TABLES.KRA_RECORDS, query, updateData);
}

/**
 * Delete a KRA record
 * @param {string} kraId - The KRA record ID
 * @returns {Promise<boolean>} - True if successful
 */
async function deleteKRA(kraId) {
  const query = `id=eq.${kraId}`;
  return await supabaseDelete(DATABASE.TABLES.KRA_RECORDS, query);
}

/**
 * Get the next KRA code globally.
 * Finds the highest existing kra_code in the entire table
 * so deletions never cause duplicate key conflicts.
 * @returns {Promise<string>} - Next KRA code e.g. KRA0005
 */
async function generateNextKRACode() {
  try {
    // Get the single highest kra_code across ALL records
    const records = await supabaseGet(
      DATABASE.TABLES.KRA_RECORDS,
      'select=kra_code&order=kra_code.desc&limit=1'
    );

    if (!records || records.length === 0) {
      return 'KRA0001'; // table is empty, start from 1
    }

    // Extract number from e.g. "KRA0042" → 42, then increment
    const last = records[0].kra_code || 'KRA0000';
    const num  = parseInt(last.replace(/^KRA/i, ''), 10) || 0;
    const kraCode = 'KRA' + padNumber(num + 1, 4);

    debugLog(`Generated KRA code: ${kraCode}`, 'KRA_SERVICE');
    return kraCode;

  } catch (error) {
    logError('Failed to generate KRA code', error, 'KRA_SERVICE');
    throw error;
  }
}

// ============================================
// ERROR HANDLING & LOGGING
// ============================================

/**
 * Handle Supabase errors and return user-friendly messages
 * @param {Error} error - The error object
 * @returns {string} - User-friendly error message
 */
function parseSupabaseError(error) {
  const errorMessage = error.message || String(error);
  
  if (errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
    return 'Authentication failed. Please log in again.';
  }
  if (errorMessage.includes('403') || errorMessage.includes('Forbidden')) {
    return 'You do not have permission to perform this action.';
  }
  if (errorMessage.includes('404') || errorMessage.includes('not found')) {
    return 'The requested record was not found.';
  }
  if (errorMessage.includes('409') || errorMessage.includes('conflict')) {
    return 'This record already exists.';
  }
  if (errorMessage.includes('429')) {
    return 'Too many requests. Please try again later.';
  }
  if (errorMessage.includes('5')) {
    return 'Server error. Please try again later.';
  }
  
  return `Database error: ${errorMessage}`;
}
