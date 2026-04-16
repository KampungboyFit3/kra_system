/**
 * admin.js
 *
 * Admin panel functionality for the KRA System.
 * Uses Flask API with JWT authentication.
 */

const AdminState = {
  isAdmin: false,
  importData: [],
  csvColumns: [],
  currentStep: 1,
  requiredFields: ['staff_id', 'full_name', 'ic_number', 'department', 'position', 'email']
};

async function hashIC(ic) {
  const buf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(ic.trim())
  );
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function checkAdminAccess() {
  const staffId = localStorage.getItem(STORAGE_KEYS.STAFF_ID);
  verifyToken().then(data => {
    if (data && data.is_admin) {
      AdminState.isAdmin = true;
      getElement('btnAdminPanel').style.display = 'block';
    }
  }).catch(() => {
    AdminState.isAdmin = false;
  });
}

function navigateToAdminPanel() {
  if (!AdminState.isAdmin) {
    showToast('Access denied. Admin privileges required.', 'error');
    return;
  }
  showPage('adminPage');
  loadStaffList();
}

function navigateToMainPage() {
  showPage('mainPage');
}

async function loadStaffList() {
  try {
    debugLog('Loading staff list', 'ADMIN');
    const staffList = await loadStaffList(adminStaffId);
    displayStaffTable(staffList);
    setText('adminCountPill', `${staffList.length} staff`);
  } catch (error) {
    logError('Failed to load staff list', error, 'ADMIN');
    showToast('Failed to load staff list', 'error');
  }
}

function displayStaffTable(staffList) {
  const tableBody = getElement('staffTableBody');

  if (!staffList || staffList.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="table-state">
            <div class="table-state-icon">📂</div>
            <p>No staff records found. Import staff data to begin.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tableBody.innerHTML = staffList.map(staff => `
    <tr>
      <td><strong>${escapeHTML(staff.staff_id)}</strong></td>
      <td>${escapeHTML(staff.full_name)}</td>
      <td>${escapeHTML(staff.department || '—')}</td>
      <td>${escapeHTML(staff.position   || '—')}</td>
      <td>${escapeHTML(staff.email      || '—')}</td>
      <td>
        <span class="status-badge ${staff.is_active ? 'status-active' : 'status-inactive'}">
          ${staff.is_active ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td>
        <div class="btn-group">
          <button class="btn-sm ${staff.is_active ? 'btn-del' : 'btn-save'}"
                  onclick="toggleStaffActive('${escapeHTML(staff.staff_id)}', ${staff.is_active})">
            ${staff.is_active ? '🔒 Deactivate' : '✅ Activate'}
          </button>
          <button class="btn-sm btn-del"
                  onclick="deleteStaffRecord('${escapeHTML(staff.staff_id)}')">
            🗑️ Delete
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

async function toggleStaffActive(staffId, currentStatus) {
  const adminStaffId = localStorage.getItem(STORAGE_KEYS.STAFF_ID);
  const action = currentStatus ? 'deactivate' : 'activate';
  if (!confirm(`Are you sure you want to ${action} staff: ${staffId}?`)) return;

  try {
    await toggleStaffActive(adminStaffId, staffId, currentStatus);
    showToast(`Staff ${staffId} ${action}d successfully`, 'success');
    await loadStaffList();
  } catch (error) {
    logError(`Failed to ${action} staff ${staffId}`, error, 'ADMIN');
    showToast(`Failed to ${action} staff record`, 'error');
  }
}

async function deleteStaffRecord(staffId) {
  const adminStaffId = localStorage.getItem(STORAGE_KEYS.STAFF_ID);
  if (!confirm(`Permanently delete staff record: ${staffId}?\nThis cannot be undone.`)) return;

  try {
    debugLog(`Deleting staff record: ${staffId}`, 'ADMIN');
    await deleteStaffRecord(adminStaffId, staffId);
    showToast(`Staff record ${staffId} deleted`, 'success');
    await loadStaffList();
  } catch (error) {
    logError(`Failed to delete staff record ${staffId}`, error, 'ADMIN');
    showToast('Failed to delete staff record', 'error');
  }
}

function openStaffImportModal() {
  addClass('staffImportModal', 'open');
  resetImportState();
}

function closeStaffImportModal() {
  removeClass('staffImportModal', 'open');
  resetImportState();
}

function resetImportState() {
  AdminState.importData = [];
  AdminState.csvColumns = [];
  AdminState.currentStep = 1;

  setInputValue('csvFileInput', '');
  setText('selectedFileName', 'No file selected');
  getElement('previewContainer').style.display = 'none';
  getElement('previewEmpty').style.display = 'block';
  getElement('importAlert').innerHTML = '';

  getElement('importStep1').style.display = 'block';
  getElement('importStep2').style.display = 'none';
  getElement('btnImportNext').style.display = 'block';
  getElement('btnImportConfirm').style.display = 'none';
}

function handleCSVFileSelect() {
  const fileInput = getElement('csvFileInput');
  const file = fileInput.files[0];
  if (!file) return;

  if (!file.name.endsWith('.csv')) {
    showAlert('importAlert', 'Please select a CSV file (.csv)', 'error');
    return;
  }

  setText('selectedFileName', file.name);

  const reader = new FileReader();
  reader.onload = (e) => parseCSVFile(e.target.result);
  reader.onerror = () => showAlert('importAlert', 'Failed to read file', 'error');
  reader.readAsText(file);
}

function parseCSVFile(csvContent) {
  try {
    const lines = csvContent.trim().split('\n');

    if (lines.length < 2) {
      showAlert('importAlert', 'CSV file must have at least a header row and one data row', 'error');
      return;
    }

    AdminState.csvColumns = lines[0].split(',').map(col => col.trim().toLowerCase());

    const missingFields = AdminState.requiredFields.filter(
      f => !AdminState.csvColumns.includes(f)
    );
    if (missingFields.length > 0) {
      showAlert('importAlert', `Missing required columns: ${missingFields.join(', ')}`, 'error');
      return;
    }

    AdminState.importData = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = parseCSVLine(line);
      if (values.length !== AdminState.csvColumns.length) {
        showAlert('importAlert',
          `Row ${i + 1}: expected ${AdminState.csvColumns.length} columns, got ${values.length}`,
          'error');
        return;
      }

      const record = {};
      AdminState.csvColumns.forEach((col, idx) => {
        record[col] = values[idx].trim();
      });
      AdminState.importData.push(record);
    }

    if (AdminState.importData.length === 0) {
      showAlert('importAlert', 'No data rows found in CSV file', 'error');
      return;
    }

    const invalidRows = [];
    AdminState.importData.forEach((record, i) => {
      for (const field of AdminState.requiredFields) {
        if (!record[field] || record[field].trim() === '') {
          invalidRows.push(i + 2);
          break;
        }
      }
    });

    if (invalidRows.length > 0) {
      showAlert('importAlert',
        `Empty required fields in rows: ${invalidRows.slice(0, 5).join(', ')}${invalidRows.length > 5 ? '…' : ''}`,
        'error');
      return;
    }

    displayCSVPreview();
    showAlert('importAlert',
      `${AdminState.importData.length} staff records ready to import`, 'success');

  } catch (error) {
    logError('CSV parsing error', error, 'ADMIN');
    showAlert('importAlert', 'Error parsing CSV file. Please check the format.', 'error');
  }
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        current += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

function displayCSVPreview() {
  getElement('previewHead').innerHTML = `
    <tr>${AdminState.csvColumns.map(col => `<th>${escapeHTML(col)}</th>`).join('')}</tr>`;

  getElement('previewBody').innerHTML = AdminState.importData.slice(0, 10).map(row => `
    <tr>${AdminState.csvColumns.map(col => `<td>${escapeHTML(row[col] || '')}</td>`).join('')}</tr>
  `).join('');

  getElement('previewContainer').style.display = 'block';
  getElement('previewEmpty').style.display = 'none';
}

function proceedImportStep() {
  if (AdminState.currentStep !== 1) return;

  if (AdminState.importData.length === 0) {
    showAlert('importAlert', 'Please select and validate a CSV file first', 'error');
    return;
  }

  AdminState.currentStep = 2;
  getElement('importStep1').style.display = 'none';
  getElement('importStep2').style.display = 'block';
  getElement('btnImportNext').style.display = 'none';
  getElement('btnImportConfirm').style.display = 'block';

  displayConfirmTable();
}

function displayConfirmTable() {
  const displayFields = ['staff_id', 'full_name', 'ic_hash (hashed)', 'department', 'position', 'email'];

  getElement('confirmHead').innerHTML = `
    <tr>${displayFields.map(f => `<th>${f}</th>`).join('')}</tr>`;

  getElement('confirmBody').innerHTML = AdminState.importData.map(row => `
    <tr>
      <td>${escapeHTML(row.staff_id)}</td>
      <td>${escapeHTML(row.full_name)}</td>
      <td><span style="font-size:10px;color:var(--text4)">will be hashed…</span></td>
      <td>${escapeHTML(row.department)}</td>
      <td>${escapeHTML(row.position)}</td>
      <td>${escapeHTML(row.email)}</td>
    </tr>
  `).join('');

  getElement('importSummary').innerHTML = `
    <strong>Ready to import ${AdminState.importData.length} staff records</strong>
    <p>IC numbers will be SHA-256 hashed before storing. Raw IC numbers are never saved.</p>`;
}

async function confirmStaffImport() {
  const adminStaffId = localStorage.getItem(STORAGE_KEYS.STAFF_ID);
  if (AdminState.importData.length === 0) {
    showToast('No data to import', 'error');
    return;
  }

  const btnConfirm = getElement('btnImportConfirm');
  const originalText = btnConfirm.textContent;
  btnConfirm.disabled = true;
  btnConfirm.textContent = 'Importing…';

  try {
    const csvLines = [AdminState.csvColumns.join(',')];
    for (const row of AdminState.importData) {
      csvLines.push(AdminState.csvColumns.map(col => row[col]).join(','));
    }
    const csvContent = csvLines.join('\n');

    const result = await importStaffData(adminStaffId, csvContent);
    showToast(`Imported ${result.success} staff records`, 'success');

    setTimeout(() => {
      closeStaffImportModal();
      loadStaffList();
    }, 1000);

  } catch (error) {
    logError('Import failed', error, 'ADMIN');
    showToast('Import failed. Please try again.', 'error');
  } finally {
    btnConfirm.disabled = false;
    btnConfirm.textContent = originalText;
  }
}

document.getElementById('csvFileInput')?.addEventListener('change', handleCSVFileSelect);