/**
 * Validates customer messages before triage analysis.
 */

const MIN_LENGTH = 10
const MIN_WORDS = 2

export function validateMessage(message) {
  const trimmed = message.trim()

  if (!trimmed) {
    return {
      valid: false,
      error: 'Please paste a customer message before analyzing.',
    }
  }

  if (trimmed.length < MIN_LENGTH) {
    return {
      valid: false,
      error: `Message is too short. Include at least ${MIN_LENGTH} characters so triage has enough context.`,
    }
  }

  const wordCount = trimmed.split(/\s+/).filter(Boolean).length
  if (wordCount < MIN_WORDS) {
    return {
      valid: false,
      error: `Message is too short. Include at least ${MIN_WORDS} words describing the customer issue.`,
    }
  }

  return { valid: true, error: null }
}
