export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()

  const GAS_URL = process.env.GAS_URL || 'https://script.google.com/macros/s/AKfycbxPijoHxnfzKpRZs3tjNOxb29vGVRqIaidYsfEO0JEw2L1pWzs4jG7-xHad2xLObjylSA/exec'
  const qs = new URLSearchParams(req.query || {}).toString()
  const url = qs ? `${GAS_URL}?${qs}` : GAS_URL

  let init
  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {})
    init = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body }
  } else {
    init = { method: 'GET' }
  }

  try {
    const r = await fetch(url, init)
    const text = await r.text()
    res.status(r.status).send(text)
  } catch (err) {
    res.status(502).send(String(err))
  }
}
