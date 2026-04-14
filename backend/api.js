/**
 * 🗂 프롬프트 관리 앱 백엔드 v1.0
 * 연령 × 영역별 필수 프롬프트 관리
 * 스파크 계획안 생성 시 자동 포함되는 지시문
 *
 * 그룹웨어 패턴 준수
 */
const express = require('express');
const fs      = require('fs-extra');
const path    = require('path');
const crypto  = require('crypto');

// fetch 호환성 (Node 18+ native fetch 우선, fallback: node-fetch)
let _fetch = globalThis.fetch;
if (!_fetch) {
  try { _fetch = require('node-fetch'); }
  catch (e) { console.warn('[경고] node-fetch 없음. npm install node-fetch@3'); }
}

const app  = express();
const PORT = process.env.PORT || 4022;

const DATA_DIR = process.env.DATA_DIR || require('path').join(__dirname, '../prompt-manager-data');
const AUTH_CFG = path.join(__dirname, 'auth_config.json');
const IP_CFG   = path.join(__dirname, 'ip_config.json');
const PROMPTS_FILE = path.join(DATA_DIR, 'prompts.json');

try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (_) {}

// ── IP 제한 ──────────────────────────────────────────────
function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return fwd ? fwd.split(',')[0].trim() : (req.socket?.remoteAddress || req.ip);
}
app.use((req, res, next) => {
  try {
    let cfg = { enabled: false, allowedIPs: [] };
    if (fs.existsSync(IP_CFG)) cfg = JSON.parse(fs.readFileSync(IP_CFG, 'utf8'));
    if (!cfg.enabled) return next();
    const ip = getClientIp(req).replace('::ffff:', '');
    const norm = ip === '::1' ? '127.0.0.1' : ip;
    if (cfg.allowedIPs.includes(norm) || norm === '127.0.0.1') return next();
    return res.status(404).send('Not Found');
  } catch { next(); }
});

// ── 인증 ─────────────────────────────────────────────────
const SESSION_TTL = 24 * 60 * 60 * 1000;

// ── 세션 영속 저장 ─────────────────────────────────────────
const SESSION_FILE = path.join(DATA_DIR, 'sessions.json');
let _sessions = new Map();
function loadSessions() {
  try {
    if (require('fs').existsSync(SESSION_FILE)) {
      const raw = JSON.parse(require('fs').readFileSync(SESSION_FILE, 'utf8'));
      const now = Date.now();
      _sessions = new Map(Object.entries(raw).filter(([,s]) => now - s.createdAt < SESSION_TTL));
    }
  } catch(_) {}
}
function saveSessions() {
  try {
    const obj = {}; _sessions.forEach((v,k) => { obj[k]=v; });
    require('fs').writeFileSync(SESSION_FILE, JSON.stringify(obj));
  } catch(_) {}
}
loadSessions();
const sessions = {
  has: k     => _sessions.has(k),
  get: k     => _sessions.get(k),
  set: (k,v) => { _sessions.set(k,v); saveSessions(); },
  delete: k  => { _sessions.delete(k); saveSessions(); },
  entries: () => _sessions.entries(),
};
function genToken() { return crypto.randomBytes(32).toString('hex'); }
function requireAuth(req, res, next) {
  const t = req.headers['x-auth-token'];
  if (!t || !sessions.has(t)) return res.status(401).json({ error: '로그인 필요' });
  const s = sessions.get(t);
  if (Date.now() - s.createdAt > SESSION_TTL) { sessions.delete(t); return res.status(401).json({ error: '세션 만료' }); }
  req.user = s; next();
}

app.use(express.json({ limit: '10mb' }));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type,x-auth-token');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// 앱매니저 프록시 경유 시 /api 접두어 제거
// detectBase()가 /api/apps/{slug}/api 로 호출 → 앱매니저가 /api/apps/{slug} 제거 → /api/xxx 도달
app.use((req, res, next) => {
  if (req.url.startsWith('/api/')) {
    req.url = req.url.slice(4); // '/api' 제거
  }
  next();
});

// ── 데이터 헬퍼 ──────────────────────────────────────────
async function loadPrompts() {
  try {
    if (await fs.pathExists(PROMPTS_FILE)) return await fs.readJson(PROMPTS_FILE);
  } catch {}
  return {};
  // 구조: { [ageId_areaId]: { versions: [...], activeVersion: 'v1' } }
}
async function savePrompts(data) {
  await fs.ensureDir(DATA_DIR);
  await fs.writeJson(PROMPTS_FILE, data, { spaces: 2 });
}

// ── 인증 ─────────────────────────────────────────────────
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    let cfg = { appManagerURL: 'http://localhost:3001', appManagerLoginPath: '/api/admin/login' };
    if (await fs.pathExists(AUTH_CFG)) cfg = await fs.readJson(AUTH_CFG);
    const { default: fetch } = await import('node-fetch');
    const r = await fetch(cfg.appManagerURL + cfg.appManagerLoginPath, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.ok && data.token) {
      const token = genToken();
      sessions.set(token, { username, role: data.role || 'admin', createdAt: Date.now() });
      return res.json({ success: true, token, user: { username, role: data.role || 'admin' } });
    }
    return res.status(401).json({ error: data.error || '인증 실패' });
  } catch (err) {
    if (!process.env.APP_MANAGER_AUTH_URL && username === 'admin' && password === 'admin1234') {
      console.warn('[⚠️ 보안경고] 기본 비번(admin1234) 사용 중. 운영 배포 전 비번 변경 필요');
      const token = genToken();
      sessions.set(token, { username, role: 'admin', createdAt: Date.now() });
      return res.json({ success: true, token, user: { username, role: 'admin' } });
    }
    return res.status(500).json({ error: '인증 서버 연결 실패' });
  }
});
app.post('/logout', requireAuth, (req, res) => { sessions.delete(req.headers['x-auth-token']); res.json({ success: true }); });
app.get('/auth/check', (req, res) => {
  const t = req.headers['x-auth-token'];
  if (!t || !sessions.has(t)) return res.json({ isLoggedIn: false });
  const s = sessions.get(t);
  if (Date.now() - s.createdAt > SESSION_TTL) { sessions.delete(t); return res.json({ isLoggedIn: false }); }
  res.json({ isLoggedIn: true, user: { username: s.username, role: s.role } });
});

// ════════════════════════════════════════════════════════
// 프롬프트 CRUD
// key = ageId + '__' + areaId  예: infant_1__inf_language
// ════════════════════════════════════════════════════════

/** 전체 프롬프트 목록 */
app.get('/prompts', requireAuth, async (req, res) => {
  try { res.json(await loadPrompts()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

/** 특정 키의 프롬프트 (스파크에서 호출 — 인증 없이도 접근 가능하게 별도 공개 엔드포인트) */
app.get('/prompts/:key', async (req, res) => {
  try {
    const prompts = await loadPrompts();
    const entry   = prompts[req.params.key];
    if (!entry) return res.json({ exists: false, prompt: null });
    const active = entry.versions?.find(v => v.id === entry.activeVersion) || entry.versions?.[0];
    res.json({ exists: true, key: req.params.key, activeVersion: entry.activeVersion, prompt: active || null });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** 스파크 일괄 조회 — ageId로 해당 연령의 모든 영역 프롬프트 한번에 반환 */
app.get('/prompts-by-age/:ageId', async (req, res) => {
  try {
    const prompts = await loadPrompts();
    const ageId   = req.params.ageId;
    const result  = {};
    for (const [key, entry] of Object.entries(prompts)) {
      if (!key.startsWith(ageId + '__')) continue;
      const active = entry.versions?.find(v => v.id === entry.activeVersion) || entry.versions?.[0];
      if (active) result[key] = { activeVersion: entry.activeVersion, prompt: active };
    }
    res.json({ ageId, prompts: result });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** 버전 추가 또는 업데이트 */
app.post('/prompts/:key/versions', requireAuth, async (req, res) => {
  try {
    const { content, sampleOutput, label, setActive } = req.body;
    if (!content) return res.status(400).json({ error: '프롬프트 내용 필요' });

    const prompts = await loadPrompts();
    if (!prompts[req.params.key]) prompts[req.params.key] = { versions: [], activeVersion: null };

    const entry     = prompts[req.params.key];
    const vNum      = (entry.versions.length + 1);
    const versionId = 'v' + vNum;
    const version   = {
      id:           versionId,
      label:        label || ('버전 ' + vNum),
      content,
      sampleOutput: sampleOutput || '',
      createdAt:    new Date().toISOString(),
    };
    entry.versions.push(version);
    if (setActive || !entry.activeVersion) entry.activeVersion = versionId;

    await savePrompts(prompts);
    res.json({ success: true, version, activeVersion: entry.activeVersion });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** 버전 수정 */
app.put('/prompts/:key/versions/:versionId', requireAuth, async (req, res) => {
  try {
    const { content, sampleOutput, label } = req.body;
    const prompts = await loadPrompts();
    const entry   = prompts[req.params.key];
    if (!entry) return res.status(404).json({ error: '없음' });
    const idx = entry.versions.findIndex(v => v.id === req.params.versionId);
    if (idx < 0) return res.status(404).json({ error: '버전 없음' });
    entry.versions[idx] = { ...entry.versions[idx], content, sampleOutput, label, updatedAt: new Date().toISOString() };
    await savePrompts(prompts);
    res.json({ success: true, version: entry.versions[idx] });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** 적용 버전 변경 */
app.put('/prompts/:key/active', requireAuth, async (req, res) => {
  try {
    const { versionId } = req.body;
    const prompts = await loadPrompts();
    const entry   = prompts[req.params.key];
    if (!entry) return res.status(404).json({ error: '없음' });
    if (!entry.versions.find(v => v.id === versionId)) return res.status(404).json({ error: '버전 없음' });
    entry.activeVersion = versionId;
    await savePrompts(prompts);
    res.json({ success: true, activeVersion: versionId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** 버전 삭제 */
app.delete('/prompts/:key/versions/:versionId', requireAuth, async (req, res) => {
  try {
    const prompts = await loadPrompts();
    const entry   = prompts[req.params.key];
    if (!entry) return res.status(404).json({ error: '없음' });
    entry.versions = entry.versions.filter(v => v.id !== req.params.versionId);
    if (entry.activeVersion === req.params.versionId) {
      entry.activeVersion = entry.versions[entry.versions.length - 1]?.id || null;
    }
    await savePrompts(prompts);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/** 프롬프트 키 전체 삭제 */
app.delete('/prompts/:key', requireAuth, async (req, res) => {
  try {
    const prompts = await loadPrompts();
    delete prompts[req.params.key];
    await savePrompts(prompts);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ════════════════════════════════════════════════════════
// AI 추천 — 연령×영역에 맞는 프롬프트 자동 생성
// ════════════════════════════════════════════════════════
app.post('/ai/recommend-prompt', requireAuth, async (req, res) => {
  const { ageId, ageLabel, areaId, areaLabel, ageType, existingVersions } = req.body;
  if (!ageId || !areaId) return res.status(400).json({ error: 'ageId, areaId 필요' });

  const isInfant = ageType === 'INFANT';
  const context  = existingVersions?.length
    ? ('기존 버전들:\n' + existingVersions.map((v, i) => `[${v.label}]\n${v.content}`).join('\n\n'))
    : '';
  const system = '당신은 유아교육 전문가입니다. 놀이계획안 생성 AI 프롬프트를 작성합니다. 반드시 JSON만 반환하세요.';
  const userMsg = `연령: ${ageLabel} (${isInfant ? '영아' : '유아'})
영역: ${areaLabel}
${isInfant ? '영아 수준: 1수준 / 2수준 / 1-2수준공통 / 1-2수준단계별' : ''}
${context ? context + '\n\n위 기존 버전을 참고하여 더 나은 버전을 작성하세요.' : ''}

이 연령과 영역의 놀이계획안 생성 시 AI가 반드시 지켜야 할 필수 지시 프롬프트를 작성하세요.
지시 내용에는: 발달 특성 반영, 언어 수준, 활동 강도, 주의사항, 문장 톤 등을 포함하세요.

다음 JSON으로 반환:
{
  "label": "버전 제목 (간결하게)",
  "content": "필수 지시 프롬프트 내용 (한국어, 구체적으로)",
  "sampleOutput": "이 프롬프트 적용 시 계획안 예시 한 단계 (50자 내외)"
}`;

  const { default: fetch } = await import('node-fetch');

  async function callDirect(key) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 1500, system, messages: [{ role: 'user', content: userMsg }] }),
    });
    const d = await r.json();
    return d.content?.map(c => c.text || '').join('') || '';
  }

  try {
    let raw = '';
    // 앱매니저 AI 프록시 우선 시도
    const AM_URL = process.env.APP_MANAGER_AI_URL || 'http://localhost:3000/ai/generate';
    try {
      const r = await fetch(AM_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: userMsg }], system, max_tokens: 1500 }),
        timeout: 8000,
      });
      if (r.ok) { const d = await r.json(); raw = d.content || ''; }
      else throw new Error('proxy_fail');
    } catch (_) {
      // 폴백: 직접 호출
      const KEY = process.env.ANTHROPIC_API_KEY;
      if (!KEY) return res.status(503).json({ error: '앱매니저 AI 프록시 연결 실패. 앱매니저 실행 또는 ANTHROPIC_API_KEY 설정 필요' });
      raw = await callDirect(KEY);
    }
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('JSON 파싱 실패: ' + raw.slice(0, 80));
    res.json({ success: true, recommended: JSON.parse(m[0]) });
  } catch (e) { res.status(500).json({ error: 'AI 추천 실패: ' + e.message }); }
});

app.get('/health', (req, res) => res.json({ ok: true, app: '프롬프트 관리', version: '1.0', time: new Date().toISOString() }));

app.listen(PORT, () => {
  console.log('╔══════════════════════════════════════╗');
  console.log('║  🗂 프롬프트 관리 앱 v1.0             ║');
  console.log('║  포트: ' + PORT + '                          ║');
  console.log('╚══════════════════════════════════════╝');
});
