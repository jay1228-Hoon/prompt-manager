/**
 * MainPage — Ant Design 리뉴얼
 * 연령×영역 매트릭스 + 프롬프트 편집 패널
 */
import { useState, useEffect, useCallback } from 'react'
import { useStore } from '../store.js'
import { AGE_GROUPS, INFANT_AREAS, TODDLER_AREAS } from '../areas.js'
import PromptEditor from '../components/prompt/PromptEditor.jsx'
import {
  ConfigProvider, Layout, Typography, Avatar, Dropdown,
  Tag, Badge, Button, Tabs, Tooltip, Alert, theme,
} from 'antd'
import {
  LogoutOutlined, UserOutlined, AppstoreOutlined,
  ArrowLeftOutlined, ToolOutlined, InfoCircleOutlined,
  BookOutlined, SaveOutlined, HistoryOutlined, TagOutlined,
} from '@ant-design/icons'

const { Header, Sider, Content } = Layout
const { Text } = Typography

// ── 헬퍼 ──────────────────────────────────────────────────
function getSparkApiBase() { return '/api/apps/spark' }
function getToken() { try { return localStorage.getItem('pm_token') } catch { return null } }
function sparkApi(path, opts={}) {
  const token = getToken()
  return fetch(getSparkApiBase()+path, {
    headers: {
      'Content-Type':'application/json',
      ...(token ? { 'x-auth-token': token } : {}),
      'x-internal-key': 'chanjin-internal-2025',   // PM→Spark 내부 통신 키
      ...(opts.headers||{})
    },
    ...opts,
  }).then(r => r.json())
}
function parseReviewContext() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('from') !== 'review') return null
  return {
    ageId:   params.get('ageId')   || '',
    areaId:  params.get('areaId')  || '',
    planIds: (params.get('planIds')||'').split(',').filter(Boolean),
    memo:    params.get('memo')    || '',
  }
}
function findAgeAndTab(ageId) {
  for (const age of AGE_GROUPS.INFANT.ages)   if (age.id===ageId) return { tab:'INFANT', age }
  for (const age of AGE_GROUPS.TODDLER.ages) if (age.id===ageId) return { tab:'TODDLER', age }
  return null
}
function findArea(areaId, ageType) {
  return (ageType==='INFANT' ? INFANT_AREAS : TODDLER_AREAS).find(a => a.id===areaId) || null
}


// ════════════════════════════════════════════════════════
// 📚 프롬프트 라이브러리 뷰
// 카테고리별로 구분: 놀이공방 | 스파크 시스템 | 스파크 생성 지시문
// ════════════════════════════════════════════════════════
const CATEGORY_META = {
  workshop:      { label:'🔨 놀이공방',        color:'#5D4037', bg:'#FFF8F0', border:'#BCAAA4' },
  spark_system:  { label:'⚡ 스파크 시스템',    color:'#4f46e5', bg:'#eef2ff', border:'#c7d2fe' },
  spark_type:    { label:'📝 스파크 생성 지시문', color:'#0369a1', bg:'#e0f2fe', border:'#bae6fd' },
}

function LibraryView({ library, loading, selected, editContent, setEditContent, saving, onSelect, onSave, onClose }) {
  const [filterCat, setFilterCat] = useState('')

  const categories = ['', 'workshop', 'spark_system', 'spark_type']
  const filtered = filterCat ? library.filter(p => p.category === filterCat) : library

  // 카테고리별 그룹
  const grouped = {}
  filtered.forEach(p => {
    if (!grouped[p.category]) grouped[p.category] = []
    grouped[p.category].push(p)
  })

  return (
    <div style={{ display:'flex', height:'100%', overflow:'hidden' }}>

      {/* 좌: 목록 */}
      <div style={{ width:300, borderRight:'1px solid #e5e7eb', overflow:'auto',
        background:'#fff', flexShrink:0 }}>

        {/* 카테고리 필터 */}
        <div style={{ padding:'10px 12px', borderBottom:'1px solid #e5e7eb', background:'#fafafa' }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#6b7280', marginBottom:6 }}>카테고리 필터</div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:4 }}>
            {categories.map(cat => {
              const meta = cat ? CATEGORY_META[cat] : null
              return (
                <button key={cat||'all'} onClick={() => setFilterCat(cat)}
                  style={{ padding:'3px 8px', borderRadius:10, fontSize:11, fontWeight:600,
                    cursor:'pointer', border:'1.5px solid',
                    background: filterCat===cat ? (meta?.bg||'#eef2ff') : '#fff',
                    color:      filterCat===cat ? (meta?.color||'#4f46e5') : '#6b7280',
                    borderColor: filterCat===cat ? (meta?.border||'#c7d2fe') : '#e5e7eb' }}>
                  {meta ? meta.label : '전체'}
                </button>
              )
            })}
          </div>
        </div>

        {/* 프롬프트 목록 */}
        {loading ? (
          <div style={{ padding:20, textAlign:'center', color:'#9ca3af', fontSize:12 }}>로딩 중...</div>
        ) : (
          Object.entries(grouped).map(([cat, items]) => {
            const meta = CATEGORY_META[cat] || { label:cat, color:'#6b7280', bg:'#f9fafb', border:'#e5e7eb' }
            return (
              <div key={cat}>
                <div style={{ padding:'8px 12px', fontSize:11, fontWeight:700,
                  color:meta.color, background:meta.bg, borderBottom:`1px solid ${meta.border}`,
                  position:'sticky', top:0 }}>
                  {meta.label}
                </div>
                {items.map(item => (
                  <div key={item.key} onClick={() => onSelect(item.key)}
                    style={{ padding:'10px 14px', cursor:'pointer', borderBottom:'1px solid #f3f4f6',
                      background: selected?.key===item.key ? '#eef2ff' : 'transparent',
                      borderLeft: selected?.key===item.key ? '3px solid #4f46e5' : '3px solid transparent',
                      transition:'all .12s' }}>
                    <div style={{ fontSize:12, fontWeight:600, color:'#1e1b4b', marginBottom:2 }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize:11, color:'#9ca3af', marginBottom:4 }}>
                      {item.desc}
                    </div>
                    <div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
                      <span style={{ fontSize:10, color:'#6b7280',
                        background:'#f3f4f6', padding:'1px 5px', borderRadius:4 }}>
                        v{item.version||1}
                      </span>
                      {item.updated_at && (
                        <span style={{ fontSize:10, color:'#9ca3af' }}>
                          {new Date(item.updated_at).toLocaleDateString('ko-KR')}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          })
        )}
      </div>

      {/* 우: 편집 패널 */}
      <div style={{ flex:1, overflow:'auto', padding:20, background:'#f5f3ff' }}>
        {selected ? (
          <div>
            {/* 헤더 */}
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:16, fontWeight:700, color:'#1e1b4b' }}>
                  {selected.label}
                </div>
                <div style={{ fontSize:12, color:'#6b7280', marginTop:2 }}>
                  키: <code style={{ background:'#e0e7ff', padding:'1px 5px',
                    borderRadius:4, fontSize:11 }}>{selected.key}</code>
                  {' '}| 버전 v{selected.version||1}
                  {selected.updated_by && ` | 수정: ${selected.updated_by}`}
                </div>
              </div>
              {(() => {
                const meta = CATEGORY_META[selected.category]
                return meta ? (
                  <span style={{ padding:'4px 10px', borderRadius:10, fontSize:11,
                    fontWeight:700, background:meta.bg, color:meta.color,
                    border:`1px solid ${meta.border}` }}>
                    {meta.label}
                  </span>
                ) : null
              })()}
            </div>

            {/* 설명 */}
            <div style={{ background:'#fff', borderRadius:10, padding:'10px 14px',
              fontSize:12, color:'#6b7280', marginBottom:14,
              border:'1px solid #e0e7ff', lineHeight:1.6 }}>
              ℹ️ {selected.desc}
            </div>

            {/* 사용 안내 (놀이공방 프롬프트는 변수 안내 추가) */}
            {selected.category === 'workshop' && selected.key.includes('user') && (
              <div style={{ background:'#fffbeb', borderRadius:10, padding:'10px 14px',
                fontSize:11, color:'#92400e', marginBottom:14,
                border:'1px solid #fde68a', lineHeight:1.7 }}>
                <strong>사용 가능한 변수:</strong><br/>
                {selected.key.includes('organize') &&
                  '{trendKw} = 트렌드 키워드, {ageNote} = 연령/영역 정보, {memo} = 교사 메모'}
                {selected.key.includes('expand') &&
                  '{protoInfo} = 원형 정보, {trendInfo} = 트렌드, {axesInfo} = 변형 축, {count} = 생성 수'}
                {selected.key.includes('obs_notice') &&
                  '{title} = 놀이명, {introduction} = 도입, {target_ages} = 연령, {nuri_areas} = 누리과정'}
              </div>
            )}
            {selected.category.startsWith('spark_type') && (
              <div style={{ background:'#fffbeb', borderRadius:10, padding:'10px 14px',
                fontSize:11, color:'#92400e', marginBottom:14,
                border:'1px solid #fde68a' }}>
                <strong>사용 가능한 변수:</strong> {'{count}'} = 생성 수량
              </div>
            )}

            {/* 편집 영역 */}
            <div style={{ marginBottom:8, fontSize:12, fontWeight:600, color:'#374151' }}>
              프롬프트 내용 편집
            </div>
            <textarea
              value={editContent}
              onChange={e => setEditContent(e.target.value)}
              rows={20}
              style={{ width:'100%', boxSizing:'border-box', fontFamily:'monospace',
                fontSize:12, padding:'12px', border:'1.5px solid #c7d2fe',
                borderRadius:10, resize:'vertical', lineHeight:1.7,
                background:'#fff', outline:'none' }}
            />

            {/* 저장 버튼 */}
            <div style={{ display:'flex', gap:8, marginTop:10, alignItems:'center' }}>
              <button onClick={onSave} disabled={saving}
                style={{ padding:'10px 20px', borderRadius:10, fontWeight:700,
                  fontSize:13, border:'none', cursor:'pointer',
                  background: saving ? '#c7d2fe' : 'linear-gradient(135deg,#4f46e5,#7c3aed)',
                  color:'#fff' }}>
                {saving ? '저장 중...' : '💾 저장 (즉시 반영)'}
              </button>
              <button onClick={onClose}
                style={{ padding:'10px 16px', borderRadius:10, fontSize:13,
                  border:'1px solid #e5e7eb', cursor:'pointer', background:'#fff', color:'#6b7280' }}>
                닫기
              </button>
              <span style={{ fontSize:11, color:'#9ca3af', marginLeft:4 }}>
                저장 즉시 다음 AI 호출부터 반영됩니다
              </span>
            </div>

            {/* 버전 히스토리 */}
            {selected.history?.length > 0 && (
              <div style={{ marginTop:20 }}>
                <div style={{ fontSize:12, fontWeight:600, color:'#374151', marginBottom:8 }}>
                  📜 변경 이력 (최근 {selected.history.length}개)
                </div>
                {selected.history.map((h, i) => (
                  <div key={i} style={{ background:'#fff', borderRadius:8, padding:'10px 14px',
                    marginBottom:6, border:'1px solid #e5e7eb' }}>
                    <div style={{ fontSize:11, color:'#6b7280', marginBottom:4 }}>
                      v{h.version} | {h.updated_by} | {h.updated_at ? new Date(h.updated_at).toLocaleString('ko-KR') : ''}
                    </div>
                    <pre style={{ fontSize:10, color:'#9ca3af', margin:0, whiteSpace:'pre-wrap',
                      maxHeight:80, overflow:'hidden', fontFamily:'monospace' }}>
                      {(h.content||'').slice(0,200)}{(h.content||'').length > 200 ? '...' : ''}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center',
            height:'100%', flexDirection:'column', gap:14, color:'#a5b4fc' }}>
            <div style={{ fontSize:48 }}>📚</div>
            <div style={{ fontSize:14, color:'#818cf8', fontWeight:600 }}>
              좌측 목록에서 프롬프트를 선택하세요
            </div>
            <div style={{ fontSize:12, color:'#9ca3af', textAlign:'center', lineHeight:1.8 }}>
              🔨 놀이공방 프롬프트 수정 → AIPanel에서 즉시 반영<br/>
              ⚡ 스파크 시스템 수정 → buildMasterPrompt()에서 반영<br/>
              📝 스파크 지시문 수정 → 배치 생성 시 반영
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── 상태 색상 ──────────────────────────────────────────────
const STATUS_STYLE = {
  none:   { bg:'#f8fafc', border:'#e2e8f0', dot:null,      label:'미등록' },
  draft:  { bg:'#fefce8', border:'#fde68a', dot:'#f59e0b', label:'작성중' },
  active: { bg:'#f0fdf4', border:'#86efac', dot:'#16a34a', label:'적용중' },
}

// ── 재생성 비교 모달 ──────────────────────────────────────
function CompareModal({ results, onClose, onApply }) {
  if (!results?.length) return null
  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.55)',
      display:'flex', alignItems:'center', justifyContent:'center', zIndex:2000, padding:16 }}>
      <div style={{ background:'#fff', borderRadius:20, width:'100%', maxWidth:900,
        maxHeight:'88vh', display:'flex', flexDirection:'column',
        boxShadow:'0 24px 64px rgba(0,0,0,0.25)' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid #e5e7eb',
          display:'flex', alignItems:'center', gap:10 }}>
          <Text strong style={{ flex:1, fontSize:16 }}>🔍 재생성 결과 비교</Text>
          <Button size="small" onClick={onClose}>닫기</Button>
          <Button size="small" type="primary" onClick={onApply}
            style={{ background:'#22c55e', border:'none' }}>✅ 이 프롬프트 적용</Button>
        </div>
        <div style={{ flex:1, overflowY:'auto', padding:16 }}>
          {results.map((r, ri) => (
            <div key={r.planId} style={{ marginBottom: ri < results.length-1 ? 20 : 0 }}>
              <div style={{ fontSize:13, fontWeight:700, marginBottom:10,
                padding:'6px 12px', background:'#f8fafc', borderRadius:8,
                border:'1px solid #e5e7eb' }}>
                📋 {r.title} ({r.age_type})
                {r.error && <span style={{ color:'#ef4444', fontSize:11, marginLeft:8 }}>오류: {r.error}</span>}
              </div>
              {!r.error && (
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                  <div>
                    <div style={{ fontSize:11, fontWeight:700, color:'#6b7280', marginBottom:6,
                      padding:'4px 10px', background:'#f3f4f6', borderRadius:6 }}>기존 프롬프트 결과</div>
                    {['observations','notices'].map(type => (
                      <div key={type} style={{ marginBottom:8 }}>
                        <div style={{ fontSize:10, fontWeight:700, color:'#6b7280', marginBottom:3 }}>
                          {type==='observations'?'관찰기록':'알림장'}
                        </div>
                        {(r.existing?.[type]||[]).length > 0
                          ? r.existing[type].map((s,i) => (
                              <div key={i} style={{ fontSize:11, padding:'5px 8px', background:'#f9fafb',
                                borderRadius:6, marginBottom:3, lineHeight:1.6, color:'#374151',
                                border:'1px solid #f3f4f6' }}>{s}</div>
                            ))
                          : <div style={{ fontSize:11, color:'#d1d5db', fontStyle:'italic' }}>문장 없음</div>
                        }
                      </div>
                    ))}
                  </div>
                  <div>
                    <div style={{ fontSize:11, fontWeight:700, color:'#16a34a', marginBottom:6,
                      padding:'4px 10px', background:'#dcfce7', borderRadius:6 }}>✨ 새 프롬프트 결과</div>
                    {['observations','notices'].map(type => (
                      <div key={type} style={{ marginBottom:8 }}>
                        <div style={{ fontSize:10, fontWeight:700, color:'#6b7280', marginBottom:3 }}>
                          {type==='observations'?'관찰기록':'알림장'}
                        </div>
                        {(r.generated?.[type]||[]).map((s,i) => (
                          <div key={i} style={{ fontSize:11, padding:'5px 8px', background:'#f0fdf4',
                            borderRadius:6, marginBottom:3, lineHeight:1.6, color:'#166534',
                            border:'1px solid #bbf7d0' }}>{s}</div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── 메인 ──────────────────────────────────────────────────
export default function MainPage() {
  const user        = useStore(s => s.user)
  const logout      = useStore(s => s.logout)
  const prompts     = useStore(s => s.prompts)
  const loadPrompts = useStore(s => s.loadPrompts)

  const [selected,           setSelected]           = useState(null)
  const [tab,                setTab]                = useState('INFANT')
  const [pageMode,           setPageMode]           = useState('matrix')   // 'matrix' | 'library'
  const [library,            setLibrary]            = useState([])
  const [libLoading,         setLibLoading]         = useState(false)
  const [libSelected,        setLibSelected]        = useState(null)
  const [libEditContent,     setLibEditContent]     = useState('')
  const [libSaving,          setLibSaving]          = useState(false)
  const [reviewCtx,          setReviewCtx]          = useState(null)
  const [planTitles,         setPlanTitles]         = useState([])
  const [compareModal,       setCompareModal]       = useState(false)
  const [compareResults,     setCompareResults]     = useState([])
  const [regenLoading,       setRegenLoading]       = useState(false)
  const [pendingPromptContent, setPendingPromptContent] = useState('')

  useEffect(() => { loadPrompts() }, [])

  async function loadLibrary() {
    setLibLoading(true)
    try {
      const r = await sparkApi('/api/prompt-library', {})
      if (r.success) setLibrary(r.library || [])
    } catch(e) { console.error('라이브러리 로드 실패', e) }
    finally { setLibLoading(false) }
  }

  async function loadLibraryItem(key) {
    const r = await sparkApi('/api/prompt-library/' + key, {})
    if (r.success) {
      setLibSelected(r.item)
      setLibEditContent(r.item.content || '')
    }
  }

  async function saveLibraryItem() {
    if (!libSelected) return
    setLibSaving(true)
    try {
      const r = await sparkApi('/api/prompt-library/' + libSelected.key, {
        method: 'PUT',
        body: JSON.stringify({ content: libEditContent }),
      })
      if (r.success) {
        setLibSelected(r.item)
        await loadLibrary()
        alert('저장됐습니다. 다음 AI 호출부터 반영됩니다.')
      }
    } finally { setLibSaving(false) }
  }

  useEffect(() => {
    const ctx = parseReviewContext()
    if (!ctx) return
    setReviewCtx(ctx)
    const found = findAgeAndTab(ctx.ageId)
    if (found) {
      setTab(found.tab)
      const area = findArea(ctx.areaId, found.tab)
      if (area) {
        setSelected({
          ageId:found.age.id, areaId:area.id,
          key:ctx.ageId+'__'+ctx.areaId,
          ageLabel:found.age.label, areaLabel:area.label, ageType:found.tab,
        })
      }
    }
    if (ctx.planIds?.length) {
      sparkApi('/review/plan-context?planIds='+ctx.planIds.join(','))
        .then(r => { if (r.success) setPlanTitles(r.plans.map(p=>p.title)) })
        .catch(()=>{})
    }
  }, [])

  const handleTestRegen = useCallback(async (promptContent) => {
    if (!reviewCtx?.planIds?.length) return
    setPendingPromptContent(promptContent)
    setRegenLoading(true)
    try {
      const r = await sparkApi('/review/regenerate-with-prompt', {
        method:'POST',
        body: JSON.stringify({ planIds:reviewCtx.planIds, promptContent,
          ageId:reviewCtx.ageId, areaId:reviewCtx.areaId }),
      })
      if (r.success) { setCompareResults(r.results); setCompareModal(true) }
      else alert('재생성 실패: '+(r.error||'알 수 없는 오류'))
    } catch(e) { alert('재생성 실패: '+e.message) }
    finally { setRegenLoading(false) }
  }, [reviewCtx])

  function returnToReview() { window.location.href = '/apps/spark/#/review' }

  const group = tab==='INFANT' ? AGE_GROUPS.INFANT : AGE_GROUPS.TODDLER
  const areas = tab==='INFANT' ? INFANT_AREAS : TODDLER_AREAS

  function selectCell(age, area) {
    setSelected({ ageId:age.id, areaId:area.id, key:age.id+'__'+area.id,
      ageLabel:age.label, areaLabel:area.label, ageType:tab })
  }

  function cellStatus(ageId, areaId) {
    const entry = prompts[ageId+'__'+areaId]
    if (!entry || !entry.versions?.length) return 'none'
    return entry.activeVersion ? 'active' : 'draft'
  }

  // 통계
  const totalCells  = Object.keys(prompts).length
  const activeCells = Object.values(prompts).filter(p => p.activeVersion).length
  const draftCells  = Object.values(prompts).filter(p => p.versions?.length && !p.activeVersion).length

  const userMenu = [
    { key:'user', label:<span style={{color:'#555'}}>👤 {user?.username}</span>, disabled:true },
    { type:'divider' },
    { key:'logout', icon:<LogoutOutlined/>, label:'로그아웃', danger:true, onClick:logout },
  ]

  return (
    <ConfigProvider theme={{
      algorithm: theme.defaultAlgorithm,
      token: { colorPrimary:'#4f46e5', borderRadius:10, fontFamily:"'Noto Sans KR',sans-serif" },
    }}>
      <Layout style={{ height:'100vh', overflow:'hidden' }}>

        {/* 헤더 */}
        <Header style={{
          background:'#fff', height:52, lineHeight:'52px', padding:'0 16px',
          display:'flex', alignItems:'center', gap:10,
          borderBottom:'1px solid #e5e7eb', flexShrink:0, zIndex:10,
          boxShadow:'0 2px 8px rgba(0,0,0,0.05)',
        }}>
          <div style={{ width:30, height:30, borderRadius:8,
            background:'linear-gradient(135deg,#4f46e5,#7c3aed)',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:15, color:'#fff', flexShrink:0 }}>🗂</div>
          <Text strong style={{ fontSize:15, color:'#1e1b4b' }}>프롬프트 관리</Text>
          <Tag color="purple" style={{ fontSize:10, borderRadius:10, margin:0 }}>v1.0</Tag>

          <div style={{ flex:1 }}/>

          {/* 통계 칩 */}
          <div style={{ display:'flex', gap:6 }}>
            {[
              { label:'적용', val:activeCells, color:'#16a34a', bg:'#dcfce7' },
              { label:'작성중', val:draftCells,  color:'#d97706', bg:'#fef3c7' },
              { label:'전체', val:totalCells,  color:'#4f46e5', bg:'#eef2ff' },
            ].map(s => (
              <div key={s.label} style={{
                background:s.bg, borderRadius:20, padding:'3px 10px',
                fontSize:11, fontWeight:700, color:s.color,
                display:'flex', alignItems:'center', gap:4,
              }}>
                <span>{s.val}</span>
                <span style={{ fontWeight:400 }}>{s.label}</span>
              </div>
            ))}
          </div>

          <Button
            icon={<span>📚</span>}
            onClick={() => { setPageMode(m => m==='library' ? 'matrix' : 'library'); if (pageMode!=='library') loadLibrary() }}
            style={{ borderRadius:20, fontSize:12, fontWeight:700, marginRight:4,
              background: pageMode==='library' ? '#4f46e5' : 'transparent',
              color: pageMode==='library' ? '#fff' : '#4f46e5',
              border: '1.5px solid #4f46e5' }}>
            프롬프트 라이브러리
          </Button>
          <Dropdown menu={{ items:userMenu }} placement="bottomRight" trigger={['click']}>
            <div style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer',
              background:'#eef2ff', borderRadius:20, padding:'5px 12px 5px 6px',
              border:'1px solid #e0e7ff', marginLeft:8 }}>
              <Avatar size={26} style={{ background:'#4f46e5', fontSize:12 }}>
                {(user?.username||'U')[0].toUpperCase()}
              </Avatar>
              <Text style={{ fontSize:12, color:'#3730a3' }}>{user?.username}</Text>
            </div>
          </Dropdown>
        </Header>

        <Layout style={{ overflow:'hidden' }}>

          {/* ── 프롬프트 라이브러리 모드 ── */}
          {pageMode === 'library' && (
            <LibraryView
              library={library}
              loading={libLoading}
              selected={libSelected}
              editContent={libEditContent}
              setEditContent={setLibEditContent}
              saving={libSaving}
              onSelect={loadLibraryItem}
              onSave={saveLibraryItem}
              onClose={() => setLibSelected(null)}
            />
          )}

          {/* ── 연령×영역 매트릭스 모드 ── */}
          {pageMode === 'matrix' && <>
          {/* 좌측: 매트릭스 */}
          <Sider width={520} style={{ background:'#fff', borderRight:'1px solid #e5e7eb',
            overflow:'auto' }}>

            {/* 검수센터 연결 배너 */}
            {reviewCtx && (
              <div style={{ background:'linear-gradient(135deg,#f59e0b,#d97706)',
                padding:'8px 16px', fontSize:12 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                  <ToolOutlined style={{ color:'#fff' }}/>
                  <span style={{ color:'#fff', fontWeight:700 }}>검수 센터 연동 중</span>
                  {selected && <span style={{ color:'rgba(255,255,255,0.85)' }}>
                    → {selected.ageLabel} × {selected.areaLabel}</span>}
                  {reviewCtx.memo && (
                    <span style={{ background:'rgba(0,0,0,0.2)', padding:'1px 8px',
                      borderRadius:10, color:'#fff', fontSize:11 }}>📝 {reviewCtx.memo}</span>
                  )}
                  <div style={{ flex:1 }}/>
                  <Button size="small" icon={<ArrowLeftOutlined/>} onClick={returnToReview}
                    style={{ background:'rgba(255,255,255,0.2)', border:'1px solid rgba(255,255,255,0.4)',
                      color:'#fff', borderRadius:8, fontSize:11 }}>
                    복귀
                  </Button>
                </div>
                {planTitles.length > 0 && (
                  <div style={{ fontSize:10, color:'rgba(255,255,255,0.8)', marginTop:4 }}>
                    테스트: {planTitles.slice(0,3).join(', ')}{planTitles.length>3?` 외 ${planTitles.length-3}건`:''}
                  </div>
                )}
              </div>
            )}

            {/* 탭 (영아/유아) */}
            <div style={{ display:'flex', borderBottom:'1px solid #e5e7eb', background:'#fafafa' }}>
              {[['INFANT','👶 영아'],['TODDLER','🧒 유아']].map(([t,l]) => (
                <button key={t} onClick={() => { setTab(t); setSelected(null) }}
                  style={{ flex:1, padding:'10px', fontSize:13, fontWeight:700,
                    border:'none', cursor:'pointer', background:'transparent',
                    color: tab===t ? '#4f46e5' : '#9ca3af',
                    borderBottom: tab===t ? '2.5px solid #4f46e5' : '2.5px solid transparent',
                    transition:'all .15s' }}>
                  {l}
                </button>
              ))}
            </div>

            {/* 범례 */}
            <div style={{ display:'flex', gap:12, padding:'6px 14px',
              borderBottom:'1px solid #f1f5f9', fontSize:10, color:'#64748b' }}>
              {Object.entries(STATUS_STYLE).map(([k,s]) => (
                <div key={k} style={{ display:'flex', alignItems:'center', gap:4 }}>
                  <div style={{ width:10, height:10, borderRadius:2,
                    background:s.bg, border:`1px solid ${s.border}` }}/>
                  <span>{s.label}</span>
                </div>
              ))}
              {reviewCtx && (
                <span style={{ marginLeft:'auto', padding:'1px 7px',
                  background:'#fef3c7', color:'#92400e', borderRadius:10, fontWeight:700 }}>
                  🔧 검수센터 연동
                </span>
              )}
            </div>

            {/* 매트릭스 테이블 */}
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:11 }}>
                <thead>
                  <tr style={{ background:'#f8fafc' }}>
                    <th style={{ padding:'8px 10px', textAlign:'left', color:'#64748b',
                      fontWeight:700, minWidth:80, borderBottom:'1px solid #e2e8f0',
                      position:'sticky', left:0, background:'#f8fafc', zIndex:1 }}>영역</th>
                    {group.ages.map(age => (
                      <th key={age.id} style={{ padding:'8px 6px', textAlign:'center',
                        color: reviewCtx?.ageId===age.id ? '#92400e' : '#64748b',
                        fontWeight:700, minWidth:72, borderBottom:'1px solid #e2e8f0',
                        whiteSpace:'nowrap',
                        background: reviewCtx?.ageId===age.id ? '#fef3c7' : '#f8fafc' }}>
                        {age.label}
                        {reviewCtx?.ageId===age.id && (
                          <div style={{ fontSize:8, color:'#f59e0b' }}>🔧</div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {areas.map(area => (
                    <tr key={area.id} style={{ borderBottom:'1px solid #f1f5f9' }}>
                      <td style={{ padding:'6px 10px', fontWeight:600, color:'#374151',
                        fontSize:11, position:'sticky', left:0, zIndex:1,
                        background: reviewCtx?.areaId===area.id ? '#fef3c7' : '#fff',
                        whiteSpace:'nowrap' }}>
                        {area.group && (
                          <span style={{ fontSize:9, color:'#94a3b8', display:'block' }}>{area.group}</span>
                        )}
                        {area.label}
                        {reviewCtx?.areaId===area.id && (
                          <span style={{ fontSize:9, color:'#f59e0b', marginLeft:4 }}>🔧</span>
                        )}
                      </td>
                      {group.ages.map(age => {
                        const status = cellStatus(age.id, area.id)
                        const sc     = STATUS_STYLE[status]
                        const isSel  = selected?.ageId===age.id && selected?.areaId===area.id
                        const isCtx  = reviewCtx?.ageId===age.id && reviewCtx?.areaId===area.id
                        const entry  = prompts[age.id+'__'+area.id]
                        const vCnt   = entry?.versions?.length || 0
                        return (
                          <td key={age.id} style={{ padding:3, textAlign:'center' }}>
                            <Tooltip title={`${age.label} × ${area.label} (${sc.label})`}>
                              <button onClick={() => selectCell(age, area)}
                                style={{
                                  width:'100%', minHeight:38,
                                  border: isSel ? '2.5px solid #4f46e5'
                                        : isCtx ? '2.5px solid #f59e0b'
                                        : `1.5px solid ${sc.border}`,
                                  borderRadius:8,
                                  background: isSel ? '#eef2ff'
                                            : isCtx ? '#fef9c3'
                                            : sc.bg,
                                  cursor:'pointer', transition:'all .12s',
                                  display:'flex', flexDirection:'column',
                                  alignItems:'center', justifyContent:'center', gap:2,
                                  boxShadow: isSel ? '0 0 0 3px rgba(79,70,229,0.2)' : 'none',
                                }}>
                                {isCtx && <span style={{ fontSize:9 }}>🔧</span>}
                                {sc.dot && !isCtx && (
                                  <div style={{ width:7, height:7, borderRadius:'50%',
                                    background:sc.dot, flexShrink:0 }}/>
                                )}
                                {vCnt > 0 && (
                                  <span style={{ fontSize:9, color:'#64748b',
                                    fontWeight:600 }}>v{vCnt}</span>
                                )}
                              </button>
                            </Tooltip>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Sider>

          {/* 우측: 편집 패널 */}
          <Content style={{ background:'#f5f3ff', overflow:'auto', padding:16 }}>
            {selected ? (
              <PromptEditor
                key={selected.key}
                item={selected}
                reviewCtx={reviewCtx}
                onTestRegen={handleTestRegen}
                regenLoading={regenLoading}
              />
            ) : (
              <div style={{ display:'flex', alignItems:'center', justifyContent:'center',
                height:'100%', flexDirection:'column', gap:14, color:'#a5b4fc' }}>
                <div style={{ width:80, height:80, borderRadius:20,
                  background:'#eef2ff', border:'2px dashed #c7d2fe',
                  display:'flex', alignItems:'center', justifyContent:'center', fontSize:36 }}>
                  🗂
                </div>
                <Text style={{ color:'#818cf8', fontSize:14 }}>
                  {reviewCtx
                    ? '🔧 표시된 셀을 클릭하여 프롬프트를 검토하세요'
                    : '왼쪽 표에서 연령 × 영역 셀을 선택하세요'}
                </Text>
                {!reviewCtx && (
                  <Text type="secondary" style={{ fontSize:12 }}>
                    초록 셀 = 적용 중 · 노란 셀 = 작성 중 · 흰 셀 = 미등록
                  </Text>
                )}
              </div>
            )}
          </Content>
          </>}
        </Layout>
      </Layout>

      {/* 재생성 비교 모달 */}
      {compareModal && (
        <CompareModal
          results={compareResults}
          onClose={() => setCompareModal(false)}
          onApply={() => {
            setCompareModal(false)
            alert('비교 완료. 편집창에서 [저장 + 적용] 버튼을 눌러 이 프롬프트를 확정하세요.')
          }}
        />
      )}
    </ConfigProvider>
  )
}
