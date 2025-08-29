import React, { useEffect, useMemo, useState } from 'react'
import { api } from './api'

const fmtDate = (d) => {
  if (!d) return ''
  try { return new Date(d).toISOString().slice(0, 10) } catch { return d }
}
const today = () => new Date().toISOString().slice(0, 10)
const isOverdue = (deadline, done) => !done && deadline && new Date(deadline) < new Date(today())
const toBool = (v) => typeof v === 'boolean' ? v : (typeof v === 'string' ? (v.toLowerCase() === 'true' || v === '1' || v === 'Y') : !!v)

export default function App() {
  const [role, setRole] = useState(null)
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')
  const [tab, setTab] = useState('leads')

  const [leads, setLeads] = useState([])
  const [attendance, setAttendance] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [attName, setAttName] = useState('')

  useEffect(() => {
    try {
      const r = localStorage.getItem('cc_login_hint')
      if (r) {
        const parsed = JSON.parse(r)
        if (parsed?.userName) setUserName(parsed.userName)
      }
    } catch {}
  }, [])

  useEffect(() => {
    if (!role) return
    const fn = async () => { await reloadAll() }
    fn()
    const id = setInterval(fn, 10000)
    const onVis = () => { if (!document.hidden) fn() }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [role])

  async function reloadAll() {
    setSyncing(true)
    try {
      const [L, A] = await Promise.all([api.listLeads(), api.listAttendance()])
      setLeads(Array.isArray(L) ? L : [])
      setAttendance(Array.isArray(A) ? A : [])
    } catch (e) {
      alert(`Sync error: ${e.message}`)
    } finally {
      setSyncing(false)
    }
  }

  async function login() {
    if (!userName || !password) { alert('Enter name and password'); return }
    try { await api.ping() } catch (e) { alert(`API not reachable: ${e.message}`); return }
    const sel = document.getElementById('roleSelect')
    setRole(sel.value)
    localStorage.setItem('cc_login_hint', JSON.stringify({ role: sel.value, userName }))
  }

  function logout() {
    setRole(null)
    setPassword('')
  }

  const ctx = useMemo(() => ({ role, userName, password }), [role, userName, password])

  const stats = useMemo(() => {
    const total = leads.length
    const done = leads.filter(l => toBool(l.done)).length
    const open = total - done
    const overdue = leads.filter(l => isOverdue(l.deadline, toBool(l.done))).length
    return { total, open, done, overdue }
  }, [leads])

  const [createForm, setCreateForm] = useState({
    date: '', deadline: '', intern: '', name: '', email: '', phone: '', org: ''
  })

  const canEditAll = role === 'admin' || role === 'sriya'
  const canUpdate = role === 'intern' || canEditAll

  async function handleLeadPatch(id, key, val) {
    const patch = {
      [key]: (key === 'date' || key === 'deadline') ? fmtDate(val) : val,
      updatedBy: userName,
      updatedAt: new Date().toISOString(),
    }
    try { await api.updateLead(id, patch, ctx); await reloadAll() }
    catch (e) { alert(`Update failed: ${e.message}`) }
  }

  async function handleLeadDone(id, checked) {
    try { await api.updateLead(id, { done: checked, updatedBy: userName, updatedAt: new Date().toISOString() }, ctx); await reloadAll() }
    catch (e) { alert(`Update failed: ${e.message}`) }
  }

  async function handleDelete(id) {
    if (!canEditAll) return
    if (!confirm('Delete this lead?')) return
    try { await api.deleteLead(id, ctx); await reloadAll() }
    catch (e) { alert(`Delete failed: ${e.message}`) }
  }

  async function handleCreate() {
    if (!canEditAll) { alert('Only Sriya/Admin can create.'); return }
    const l = {
      id: Math.random().toString(36).slice(2, 10),
      date: fmtDate(createForm.date || today()),
      deadline: fmtDate(createForm.deadline || ''),
      intern: createForm.intern || '',
      name: createForm.name || '',
      email: createForm.email || '',
      phone: createForm.phone || '',
      org: createForm.org || '',
      update: '',
      done: false,
      createdBy: userName,
      createdAt: new Date().toISOString(),
      updatedBy: userName,
      updatedAt: new Date().toISOString(),
    }
    if (!l.name || !l.phone) { alert('Name and phone required'); return }
    try { await api.createLead(l, ctx); setCreateForm({ date:'', deadline:'', intern:'', name:'', email:'', phone:'', org:'' }); setTab('leads'); await reloadAll() }
    catch (e) { alert(`Create failed: ${e.message}`) }
  }

  async function handleAttendance(action) {
    const nm = attName || userName || 'Unknown'
    try { await api.attendance(action, nm, ctx); await reloadAll() }
    catch (e) { alert(`Attendance failed: ${e.message}`) }
  }

  if (!role) {
    return (
      <div className="bg-slate-950 text-slate-100 min-h-screen">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <Header />
          <div className="card glass p-5 border border-slate-800">
            <h2 className="text-xl font-semibold mb-2">Sign in</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm text-slate-400">Role</label>
                <select id="roleSelect" className="input w-full bg-slate-900">
                  <option value="intern">Intern</option>
                  <option value="sriya">Sriya</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-slate-400">Your name</label>
                <input value={userName} onChange={(e) => setUserName(e.target.value)} className="input w-full bg-slate-900" placeholder="e.g., Gairik" />
              </div>
              <div>
                <label className="text-sm text-slate-400">Password</label>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input w-full bg-slate-900" placeholder="Enter password" />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button onClick={login} className="btn btn-primary">Sign in</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Header role={`${role} • ${userName}`} onLogout={logout} syncing={syncing} />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <Stat label="Total leads" value={stats.total} />
          <Stat label="Open" value={stats.open} />
          <Stat label="Done" value={stats.done} />
          <Stat label="Overdue" value={stats.overdue} />
        </div>

        <div className="flex items-center gap-2 mb-4">
          <Tab label="Leads" active={tab === 'leads'} onClick={() => setTab('leads')} />
          {(role === 'sriya' || role === 'admin') && <Tab label="Create" active={tab === 'create'} onClick={() => setTab('create')} />}
          <Tab label="Attendance" active={tab === 'attendance'} onClick={() => setTab('attendance')} />
          <Tab label="Reports" active={tab === 'reports'} onClick={() => setTab('reports')} />
          <Tab label="Settings" active={tab === 'settings'} onClick={() => setTab('settings')} />
          <div className="ml-auto flex items-center gap-2">
            <button className="btn btn-muted" onClick={reloadAll}>Sync now</button>
            {syncing && <div className="spinner" />}
          </div>
        </div>

        {tab === 'leads' && (
          <LeadsTable
            leads={leads}
            canEditAll={canEditAll}
            canUpdate={canUpdate}
            onPatch={handleLeadPatch}
            onDone={handleLeadDone}
            onDelete={handleDelete}
          />
        )}

        {tab === 'create' && (role === 'sriya' || role === 'admin') && (
          <div className="card glass p-4 border border-slate-800">
            <h3 className="text-lg font-semibold mb-3">Create new lead</h3>
            <div className="grid md:grid-cols-3 gap-3">
              {['date','deadline','intern','name','email','phone','org'].map((key) => (
                <div key={key} className={key === 'org' ? 'md:col-span-3' : ''}>
                  <label className="text-xs text-slate-400">{labelFor(key)}</label>
                  <input
                    type={(key === 'date' || key === 'deadline') ? 'date' : 'text'}
                    value={createForm[key]}
                    onChange={(e) => setCreateForm({ ...createForm, [key]: e.target.value })}
                    className="input w-full bg-slate-900"
                    placeholder={placeholderFor(key)}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button onClick={handleCreate} className="btn btn-primary">Add lead</button>
              <div className="text-xs text-slate-400">Only Sriya and Admin can see this tab.</div>
            </div>
          </div>
        )}

        {tab === 'attendance' && (
          <div className="card glass p-4 border border-slate-800">
            <div className="flex flex-col md:flex-row md:items-end gap-3 mb-4">
              <div>
                <label className="text-xs text-slate-400">Your name</label>
                <input value={attName} onChange={(e) => setAttName(e.target.value)} className="input bg-slate-900" placeholder="e.g., Gairik" />
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleAttendance('check-in')} className="btn btn-primary mt-5">Check in</button>
                <button onClick={() => handleAttendance('check-out')} className="btn btn-muted mt-5">Check out</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="table w-full text-sm">
                <thead className="text-slate-300"><tr><th>Time</th><th>Name</th><th>Action</th></tr></thead>
                <tbody>
                  {attendance.map((a) => (
                    <tr key={a.id || a.ts}><td>{new Date(a.ts).toLocaleString()}</td><td>{a.name}</td><td>{a.action}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="card glass p-4 border border-slate-800">
            <h3 className="text-lg font-semibold mb-3">Quick report</h3>
            <ul className="text-sm space-y-2">
              <li>• Open leads: {stats.open}</li>
              <li>• Done leads: {stats.done}</li>
              <li>• Overdue: {stats.overdue}</li>
              <li>• Due today: {leads.filter(l => !toBool(l.done) && fmtDate(l.deadline) === today()).length}</li>
              <li>• Oldest open: {(() => {
                const opens = leads.filter(l => !toBool(l.done) && l.date).sort((a,b) => new Date(a.date) - new Date(b.date))
                return opens[0]?.name ? `${opens[0].name} (${fmtDate(opens[0].date)})` : '—'
              })()}</li>
            </ul>
          </div>
        )}

        {tab === 'settings' && (
          <div className="card glass p-4 border border-slate-800">
            <h3 className="text-lg font-semibold mb-3">Settings</h3>
            <p className="text-sm text-slate-400 mb-3">Theme and client-side exports. Password is never saved.</p>
            <div className="grid md:grid-cols-3 gap-3">
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400 mb-2">Data</div>
                <button className="btn btn-muted mb-2" onClick={() => exportJSON({ leads, attendance })}>Export JSON</button>
                <button className="btn btn-muted" onClick={() => exportCSV(leads)}>Export CSV</button>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400 mb-2">Theme</div>
                <button className="btn btn-muted mr-2" onClick={() => { document.documentElement.classList.add('dark'); localStorage.setItem('theme','dark') }}>Dark</button>
                <button className="btn btn-muted" onClick={() => { document.documentElement.classList.remove('dark'); localStorage.setItem('theme','light') }}>Light</button>
              </div>
              <div className="bg-slate-900 p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400 mb-2">Session</div>
                <button className="btn btn-muted" onClick={logout}>Logout</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Header({ role, onLogout, syncing }) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-sky-500 flex items-center justify-center font-extrabold text-white">A</div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cold Calling Dashboard</h1>
          <div className="text-xs text-slate-400">AceInt • Google Sheets synced</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          className="btn btn-muted"
          onClick={() => {
            document.documentElement.classList.toggle('dark')
            localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light')
          }}
        >
          Toggle theme
        </button>
        {role && <span className="badge">Role: {role}</span>}
        {onLogout && <button className="btn btn-muted" onClick={onLogout}>Logout</button>}
        {syncing ? <div className="spinner" /> : null}
      </div>
    </div>
  )
}

function Tab({ label, active, onClick }) {
  return <button onClick={onClick} className={`tab btn btn-muted ${active ? 'tab-active' : ''}`}>{label}</button>
}

function Stat({ label, value }) {
  return (
    <div className="card glass p-4 border border-slate-800">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  )
}

function labelFor(key) {
  const map = {
    date: 'Date',
    deadline: 'Deadline',
    intern: 'Intern',
    name: 'Person name',
    email: 'Email',
    phone: 'Phone',
    org: 'Organisation',
  }
  return map[key] || key
}

function placeholderFor(key) {
  const map = {
    intern: 'e.g., Gairik',
    name: 'Full name',
    email: 'name@email.com',
    phone: '+91-XXXXXXXXXX',
    org: 'Company / Institute',
  }
  return map[key] || ''
}

function LeadsTable({ leads, canEditAll, canUpdate, onPatch, onDone, onDelete }) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')

  let rows = leads.slice().sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
  if (q) rows = rows.filter(l => [l.name, l.org, l.email, l.phone, l.intern].some(v => (v || '').toLowerCase().includes(q.toLowerCase())))
  if (filter === 'open') rows = rows.filter(l => !toBool(l.done))
  if (filter === 'done') rows = rows.filter(l => toBool(l.done))
  if (filter === 'overdue') rows = rows.filter(l => isOverdue(l.deadline, toBool(l.done)))

  return (
    <div className="card glass p-4 border border-slate-800">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input bg-slate-900" placeholder="Search name, org, email, phone" />
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="input bg-slate-900">
            <option value="all">All</option>
            <option value="open">Open</option>
            <option value="done">Done</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="table w-full text-sm">
          <thead className="text-slate-300">
            <tr>
              <th>Date</th>
              <th>Deadline</th>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Organisation</th>
              <th>Intern</th>
              <th>Update (interns can edit)</th>
              <th>Done</th>
              <th className="w-24">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className={isOverdue(l.deadline, toBool(l.done)) ? 'text-red-300' : ''}>
                <td><InputCell value={fmtDate(l.date)} type="date" readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'date', v)} /></td>
                <td><InputCell value={fmtDate(l.deadline)} type="date" readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'deadline', v)} /></td>
                <td><InputCell value={l.name} readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'name', v)} /></td>
                <td><InputCell value={l.email} readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'email', v)} /></td>
                <td><InputCell value={l.phone} readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'phone', v)} /></td>
                <td><InputCell value={l.org} readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'org', v)} /></td>
                <td><InputCell value={l.intern} readOnly={!canEditAll} onCommit={(v) => onPatch(l.id, 'intern', v)} /></td>
                <td><InputCell value={l.update} readOnly={!canUpdate} onCommit={(v) => onPatch(l.id, 'update', v)} /></td>
                <td className="text-center">
                  <input type="checkbox" checked={toBool(l.done)} onChange={(e) => onDone(l.id, e.target.checked)} disabled={!canUpdate} />
                </td>
                <td>
                  <button className={`btn btn-muted ${canEditAll ? '' : 'opacity-30 pointer-events-none'}`} onClick={() => onDelete(l.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function InputCell({ value, onCommit, type = 'text', readOnly }) {
  const [v, setV] = useState(value || '')
  useEffect(() => { setV(value || '') }, [value])
  return (
    <input
      type={type}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { if (!readOnly) onCommit(v) }}
      className={`input w-full bg-slate-900 ${readOnly ? 'opacity-60' : ''}`}
      readOnly={readOnly}
    />
  )
}

function exportJSON(obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cc_data.json'; a.click()
}

function exportCSV(leads) {
  if (!leads?.length) return
  const cols = ["id","date","deadline","name","email","phone","org","intern","update","done","createdBy","createdAt","updatedBy","updatedAt"]
  const csv = [cols.join(",")].concat(leads.map(l => cols.map(c => JSON.stringify(l[c] ?? "")).join(","))).join("\\n")
  const blob = new Blob([csv], { type: 'text/csv' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'leads.csv'; a.click()
}
