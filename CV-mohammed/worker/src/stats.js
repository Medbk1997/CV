// Mesure d'audience anonyme du portfolio.
// - Aucun cookie, aucune adresse IP stockée, aucun identifiant durable.
// - « visitor » = empreinte quotidienne : SHA-256(sel secret + jour + IP + navigateur), tronquée.
//   Le jour fait partie du calcul : un même visiteur n'est pas reconnaissable d'un jour à l'autre.
// - Données conservées 13 mois au plus (purge automatique).
import { DASHBOARD_HTML } from './dashboard.js';

const PAGES = ['portfolio', 'cv'];
const EVENTS = ['pdf', 'assistant', 'offre', 'email', 'linkedin', 'galaxie'];
const RETENTION_DAYS = 395;

const parisDay = (ts) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date(ts));

function device(ua) {
  if (/iPad|Tablet|Nexus 7|SM-T/i.test(ua)) return 'tablette';
  if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile';
  return 'ordinateur';
}

function browser(ua) {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/CriOS|Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Autre';
}

// Provenance : paramètre ?src= en priorité (qr, cv-pdf, linkedin…), sinon domaine du référent.
function source(src, ref) {
  const clean = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40);
  if (src) return clean(src) || 'direct';
  if (!ref) return 'direct';
  let host;
  try { host = new URL(ref).hostname.replace(/^www\./, ''); } catch { return 'direct'; }
  if (host === 'medbk1997.github.io') return 'interne';
  if (/(^|\.)linkedin\.com$|^lnkd\.in$/.test(host)) return 'linkedin';
  if (/(^|\.)google\./.test(host)) return 'google';
  if (/(^|\.)bing\.com$/.test(host)) return 'bing';
  if (/(^|\.)(mail\.google|outlook\.live|outlook\.office)\.com$/.test(host)) return 'e-mail';
  return clean(host);
}

async function visitorHash(env, day, ip, ua) {
  const data = new TextEncoder().encode(`${env.VISITOR_SALT || ''}|${day}|${ip}|${ua}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const isBot = (ua) => !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|curl|wget|python|axios|node-fetch/i.test(ua);

export async function recordHit(request, env) {
  if (!env.STATS_DB) return new Response(null, { status: 204 });
  const ua = request.headers.get('User-Agent') || '';
  if (isBot(ua)) return new Response(null, { status: 204 });
  let p;
  try { p = JSON.parse((await request.text()).slice(0, 2000)); } catch { return new Response(null, { status: 400 }); }
  const type = p.t === 'event' ? 'event' : 'pageview';
  const page = PAGES.includes(p.page) ? p.page : 'portfolio';
  const name = type === 'event' && EVENTS.includes(p.name) ? p.name : null;
  if (type === 'event' && !name) return new Response(null, { status: 400 });
  const ts = Date.now(), day = parisDay(ts);
  const ip = request.headers.get('CF-Connecting-IP') || '';
  const cf = request.cf || {};
  await env.STATS_DB.prepare(
    'INSERT INTO events (ts, day, type, name, page, source, country, city, device, browser, visitor) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  ).bind(ts, day, type, name, page, type === 'pageview' ? source(p.src, p.ref) : null,
    cf.country || null, cf.city || null, device(ua), browser(ua), await visitorHash(env, day, ip, ua)).run();
  return new Response(null, { status: 204 });
}

// Comparaison à temps constant du mot de passe.
async function authorized(request, env) {
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.STATS_PASSWORD || !given) return false;
  const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([h(given), h(env.STATS_PASSWORD)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function getStats(request, env) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  if (!(await authorized(request, env))) return new Response(JSON.stringify({ error: 'Mot de passe incorrect.' }), { status: 401, headers });
  const days = Math.min(365, Math.max(1, parseInt(new URL(request.url).searchParams.get('days') || '30', 10) || 30));
  const now = Date.now();
  const from = parisDay(now - (days - 1) * 86400000);
  const db = env.STATS_DB;
  await db.prepare('DELETE FROM events WHERE ts < ?').bind(now - RETENTION_DAYS * 86400000).run();

  const all = (sql, ...args) => db.prepare(sql).bind(...args).all().then((r) => r.results);
  const pv = "type='pageview' AND day >= ?";
  const [daily, sources, countries, cities, devices, browsers, pages, actions, recent, totals] = await Promise.all([
    all(`SELECT day, COUNT(*) AS visites, COUNT(DISTINCT visitor) AS visiteurs FROM events WHERE ${pv} GROUP BY day ORDER BY day`, from),
    all(`SELECT source AS k, COUNT(DISTINCT day||visitor) AS n FROM events WHERE ${pv} GROUP BY source ORDER BY n DESC LIMIT 12`, from),
    all(`SELECT country AS k, COUNT(DISTINCT day||visitor) AS n FROM events WHERE ${pv} GROUP BY country ORDER BY n DESC LIMIT 12`, from),
    all(`SELECT city || ' (' || IFNULL(country,'?') || ')' AS k, COUNT(DISTINCT day||visitor) AS n FROM events WHERE ${pv} AND city IS NOT NULL GROUP BY city, country ORDER BY n DESC LIMIT 12`, from),
    all(`SELECT device AS k, COUNT(DISTINCT day||visitor) AS n FROM events WHERE ${pv} GROUP BY device ORDER BY n DESC`, from),
    all(`SELECT browser AS k, COUNT(DISTINCT day||visitor) AS n FROM events WHERE ${pv} GROUP BY browser ORDER BY n DESC`, from),
    all(`SELECT page AS k, COUNT(*) AS n FROM events WHERE ${pv} GROUP BY page ORDER BY n DESC`, from),
    all("SELECT name AS k, COUNT(*) AS n FROM events WHERE type='event' AND day >= ? GROUP BY name ORDER BY n DESC", from),
    all(`SELECT day, visitor, MIN(ts) AS debut, MAX(ts) AS fin,
           MAX(CASE WHEN type='pageview' THEN source END) AS source, MAX(country) AS country, MAX(city) AS city,
           MAX(device) AS device, MAX(browser) AS browser,
           SUM(type='pageview') AS pages, GROUP_CONCAT(CASE WHEN type='event' THEN name END) AS actions
         FROM events WHERE day >= ? GROUP BY day, visitor ORDER BY debut DESC LIMIT 30`, from),
    all(`SELECT COUNT(*) AS visites, COUNT(DISTINCT day||visitor) AS visiteurs FROM events WHERE ${pv}`, from),
  ]);
  return new Response(JSON.stringify({ days, from, totals: totals[0], daily, sources, countries, cities, devices, browsers, pages, actions, recent }), { headers });
}

export function dashboard() {
  return new Response(DASHBOARD_HTML, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}
