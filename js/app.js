/**
 * app.js
 * 
 * Main application logic for the KRA System.
 * This file coordinates all features:
 * - Login flow (2-step verification)
 * - KRA table management
 * - Monthly records editing
 * - Modal interactions
 * 
 * Dependencies: config.js, utils.js, supabase-service.js
 */

// ============================================
// APPLICATION STATE
// ============================================

const AppState = {
  // Currently logged-in staff ID
  currentStaffId: '',
  
  // Edit mode tracking
  editingKraId: '',
  
  // Month edit mode
  isMonthEditActive: false,
  monthEditKraId: ''
};

/**
 * Initialize the current staff ID from localStorage
 * Called on app startup
 */
function initializeAppState() {
  const savedStaffId = localStorage.getItem(STORAGE_KEYS.STAFF_ID);
  const savedStaffName = localStorage.getItem(STORAGE_KEYS.STAFF_NAME);
  
  if (savedStaffId && savedStaffName) {
    AppState.currentStaffId = savedStaffId;
    enterMainApplication(savedStaffName, savedStaffId);
  } else {
    showLoginPage();
  }
}

/**
 * Clear all application state (used on logout)
 */
function clearAppState() {
  AppState.currentStaffId = '';
  AppState.editingKraId = '';
  AppState.isMonthEditActive = false;
  AppState.monthEditKraId = '';
}

// ============================================
// PAGE NAVIGATION
// ============================================

/**
 * Show the login page
 */
function showLoginPage() {
  showPage('loginPage');
  setInputValue('inputStaffId', '');
  setInputValue('inputIC', '');
  hide('stepIC');
  show('stepStaffId');
  clearAlert('alertStep1');
  clearAlert('alertStep2');
  focusElement('inputStaffId');
}

/**
 * Enter the main application
 * @param {string} staffName - Staff member's full name
 * @param {string} staffId - Staff member's ID
 */
function enterMainApplication(staffName, staffId) {
  AppState.currentStaffId = staffId;
  
  // Update topbar with user info
  setText('userName', staffName);
  setText('userId', staffId);
  setHTML('userAvatar', getInitial(staffName));
  
  // Check if user is admin
  checkAdminAccess();
  
  // Show application page
  showPage('mainPage');
  
  // Load data
  loadKRAData();
}

// ============================================
// LOGIN FLOW - STEP 1: Validate Staff ID
// ============================================

/**
 * Handle step 1: User enters staff ID
 * Validates that the staff member exists and is active
 */
async function handleStaffIdSubmit() {
  const staffId = getInputValue('inputStaffId').toUpperCase();
  
  // Validation
  if (isEmpty(staffId)) {
    showAlert('alertStep1', MESSAGES.LOGIN.STAFF_ID_REQUIRED, 'error');
    return;
  }
  
  // Show loading state
  setButtonLoading('btnNext', 'Checking…');
  clearAlert('alertStep1');
  
  try {
    // Query database for staff member
    const staff = await findStaffById(staffId);
    
    // Reset button
    resetButton('btnNext', 'Continue →');
    
    // Validate results
    if (!staff) {
      showAlert('alertStep1', MESSAGES.LOGIN.STAFF_ID_NOT_FOUND, 'error');
      return;
    }
    
    if (!staff.is_active) {
      showAlert('alertStep1', MESSAGES.LOGIN.ACCOUNT_INACTIVE, 'error');
      return;
    }
    
    // Staff found and active - prepare for step 2
    const staffName = staff.full_name || staffId;
    setHTML('greetingAvatar', getInitial(staffName));
    setText('greetingName', staffName);
    
    // Switch to IC verification step
    hide('stepStaffId');
    show('stepIC');
    clearAlert('alertStep2');
    setInputValue('inputIC', '');
    focusElement('inputIC');
    
  } catch (error) {
    resetButton('btnNext', 'Continue →');
    const errorMsg = MESSAGES.LOGIN.CONNECTION_ERROR + error.message;
    showAlert('alertStep1', errorMsg, 'error');
    logError('Staff ID validation failed', error, 'LOGIN');
  }
}

/**
 * Handle step 2: User enters IC number
 * Hash the IC and verify it matches the stored hash
 */
async function handleICVerification() {
  const staffId = getInputValue('inputStaffId').toUpperCase();
  const icNumber = getInputValue('inputIC');
  
  // Validation
  if (isEmpty(icNumber)) {
    showAlert('alertStep2', MESSAGES.LOGIN.IC_REQUIRED, 'error');
    return;
  }
  
  // Show loading state
  setButtonLoading('btnLogin', 'Verifying…');
  clearAlert('alertStep2');
  
  try {
    // Hash the IC number on client side
    const icHash = await hashStringSHA256(icNumber);
    
    // Query database to verify IC hash
    const staff = await verifyStaffWithIC(staffId, icHash);
    
    // Reset button
    resetButton('btnLogin', 'Login');
    
    // Validate results
    if (!staff) {
      showAlert('alertStep2', MESSAGES.LOGIN.IC_MISMATCH, 'error');
      return;
    }
    
    // Login successful - save to localStorage
    AppState.currentStaffId = staff.staff_id;
    localStorage.setItem(STORAGE_KEYS.STAFF_ID, staff.staff_id);
    localStorage.setItem(STORAGE_KEYS.STAFF_NAME, staff.full_name);
    
    // Show success message
    showAlert('alertStep2', MESSAGES.LOGIN.LOGIN_SUCCESS, 'success');
    
    // Transition to main app after brief delay
    setTimeout(() => {
      enterMainApplication(staff.full_name, staff.staff_id);
    }, 700);
    
  } catch (error) {
    resetButton('btnLogin', 'Login');
    const errorMsg = MESSAGES.LOGIN.CONNECTION_ERROR + error.message;
    showAlert('alertStep2', errorMsg, 'error');
    logError('IC verification failed', error, 'LOGIN');
  }
}

/**
 * Go back to step 1 (staff ID entry)
 */
function handleBackToStaffId() {
  hide('stepIC');
  show('stepStaffId');
  clearAlert('alertStep1');
  focusElement('inputStaffId');
}

/**
 * Handle logout
 */
function handleLogout() {
  clearAppState();
  localStorage.removeItem(STORAGE_KEYS.STAFF_ID);
  localStorage.removeItem(STORAGE_KEYS.STAFF_NAME);
  showLoginPage();
}

// ============================================
// KRA DATA LOADING
// ============================================

/**
 * Load all KRA records for the current staff member
 */
async function loadKRAData() {
  setTableLoadingState();
  setText('countPill', '…');
  
  try {
    const kraRecords = await loadKRARecordsForStaff(AppState.currentStaffId);
    
    // Update record count
    const recordCount = kraRecords.length;
    const countText = recordCount === 1 ? 'record' : 'records';
    setText('countPill', `${recordCount} ${countText}`);
    
    // Render table or empty state
    if (recordCount > 0) {
      renderKRATable(kraRecords);
    } else {
      setEmptyTableState();
    }
    
    debugLog(`Loaded ${recordCount} KRA records`, 'KRA_DATA');
    
  } catch (error) {
    setErrorTableState(error.message);
    logError('Failed to load KRA data', error, 'KRA_DATA');
  }
}

// ============================================
// TABLE RENDERING
// ============================================

/**
 * Render the KRA records table
 * @param {Array} kraRecords - Array of KRA record objects
 */
function renderKRATable(kraRecords) {
  const tableBody = getElement('tableBody');
  if (!tableBody) return;
  
  tableBody.innerHTML = '';
  
  kraRecords.forEach((record) => {
    const row = createKRATableRow(record);
    tableBody.appendChild(row);
  });
  
  debugLog(`Rendered ${kraRecords.length} rows`, 'TABLE_RENDER');
}

/**
 * Create a single table row for a KRA record
 * @param {object} record - KRA record object
 * @returns {HTMLTableRowElement} - The created row element
 */
function createKRATableRow(record) {
  const kraId = record.id; // UUID
  const row = document.createElement('tr');
  
  // Generate month columns
  let monthColumnsHTML = '';
  MONTHS_CONFIG.forEach(({ key }) => {
    const value = record[key] || '';
    const displayValue = value || '—';
    const className = value ? 'month-val' : 'month-empty';
    const escapedValue = escapeHTML(value);
    
    monthColumnsHTML += `
      <td class="col-month">
        <span id="v-${kraId}-${key}" class="${className}">${escapeHTML(displayValue)}</span>
        <input 
          type="text" 
          id="i-${kraId}-${key}" 
          class="month-input" 
          value="${escapedValue}" 
          placeholder="—">
      </td>`;
  });
  
  // Generate rating display
  const selfRating = record.self_rating || '';
  const ratingDisplay = selfRating
    ? `<span class="rating-badge">${escapeHTML(selfRating)}</span>`
    : `<span class="rating-empty">—</span>`;

  // Status column
  const status = record.submission_status || 'draft';
  const statusClass = status === 'approved' ? 'status-approved' : status === 'rejected' ? 'status-rejected' : status === 'submitted' ? 'status-submitted' : 'status-draft';
  const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);

  // Manager rating from latest approval
  let managerRating = '-';
  let managerRatingDisplay = '<span class="rating-empty">—</span>';
  if (record.latest_approval) {
    managerRating = record.latest_approval.manager_rating || '-';
    if (managerRating && managerRating !== '-') {
      managerRatingDisplay = `<span class="rating-badge">${escapeHTML(managerRating)}</span>`;
    }
  }

  // Build complete row HTML
  row.innerHTML = `
    <td class="col-num">${escapeHTML(record.number || '—')}</td>
    <td class="col-kra">
      ${escapeHTML(record.kra || '')}
      <div style="font-size:10px;color:var(--text4);margin-top:2px">
        ${escapeHTML(record.kra_code || '')}
      </div>
    </td>
    <td class="col-kpi">${escapeHTML(record.kpi_meet || '')}</td>
    <td class="col-kpi">${escapeHTML(record.kpi_exceed || '')}</td>
    <td class="col-weight">
      <span class="weight-badge">${escapeHTML(record.weightage || '—')}</span>
    </td>
    ${monthColumnsHTML}
    <td class="col-rating">
      <span id="v-${kraId}-rating">${ratingDisplay}</span>
      <input 
        type="text" 
        id="i-${kraId}-rating" 
        class="month-input" 
        value="${escapeHTML(selfRating)}" 
        placeholder="—">
    </td>
    <td class="col-status">
      <span class="status-badge ${statusClass}">${statusLabel}</span>
    </td>
    <td class="col-manager-rating">
      ${managerRatingDisplay}
    </td>
    <td class="col-action">
      <div class="btn-group">
        ${status === 'draft' ? `<button class="btn-sm btn-save" onclick="submitKRAForApproval('${kraId}')">Submit</button>` : ''}
        ${status === 'rejected' ? `<button class="btn-sm btn-save" onclick="resubmitKRA('${kraId}')">Resubmit</button>` : ''}
        <button 
          id="mbtn-${kraId}" 
          class="btn-sm btn-months"
          onclick="toggleMonthEditing('${kraId}')">
          Edit Months
        </button>
        <button 
          class="btn-sm btn-edit" 
          onclick="openKRAEditModal('${kraId}')">
          Edit KRA
        </button>
        <button 
          class="btn-sm btn-del" 
          onclick="confirmKRADeletion('${kraId}')">
          Delete
        </button>
      </div>
    </td>`;
  
  return row;
}

/**
 * Set table to loading state
 */
function setTableLoadingState() {
  const tableBody = getElement('tableBody');
  if (!tableBody) return;

  tableBody.innerHTML = `
    <tr>
      <td colspan="21">
        <div class="table-state">
          <div class="table-state-icon">⏳</div>
          <p>${MESSAGES.TABLE_STATES.LOADING}</p>
        </div>
      </td>
    </tr>`;
}

/**
 * Set table to empty state
 */
function setEmptyTableState() {
  const tableBody = getElement('tableBody');
  if (!tableBody) return;
  
  tableBody.innerHTML = `
    <tr>
      <td colspan="19">
        <div class="table-state">
          <div class="table-state-icon">📋</div>
          <p>${MESSAGES.TABLE_STATES.EMPTY}</p>
        </div>
      </td>
    </tr>`;
}

/**
 * Set table to error state
 * @param {string} errorMessage - Error message to display
 */
function setErrorTableState(errorMessage) {
  const tableBody = getElement('tableBody');
  if (!tableBody) return;
  
  tableBody.innerHTML = `
    <tr>
      <td colspan="19">
        <div class="table-state">
          <div class="table-state-icon">⚠️</div>
          <p>${MESSAGES.TABLE_STATES.ERROR}${escapeHTML(errorMessage)}</p>
        </div>
      </td>
    </tr>`;
}

// ============================================
// MONTH EDITING
// ============================================

/**
 * Toggle month editing mode for a KRA row
 * @param {string} kraId - The KRA record ID
 */
function toggleMonthEditing(kraId) {
  const btnElement = getElement(`mbtn-${kraId}`);
  if (!btnElement) return;
  
  if (!AppState.isMonthEditActive) {
    // Enter edit mode
    startMonthEditing(kraId, btnElement);
  } else if (AppState.monthEditKraId === kraId) {
    // Save and exit edit mode
    saveMonthValues(kraId, btnElement);
  }
}

/**
 * Start editing months for a KRA
 * @param {string} kraId - The KRA record ID
 * @param {HTMLElement} btnElement - The button element
 */
function startMonthEditing(kraId, btnElement) {
  AppState.isMonthEditActive = true;
  AppState.monthEditKraId = kraId;
  
  btnElement.textContent = 'Save';
  addClass(btnElement, 'btn-save');
  removeClass(btnElement, 'btn-months');
  
  // Show all month inputs
  MONTHS_CONFIG.forEach(({ key }) => {
    showMonthInput(kraId, key);
  });
  
  // Show rating input
  showRatingInput(kraId);
  
  debugLog(`Started editing months for KRA ${kraId}`, 'MONTH_EDIT');
}

/**
 * Save month values to database
 * @param {string} kraId - The KRA record ID
 * @param {HTMLElement} btnElement - The button element
 */
async function saveMonthValues(kraId, btnElement) {
  try {
    setButtonLoading(`mbtn-${kraId}`, 'Saving…');
    
    // Build update payload
    const updatePayload = {};
    
    // Add all month values
    MONTHS_CONFIG.forEach(({ key }) => {
      const inputElement = getElement(`i-${kraId}-${key}`);
      if (inputElement) {
        updatePayload[key] = inputElement.value || null;
      }
    });
    
    // Add self rating
    const ratingInput = getElement(`i-${kraId}-rating`);
    if (ratingInput) {
      updatePayload.self_rating = ratingInput.value || null;
    }
    
    // Save to database
    await updateKRA(kraId, updatePayload);
    
    // Reset button and exit edit mode
    resetButton(`mbtn-${kraId}`, 'Edit Months');
    removeClass(`mbtn-${kraId}`, 'btn-save');
    addClass(`mbtn-${kraId}`, 'btn-months');
    
    // Hide all inputs and show values
    MONTHS_CONFIG.forEach(({ key }) => {
      commitMonthValue(kraId, key);
    });
    commitRatingValue(kraId);
    
    // Reset edit state
    AppState.isMonthEditActive = false;
    AppState.monthEditKraId = '';
    
    showToast(MESSAGES.KRA.MONTHS_SAVED, 'success');
    debugLog(`Saved month values for KRA ${kraId}`, 'MONTH_EDIT');
    
  } catch (error) {
    resetButton(`mbtn-${kraId}`, 'Edit Months');
    removeClass(`mbtn-${kraId}`, 'btn-save');
    addClass(`mbtn-${kraId}`, 'btn-months');
    
    AppState.isMonthEditActive = false;
    AppState.monthEditKraId = '';
    
    showToast(`Error: ${error.message}`, 'error');
    logError('Failed to save month values', error, 'MONTH_EDIT');
  }
}

/**
 * Show the input field for a month
 * @param {string} kraId - The KRA record ID
 * @param {string} monthKey - The month key (e.g., 'apr_26')
 */
function showMonthInput(kraId, monthKey) {
  const spanElement = getElement(`v-${kraId}-${monthKey}`);
  const inputElement = getElement(`i-${kraId}-${monthKey}`);
  
  if (spanElement) setDisplay(`v-${kraId}-${monthKey}`, 'none');
  if (inputElement) setDisplay(`i-${kraId}-${monthKey}`, 'inline');
}

/**
 * Commit and display the month value
 * @param {string} kraId - The KRA record ID
 * @param {string} monthKey - The month key
 */
function commitMonthValue(kraId, monthKey) {
  const spanElement = getElement(`v-${kraId}-${monthKey}`);
  const inputElement = getElement(`i-${kraId}-${monthKey}`);
  
  if (!spanElement || !inputElement) return;
  
  const value = inputElement.value || '';
  const displayValue = value || '—';
  
  spanElement.textContent = escapeHTML(displayValue);
  spanElement.className = value ? 'month-val' : 'month-empty';
  setDisplay(`v-${kraId}-${monthKey}`, '');
  setDisplay(`i-${kraId}-${monthKey}`, 'none');
}

/**
 * Show the rating input field
 * @param {string} kraId - The KRA record ID
 */
function showRatingInput(kraId) {
  setDisplay(`v-${kraId}-rating`, 'none');
  setDisplay(`i-${kraId}-rating`, 'inline');
}

/**
 * Commit and display the rating value
 * @param {string} kraId - The KRA record ID
 */
function commitRatingValue(kraId) {
  const spanElement = getElement(`v-${kraId}-rating`);
  const inputElement = getElement(`i-${kraId}-rating`);
  
  if (!spanElement || !inputElement) return;
  
  const value = inputElement.value || '';
  
  if (value) {
    spanElement.innerHTML = `<span class="rating-badge">${escapeHTML(value)}</span>`;
  } else {
    spanElement.innerHTML = `<span class="rating-empty">—</span>`;
  }
  
  setDisplay(`v-${kraId}-rating`, '');
  setDisplay(`i-${kraId}-rating`, 'none');
}

// ============================================
// KRA MODAL - ADD/EDIT
// ============================================

/**
 * Open the modal to add a new KRA
 */
async function openKRAAddModal() {
  AppState.editingKraId = '';
  
  setText('modalTitle', 'Add New KRA');
  setInputValue('modalKraId', '');
  const nextSeq = await getNextSequenceNumber(AppState.currentStaffId);
  setInputValue('modalNumber', String(nextSeq));
  setInputValue('modalKra', '');
  setInputValue('modalKpiMeet', '');
  setInputValue('modalKpiExceed', '');
  setInputValue('modalWeightage', '');
  setText('btnSaveKRA', 'Save KRA');
  
  addClass('kraModal', 'open');
  focusElement('modalNumber');
}

/**
 * Get the next sequence number for a staff member's KRA list.
 * Counts existing records so the new one gets the next number.
 * @param {string} staffId
 * @returns {Promise<number>}
 */
async function getNextSequenceNumber(staffId) {
  try {
    const records = await loadKRARecordsForStaff(staffId);
    return (records ? records.length : 0) + 1;
  } catch {
    return 1;
  }
}

/**
 * Re-sequence all KRA records for a staff member after a deletion.
 * Updates number = 1, 2, 3… in created_at order.
 * @param {string} staffId
 */
async function resequenceKRANumbers(staffId) {
  try {
    const records = await loadKRARecordsForStaff(staffId);
    if (!records || records.length === 0) return;

    // Update each record with its new position
    const updates = records.map((record, index) =>
      updateKRA(record.id, { number: String(index + 1) })
    );

    await Promise.all(updates);
    debugLog(`Re-sequenced ${records.length} KRA records for ${staffId}`, 'SEQUENCE');

  } catch (error) {
    logError('Failed to re-sequence KRA numbers', error, 'SEQUENCE');
    // Non-critical — don't throw, table will still refresh
  }
}

/**
 * Open the modal to edit an existing KRA
 * @param {string} kraId - The KRA record ID
 */
async function openKRAEditModal(kraId) {
  try {
    const record = await loadKRARecord(kraId);
    
    if (!record) {
      showToast(MESSAGES.ERRORS.LOAD_RECORD, 'error');
      return;
    }
    
    AppState.editingKraId = kraId;
    
    setText('modalTitle', 'Edit KRA');
    setInputValue('modalKraId', kraId);
    setInputValue('modalNumber', record.number || '');
    setInputValue('modalKra', record.kra || '');
    setInputValue('modalKpiMeet', record.kpi_meet || '');
    setInputValue('modalKpiExceed', record.kpi_exceed || '');
    setInputValue('modalWeightage', record.weightage || '');
    setText('btnSaveKRA', 'Update KRA');
    
    addClass('kraModal', 'open');
    
  } catch (error) {
    showToast(MESSAGES.ERRORS.GENERIC + error.message, 'error');
    logError('Failed to open edit modal', error, 'KRA_MODAL');
  }
}

/**
 * Close the KRA modal
 */
function closeKRAModal() {
  removeClass('kraModal', 'open');
}

/**
 * Save or update a KRA record
 */
async function saveKRA() {
  const kraDescription = getInputValue('modalKra');
  
  // Validation
  if (isEmpty(kraDescription)) {
    showToast(MESSAGES.KRA.DESCRIPTION_REQUIRED, 'error');
    return;
  }
  
  const isEditMode = !!AppState.editingKraId;
  const btnText = isEditMode ? 'Updating…' : 'Saving…';
  setButtonLoading('btnSaveKRA', btnText);
  
  try {
    if (isEditMode) {
      // Update existing KRA
      await updateKRA(AppState.editingKraId, {
        number: getInputValue('modalNumber') || null,
        kra: kraDescription,
        kpi_meet: getInputValue('modalKpiMeet') || null,
        kpi_exceed: getInputValue('modalKpiExceed') || null,
        weightage: getInputValue('modalWeightage') || null
      });
      
      showToast(MESSAGES.KRA.UPDATE_SUCCESS, 'success');
    } else {
      // Create new KRA
      const kraCode = await generateNextKRACode();
      
      await createKRA({
        kra_code: kraCode,
        staff_id: AppState.currentStaffId,
        number: getInputValue('modalNumber') || null,
        kra: kraDescription,
        kpi_meet: getInputValue('modalKpiMeet') || null,
        kpi_exceed: getInputValue('modalKpiExceed') || null,
        weightage: getInputValue('modalWeightage') || null
      });
      
      showToast(MESSAGES.KRA.ADD_SUCCESS, 'success');
    }
    
    // Close modal and refresh data
    resetButton('btnSaveKRA', isEditMode ? 'Update KRA' : 'Save KRA');
    closeKRAModal();
    loadKRAData();
    
  } catch (error) {
    resetButton('btnSaveKRA', isEditMode ? 'Update KRA' : 'Save KRA');
    showToast(MESSAGES.ERRORS.GENERIC + error.message, 'error');
    logError('Failed to save KRA', error, 'KRA_MODAL');
  }
}

/**
 * Confirm and delete a KRA record
 * @param {string} kraId - The KRA record ID
 */
async function confirmKRADeletion(kraId) {
  if (!confirm(MESSAGES.KRA.DELETE_CONFIRM)) return;

  try {
    await deleteKRA(kraId);
    showToast(MESSAGES.KRA.DELETE_SUCCESS, 'success');

    // Re-sequence all remaining records for this staff (1, 2, 3…)
    await resequenceKRANumbers(AppState.currentStaffId);

    loadKRAData();
  } catch (error) {
    showToast(MESSAGES.ERRORS.GENERIC + error.message, 'error');
    logError('Failed to delete KRA', error, 'KRA_DELETE');
  }
}

// ============================================
// EVENT LISTENERS & INITIALIZATION
// ============================================

/**
 * Initialize the application when page loads
 */
window.addEventListener('load', () => {
  debugLog('Application initializing', 'INIT');
  initializeAppState();
  checkAdminAccess();
});

/**
 * Handle keyboard shortcuts
 */
document.addEventListener('keydown', (event) => {
  const activeElementId = document.activeElement?.id;
  
  // Enter key
  if (event.key === 'Enter') {
    if (activeElementId === 'inputStaffId') {
      handleStaffIdSubmit();
    } else if (activeElementId === 'inputIC') {
      handleICVerification();
    }
  }
  
  // Escape key closes modal
  if (event.key === 'Escape') {
    closeKRAModal();
  }
});

/**
 * Handle modal backdrop click
 */
document.addEventListener('click', (event) => {
  const modalBackdrop = getElement('kraModal');
  if (event.target === modalBackdrop) {
    closeKRAModal();
  }
});

/**
 * Log initial debug message
 */
debugLog('KRA System loaded - config.js, utils.js, supabase-service.js, app.js', 'SYSTEM');


// ============================================
// APPROVAL WORKFLOW
// ============================================

const ApprovalState = {
  isManager: false,
  currentKraId: ''
};

async function checkManagerAccess() {
  try {
    const myStaff = await getMyStaff();
    ApprovalState.isManager = myStaff.length > 0;
    if (ApprovalState.isManager) {
      getElement('btnManagerPanel').style.display = 'block';
    }
  } catch (e) {
    ApprovalState.isManager = false;
  }
}

function navigateToManagerPage() {
  if (!ApprovalState.isManager) {
    showToast('No staff assigned to you', 'error');
    return;
  }
  showPage('managerPage');
  loadPendingKRAs();
}

async function loadPendingKRAs() {
  try {
    const pending = await getPendingKRAs();
    const tbody = getElement('pendingTableBody');
    if (pending.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="table-state"><p>No pending reviews</p></div></td></tr>';
      setText('pendingCountPill', '0');
      return;
    }
    tbody.innerHTML = pending.map(p => `
      <tr>
        <td>${escapeHTML(p.staff_name)}</td>
        <td>${escapeHTML(p.kra.kra)}</td>
        <td>${escapeHTML(p.kra.self_rating || '-')}</td>
        <td>${p.submitted_at ? new Date(p.submitted_at).toLocaleDateString() : '-'}</td>
        <td>v${p.version}</td>
        <td><button onclick="openApprovalModal('${p.kra.id}', '${escapeHTML(p.staff_name)}', '${escapeHTML(p.kra.kra)}', '${escapeHTML(p.kra.self_rating)}')">Review</button></td>
      </tr>
    `).join('');
    setText('pendingCountPill', `${pending.length}`);
  } catch (e) {
    logError('Failed to load pending', e, 'MANAGER');
    showToast('Failed to load', 'error');
  }
}

function openApprovalModal(kraId, staffName, kraDesc, selfRating) {
  ApprovalState.currentKraId = kraId;
  setText('approvalStaffName', staffName);
  setText('approvalKraDisplay', kraDesc);
  setText('approvalSelfRating', selfRating || '-');
  setInputValue('inputManagerRating', '');
  setInputValue('inputManagerComments', '');
  addClass('approvalModal', 'open');
}

function closeApprovalModal() {
  removeClass('approvalModal', 'open');
  ApprovalState.currentKraId = '';
}

async function approveKRA() {
  const rating = getInputValue('inputManagerRating');
  const comments = getInputValue('inputManagerComments');
  if (!rating || rating < 1 || rating > 10) {
    showToast('Rating must be 1-10', 'error');
    return;
  }
  try {
    await approveKRA(ApprovalState.currentKraId, rating, comments);
    showToast('KRA Approved!', 'success');
    closeApprovalModal();
    loadPendingKRAs();
  } catch (e) {
    showToast('Failed: ' + e.message, 'error');
  }
}

async function rejectKRA() {
  const rating = getInputValue('inputManagerRating');
  const comments = getInputValue('inputManagerComments');
  if (!comments) {
    showToast('Please add comments for rejection', 'error');
    return;
  }
  try {
    await rejectKRA(ApprovalState.currentKraId, rating, comments);
    showToast('KRA Rejected', 'success');
    closeApprovalModal();
    loadPendingKRAs();
  } catch (e) {
    showToast('Failed: ' + e.message, 'error');
  }
}

async function submitKRAForApproval(kraId) {
  try {
    await submitKRA(kraId);
    showToast('Submitted for approval!', 'success');
    loadKRAData();
  } catch (e) {
    showToast('Failed: ' + e.message, 'error');
  }
}

async function resubmitKRA(kraId) {
  try {
    await submitKRA(kraId);
    showToast('Resubmitted for approval!', 'success');
    loadKRAData();
  } catch (e) {
    showToast('Failed: ' + e.message, 'error');
  }
}
