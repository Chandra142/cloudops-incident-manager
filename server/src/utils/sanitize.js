import mongoose from 'mongoose';

const INCIDENT_CODE_REGEX = /^INC-\d+$/i;

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isValidObjectId(value) {
  return (
    typeof value === 'string' &&
    mongoose.Types.ObjectId.isValid(value) &&
    new mongoose.Types.ObjectId(value).toString() === value
  );
}

export function isValidIncidentIdentifier(value) {
  return (
    isValidObjectId(value) || (typeof value === 'string' && INCIDENT_CODE_REGEX.test(value.trim()))
  );
}

export function isIncidentCode(value) {
  return typeof value === 'string' && INCIDENT_CODE_REGEX.test(value.trim());
}

/**
 * Removes keys beginning with "$" or containing "." recursively from plain objects
 * to block MongoDB operator injection. Compatible with Express 5 read-only getters.
 */
export function sanitizeMongoObject(input) {
  if (Array.isArray(input)) {
    return input.map(sanitizeMongoObject);
  }
  if (input && typeof input === 'object' && input.constructor === Object) {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeMongoObject(value);
    }
    return clean;
  }
  return input;
}

/**
 * Checks if any nested key looks like a MongoDB operator (used for query strings).
 */
export function hasMongoOperator(input) {
  if (Array.isArray(input)) {
    return input.some(hasMongoOperator);
  }
  if (input && typeof input === 'object') {
    return Object.entries(input).some(
      ([key, value]) =>
        key.startsWith('$') || key.includes('.') || /\[.*\$/.test(key) || hasMongoOperator(value)
    );
  }
  return false;
}
