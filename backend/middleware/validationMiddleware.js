// Validation Middleware functions for post-production API requests

const validateProjectCreate = (req, res, next) => {
  const { projectName, clientName } = req.body;

  if (!projectName || typeof projectName !== 'string' || projectName.trim() === '') {
    return res.status(400).json({ error: 'projectName is required and must be a valid string.' });
  }

  if (!clientName || typeof clientName !== 'string' || clientName.trim() === '') {
    return res.status(400).json({ error: 'clientName is required and must be a valid string.' });
  }

  next();
};

const validateProjectUpdate = (req, res, next) => {
  const { projectName, clientName, colourGrading, audioMix, subtitle, formatConversion, clientSignoff } = req.body;

  if (!projectName || typeof projectName !== 'string' || projectName.trim() === '') {
    return res.status(400).json({ error: 'projectName is required and must be a valid string.' });
  }

  if (!clientName || typeof clientName !== 'string' || clientName.trim() === '') {
    return res.status(400).json({ error: 'clientName is required and must be a valid string.' });
  }

  // Verify binary checklist values (0 or 1, or boolean convertibles)
  const checklistFields = { colourGrading, audioMix, subtitle, formatConversion, clientSignoff };
  for (const [key, value] of Object.entries(checklistFields)) {
    if (value !== undefined && value !== 0 && value !== 1 && typeof value !== 'boolean') {
      return res.status(400).json({ error: `${key} must be a boolean or integer (0 or 1).` });
    }
  }

  next();
};

const validateProjectPatch = (req, res, next) => {
  const { field, value } = req.body;
  const allowedFields = ['colourGrading', 'audioMix', 'subtitle', 'formatConversion', 'clientSignoff'];

  if (!field || !allowedFields.includes(field)) {
    return res.status(400).json({ error: `field must be one of: ${allowedFields.join(', ')}` });
  }

  if (value === undefined || (value !== 0 && value !== 1 && typeof value !== 'boolean')) {
    return res.status(400).json({ error: 'value must be a boolean or integer (0 or 1).' });
  }

  next();
};

const validateCustomer = (req, res, next) => {
  const { clientName, email } = req.body;

  if (!clientName || typeof clientName !== 'string' || clientName.trim() === '') {
    return res.status(400).json({ error: 'clientName is required and must be a valid string.' });
  }

  if (email && (typeof email !== 'string' || !email.includes('@'))) {
    return res.status(400).json({ error: 'email must be a valid email address.' });
  }

  next();
};

module.exports = {
  validateProjectCreate,
  validateProjectUpdate,
  validateProjectPatch,
  validateCustomer
};
