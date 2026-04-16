/**
 * config.js
 * 
 * Centralized configuration for the KRA System.
 * This file contains all constants, API endpoints, and settings.
 */

// ============================================
// SUPABASE CONFIGURATION
// ============================================
const SUPABASE_CONFIG = {
  url: 'https://boykttoozbflvlgfmqwu.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJveWt0dG9vemJmbHZsZ2ZtcXd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0NjYxODUsImV4cCI6MjA5MDA0MjE4NX0.RdBjjXaQ0lWCs5oib7NCi5OWT0ksXnQCOtbSD7mnJjs'
};

// HTTP Headers for Supabase API calls
const SUPABASE_HEADERS = {
  'Content-Type': 'application/json',
  'apikey': SUPABASE_CONFIG.anonKey,
  'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
  'Prefer': 'return=representation'
};

// ============================================
// DATABASE TABLES & OPERATIONS
// ============================================
const DATABASE = {
  TABLES: {
    STAFF: 'staff',
    KRA_RECORDS: 'kra_records'
  }
};

// ============================================
// MONTHS CONFIGURATION
// ============================================
// Maps database column names to display labels
const MONTHS_CONFIG = [
  { key: 'apr_26', label: 'Apr 26' },
  { key: 'may_26', label: 'May 26' },
  { key: 'jun_26', label: 'Jun 26' },
  { key: 'jul_26', label: 'Jul 26' },
  { key: 'aug_26', label: 'Aug 26' },
  { key: 'sep_26', label: 'Sep 26' },
  { key: 'oct_26', label: 'Oct 26' },
  { key: 'nov_26', label: 'Nov 26' },
  { key: 'dec_26', label: 'Dec 26' },
  { key: 'jan_27', label: 'Jan 27' },
  { key: 'feb_27', label: 'Feb 27' },
  { key: 'mar_27', label: 'Mar 27' }
];

// ============================================
// LOCAL STORAGE KEYS
// ============================================
const STORAGE_KEYS = {
  STAFF_ID: 'kra_staff_id',
  STAFF_NAME: 'kra_staff_name'
};

// ============================================
// UI CONFIGURATION
// ============================================
const UI_CONFIG = {
  TOAST_DURATION: 3500,
  MODAL_ANIMATION_DURATION: 220,
  ANIMATION_EASE: '.18s ease',
  TOPBAR_HEIGHT: '58px'
};

// ============================================
// MESSAGES
// ============================================
const MESSAGES = {
  LOGIN: {
    STAFF_ID_REQUIRED: 'Please enter your Staff ID',
    STAFF_ID_NOT_FOUND: 'Staff ID not found. Please check and try again.',
    ACCOUNT_INACTIVE: 'This account is inactive. Please contact HR.',
    IC_REQUIRED: 'Please enter your IC number',
    IC_MISMATCH: 'IC number does not match. Please try again.',
    LOGIN_SUCCESS: '✓ Login successful!',
    CONNECTION_ERROR: 'Connection error: '
  },
  KRA: {
    DESCRIPTION_REQUIRED: 'KRA description is required',
    ADD_SUCCESS: 'KRA added successfully!',
    UPDATE_SUCCESS: 'KRA updated successfully!',
    DELETE_SUCCESS: 'KRA deleted.',
    DELETE_CONFIRM: 'Delete this KRA? This cannot be undone.',
    MONTHS_SAVED: 'Saved successfully!'
  },
  ERRORS: {
    LOAD_RECORD: 'Could not load record',
    GENERIC: 'Error: '
  },
  TABLE_STATES: {
    LOADING: '⏳ Loading your KRA records…',
    EMPTY: '📋 No KRA records yet. Click "+ Add New KRA" to get started.',
    ERROR: '⚠️ Error loading data: '
  }
};

// ============================================
// EXPORT FOR MODULE USE
// ============================================
// These are available globally if loaded before other scripts
