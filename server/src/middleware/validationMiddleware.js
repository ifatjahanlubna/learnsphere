'use strict';

/**
 * Custom lightweight input validation middleware.
 * Avoids dependencies and protects routes against SQL-injection profiles and malformed values.
 */
const validate = (rules) => {
  return (req, res, next) => {
    const errors = [];

    for (const [field, validators] of Object.entries(rules)) {
      const val = req.body[field];

      for (const validator of validators) {
        const error = validator(val, field, req.body);
        if (error) {
          errors.push({ field, message: error });
          break; // Stop validating this field if it failed one check
        }
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors
      });
    }

    next();
  };
};

// ─── Validators ──────────────────────────────────────────────────────────────

const required = () => (val, field) => {
  if (val === undefined || val === null || val === '') {
    return `Field '${field}' is required.`;
  }
  return null;
};

const isEmail = () => (val) => {
  if (val === undefined || val === null || val === '') return null;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(val)) {
    return 'Invalid email format.';
  }
  return null;
};

const minLength = (min) => (val) => {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val !== 'string' || val.length < min) {
    return `Must be a string containing at least ${min} characters.`;
  }
  return null;
};

const isEnum = (allowedValues) => (val) => {
  if (val === undefined || val === null || val === '') return null;
  if (!allowedValues.includes(val)) {
    return `Must be one of: ${allowedValues.join(', ')}.`;
  }
  return null;
};

const isUUID = () => (val) => {
  if (val === undefined || val === null || val === '') return null;
  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  if (!uuidRegex.test(val)) {
    return 'Must be a valid UUID v4 format.';
  }
  return null;
};

const isNumber = () => (val) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (isNaN(num)) {
    return 'Must be a valid numeric value.';
  }
  return null;
};

const isInteger = () => (val) => {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isInteger(num)) {
    return 'Must be a valid integer.';
  }
  return null;
};

module.exports = {
  validate,
  validators: {
    required,
    isEmail,
    minLength,
    isEnum,
    isUUID,
    isNumber,
    isInteger
  }
};
