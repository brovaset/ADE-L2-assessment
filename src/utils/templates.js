/**
 * Recommendation Templates - Maps categories to recommended actions
 */

const actionTemplates = {
  'Billing Issue':
    'Review billing portal for failed payments, overdue invoices, or subscription status.',
  'Technical Problem':
    'Escalate to engineering with error details, timestamps, and steps to reproduce.',
  'Billing + Technical':
    'Verify payment and subscription status first; if billing is valid, escalate access issues to engineering.',
  'General Inquiry':
    'Respond with the relevant FAQ or documentation link.',
  'Feature Request':
    'Log the request and route to the product team for roadmap review.',
  Unknown: 'Review manually and assign to the appropriate team.',
}

/**
 * Get recommended action for a given category
 *
 * @param {string} category - The message category
 * @param {string} [urgency] - Optional urgency level
 * @param {string} [message] - Optional original message
 * @returns {string} - Recommended next step
 */
export function getRecommendedAction(category, urgency, message = '') {
  if (category === 'Technical Problem' && urgency === 'High') {
    return 'Page on-call engineering immediately; capture incident scope, customer impact, and recent changes.'
  }

  if (category === 'Billing + Technical' && urgency === 'High') {
    return 'Confirm billing status urgently; if payment is valid, page on-call engineering for access restoration.'
  }

  const lower = message.toLowerCase()
  if (category === 'Technical Problem' && (lower.includes('down') || lower.includes('outage'))) {
    return 'Treat as an active incident: page on-call engineering and open a status update for affected customers.'
  }

  return actionTemplates[category] || 'No recommendation available.'
}

/**
 * Get all available categories
 *
 * @returns {string[]} - List of categories
 */
export function getAvailableCategories() {
  return Object.keys(actionTemplates)
}

/**
 * Determines if message should be escalated
 *
 * @param {string} category - The message category
 * @param {string} urgency - The urgency level
 * @param {string} message - The original message
 * @returns {boolean} - Whether to escalate
 */
export function shouldEscalate(category, urgency, message) {
  if (urgency === 'High') return true
  if (category === 'Billing + Technical') return true
  return message.length > 100
}
