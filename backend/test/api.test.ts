import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../src/app.ts'
import { normalizePhone } from '../src/domain/bookings.ts'
import { getService } from '../src/domain/catalog.ts'
import { connect, nextId, openDb } from '../src/db/database.ts'
import { hashPassword } from '../src/lib/security.ts'
import { getSettings } from '../src/domain/settings.ts'
import { easter, suggest } from '../src/domain/theme-presets.ts'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import { DatabaseSync } from 'node:sqlite'
import { migrate } from '../src/migrate-sqlite.ts'
import { DAY, formatDate, nowMin, parseMin, weekday } from '../src/lib/time.ts'

const dir = mkdtempSync(path.join(tmpdir(), 'salon-'))
// Un vrai MongoDB, local et jetable : les tests ne touchent jamais la base du salon.
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
const db = await openDb(mongo.getUri('test'))
const server = createApp({ db, uploadsDir: path.join(dir, 'uploads'), limits: false }).listen(0)
const tz = (await getSettings(db)).timeZone
let cookie = ''
let serviceId = 0
let optionId = 0

/** Prochain jour ouvert, à au moins trois jours d'ici. */
const openDay = (() => {
  const now = nowMin(tz)
  let d = now - (now % DAY) + 3 * DAY
  while (weekday(d) < 2) d += DAY
  return d
})()
const date = formatDate(openDay)

async function call(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
  const form = body instanceof FormData
  const res = await fetch(`http://localhost:${(server.address() as AddressInfo).port}/api${url}`, {
    method,
    headers: { 'X-Salon': '1', cookie, ...(form || !body ? {} : { 'Content-Type': 'application/json' }), ...headers },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, headers: res.headers, body: (await res.json()) as any }
}
let counter = 0
const book = (time: string, extra = {}) => call('POST', '/bookings', {
  serviceId, start: `${date}T${time}`, name: 'Awa Test', phone: `01${10_000_000 + counter++}`, ...extra,
})
const slots = async () => {
  const res = await call('GET', `/availability?from=${date}`)
  return res.body[0].slots as string[]
}
const setStart = (token: string, start: number) =>
  db.bookings.updateOne({ token }, { $set: { start_min: start } })
const statusUrl = async (token: string) => {
  const row = await db.bookings.findOne({ token })
  return `/admin/bookings/${row!._id}/status`
}

before(async () => {
  await db.admins.insertOne({ _id: 1, email: 'a@b.co', password_hash: await hashPassword('motdepasse-test') })
  const login = await call('POST', '/admin/login', { email: ' A@b.co ', password: 'motdepasse-test' })
  assert.equal(login.status, 200)
  const header = login.headers.get('set-cookie')!
  assert.match(header, /HttpOnly/)
  assert.match(header, /SameSite=Strict/)
  cookie = header.split(';')[0]
  const service = await call('POST', '/admin/services', {
    name: 'Box braids', active: true, options: [{ name: 'Très longues' }],
  })
  assert.equal(service.status, 201)
  serviceId = service.body.id
  optionId = service.body.options[0].id
})
beforeEach(() => Promise.all([db.bookings.deleteMany(), db.closures.deleteMany()]))
after(async () => {
  server.close()
  server.closeAllConnections()
  await db.close()
  await mongo.stop()
  rmSync(dir, { recursive: true, force: true })
})

test('dates impossibles et téléphones invalides sont rejetés', () => {
  assert.equal(parseMin('2026-02-30'), null)
  assert.equal(parseMin('2026-02-28T24:00'), null)
  assert.equal(normalizePhone('01 97 00 00 00', '229'), '+2290197000000')
  assert.equal(normalizePhone('00229 0197000000', '225'), '+2290197000000')
  assert.throws(() => normalizePhone('abc12345678', '229'))
})

test('toutes les heures d’ouverture restent proposées, même déjà demandées', async () => {
  const all = await slots()
  assert.equal(all[0], '08:00')
  assert.equal(all.at(-1), '18:30')
  const results = await Promise.all(Array.from({ length: 5 }, () => book('09:00', { optionIds: [optionId] })))
  assert.ok(results.every((r) => r.status === 201 && r.body.status === 'pending'))
  assert.deepEqual(results[0].body.options, ['Très longues'])
  assert.deepEqual(await slots(), all)
})

test('ni prix ni durée ne sortent du serveur, et les anciennes valeurs sont conservées', async () => {
  const old = { price: 15000, duration_min: 240 }
  await db.services.updateOne({ _id: serviceId }, { $set: old })
  const service = (await call('GET', `/services/${serviceId}`)).body
  assert.deepEqual(Object.keys(service).sort(), ['active', 'description', 'id', 'media', 'name', 'options'])
  assert.equal((await call('PUT', `/admin/services/${serviceId}`, service)).status, 200)
  assert.partialDeepStrictEqual(await db.services.findOne({ _id: serviceId }), old)
  const { body } = await book('09:00')
  assert.ok(!('price' in body) && !('end' in body))
})

test('un horaire hors grille, fermé ou passé est refusé', async () => {
  assert.equal((await book('09:07')).status, 409)
  assert.equal((await book('20:00')).status, 409)
  assert.equal((await book('09:00', { start: '2020-01-01T09:00' })).status, 409)
  await call('POST', '/admin/closures', { startDate: date, endDate: date })
  assert.deepEqual(await slots(), [])
})

test('un champ rempli tout seul par le navigateur ne bloque pas la cliente', async () => {
  assert.equal((await book('09:00', { website: 'https://exemple.com' })).status, 201)
})

test('trois demandes en attente au maximum par téléphone', async () => {
  const phone = '0197000000'
  for (let i = 0; i < 3; i++) assert.equal((await book('09:00', { phone })).status, 201)
  assert.equal((await book('09:00', { phone })).status, 429)
  // La limite tient aussi quand les demandes arrivent en même temps.
  const together = await Promise.all(Array.from({ length: 6 }, () => book('09:00', { phone: '0197000001' })))
  assert.equal(together.filter((x) => x.status === 201).length, 3)
})

test('sans réponse 12 h avant, la demande expire et ne peut plus être confirmée', async () => {
  const { body } = await book('09:00')
  await setStart(body.token, nowMin(tz) + 12 * 60 + 5)
  assert.equal((await call('GET', `/bookings/${body.token}`)).body.status, 'pending')
  await setStart(body.token, nowMin(tz) + 12 * 60 - 5)
  assert.equal((await call('GET', `/bookings/${body.token}`)).body.status, 'expired')
  assert.equal((await call('POST', (await statusUrl(body.token)), { status: 'confirmed' })).body.code, 'STALE')
})

test('confirmer, puis annuler côté cliente seulement avant le délai', async () => {
  const { body } = await book('09:00')
  const url = await statusUrl(body.token)
  assert.equal((await call('POST', url, { status: 'done' })).status, 409)
  assert.equal((await call('POST', url, { status: 'confirmed' })).body.status, 'confirmed')
  assert.equal((await call('POST', url, { status: 'done' })).status, 409)
  await setStart(body.token, nowMin(tz) + 23 * 60)
  assert.equal((await call('POST', `/bookings/${body.token}/cancel`)).status, 409)
  await setStart(body.token, nowMin(tz) + 25 * 60)
  assert.equal((await call('POST', `/bookings/${body.token}/cancel`)).body.status, 'cancelled')
})

test("l'admin peut sortir des horaires s'il le demande", async () => {
  const manual = { serviceId, start: `${date}T19:00`, name: 'Par téléphone', phone: '0197000000' }
  assert.equal((await call('POST', '/admin/bookings', manual)).body.code, 'CLOSED')
  assert.equal((await call('POST', '/admin/bookings', { ...manual, force: true })).body.status, 'confirmed')
})

test("l'espace admin est fermé sans session, et les requêtes d'un autre site sont refusées", async () => {
  const closed = [
    ['GET', '/admin/me'], ['GET', '/admin/bookings?scope=pending'], ['PUT', '/admin/settings'],
    ['POST', '/admin/services'], ['POST', `/admin/services/${serviceId}/media`], ['DELETE', `/admin/services/${serviceId}`],
  ]
  for (const [method, url] of closed) {
    assert.equal((await call(method, url, undefined, { cookie: '' })).status, 401, url)
  }
  assert.equal((await call('POST', '/admin/logout', undefined, { 'X-Salon': '' })).status, 403)
  assert.equal((await call('POST', '/admin/login', { email: 'a@b.co', password: 'faux' })).status, 401)
  assert.equal((await call('GET', '/bookings/inconnu')).status, 404)
})

test('la vue publique ne montre ni téléphone ni message', async () => {
  const { body } = await book('09:00', { message: 'secret' })
  assert.ok(!('phone' in body) && !('message' in body) && !('id' in body))
})

test('seules de vraies images et vidéos sont acceptées', async () => {
  const send = (bytes: Buffer, name: string) => {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(bytes)], { type: 'image/png' }), name)
    return call('POST', `/admin/services/${serviceId}/media`, form)
  }
  assert.equal((await send(Buffer.from('<script>alert(1)</script>'), 'a.png')).status, 415)
  const ok = await send(Buffer.from('89504e470d0a1a0a0000000000000000', 'hex'), '../../evil.html')
  assert.equal(ok.status, 201)
  assert.match(ok.body.media[0].url, /^\/uploads\/[\w-]+\.png$/)
  assert.equal((await call('DELETE', `/admin/media/${ok.body.media[0].id}`)).status, 200)
  assert.deepEqual(readdirSync(path.join(dir, 'uploads')), [])
  assert.deepEqual(readdirSync(path.join(dir, 'tmp')), [])
})

test('reporter confirme, et prévient si c’est fermé', async () => {
  const a = (await book('08:00', { optionIds: [optionId] })).body
  const b = (await book('14:00')).body
  const url = (await statusUrl(a.token)).replace('status', 'reschedule')
  const move = (time: string, force = false) => call('POST', url, { start: `${date}T${time}`, force })
  const moved = await move('08:30')
  assert.equal(moved.body.status, 'confirmed')
  assert.equal((await call('GET', `/bookings/${a.token}`)).body.start, `${date}T08:30`)
  assert.equal((await move('14:00')).status, 200)
  assert.equal((await move('19:00')).body.code, 'CLOSED')
  assert.equal((await call('POST', url, { start: '2020-01-01T09:00' })).status, 400)
  assert.equal((await move('19:00', true)).status, 200)
  await call('POST', `/bookings/${b.token}/cancel`)
  assert.equal((await call('POST', (await statusUrl(b.token)).replace('status', 'reschedule'), { start: `${date}T09:00` })).body.code, 'STALE')
})

test('le calendrier montre les rendez-vous de la période, sans les annulés', async () => {
  const kept = (await book('08:00')).body
  const gone = (await book('13:00')).body
  await call('POST', `/bookings/${gone.token}/cancel`)
  const get = async (from: number, days: number) =>
    (await call('GET', `/admin/calendar?from=${formatDate(from)}&days=${days}`)).body.bookings.map((x: any) => x.token)
  assert.deepEqual(await get(openDay, 1), [kept.token])
  assert.deepEqual(await get(openDay + DAY, 7), [])
  assert.equal((await call('GET', `/admin/calendar?from=${date}&days=400`)).status, 400)
  assert.equal((await call('GET', `/admin/calendar?from=${date}&days=7`, undefined, { cookie: '' })).status, 401)
})

test('les rappels listent les confirmés d’aujourd’hui et demain, et un report remet le rappel à faire', async () => {
  const now = nowMin(tz)
  const midnight = now - (now % DAY)
  const make = async (start: number, confirm = true) => {
    const { token } = (await book('09:00')).body
    if (confirm) await call('POST', (await statusUrl(token)), { status: 'confirmed' })
    await setStart(token, start)
    return token as string
  }
  const tomorrow = await make(midnight + DAY + 1439)
  await make(midnight + 2 * DAY)
  await make(now - 1)
  await make(midnight + DAY + 1438, false)
  const list = async () => (await call('GET', '/admin/todo')).body.reminders
  assert.deepEqual((await list()).map((x: any) => [x.token, x.reminded]), [[tomorrow, false]])
  const mark = async (reminded: boolean) => call('POST', (await statusUrl(tomorrow)).replace('status', 'reminded'), { reminded })
  assert.equal((await mark(true)).status, 200)
  assert.equal((await list())[0].reminded, true)
  await call('POST', (await statusUrl(tomorrow)).replace('status', 'reschedule'), { start: `${formatDate(midnight + DAY)}T23:58`, force: true })
  assert.equal((await list())[0].reminded, false)
  await call('POST', `/admin/bookings/${(await list())[0].id}/status`, { status: 'cancelled' })
  assert.deepEqual(await list(), [])
  assert.equal((await mark(true)).body.code, 'STALE')
  assert.equal((await call('GET', '/admin/todo', undefined, { cookie: '' })).status, 401)
})

test('l’ancienne base SQLite est copiée sans perte, une seule fois', async () => {
  const file = path.join(dir, 'ancienne.db')
  const old = new DatabaseSync(file)
  old.exec(`
    CREATE TABLE admins (id INTEGER, email TEXT, password_hash TEXT);
    CREATE TABLE services (id INTEGER, name TEXT, description TEXT, duration_min INTEGER, price INTEGER, active INTEGER);
    CREATE TABLE service_options (id INTEGER, service_id INTEGER, name TEXT, extra_price INTEGER, extra_min INTEGER);
    CREATE TABLE media (id INTEGER, service_id INTEGER, kind TEXT, filename TEXT);
    CREATE TABLE opening_hours (weekday INTEGER, is_open INTEGER, open_min INTEGER, close_min INTEGER);
    CREATE TABLE closures (id INTEGER, start_date TEXT, end_date TEXT, reason TEXT);
    CREATE TABLE bookings (id INTEGER, token TEXT, service_id INTEGER, service_name TEXT, options TEXT, price INTEGER,
      name TEXT, phone TEXT, message TEXT, start_min INTEGER, end_min INTEGER, status TEXT, reason TEXT, created_at TEXT, reminded INTEGER);
    CREATE TABLE themes (id INTEGER, name TEXT, occasion TEXT, look TEXT, is_default INTEGER, logo TEXT, banner TEXT, start_date TEXT, end_date TEXT);
    CREATE TABLE settings (id INTEGER, json TEXT);
    INSERT INTO services VALUES (4, 'Nattes', '', 60, 5000, 1);
    INSERT INTO service_options VALUES (9, 4, 'Longues', 0, 0);
    INSERT INTO media VALUES (7, 4, 'image', 'a.jpg');
    INSERT INTO opening_hours VALUES (0, 1, 600, 700);
    INSERT INTO bookings VALUES (12, 't', 4, 'Nattes', '["Longues"]', 1, 'n', 'p', '', 1, 2, 'confirmed', '', '', 1);
    INSERT INTO themes VALUES (3, 'Base', NULL, '{"welcome":"Salut"}', 1, NULL, NULL, NULL, NULL);
    INSERT INTO settings VALUES (1, '{"salonName":"Chez Awa"}')`)
  old.close()
  const empty = await connect(mongo.getUri('copie'))
  await migrate(file, empty)
  await assert.rejects(migrate(file, empty), /contient déjà/)
  await empty.close()
  // L'ouverture normale complète les horaires manquants, sans toucher à ce qui a été copié.
  const copy = await openDb(mongo.getUri('copie'))
  assert.equal((await getSettings(copy)).salonName, 'Chez Awa')
  assert.deepEqual((await getService(copy, 4, true)).options, [{ id: 9, name: 'Longues' }])
  assert.partialDeepStrictEqual(await copy.bookings.findOne(), { _id: 12, options: ['Longues'], reminded: true })
  assert.equal(await copy.themes.countDocuments(), 1)
  assert.equal((await copy.hours.findOne({ _id: 0 }))!.open_min, 600)
  assert.equal(await copy.hours.countDocuments(), 7)
  assert.equal(await nextId(copy, 'bookings'), 13)
  await copy.close()
})

test('les dates conseillées suivent le calendrier', () => {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  assert.deepEqual([2024, 2025, 2026, 2027, 2038].map((y) => day(easter(y))),
    ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25'])
  assert.deepEqual(suggest('noel', '2026-12-21'), { startDate: '2026-12-21', endDate: '2026-12-26' })
  assert.deepEqual(suggest('noel', '2026-12-27'), { startDate: '2027-12-01', endDate: '2027-12-26' })
  assert.deepEqual(suggest('nouvel-an', '2027-01-02'), { startDate: '2027-01-02', endDate: '2027-01-03' })
  assert.deepEqual(suggest('meres', '2026-01-01'), { startDate: '2026-05-24', endDate: '2026-05-31' })
})

test('un thème s’active à ses dates, refuse un chevauchement, puis laisse la place au thème par défaut', async () => {
  const today = nowMin(tz) - (nowMin(tz) % DAY)
  const at = (days: number) => formatDate(today + days * DAY)
  const list = (await call('GET', '/admin/themes')).body
  const [base, noel, nouvelAn] = list
  assert.equal(list.length, 7)
  assert.ok(base.isDefault && base.isActive)
  const shown = async () => (await call('GET', '/salon', undefined, { cookie: '' })).body.theme.colors.primary
  const plan = (id: number, a: number, b: number) =>
    call('PUT', `/admin/themes/${id}/period`, { startDate: at(a), endDate: at(b) })

  assert.equal((await plan(noel.id, 0, 3)).body.isActive, true)
  assert.equal(await shown(), noel.colors.primary)
  const clash = await plan(nouvelAn.id, 3, 8)
  assert.equal(clash.body.code, 'OVERLAP')
  assert.match(clash.body.error, /Noël/)
  assert.equal((await plan(nouvelAn.id, 4, 8)).body.isActive, false)
  assert.equal((await plan(noel.id, 0, 2)).status, 200)
  assert.equal((await plan(noel.id, -5, -1)).status, 400)
  assert.equal((await plan(base.id, 20, 21)).status, 409)
  // Le lendemain de la fin, le thème par défaut revient sans aucune action.
  await db.themes.updateOne({ _id: noel.id }, { $set: { start_date: at(-5), end_date: at(-1) } })
  assert.equal(await shown(), base.colors.primary)
  assert.equal((await call('DELETE', `/admin/themes/${base.id}`)).status, 409)
})

test('un thème n’accepte que des valeurs sûres, et une image partagée survit à la suppression d’une copie', async () => {
  const [, noel] = (await call('GET', '/admin/themes')).body
  const save = (patch: object) => call('PUT', `/admin/themes/${noel.id}`, { ...noel, ...patch })
  assert.equal((await save({})).status, 200)
  assert.equal((await save({ colors: { ...noel.colors, text: 'red;}body{display:none' } })).status, 400)
  assert.equal((await save({ titleFont: 'url(evil)' })).status, 400)
  const send = (hex: string) => {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(Buffer.from(hex, 'hex'))]), 'a')
    return call('POST', `/admin/themes/${noel.id}/banner`, form)
  }
  assert.equal((await send('1a45dfa30000000000000000')).status, 415)
  assert.match((await send('89504e470d0a1a0a00000000')).body.bannerUrl, /\.png$/)
  const uploads = () => readdirSync(path.join(dir, 'uploads')).length
  const copy = (await call('POST', `/admin/themes/${noel.id}/duplicate`)).body
  assert.equal(copy.startDate, null)
  assert.equal((await call('DELETE', `/admin/themes/${copy.id}`)).status, 200)
  assert.equal(uploads(), 1)
  assert.equal((await call('DELETE', `/admin/themes/${noel.id}/banner`)).body.bannerUrl, null)
  assert.equal(uploads(), 0)
  assert.equal((await call('GET', '/admin/themes', undefined, { cookie: '' })).status, 401)
})

test('les réglages incohérents sont refusés', async () => {
  const s = await getSettings(db)
  assert.equal((await call('PUT', '/admin/settings', { ...s, confirmHours: 48, leadHours: 24 })).status, 400)
  assert.equal((await call('PUT', '/admin/settings', { ...s, timeZone: 'Mars/Base' })).status, 400)
})
