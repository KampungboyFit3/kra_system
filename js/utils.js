/**
 * utils.js
 * 
 * Utility functions for common operations:
 * - DOM manipulation
 * - String escaping  
 * - UI state management
 * - Cryptography
 * - String formatting
 */

// ============================================
// DOM HELPERS
// ============================================

/**
 * Safely get an element by ID
 * @param {string} elementId - The element ID
 * @returns {HTMLElement|null} - The element or null
 */
function getElement(elementId) {
  return document.getElementById(elementId);
}

/**
 * Set text content of an element safely
 * @param {string} elementId - The element ID
 * @param {string} text - Text to set
 */
function setText(elementId, text) {
  const element = getElement(elementId);
  if (element) {
    element.textContent = text;
  }
}

/**
 * Set HTML content of an element safely
 * @param {string} elementId - The element ID
 * @param {string} html - HTML to set
 */
function setHTML(elementId, html) {
  const element = getElement(elementId);
  if (element) {
    element.innerHTML = html;
  }
}

/**
 * Get the value of an input element
 * @param {string} elementId - The element ID
 * @returns {string} - The element's value, trimmed
 */
function getInputValue(elementId) {
  const element = getElement(elementId);
  return element ? element.value.trim() : '';
}

/**
 * Set the value of an input element
 * @param {string} elementId - The element ID
 * @param {string} value - Value to set
 */
function setInputValue(elementId, value) {
  const element = getElement(elementId);
  if (element) {
    element.value = value;
  }
}

/**
 * Toggle a CSS class on an element
 * @param {string} elementId - The element ID
 * @param {string} className - The class name
 * @param {boolean} force - Optional: force add (true) or remove (false)
 */
function toggleClass(elementId, className, force) {
  const element = getElement(elementId);
  if (element) {
    element.classList.toggle(className, force);
  }
}

/**
 * Add a CSS class to an element
 * @param {string} elementId - The element ID
 * @param {string} className - The class name
 */
function addClass(elementId, className) {
  toggleClass(elementId, className, true);
}

/**
 * Remove a CSS class from an element
 * @param {string} elementId - The element ID
 * @param {string} className - The class name
 */
function removeClass(elementId, className) {
  toggleClass(elementId, className, false);
}

/**
 * Set inline display style on an element
 * @param {string} elementId - The element ID
 * @param {string} display - The display value (e.g., 'block', 'none', 'inline')
 */
function setDisplay(elementId, display) {
  const element = getElement(elementId);
  if (element) {
    element.style.display = display;
  }
}

/**
 * Show an element (set display to block/inline)
 * @param {string} elementId - The element ID
 * @param {string} displayType - Optional, defaults to 'block'
 */
function show(elementId, displayType = 'block') {
  setDisplay(elementId, displayType);
}

/**
 * Hide an element (set display to none)
 * @param {string} elementId - The element ID
 */
function hide(elementId) {
  setDisplay(elementId, 'none');
}

/**
 * Set focus on an element
 * @param {string} elementId - The element ID
 */
function focusElement(elementId) {
  const element = getElement(elementId);
  if (element) {
    element.focus();
  }
}

// ============================================
// STRING UTILITIES
// ============================================

/**
 * Escape HTML special characters to prevent XSS
 * @param {string|any} input - The input to escape
 * @returns {string} - The escaped string
 */
function escapeHTML(input) {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Decode URL component safely
 * @param {string} value - The value to encode
 * @returns {string} - URL-encoded string
 */
function encodeParam(value) {
  return encodeURIComponent(value);
}

/**
 * Capitalize first letter of string
 * @param {string} str - Input string
 * @returns {string} - Capitalized string
 */
function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase();
}

// ============================================
// UI STATE MANAGEMENT
// ============================================

/**
 * Show an alert message with type styling
 * @param {string} alertElementId - The alert element ID
 * @param {string} message - The message text
 * @param {string} type - Alert type: 'error', 'success', 'loading'
 */
function showAlert(alertElementId, message, type = '') {
  const element = getElement(alertElementId);
  if (element) {
    element.textContent = message;
    element.className = `alert show ${type}`;
  }
}

/**
 * Clear an alert message
 * @param {string} alertElementId - The alert element ID
 */
function clearAlert(alertElementId) {
  const element = getElement(alertElementId);
  if (element) {
    element.className = 'alert';
  }
}

/**
 * Set a button to loading state
 * @param {string} buttonElementId - The button element ID
 * @param {string} loadingText - Text to show while loading
 */
function setButtonLoading(buttonElementId, loadingText) {
  const button = getElement(buttonElementId);
  if (button) {
    button.innerHTML = `<span class="spin"></span>${loadingText}`;
    button.disabled = true;
  }
}

/**
 * Reset a button to normal state
 * @param {string} buttonElementId - The button element ID
 * @param {string} originalText - Original button text
 */
function resetButton(buttonElementId, originalText) {
  const button = getElement(buttonElementId);
  if (button) {
    button.textContent = originalText;
    button.disabled = false;
  }
}

/**
 * Show/hide a page (for page navigation system)
 * @param {string} pageId - The page element ID to show
 */
function showPage(pageId) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  // Show target page
  addClass(pageId, 'active');
}

/**
 * Show a toast notification
 * @param {string} message - The message text
 * @param {string} type - Toast type: 'success', 'error', or empty for default
 */
function showToast(message, type = '') {
  const toastElement = getElement('toast');
  if (!toastElement) return;

  toastElement.textContent = message;
  
  if (type) {
    toastElement.className = `show toast-${type}`;
  } else {
    toastElement.className = 'show';
  }

  // Clear any existing timeout
  if (window.toastTimeout) {
    clearTimeout(window.toastTimeout);
  }

  // Auto-hide after configured duration
  window.toastTimeout = setTimeout(() => {
    toastElement.className = '';
  }, UI_CONFIG.TOAST_DURATION);
}

// ============================================
// CRYPTOGRAPHIC FUNCTIONS
// ============================================

/**
 * Hash a string using SHA-256 (WebCrypto API)
 * @param {string} input - The input string to hash
 * @returns {Promise<string>} - The hex-encoded SHA-256 hash
 */
async function hashStringSHA256(input) {
  try {
    const encodedInput = new TextEncoder().encode(input.trim());
    const hashBuffer = await crypto.subtle.digest('SHA-256', encodedInput);
    
    // Convert to hex string
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hexString = hashArray
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');
    
    return hexString;
  } catch (error) {
    console.error('Error hashing string:', error);
    throw error;
  }
}

// ============================================
// VALIDATION
// ============================================

/**
 * Email validation regex
 * @param {string} email - Email to validate
 * @returns {boolean} - True if valid email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Check if a value is empty or whitespace-only
 * @param {string|any} value - The value to check
 * @returns {boolean} - True if empty
 */
function isEmpty(value) {
  return !value || (typeof value === 'string' && value.trim() === '');
}

// ============================================
// ARRAY & OBJECT UTILITIES
// ============================================

/**
 * Check if array is empty
 * @param {array} arr - Array to check
 * @returns {boolean} - True if empty or not an array
 */
function isEmptyArray(arr) {
  return !Array.isArray(arr) || arr.length === 0;
}

/**
 * Get the first item from an array safely
 * @param {array} arr - Array to get from
 * @returns {any|null} - First item or null
 */
function getFirst(arr) {
  return isEmptyArray(arr) ? null : arr[0];
}

/**
 * Build a query string from an object
 * @param {object} params - Object with key-value pairs
 * @returns {string} - Query string (already URL-encoded)
 */
function buildQueryString(params) {
  return Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
}

// ============================================
// FORMATTING
// ============================================

/**
 * Pad a number with zeros
 * @param {number} num - Number to pad
 * @param {number} length - Desired string length
 * @returns {string} - Zero-padded string
 */
function padNumber(num, length = 4) {
  return String(num).padStart(length, '0');
}

/**
 * Get initials from a name
 * @param {string} name - Full name
 * @returns {string} - First character, uppercase
 */
function getInitial(name) {
  return capitalize(name);
}

// ============================================
// DEBUGGING & LOGGING
// ============================================

/**
 * Log with timestamp and context
 * @param {string} message - Message to log
 * @param {string} context - Optional context/category
 * @param {any} data - Optional additional data
 */
function debugLog(message, context = 'APP', data = null) {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`[${timestamp}] [${context}] ${message}`, data || '');
}

/**
 * Log an error with context
 * @param {string} message - Error message
 * @param {Error|string} error - Error object or message
 * @param {string} context - Optional context
 */
function logError(message, error, context = 'ERROR') {
  const timestamp = new Date().toLocaleTimeString();
  console.error(`[${timestamp}] [${context}] ${message}`, error);
}
