import Groq from 'groq-sdk';

/**
 * LLM Helper for categorizing customer support messages
 * Using Groq API for AI-powered categorization
 */

const GROQ_MODEL = 'llama-3.3-70b-versatile';

const BILLING_KEYWORDS = [
  'bill', 'billing', 'payment', 'charge', 'invoice', 'credit card',
  'subscription', 'refund', 'upgrade', 'plan', 'pricing',
]

const TECHNICAL_KEYWORDS = [
  'bug', 'error', 'broken', 'not working', 'crash', 'down', 'outage',
  'server', 'database', 'connection', 'loading', 'slow', 'timeout',
  'dashboard', 'access', 'offline', 'unavailable', 'failed',
]

const FEATURE_KEYWORDS = [
  'feature', 'improve', 'would like to see', 'suggestion', 'wish',
  'enhancement', 'would be great', 'export to', 'dark mode',
]

const INQUIRY_KEYWORDS = [
  'how', 'what', 'when', 'where', 'can i', 'is there', 'business hours',
]

let groqClient = null;

export function isGroqConfigured() {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  return Boolean(apiKey && apiKey !== 'your_groq_api_key_here');
}

function getGroqClient() {
  if (!isGroqConfigured()) {
    return null;
  }

  const apiKey = import.meta.env.VITE_GROQ_API_KEY;

  if (!groqClient) {
    groqClient = new Groq({
      apiKey,
      dangerouslyAllowBrowser: true // Required for browser-based calls (not recommended for production!)
    });
  }

  return groqClient;
}

function countKeywordMatches(text, keywords) {
  return keywords.filter((keyword) => text.includes(keyword)).length
}

function scoreCategories(lowerMessage) {
  const scores = {
    'Billing Issue': countKeywordMatches(lowerMessage, BILLING_KEYWORDS),
    'Technical Problem': countKeywordMatches(lowerMessage, TECHNICAL_KEYWORDS),
    'Feature Request': countKeywordMatches(lowerMessage, FEATURE_KEYWORDS),
    'General Inquiry': countKeywordMatches(lowerMessage, INQUIRY_KEYWORDS),
  }

  if (
    (lowerMessage.includes('add') || lowerMessage.includes('could you')) &&
    (lowerMessage.includes('please') || lowerMessage.includes('could'))
  ) {
    scores['Feature Request'] += 1
  }

  if (
    lowerMessage.includes('issue') ||
    (lowerMessage.includes('problem') && !lowerMessage.includes('no problem'))
  ) {
    scores['Technical Problem'] += 1
  }

  if (lowerMessage.includes('?')) {
    scores['General Inquiry'] += 1
  }

  if (
    (lowerMessage.includes('thank') || lowerMessage.includes('thanks') || lowerMessage.includes('appreciate')) &&
    !lowerMessage.includes('but') &&
    !lowerMessage.includes('however')
  ) {
    scores['General Inquiry'] += 2
  }

  return scores
}

function resolveCategory(scores) {
  const ranked = Object.entries(scores)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])

  if (ranked.length === 0) {
    return { category: 'General Inquiry', secondaryCategories: [] }
  }

  const [primaryCategory, primaryScore] = ranked[0]
  const [secondaryCategory, secondaryScore] = ranked[1] || [null, 0]

  const billingScore = scores['Billing Issue']
  const technicalScore = scores['Technical Problem']
  const isBillingTechnicalHybrid =
    billingScore > 0 &&
    technicalScore > 0 &&
    Math.min(billingScore, technicalScore) >= Math.max(billingScore, technicalScore) * 0.5

  if (isBillingTechnicalHybrid) {
    return {
      category: 'Billing + Technical',
      secondaryCategories: ['Billing Issue', 'Technical Problem'],
    }
  }

  const isGeneralHybrid =
    secondaryScore > 0 &&
    secondaryCategory !== 'General Inquiry' &&
    secondaryScore >= primaryScore * 0.75

  return {
    category: primaryCategory,
    secondaryCategories: isGeneralHybrid ? [secondaryCategory] : [],
  }
}

function getReasoning(category, secondaryCategories) {
  const reasoningByCategory = {
    'Billing Issue':
      'Payment or subscription language indicates a billing-related issue that may need account review.',
    'Technical Problem':
      'System, access, or error-related language indicates a technical issue that may need engineering review.',
    'Billing + Technical':
      'The message spans billing and product access, so both billing verification and technical investigation may be required.',
    'Feature Request':
      'The customer is suggesting product improvements rather than reporting a broken experience.',
    'General Inquiry':
      'The message reads as an informational request or general feedback without a clear incident signal.',
  }

  let reasoning = reasoningByCategory[category] || reasoningByCategory['General Inquiry']

  if (secondaryCategories.length > 0 && category !== 'Billing + Technical') {
    reasoning += ` Secondary signals also suggest: ${secondaryCategories.join(', ')}.`
  }

  return reasoning
}

function parseCategoryFromContent(content) {
  const lower = content.toLowerCase()
  const scores = {
    'Billing Issue': 0,
    'Technical Problem': 0,
    'Feature Request': 0,
    'General Inquiry': 0,
  }

  if (lower.includes('billing') || lower.includes('payment')) scores['Billing Issue'] += 2
  if (lower.includes('technical') || lower.includes('bug') || lower.includes('access')) {
    scores['Technical Problem'] += 2
  }
  if (lower.includes('feature')) scores['Feature Request'] += 2
  if (lower.includes('inquiry') || lower.includes('question')) scores['General Inquiry'] += 2

  const { category, secondaryCategories } = resolveCategory(scores)

  return {
    category,
    secondaryCategories,
    reasoning: content,
  }
}

function formatGroqError(error) {
  const status = error?.status ?? error?.response?.status;

  if (status === 429) {
    return 'Groq rate limit reached (429). Local routing is still available — retry AI analysis in a moment.';
  }
  if (status === 401 || status === 403) {
    return 'Invalid Groq API key. Add a valid VITE_GROQ_API_KEY to .env.local and restart the dev server.';
  }
  if (error?.message?.includes('Failed to fetch') || error?.code === 'ECONNREFUSED') {
    return 'Network error while contacting Groq. Check your connection and try again.';
  }

  return error?.message || 'Groq AI categorization failed unexpectedly.';
}

/**
 * Fast-track, synchronous rule-based categorization for immediate UI updates.
 *
 * @param {string} message
 * @returns {{ category: string, secondaryCategories: string[], reasoning: string }}
 */
export function getLocalCategorization(message) {
  const lowerMessage = message.toLowerCase()
  const { category, secondaryCategories } = resolveCategory(scoreCategories(lowerMessage))

  return {
    category,
    secondaryCategories,
    reasoning: getReasoning(category, secondaryCategories),
  }
}

/**
 * Slow-track Groq categorization. Throws on configuration/network/API failures
 * so callers can isolate errors without affecting local metrics.
 *
 * @param {string} message
 * @returns {Promise<{ category: string, secondaryCategories: string[], reasoning: string }>}
 */
export async function fetchGroqCategorization(message) {
  const groq = getGroqClient();
  if (!groq) {
    throw new Error(
      'Missing VITE_GROQ_API_KEY. Copy .env.example to .env.local, add your key, and restart the dev server.'
    );
  }

  try {
    const response = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        {
          role: 'user',
          content: `Categorize this customer support message. Identify a primary category (Billing Issue, Technical Problem, Feature Request, General Inquiry) and note if it is a hybrid billing + technical issue: ${message}`,
        },
      ],
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('Groq returned an empty response.');
    }

    return parseCategoryFromContent(content);
  } catch (error) {
    throw new Error(formatGroqError(error));
  }
}

/**
 * @deprecated Use getLocalCategorization + fetchGroqCategorization for the split pipeline.
 */
export async function categorizeMessage(message) {
  try {
    return await fetchGroqCategorization(message);
  } catch {
    return getLocalCategorization(message);
  }
}
