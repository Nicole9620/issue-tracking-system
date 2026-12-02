// Central place for constants and environment-driven settings
module.exports = {
  SECRET: process.env.JWT_SECRET || 'dev-secret-change-me',
  STATUSES: ['Open', 'In Progress', 'Closed'],
  PRIORITIES: ['Low', 'Medium', 'High'],
  ISSUE_TYPES: ['Bug', 'Task', 'Story', 'Improvement'],
  CUSTOMER_VALUES: ['None', 'Yes', 'No'],
  MAX_ATTACHMENT_BYTES: 3 * 1024 * 1024,
};
