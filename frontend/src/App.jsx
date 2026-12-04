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
// Estilo SEA: blanco, negro, naranja y tipografía mono
// ─────────────────────────────────────────────────────────────
const STATUS = {
  PAGADO: { label: 'Pagado', dot: 'bg-ink', color: '#141414' },
  PENDIENTE: { label: 'Pendiente', dot: 'bg-stone-300', color: '#d6d3d1' },
  VENCIDO: { label: 'Vencido', dot: 'bg-sea', color: '#eb5a3c' },
}

const initials = (name = '') =>
  name.split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase()

function Logo({ size = 'h-10 w-10 text-sm' }) {
  return (
    <div className={`grid ${size} shrink-0 place-items-center rounded-md bg-sea font-sans font-bold text-white`}>
      SEA
    </div>
  )
}

function Label({ children, className = '' }) {
  return <p className={`font-mono text-xs font-bold uppercase tracking-[0.15em] text-ink ${className}`}>{children}</p>
}

function StatusTag({ status }) {
  const s = STATUS[status] || { label: status, dot: 'bg-stone-400' }
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-mono text-xs font-bold uppercase tracking-wider">
      <span className={`h-2.5 w-2.5 ${s.dot}`} />
      {s.label}
    </span>
  )
}

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className="fixed bottom-6 right-6 z-50 border-l-4 border-sea bg-ink px-5 py-3 font-mono text-sm text-white shadow-xl">
      {toast.text}
    </div>
  )
}

function Skeleton({ className }) {
  return <div className={`animate-pulse bg-stone-200 ${className}`} />
}

// Gráfico de donut en SVG (sin librerías)
function Donut({ data }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1
  const r = 42
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg viewBox="0 0 100 100" className="h-36 w-36 -rotate-90">
      <circle cx="50" cy="50" r={r} fill="none" stroke="#f5f5f4" strokeWidth="14" />
      {data.map((d) => {
        const len = (d.value / total) * c
        const el = (
          <circle
            key={d.label}
            cx="50" cy="50" r={r} fill="none" stroke={d.color} strokeWidth="14"
            strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
          />
        )
        offset += len
        return el
      })}
    </svg>
  )
}

// ─────────────────────────────────────────────────────────────
// Vista 1: Dashboard de Tesorería
// ─────────────────────────────────────────────────────────────
function Dashboard({ members, loading, error, reload, showToast }) {
  const [clubFilter, setClubFilter] = useState('Todos')
  const [statusFilter, setStatusFilter] = useState('Todos')
  const [search, setSearch] = useState('')
  const [sending, setSending] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiSummary, setAiSummary] = useState('')
  const [busyId, setBusyId] = useState(null)

  const clubs = useMemo(() => [...new Set(members.map((m) => m.club))], [members])
  const filtered = members.filter(
    (m) =>
      (clubFilter === 'Todos' || m.club === clubFilter) &&
      (statusFilter === 'Todos' || m.status === statusFilter) &&
      m.name.toLowerCase().includes(search.trim().toLowerCase()),
  )

  const sum = (list) => list.reduce((s, m) => s + Number(m.amount || 0), 0)
  const paid = members.filter((m) => m.status === 'PAGADO')
  const unpaid = members.filter((m) => m.status !== 'PAGADO')
  const overdue = members.filter((m) => m.status === 'VENCIDO')
  const rate = members.length ? Math.round((paid.length / members.length) * 100) : 0
  const countBy = (s) => members.filter((m) => m.status === s).length
  const pct = (n) => (members.length ? Math.round((n / members.length) * 100) : 0)

  const byClub = clubs.map((club) => {
    const list = members.filter((m) => m.club === club)
    const ok = list.filter((m) => m.status === 'PAGADO').length
    return { club, total: list.length, ok, pending: sum(list.filter((m) => m.status !== 'PAGADO')) }
  })

  const month = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })

  async function handleReminders() {
    setSending(true)
    try {
      const r = await backend.sendReminders()
      showToast(`${r.sentCount} recordatorios enviados`)
      if (r.errors?.length) console.warn('Errores SES:', r.errors)
    } catch (e) {
      showToast(`Error: ${e.message}`)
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
      showToast(`Error: ${e.message}`)
    } finally {
      setAiLoading(false)
    }
  }

  async function handleMarkPaid(memberId) {
    setBusyId(memberId)
    try {
      await backend.updatePayment(memberId, 'EFECTIVO')
      showToast('Pago en efectivo registrado')
      await reload()
    } catch (e) {
      showToast(`Error: ${e.message}`)
    } finally {
      setBusyId(null)
    }
  }

  async function handleCopyLink(memberId) {
    const link = `${window.location.origin}/?pagar=${memberId}`
    try {
      await navigator.clipboard.writeText(link)
      showToast('Enlace de pago copiado')
    } catch {
      showToast(link)
    }
  }

  async function handleReset() {
    try {
      await backend.seed()
      setAiSummary('')
      showToast('Demo reiniciada')
      await reload()
    } catch (e) {
      showToast(`Error: ${e.message}`)
    }
  }

  return (
    <>
      {/* Cabecera */}
      <header className="border-b border-ink bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
          <div className="flex items-center gap-3">
            <Logo />
            <p className="font-mono text-lg font-extrabold tracking-tight">Panel de cuotas</p>
          </div>
          <div className="flex items-center gap-6">
            <span className="hidden items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-stone-500 sm:inline-flex">
              <span className={`h-2 w-2 ${isMock ? 'bg-stone-400' : 'bg-sea'}`} />
              {isMock ? 'Datos de prueba' : 'Conectado a AWS'}
            </span>
            <button onClick={handleReset} className="font-mono text-sm font-bold underline underline-offset-4 hover:text-sea">
              Reiniciar demo
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-14 px-6 py-12">
        {/* Hero */}
        <section className="grid items-end gap-10 md:grid-cols-[1.4fr_1fr]">
          <div>
            <Label>Tesorería · {month}</Label>
            <p className="mt-4 text-stone-500">Total recaudado</p>
            {loading ? (
              <Skeleton className="mt-2 h-20 w-72" />
            ) : (
              <p className="font-mono text-6xl font-extrabold tracking-tighter md:text-8xl">{euros(sum(paid))}</p>
            )}
            <div className="mt-6 max-w-md">
              <div className="h-1.5 bg-stone-100">
                <div className="h-full bg-sea transition-all duration-700" style={{ width: `${rate}%` }} />
              </div>
              <p className="mt-2 text-sm text-stone-500">
                {rate} % cobrado · {paid.length} de {members.length} socios al día
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <button
              onClick={handleReminders}
              disabled={sending}
              className="flex items-center justify-between bg-sea px-6 py-4 text-left font-mono font-bold text-ink transition hover:brightness-95 disabled:opacity-60"
            >
              {sending ? 'Enviando…' : 'Avisar a quien no ha pagado'} <span>→</span>
            </button>
            <button
              onClick={handleAi}
              disabled={aiLoading}
              className="flex items-center justify-between border border-ink px-6 py-4 text-left font-mono font-bold transition hover:bg-ink hover:text-white disabled:opacity-60"
            >
              {aiLoading ? 'Analizando…' : 'Analizar con IA'} <span>✦</span>
            </button>
          </div>
        </section>

        {/* Resultado de la IA */}
        {(aiSummary || aiLoading) && (
          <section className="border-l-4 border-sea bg-stone-50 px-6 py-5">
            <Label className="text-sea">Análisis IA · Amazon Bedrock</Label>
            {aiLoading ? (
              <div className="mt-3 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : (
              <p className="mt-2 whitespace-pre-line leading-relaxed">{aiSummary}</p>
            )}
          </section>
        )}

        {/* Cifras */}
        <section className="grid grid-cols-2 border-y border-stone-200 md:grid-cols-4">
          {[
            { value: euros(sum(unpaid)), label: 'pendiente de cobro' },
            { value: overdue.length, label: 'socios morosos' },
            { value: members.length, label: 'socios' },
            { value: clubs.length, label: 'clubs' },
          ].map((k, i) => (
            <div key={k.label} className={`px-6 py-8 ${i % 2 ? 'border-l' : 'md:border-l'} border-stone-200 ${i === 0 ? 'md:border-l-0' : ''} ${i > 1 ? 'border-t md:border-t-0' : ''}`}>
              {loading ? <Skeleton className="h-10 w-20" /> : <p className="font-mono text-4xl font-extrabold tracking-tight">{k.value}</p>}
              <p className="mt-1 text-stone-500">{k.label}</p>
            </div>
          ))}
        </section>

        {/* Gráficos */}
        <section className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="font-mono text-xl font-extrabold">Por estado</h2>
            <div className="mt-6 flex items-center gap-8">
              <Donut data={Object.keys(STATUS).map((s) => ({ label: s, value: countBy(s), color: STATUS[s].color }))} />
              <ul className="flex-1 space-y-3">
                {Object.keys(STATUS).map((s) => (
                  <li key={s} className="flex items-center justify-between">
                    <span className="flex items-center gap-3">
                      <span className={`h-3 w-3 ${STATUS[s].dot}`} />
                      {STATUS[s].label}
                    </span>
                    <span className="font-mono font-bold">{pct(countBy(s))} %</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div>
            <h2 className="font-mono text-xl font-extrabold">Por club</h2>
            <ul className="mt-6 space-y-4">
              {byClub.map((c) => (
                <li key={c.club}>
                  <div className="flex justify-between text-sm">
                    <span>{c.club}</span>
                    <span className="font-mono font-bold">{c.ok}/{c.total} al día</span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-stone-100">
                    <div className="h-full bg-ink" style={{ width: `${c.total ? (c.ok / c.total) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Socios */}
        <section>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <h2 className="font-mono text-3xl font-extrabold tracking-tight">Socios</h2>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nombre…"
              className="w-full border-b border-stone-300 bg-transparent py-2 outline-none focus:border-ink md:w-64"
            />
          </div>

          {/* Filtros */}
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-sm font-bold">
            {['Todos', ...clubs].map((c) => (
              <button
                key={c}
                onClick={() => setClubFilter(c)}
                className={`pb-1 ${clubFilter === c ? 'border-b-2 border-ink' : 'text-stone-400 hover:text-ink'}`}
              >
                {c === 'Todos' ? 'Todos los clubs' : c}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {['Todos', ...Object.keys(STATUS)].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`border px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition ${
                  statusFilter === s ? 'border-ink bg-ink text-white' : 'border-stone-300 text-stone-500 hover:border-ink hover:text-ink'
                }`}
              >
                {s === 'Todos' ? `Todos · ${members.length}` : `${STATUS[s].label} · ${countBy(s)}`}
              </button>
            ))}
            <button onClick={reload} className="ml-auto font-mono text-xs font-bold uppercase tracking-wider text-stone-500 hover:text-ink">
              ↻ Recargar
            </button>
          </div>

          {error && <p className="mt-6 border-l-4 border-sea bg-stone-50 px-4 py-3 text-sm">No se pudieron cargar los socios: {error}</p>}

          {/* Tabla */}
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-ink font-mono text-xs uppercase tracking-wider text-stone-500">
                  <th className="py-3 pr-4 font-bold">Socio</th>
                  <th className="py-3 pr-4 font-bold">Club</th>
                  <th className="py-3 pr-4 font-bold">Plan</th>
                  <th className="py-3 pr-4 font-bold">Importe</th>
                  <th className="py-3 pr-4 font-bold">Estado</th>
                  <th className="py-3 text-right font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading &&
                  [1, 2, 3].map((i) => (
                    <tr key={i} className="border-b border-stone-200">
                      <td colSpan={6} className="py-5"><Skeleton className="h-4 w-1/2" /></td>
                    </tr>
                  ))}
                {!loading && filtered.length === 0 && (
                  <tr><td colSpan={6} className="py-10 text-center text-stone-400">No hay socios con esos filtros.</td></tr>
                )}
                {!loading &&
                  filtered.map((m) => (
                    <tr key={m.memberId} className="border-b border-stone-200 transition hover:bg-stone-50">
                      <td className="py-4 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="grid h-10 w-10 shrink-0 place-items-center bg-stone-100 font-mono text-xs font-bold">
                            {initials(m.name)}
                          </div>
                          <div>
                            <p className="font-medium">{m.name}</p>
                            <p className="text-xs text-stone-400">{m.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 pr-4 text-stone-600">{m.club}</td>
                      <td className="py-4 pr-4 text-stone-600">{m.plan}</td>
                      <td className="py-4 pr-4 font-mono font-bold">{euros(m.amount)}</td>
                      <td className="py-4 pr-4"><StatusTag status={m.status} /></td>
                      <td className="py-4 text-right">
                        <div className="flex justify-end gap-4 font-mono text-xs font-bold">
                          {m.status !== 'PAGADO' && (
                            <button
                              onClick={() => handleMarkPaid(m.memberId)}
                              disabled={busyId === m.memberId}
                              className="whitespace-nowrap text-sea hover:underline disabled:opacity-50"
                            >
                              {busyId === m.memberId ? '…' : 'Marcar pagado →'}
                            </button>
                          )}
                          <button
                            onClick={() => handleCopyLink(m.memberId)}
                            className="whitespace-nowrap text-stone-500 hover:text-ink hover:underline"
                          >
                            Copiar enlace
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200">
        <p className="mx-auto max-w-6xl px-6 py-6 font-mono text-xs text-stone-400">SEA · Spanish Entrepreneurship Association</p>
      </footer>
    </>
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
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-ink">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-6 py-5">
          <Logo />
          <p className="font-mono text-lg font-extrabold tracking-tight">Portal de pago</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-6 py-12">
        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-12 w-64" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}

        {!loading && !member && (
          <p className="text-stone-600">No encontramos a ningún socio con el código «{memberId}».</p>
        )}

        {!loading && member && (
          <>
            <Label className="text-sea">Cuota {member.plan.toLowerCase()}</Label>
            <h1 className="mt-3 font-mono text-4xl font-extrabold tracking-tight md:text-5xl">
              Hola, {member.name.split(' ')[0]}.
            </h1>
            <p className="mt-3 text-stone-500">Este es el resumen de tu cuota en SEA.</p>

            <dl className="mt-10 border-t border-stone-200">
              {[
                ['Socio', member.name],
                ['Club', member.club],
                ['Plan', member.plan],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-stone-200 py-4">
                  <dt className="text-stone-500">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex items-end justify-between">
              <span className="text-stone-500">Total</span>
              <span className="font-mono text-5xl font-extrabold tracking-tighter">{euros(member.amount)}</span>
            </div>

            {member.status === 'PAGADO' ? (
              <p className="mt-8 flex items-center justify-between bg-ink px-6 py-4 font-mono font-bold text-white">
                Cuota pagada. ¡Gracias! <span>✓</span>
              </p>
            ) : (
              <button
                onClick={pay}
                className="mt-8 flex w-full items-center justify-between bg-sea px-6 py-5 font-mono text-lg font-bold text-ink transition hover:brightness-95"
              >
                Pagar con tarjeta <span>→</span>
              </button>
            )}
            <p className="mt-4 font-mono text-xs text-stone-400">Pago seguro con Stripe · modo prueba</p>
          </>
        )}
      </main>

      <footer className="border-t border-stone-200">
        <a href="/" className="mx-auto block max-w-xl px-6 py-6 font-mono text-xs text-stone-400 hover:text-ink">← Volver al panel</a>
      </footer>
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

  function showToast(text) {
    setToast({ text })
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
            showToast('Pago completado y registrado en DynamoDB ✓')
          } catch (e) {
            showToast(`Error: ${e.message}`)
          }
        }
      }
      await reload()
    }
    init()
  }, [])

  return (
    <div className="min-h-screen bg-white font-sans text-ink antialiased">
      {payMemberId ? (
        <PaymentPortal memberId={payMemberId} members={members} loading={loading} />
      ) : (
        <Dashboard members={members} loading={loading} error={error} reload={reload} showToast={showToast} />
      )}
      <Toast toast={toast} />
    </div>
  )
}