const STORAGE_KEY = 'triageHistory'

export function loadHistory() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
}

export function saveHistory(history) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
}

export function appendToHistory(record) {
  const history = loadHistory()
  history.push(record)
  saveHistory(history)
  return history
}

export function getHistoryStats() {
  const history = loadHistory()
  const today = new Date().toDateString()
  const todayMessages = history.filter(
    (item) => new Date(item.timestamp).toDateString() === today
  )

  const highUrgency = history.filter((h) => h.urgency === 'High').length
  const dayCount = history.length > 0
    ? new Set(history.map((item) => new Date(item.timestamp).toDateString())).size
    : 1

  const categories = {}
  history.forEach((item) => {
    categories[item.category] = (categories[item.category] || 0) + 1
  })

  const urgencyData = { High: 0, Medium: 0, Low: 0 }
  history.forEach((item) => {
    urgencyData[item.urgency] = (urgencyData[item.urgency] || 0) + 1
  })

  return {
    history,
    stats: {
      total: history.length,
      today: todayMessages.length,
      highUrgencyPercent:
        history.length > 0 ? Math.round((highUrgency / history.length) * 100) : 0,
      avgPerDay: Math.round(history.length / dayCount),
    },
    categoryData: Object.entries(categories).map(([name, count]) => ({ name, count })),
    urgencyData,
    recentActivity: history.slice(-3).reverse(),
  }
}
