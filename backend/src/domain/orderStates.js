const STATUSES = ['Pending', 'In Progress', 'Completed'];

const NEXT_STATUS = {
  Pending: 'In Progress',
  'In Progress': 'Completed',
  Completed: null,
};

module.exports = { STATUSES, NEXT_STATUS };
