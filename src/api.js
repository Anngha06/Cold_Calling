import { API_BASE } from './config'

async function get(path) {
  const sep = path.includes('?') ? '&' : '?'
  const url = `${API_BASE}${path}${sep}_cb=${Date.now()}`
  const res = await fetch(url, { method: 'GET' })
  const text = await res.text()
  if (!res.ok) throw new Error(`GET ${res.status}: ${text.slice(0,200)}`)
  try { return JSON.parse(text) } catch { throw new Error(`Non-JSON: ${text.slice(0,200)}`) }
}

async function post(body) {
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`POST ${res.status}: ${text.slice(0,200)}`)
  try { return JSON.parse(text) } catch { throw new Error(`Non-JSON: ${text.slice(0,200)}`) }
}

export const api = {
  ping: () => get('?action=ping'),
  listLeads: () => get('?action=listLeads'),
  listAttendance: () => get('?action=listAttendance'),
  createLead: (payload, ctx) => post({ action:'createLead', role:ctx.role, password:ctx.password, user:ctx.userName, payload }),
  updateLead: (id, patch, ctx) => post({ action:'updateLead', role:ctx.role, password:ctx.password, user:ctx.userName, id, patch }),
  deleteLead: (id, ctx) => post({ action:'deleteLead', role:ctx.role, password:ctx.password, user:ctx.userName, id }),
  attendance: (action, name, ctx) => post({ action:'attendance', role:ctx.role, password:ctx.password, user:ctx.userName, payload:{ action, name, ts:new Date().toISOString() } }),
}
