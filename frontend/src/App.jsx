import { useEffect, useMemo, useState } from 'react'

// ─────────────────────────────────────────────────────────────
// CONFIGURACIÓN (lo único que tendrás que tocar)
// ─────────────────────────────────────────────────────────────

// 1) Function URL de la Lambda que te pase tu compañero, tal cual (acaba en ".on.aws/").
//    Mientras esté vacía, la web funciona con DATOS DE PRUEBA.
const API_URL = ''

// 2) Payment Link de Stripe en modo prueba (empieza por "https://buy.stripe.com/test_").
//    Mientras esté vacío, el pago se SIMULA.
const STRIPE_LINK = ''

// ─────────────────────────────────────────────────────────────
// Datos de prueba (mismo formato que el contrato de datos)
// ─────────────────────────────────────────────────────────────
const MOCK_MEMBERS = [
  { memberId: 'mem-001', name: 'Ana García', email: 'ana@example.com', club: 'Robótica', plan: 'Mensual', amount: 15, status: 'PENDIENTE', lastPaymentDate: '' },
  { memberId: 'mem-002', name: 'Luis Martín', email: 'luis@example.com', club: 'IA & Cloud', plan: 'Mensual', amount: 15, status: 'PAGADO', lastPaymentDate: '2026-12-01' },
  { memberId: 'mem-003', name: 'Marta López', email: 'marta@example.com', club: 'Ciberseguridad', plan: 'Mensual', amount: 15, status: 'VENCIDO', lastPaymentDate: '' },
  { memberId: 'mem-004', name: 'Carlos Ruiz', email: 'carlos@example.com', club: 'Desarrollo Web', plan: 'Mensual', amount: 15, status: 'PENDIENTE', lastPaymentDate: '' },
  { memberId: 'mem-005', name: 'Lucía Fernández', email: 'lucia@example.com', club: 'Robótica', plan: 'Anual', amount: 150, status: 'PAGADO', lastPaymentDate: '2026-11-15' },
  { memberId: 'mem-006', name: 'Javier Torres', email: 'javier@example.com', club: 'IA & Cloud', plan: 'Mensual', amount: 15, status: 'VENCIDO', lastPaymentDate: '' },
]

const isMock = !API_URL
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const euros = (n) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0)

// localStorage con try/catch (por si el navegador lo bloquea)
const storage = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* nada */ } },
  remove: (k) => { try { localStorage.removeItem(k) } catch { /* nada */ } },
}

function loadMock() {
  try {
    const saved = storage.get('mockMembers')
    if (saved) return JSON.parse(saved)
  } catch { /* nada */ }
  return MOCK_MEMBERS
}
const saveMock = (members) => storage.set('mockMembers', JSON.stringify(members))

// Llamada a la Lambda: API_URL + "?action=..."
async function callApi(action, method = 'GET', body) {
  const res = await fetch(`${API_URL}?action=${action}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`)
  return data
}

// ─────────────────────────────────────────────────────────────
// "Backend": usa la Lambda real si hay API_URL, si no, datos de prueba
// ─────────────────────────────────────────────────────────────
const backend = {
  async getMembers() {
    if (isMock) { await sleep(300); return loadMock() }
    return callApi('getMembers')
  },
  async updatePayment(memberId, method) {
    if (isMock) {
      const today = new Date().toISOString().slice(0, 10)
      saveMock(loadMock().map((m) =>
        m.memberId === memberId ? { ...m, status: 'PAGADO', lastPaymentDate: today } : m))
      return { message: 'ok', memberId }
    }
    return callApi('updatePayment', 'POST', { memberId, method })
  },
  async sendReminders() {
    if (isMock) {
      await sleep(800)
      return { sentCount: loadMock().filter((m) => m.status !== 'PAGADO').length, errors: [] }
    }
    return callApi('sendReminders', 'POST')
  },
  async aiReport() {
    if (isMock) {
      await sleep(1200)
      return { summary: '(Modo prueba) Aquí aparecerá el resumen que escriba la IA de Bedrock cuando conectéis la Lambda.' }
    }
    return callApi('aiReport')
  },
  async seed() {
    if (isMock) { storage.remove('mockMembers'); return { ok: true } }
    return callApi('seed', 'POST')
  },
}

// ─────────────────────────────────────────────────────────────
// Componentes pequeños
// ─────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const styles = {
    PAGADO: 'bg-green-100 text-green-800',
    PENDIENTE: 'bg-yellow-100 text-yellow-800',
    VENCIDO: 'bg-red-100 text-red-800',
  }
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${styles[status] || 'bg-gray-100 text-gray-700'}`}>
      {status}
    </span>
  )
}

function Toast({ toast }) {
  if (!toast) return null
  const color = toast.type === 'error' ? 'bg-red-600' : 'bg-gray-900'
  return (
    <div className={`fixed bottom-6 right-6 ${color} text-white px-5 py-3 rounded-xl shadow-lg z-50`}>
      {toast.text}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Vista 1: Dashboard de Tesorería
// ─────────────────────────────────────────────────────────────
function Dashboard({ members, loading, error, reload, showToast }) {
  const [clubFilter, setClubFilter] = useState('Todos')
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [sending, setSending] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiSummary, setAiSummary] = useState('')
  const [busyId, setBusyId] = useState(null)

  const clubs = useMemo(() => ['Todos', ...new Set(members.map((m) => m.club))], [members])
  const filtered = members.filter(
    (m) =>
      (clubFilter === 'Todos' || m.club === clubFilter) &&
      (statusFilter === 'Todos' || m.status === statusFilter),
  )

  const sum = (list) => list.reduce((s, m) => s + Number(m.amount || 0), 0)
  const paid = members.filter((m) => m.status === 'PAGADO')
  const unpaid = members.filter((m) => m.status !== 'PAGADO')
  const kpis = [
    { label: 'Total recaudado', value: euros(sum(paid)), color: 'text-green-600' },
    { label: 'Pendiente de cobro', value: euros(sum(unpaid)), color: 'text-amber-600' },
    { label: 'Tasa de cobro', value: members.length ? `${Math.round((paid.length / members.length) * 100)} %` : '—', color: 'text-blue-600' },
    { label: 'Socios morosos', value: members.filter((m) => m.status === 'VENCIDO').length, color: 'text-red-600' },
  ]

  async function handleReminders() {
    setSending(true)
    try {
      const r = await backend.sendReminders()
      showToast(`📧 Se han enviado ${r.sentCount} correos de aviso`)
      if (r.errors?.length) console.warn('Errores SES:', r.errors)
    } catch (e) {
      showToast(`❌ ${e.message}`, 'error')
    } finally {
      setSending(false)
    }
  }

  async function handleAi() {
    setAiLoading(true)
    setAiSummary('')
    try {
      const r = await backend.aiReport()
      setAiSummary(r.summary)
    } catch (e) {
      showToast(`❌ ${e.message}`, 'error')
    } finally {
      setAiLoading(false)
    }
  }

  async function handleMarkPaid(memberId) {
    setBusyId(memberId)
    try {
      await backend.updatePayment(memberId, 'EFECTIVO')
      showToast('✅ Pago en efectivo registrado')
      await reload()
    } catch (e) {
      showToast(`❌ ${e.message}`, 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleCopyLink(memberId) {
    const link = `${window.location.origin}/?pagar=${memberId}`
    try {
      await navigator.clipboard.writeText(link)
      showToast('🔗 Enlace de pago copiado')
    } catch {
      showToast(link)
    }
  }

  async function handleReset() {
    try {
      await backend.seed()
      setAiSummary('')
      showToast('🔄 Datos de la demo reiniciados')
      await reload()
    } catch (e) {
      showToast(`❌ ${e.message}`, 'error')
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      {/* Cabecera */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Panel de Cuotas SEA</h1>
          <p className="text-gray-500">Tesorería de los clubs</p>
        </div>
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${isMock ? 'bg-gray-200 text-gray-700' : 'bg-green-100 text-green-800'}`}>
          {isMock ? '🧪 Modo prueba (datos ficticios)' : '☁️ Conectado a AWS'}
        </span>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <p className="text-sm text-gray-500">{k.label}</p>
            <p className={`text-2xl font-bold mt-1 ${k.color}`}>{loading ? '…' : k.value}</p>
          </div>
        ))}
      </section>

      {/* Botones de acción */}
      <section className="flex flex-wrap gap-3">
        <button
          onClick={handleReminders}
          disabled={sending}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold px-5 py-3 rounded-xl"
        >
          {sending ? 'Enviando…' : '📧 Lanzar recordatorio de impagos'}
        </button>
        <button
          onClick={handleAi}
          disabled={aiLoading}
          className="bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-semibold px-5 py-3 rounded-xl"
        >
          {aiLoading ? 'Analizando…' : '✨ Analizar con IA (Bedrock)'}
        </button>
        <button
          onClick={handleReset}
          className="ml-auto text-sm text-gray-500 hover:text-gray-800 underline"
        >
          Reiniciar demo
        </button>
      </section>

      {/* Resultado de la IA */}
      {aiSummary && (
        <section className="bg-purple-50 border border-purple-200 rounded-2xl p-5">
          <p className="text-sm font-semibold text-purple-700 mb-1">✨ Diagnóstico de la IA</p>
          <p className="text-gray-800 whitespace-pre-line">{aiSummary}</p>
        </section>
      )}

      {/* Tabla de miembros */}
      <section className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="flex flex-wrap gap-3 p-4 border-b border-gray-100">
          <select value={clubFilter} onChange={(e) => setClubFilter(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2">
            {clubs.map((c) => <option key={c} value={c}>{c === 'Todos' ? 'Todos los clubs' : c}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2">
            {['Todos', 'PAGADO', 'PENDIENTE', 'VENCIDO'].map((s) => (
              <option key={s} value={s}>{s === 'Todos' ? 'Todos los estados' : s}</option>
            ))}
          </select>
          <button onClick={reload} className="ml-auto text-sm text-gray-600 hover:text-gray-900">↻ Recargar</button>
        </div>

        {error && <p className="p-4 text-red-600">❌ No se pudieron cargar los socios: {error}</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 text-sm text-gray-500">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Club</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Importe</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">Cargando…</td></tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No hay socios con esos filtros</td></tr>
              )}
              {!loading && filtered.map((m) => (
                <tr key={m.memberId} className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.email}</p>
                  </td>
                  <td className="px-4 py-3">{m.club}</td>
                  <td className="px-4 py-3">{m.plan}</td>
                  <td className="px-4 py-3">{euros(m.amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {m.status !== 'PAGADO' && (
                        <button
                          onClick={() => handleMarkPaid(m.memberId)}
                          disabled={busyId === m.memberId}
                          className="text-sm bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-lg"
                        >
                          {busyId === m.memberId ? '…' : 'Marcar pagado (efectivo)'}
                        </button>
                      )}
                      <button
                        onClick={() => handleCopyLink(m.memberId)}
                        className="text-sm border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded-lg"
                      >
                        Copiar enlace de pago
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// Vista 2: Portal de pago del socio  (/?pagar=mem-001)
// ─────────────────────────────────────────────────────────────
function PaymentPortal({ memberId, members, loading }) {
  const member = members.find((m) => m.memberId === memberId)

  function pay() {
    storage.set('payingMemberId', memberId)
    if (STRIPE_LINK) {
      const url = member?.email
        ? `${STRIPE_LINK}?prefilled_email=${encodeURIComponent(member.email)}`
        : STRIPE_LINK
      window.location.href = url
    } else {
      // Sin Stripe configurado: simulamos que el pago ha ido bien
      window.location.href = '/?paymentSuccess=true'
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <div className="bg-white rounded-3xl shadow-lg border border-gray-100 p-8 w-full max-w-md text-center space-y-5">
        <p className="text-sm font-semibold text-orange-500">SEA · Portal de pago</p>
        {loading && <p className="text-gray-400">Cargando…</p>}
        {!loading && !member && <p className="text-red-600">No encontramos al socio "{memberId}".</p>}
        {!loading && member && (
          <>
            <h1 className="text-2xl font-bold text-gray-900">Hola, {member.name}</h1>
            <p className="text-gray-600">
              Cuota <b>{member.plan.toLowerCase()}</b> del club <b>{member.club}</b>
            </p>
            <p className="text-5xl font-bold text-gray-900">{euros(member.amount)}</p>
            {member.status === 'PAGADO' ? (
              <p className="bg-green-100 text-green-800 rounded-xl py-3 font-semibold">✅ Esta cuota ya está pagada</p>
            ) : (
              <button
                onClick={pay}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-lg font-semibold py-4 rounded-xl"
              >
                💳 Pagar con tarjeta (Stripe)
              </button>
            )}
          </>
        )}
        <a href="/" className="block text-sm text-gray-400 hover:text-gray-700">Volver al panel</a>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// App principal
// ─────────────────────────────────────────────────────────────
export default function App() {
  const [payMemberId] = useState(() => new URLSearchParams(window.location.search).get('pagar'))
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  function showToast(text, type = 'ok') {
    setToast({ text, type })
    setTimeout(() => setToast(null), 4000)
  }

  async function reload() {
    setLoading(true)
    setError('')
    try {
      const data = await backend.getMembers()
      setMembers([...data].sort((a, b) => a.memberId.localeCompare(b.memberId)))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    async function init() {
      // Vuelta desde Stripe: /?paymentSuccess=true
      const params = new URLSearchParams(window.location.search)
      if (params.get('paymentSuccess') === 'true') {
        window.history.replaceState({}, '', '/')
        const id = storage.get('payingMemberId')
        if (id) {
          try {
            await backend.updatePayment(id, 'STRIPE')
            storage.remove('payingMemberId')
            showToast('🎉 ¡Pago completado y registrado en DynamoDB!')
          } catch (e) {
            showToast(`❌ ${e.message}`, 'error')
          }
        }
      }
      await reload()
    }
    init()
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      {payMemberId ? (
        <PaymentPortal memberId={payMemberId} members={members} loading={loading} />
      ) : (
        <Dashboard members={members} loading={loading} error={error} reload={reload} showToast={showToast} />
      )}
      <Toast toast={toast} />
    </div>
  )
}