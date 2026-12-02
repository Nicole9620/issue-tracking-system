// Shared constants and small helpers
export const STATUSES = ['Open', 'In Progress', 'Closed'];
export const PRIORITIES = ['Low', 'Medium', 'High'];
export const ISSUE_TYPES = ['Bug', 'Task', 'Story', 'Improvement'];
export const CUSTOMER_VALUES = ['None', 'Yes', 'No'];

export const initials = (name: string) =>
  name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export const formatSize = (n: number) =>
  n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

export const MAX_BYTES = 3 * 1024 * 1024;

export const navigate = (hash: string) => { location.hash = hash; };
