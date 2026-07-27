/**
 * Urgency Scorer - Rule-based urgency from message content
 */

const CRITICAL_KEYWORDS = [
  'down', 'outage', 'connection lost', 'data loss', 'crash', 'emergency',
  'urgent', 'immediately', 'asap', 'production', 'critical', 'offline',
  'unavailable', 'security breach', 'locked out', 'cannot access',
  "can't access", 'can\'t access', 'payment failed', 'server down',
  'database', 'not working', 'broken', 'failed',
]

const HIGH_KEYWORDS = [
  'error', 'bug', 'timeout', 'slow', 'loading forever', 'issue', 'problem',
  'help needed', 'need help', 'stopped working',
]

const LOW_SIGNALS = [
  'thank', 'thanks', 'appreciate', 'feedback', 'love', 'great', 'wonderful',
  'excellent', 'happy', 'just wanted', 'keep up', 'business hours',
  'would be nice', 'would be great', 'suggestion', 'feature request',
  'dark mode', 'export to',
]

function countMatches(text, keywords) {
  return keywords.filter((keyword) => text.includes(keyword)).length
}

export function calculateUrgency(message) {
  const lower = message.toLowerCase().trim()

  if (!lower) return 'Low'

  let score = 50

  const criticalMatches = countMatches(lower, CRITICAL_KEYWORDS)
  const highMatches = countMatches(lower, HIGH_KEYWORDS)
  const lowMatches = countMatches(lower, LOW_SIGNALS)

  score += criticalMatches * 25
  score += highMatches * 12
  score -= lowMatches * 18

  const isGratitudeOnly =
    (lower.includes('thank') || lower.includes('thanks') || lower.includes('appreciate')) &&
    criticalMatches === 0 &&
    highMatches === 0

  if (isGratitudeOnly) {
    score -= 30
  }

  const hasCriticalIntent =
    /\b(now|today|right away|asap)\b/.test(lower) &&
    (criticalMatches > 0 || highMatches > 0)

  if (hasCriticalIntent) {
    score += 15
  }

  if (score >= 70) return 'High'
  if (score <= 35) return 'Low'
  return 'Medium'
}
