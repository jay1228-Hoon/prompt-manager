/**
 * PromptEditor — 연령×영역 프롬프트 편집 패널
 * - 버전 목록 (선택/적용/삭제)
 * - 편집 (내용 + 결과물 예시)
 * - AI 추천 버튼
 */
import React, { useState, useEffect } from 'react'
import { useStore } from '../../store.js'


// ── A/B 테스트 패널 ────────────────────────────────
function ABTestPanel({ item }) {
  const [tests,     setTests]     = React.useState([]);
  const [results,   setResults]   = React.useState(null);
  const [selTestId, setSelTestId] = React.useState(null);
  const [creating,  setCreating]  = React.useState(false);
  const [loading,   setLoading]   = React.useState(false);
  const [form,      setForm]      = React.useState({
    version_a: '', version_b: '', name: '', target_plans: 20,
  });
  const showToast = useStore(s => s.showToast);
  const entry     = useStore(s => s.prompts)[item.key] || { versions:[], activeVersion:null };
  const versions  = entry.versions || [];

  function sparkFetch(path, opts = {}) {
    return fetch('/api/apps/spark' + path, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers||{}) }, ...opts,
    }).then(r => r.json());
  }

  function loadTests() {
    sparkFetch(`/ab-test/list?age_id=${item.ageId}&area_id=${item.areaId}`)
      .then(r => { if (r.success) setTests(r.tests || []); })
      .catch(console.error);
  }
  React.useEffect(() => { loadTests(); }, [item.key]);

  async function loadResults(testId) {
    setLoading(true);
    try {
      const r = await sparkFetch(`/ab-test/${testId}/results`);
      if (r.success) { setResults(r); setSelTestId(testId); }
      else showToast(r.error || '결과 로딩 실패', 'error');
    } catch(e) { showToast(e.message, 'error'); }
    finally { setLoading(false); }
  }

  async function createTest() {
    if (!form.version_a || !form.version_b) { showToast('버전 A, B 모두 선택하세요', 'warn'); return; }
    if (form.version_a === form.version_b)  { showToast('A와 B는 달라야 합니다', 'warn'); return; }
    try {
      const r = await sparkFetch('/ab-test/create', {
        method: 'POST',
        body: JSON.stringify({
          age_id: item.ageId, area_id: item.areaId,
          version_a: form.version_a, version_b: form.version_b,
          name: form.name || `${item.ageLabel}×${item.areaLabel} A/B 테스트`,
          target_plans: form.target_plans,
        }),
      });
      if (r.success) { showToast('A/B 테스트 시작됨 ✅', 'success'); setCreating(false); loadTests(); }
      else showToast(r.error || '생성 실패', 'error');
    } catch(e) { showToast(e.message, 'error'); }
  }

  async function concludeTest(testId, winner) {
    const wv = winner === 'a' ? results?.test?.version_a : results?.test?.version_b;
    if (!window.confirm(`${wv}을 승자로 선언하고 실험을 종료할까요?`)) return;
    try {
      const r = await sparkFetch(`/ab-test/${testId}/conclude`, {
        method: 'POST', body: JSON.stringify({ winner }),
      });
      if (r.success) { showToast(`종료 — 승자: ${r.win_version} ✅`, 'success'); loadTests(); setResults(null); setSelTestId(null); }
      else showToast(r.error || '종료 실패', 'error');
    } catch(e) { showToast(e.message, 'error'); }
  }

  const STATUS_COLOR = {
    running:   { bg:'#dbeafe', color:'#1d4ed8', label:'실험 중' },
    concluded: { bg:'#dcfce7', color:'#166534', label:'종료됨' },
  };

  return (
    <div>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:12}}>
        <span style={{fontSize:13,fontWeight:700,flex:1}}>🧪 {item.ageLabel} × {item.areaLabel} A/B 테스트</span>
        {!creating && <button onClick={() => setCreating(true)}
          style={{padding:'5px 12px',background:'#6366f1',color:'#fff',border:'none',borderRadius:6,fontSize:11,fontWeight:700,cursor:'pointer'}}>+ 새 실험</button>}
      </div>

      {creating && (
        <div style={{background:'#f0f4ff',border:'1.5px solid #c7d2fe',borderRadius:10,padding:14,marginBottom:12}}>
          <div style={{fontSize:12,fontWeight:700,color:'#4338ca',marginBottom:10}}>✨ 새 A/B 실험</div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:8}}>
            {['version_a','version_b'].map((k,i) => (
              <div key={k}>
                <div style={{fontSize:11,fontWeight:700,color:'#6b7280',marginBottom:4}}>버전 {i===0?'A':'B'}</div>
                <select value={form[k]} onChange={e => setForm(p=>({...p,[k]:e.target.value}))}
                  style={{width:'100%',padding:'6px 8px',border:'1.5px solid #e5e7eb',borderRadius:6,fontSize:11}}>
                  <option value=''>선택</option>
                  {versions.map(v => <option key={v.id} value={v.id}>{v.label||v.id}{entry.activeVersion===v.id?' ★':''}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div style={{marginBottom:8}}>
            <div style={{fontSize:11,fontWeight:700,color:'#6b7280',marginBottom:4}}>실험 이름 (선택)</div>
            <input value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))}
              style={{width:'100%',padding:'6px 8px',border:'1.5px solid #e5e7eb',borderRadius:6,fontSize:11,boxSizing:'border-box'}}/>
          </div>
          <div style={{marginBottom:10,display:'flex',alignItems:'center',gap:8}}>
            <span style={{fontSize:11,fontWeight:700,color:'#6b7280'}}>버전당 목표</span>
            <input type='number' value={form.target_plans} min={5} max={100}
              onChange={e=>setForm(p=>({...p,target_plans:Number(e.target.value)}))}
              style={{width:60,padding:'6px 8px',border:'1.5px solid #e5e7eb',borderRadius:6,fontSize:11}}/>
            <span style={{fontSize:10,color:'#9ca3af'}}>건</span>
          </div>
          <div style={{display:'flex',gap:6}}>
            <button onClick={() => setCreating(false)}
              style={{flex:1,padding:'7px',border:'1px solid #e5e7eb',borderRadius:6,fontSize:11,cursor:'pointer',background:'#fff'}}>취소</button>
            <button onClick={createTest}
              style={{flex:2,padding:'7px',background:'#6366f1',color:'#fff',border:'none',borderRadius:6,fontSize:11,fontWeight:700,cursor:'pointer'}}>🚀 실험 시작</button>
          </div>
        </div>
      )}

      {tests.length === 0 ? (
        <div style={{textAlign:'center',padding:24,color:'#9ca3af',fontSize:12}}>
          <div style={{fontSize:28,marginBottom:6}}>🧪</div>진행된 실험 없음
        </div>
      ) : tests.map(test => {
        const sc  = STATUS_COLOR[test.status] || STATUS_COLOR.running;
        const isSel = selTestId === test.id;
        return (
          <div key={test.id} style={{border:`1.5px solid ${isSel?'#6366f1':'#e5e7eb'}`,borderRadius:10,marginBottom:8,overflow:'hidden'}}>
            <div style={{padding:'10px 12px',cursor:'pointer',background:isSel?'#eef2ff':'#fff'}}
              onClick={() => isSel ? (setSelTestId(null),setResults(null)) : loadResults(test.id)}>
              <div style={{display:'flex',alignItems:'center',gap:8}}>
                <span style={{fontSize:10,padding:'2px 7px',borderRadius:10,background:sc.bg,color:sc.color,fontWeight:700}}>{sc.label}</span>
                <span style={{fontSize:12,fontWeight:700,flex:1}}>{test.name}</span>
                <span style={{fontSize:10,color:'#9ca3af'}}>A:{test.counts?.a||0}/B:{test.counts?.b||0}</span>
              </div>
              <div style={{fontSize:10,color:'#9ca3af',marginTop:4}}>
                {test.version_a} vs {test.version_b} · {new Date(test.created_at).toLocaleDateString('ko-KR')}
                {test.winner && ` · 승자:${test.winner==='a'?test.version_a:test.version_b}`}
              </div>
            </div>

            {isSel && results && (
              <div style={{borderTop:'1px solid #e5e7eb',padding:12,background:'#fafafa'}}>
                {loading ? <div style={{textAlign:'center',color:'#9ca3af',fontSize:12,padding:12}}>로딩 중...</div> : (
                  <div>
                    <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:8}}>
                      {['a','b'].map(g => {
                        const gr = results.results?.[`version_${g}`];
                        if (!gr) return null;
                        const isW = results.results?.suggested_winner === g;
                        return (
                          <div key={g} style={{padding:'8px 10px',borderRadius:8,background:isW?'#dcfce7':'#f8fafc',border:`1.5px solid ${isW?'#86efac':'#e5e7eb'}`}}>
                            <div style={{fontSize:11,fontWeight:800,color:isW?'#166534':'#374151',marginBottom:4}}>
                              버전 {g.toUpperCase()}: {gr.version_id} {isW?'👑':''}
                            </div>
                            {[['생성',gr.count,'#6366f1'],['확정',gr.confirmed,'#22c55e'],
                              ['평균다운',gr.avg_download!=null?gr.avg_download+'회':'—','#f59e0b'],
                              ['성과점',gr.avg_score!=null?gr.avg_score+'점':'—','#8b5cf6']
                            ].map(([l,v,c]) => (
                              <div key={l} style={{display:'flex',justifyContent:'space-between',fontSize:10,marginBottom:2}}>
                                <span style={{color:'#6b7280'}}>{l}</span>
                                <span style={{fontWeight:700,color:c}}>{v}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                    {!results.results?.sufficient_data && (
                      <div style={{padding:'6px 8px',background:'#fef3c7',borderRadius:6,fontSize:10,color:'#92400e',marginBottom:6}}>
                        ⚠️ 각 버전 5건 이상 필요 — 더 생성 후 판단하세요
                      </div>
                    )}
                    {test.status === 'running' && (
                      <div style={{display:'flex',gap:6}}>
                        <button onClick={() => concludeTest(test.id,'a')}
                          style={{flex:1,padding:'5px',background:'#6366f1',color:'#fff',border:'none',borderRadius:6,fontSize:10,fontWeight:700,cursor:'pointer'}}>A 승자 선언</button>
                        <button onClick={() => concludeTest(test.id,'b')}
                          style={{flex:1,padding:'5px',background:'#8b5cf6',color:'#fff',border:'none',borderRadius:6,fontSize:10,fontWeight:700,cursor:'pointer'}}>B 승자 선언</button>
                      </div>
                    )}
                    {test.status === 'concluded' && (
                      <div style={{textAlign:'center',padding:6,background:'#dcfce7',borderRadius:6,fontSize:11,color:'#166534',fontWeight:700}}>
                        🏆 승자: {test.winner==='a'?test.version_a:test.version_b}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function PromptEditor({ item, reviewCtx, onTestRegen, regenLoading }) {
  const prompts              = useStore(s => s.prompts)
  const addVersion           = useStore(s => s.addVersion)
  const updateVersion        = useStore(s => s.updateVersion)
  const setActive            = useStore(s => s.setActive)
  const deleteVersion        = useStore(s => s.deleteVersion)
  const deletePrompt         = useStore(s => s.deletePrompt)
  const recommendPrompt      = useStore(s => s.recommendPrompt)
  const aiLoading            = useStore(s => s.aiLoading)
  const showToast            = useStore(s => s.showToast)
  const promptPerformance    = useStore(s => s.promptPerformance)
  const loadPromptPerformance= useStore(s => s.loadPromptPerformance)

  const entry   = prompts[item.key] || { versions: [], activeVersion: null }
  const versions = entry.versions || []

  const [selVerId, setSelVerId]   = useState(null)
  const [editContent, setContent] = useState('')
  const [editSample,  setSample]  = useState('')
  const [editLabel,   setLabel]   = useState('')
  const [isNew,       setIsNew]   = useState(false)
  const [saving, setSaving]       = useState(false)
  const [editorTab, setEditorTab] = useState('edit') // 'edit' | 'ab'

  // 성과 데이터 로드
  useEffect(() => {
    if (item?.ageId && item?.areaId) {
      loadPromptPerformance(item.ageId, item.areaId)
    }
  }, [item?.key])

  // 선택된 버전 변경 시 편집창 업데이트
  useEffect(() => {
    if (versions.length === 0) { startNew(); return }
    const v = versions.find(v => v.id === selVerId) || versions[versions.length - 1]
    setSelVerId(v.id)
    setContent(v.content || '')
    setSample(v.sampleOutput || '')
    setLabel(v.label || '')
    setIsNew(false)
  }, [item.key, prompts])

  function selectVersion(v) {
    setSelVerId(v.id); setContent(v.content||''); setSample(v.sampleOutput||''); setLabel(v.label||''); setIsNew(false)
  }

  function startNew() {
    setSelVerId(null); setContent(''); setSample(''); setLabel('버전 ' + (versions.length + 1)); setIsNew(true)
  }

  async function handleSave(setActiveToo = false) {
    if (!editContent.trim()) { showToast('프롬프트 내용을 입력하세요', 'warn'); return }
    setSaving(true)
    try {
      if (isNew) {
        const r = await addVersion(item.key, { content: editContent, sampleOutput: editSample, label: editLabel, setActive: setActiveToo })
        setSelVerId(r.version?.id)
        setIsNew(false)
        showToast(setActiveToo ? '새 버전 추가 및 적용 완료 ✓' : '새 버전 추가 완료 ✓', 'success')
      } else {
        await updateVersion(item.key, selVerId, { content: editContent, sampleOutput: editSample, label: editLabel })
        if (setActiveToo) { await setActive(item.key, selVerId); showToast('저장 및 적용 완료 ✓', 'success') }
        else showToast('저장 완료 ✓', 'success')
      }
    } catch (e) { showToast(e.message, 'error') }
    finally { setSaving(false) }
  }

  async function handleApply(verId) {
    try { await setActive(item.key, verId); showToast('적용됨 ✓', 'success') }
    catch (e) { showToast(e.message, 'error') }
  }

  async function handleDelete(verId) {
    if (!confirm('이 버전을 삭제할까요?')) return
    try { await deleteVersion(item.key, verId); showToast('삭제됨', 'success') }
    catch (e) { showToast(e.message, 'error') }
  }

  async function handleAI() {
    try {
      const r = await recommendPrompt({
        ageId: item.ageId, ageLabel: item.ageLabel,
        areaId: item.areaId, areaLabel: item.areaLabel,
        ageType: item.ageType,
        existingVersions: versions,
      })
      if (r.success) {
        setContent(r.recommended.content || '')
        setSample(r.recommended.sampleOutput || '')
        setLabel(r.recommended.label || 'AI 추천')
        setIsNew(true); setSelVerId(null)
        showToast('AI 추천 완료 — 검토 후 저장하세요', 'info')
      }
    } catch (e) { showToast('AI 추천 실패: ' + e.message, 'error') }
  }

  const TA = { width:'100%', border:'1.5px solid #e2e8f0', borderRadius:8, padding:'10px 12px', fontSize:12, fontFamily:'inherit', resize:'vertical', outline:'none', lineHeight:1.7, background:'#fff' }

  return (
    <div>
      {/* 상단 탭 */}
      <div style={{ display:'flex', gap:0, marginBottom:12, borderBottom:'1px solid #e2e8f0' }}>
        {[['edit','✏️ 프롬프트 편집'],['ab','🧪 A/B 테스트']].map(([key, label]) => (
          <button key={key} onClick={() => setEditorTab(key)}
            style={{ padding:'8px 14px', fontSize:12, fontWeight:editorTab===key?700:400,
              color:editorTab===key?'#4f46e5':'#94a3b8',
              borderBottom:editorTab===key?'2px solid #4f46e5':'2px solid transparent',
              border:'none', background:'transparent', cursor:'pointer' }}>
            {label}
          </button>
        ))}
      </div>

      {/* A/B 테스트 탭 */}
      {editorTab === 'ab' && <ABTestPanel item={item} />}

      {/* 편집 탭 */}
      {editorTab === 'edit' && <div>
      {/* 헤더 */}
      <div className="card" style={{ marginBottom:12 }}>
        <div className="card-header">
          <div>
            <div style={{ fontWeight:800, fontSize:15 }}>
              {item.ageType === 'INFANT' ? '👶' : '🧒'} {item.ageLabel} × {item.areaLabel}
            </div>
            <div style={{ fontSize:10, color:'#94a3b8', marginTop:2 }}>
              스파크 계획안 생성 시 자동 포함되는 필수 지시 프롬프트
            </div>
            {promptPerformance[item.key] && (
              <div style={{ fontSize:10, color:'#6d28d9', marginTop:4 }}>
                📊 유아스토리 성과: {promptPerformance[item.key].versions?.length || 0}개 버전 ·
                총 다운로드 {promptPerformance[item.key].versions?.reduce((s,v)=>s+(v.total_downloads||0),0) || 0}회
              </div>
            )}
          </div>
          <div style={{ marginLeft:'auto', display:'flex', gap:6 }}>
            {reviewCtx?.planIds?.length > 0 && editContent.trim() && (
              <button
                onClick={() => onTestRegen && onTestRegen(editContent)}
                disabled={regenLoading}
                className="btn btn-sm"
                style={{background:'#f59e0b',color:'#fff',border:'none'}}>
                {regenLoading ? '⏳ 재생성 중...' : '🧪 재생성 테스트'}
              </button>
            )}
            <button onClick={handleAI} disabled={aiLoading} className="btn btn-pri btn-sm">
              {aiLoading ? '⏳ AI 생성 중...' : '🤖 AI 추천'}
            </button>
            <button onClick={startNew} className="btn btn-ghost btn-sm">+ 새 버전</button>
          </div>
        </div>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'200px 1fr', gap:12 }}>
        {/* 버전 목록 */}
        <div className="card">
          <div className="card-header"><h3>버전 목록 ({versions.length})</h3></div>
          <div style={{ padding:'6px 0' }}>
            {versions.length === 0 && (
              <div style={{ padding:'20px 14px', textAlign:'center', color:'#94a3b8', fontSize:11 }}>
                아직 버전이 없습니다
              </div>
            )}
            {versions.map(v => {
              const isActive  = entry.activeVersion === v.id
              const isSel     = selVerId === v.id && !isNew
              return (
                <div key={v.id} onClick={() => selectVersion(v)}
                  style={{ padding:'8px 12px', cursor:'pointer', borderBottom:'1px solid #f8fafc',
                    background: isSel ? '#eef2ff' : 'transparent',
                    borderLeft: isSel ? '3px solid #4f46e5' : '3px solid transparent' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:4, marginBottom:3 }}>
                    <span style={{ fontSize:12, fontWeight:700, flex:1 }}>{v.label}</span>
                    {isActive && <span className="badge badge-active">적용중</span>}
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:4, marginBottom:2 }}>
                    <span style={{ fontSize:9, color:'#94a3b8' }}>{new Date(v.createdAt).toLocaleDateString('ko-KR')}</span>
                    {(() => {
                      const perfKey = item.key
                      const perfData = promptPerformance[perfKey]
                      const verPerf  = perfData?.versions?.find(pv => pv.prompt_version === v.id)
                      return verPerf ? <ScoreBadge score={verPerf.avg_score} /> : null
                    })()}
                  </div>
                  <div style={{ display:'flex', gap:4, marginTop:5 }}>
                    {!isActive && (
                      <button onClick={e=>{e.stopPropagation();handleApply(v.id)}} className="btn btn-green btn-xs">적용</button>
                    )}
                    <button onClick={e=>{e.stopPropagation();handleDelete(v.id)}} className="btn btn-xs" style={{color:'#dc2626'}}>삭제</button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* 편집 패널 */}
        <div>
          {isNew && (
            <div style={{ background:'#eff6ff', border:'1px solid #bfdbfe', borderRadius:8, padding:'8px 12px', marginBottom:10, fontSize:11, color:'#1e40af', fontWeight:600 }}>
              ✨ 새 버전 작성 중 — 저장 버튼을 눌러 추가하세요
            </div>
          )}
          <div className="card" style={{ marginBottom:10 }}>
            <div className="card-header">
              <h3>{isNew ? '새 버전 작성' : selVerId + ' 편집'}</h3>
            </div>
            <div className="card-body" style={{ display:'grid', gap:10 }}>
              <div>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', marginBottom:4 }}>버전 이름</div>
                <input type="text" value={editLabel} onChange={e=>setLabel(e.target.value)}
                  style={{ ...TA, minHeight:'unset', resize:'none' }} />
              </div>
              <div>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', marginBottom:4 }}>
                  필수 지시 프롬프트 *
                  <span style={{ fontSize:10, fontWeight:400, color:'#94a3b8', marginLeft:6 }}>스파크 계획안 생성 시 자동 삽입</span>
                </div>
                <textarea value={editContent} onChange={e=>setContent(e.target.value)}
                  placeholder={"예시:\n- 이 연령의 발달 특성(감각 중심, 반복 선호)을 반드시 반영할 것\n- 문장은 교사가 아동에게 직접 건네는 형태로 작성\n- 1개 활동은 5분 이내로 구성\n- 위험 요소 안전 지도 문구 포함"}
                  style={{ ...TA, minHeight:160 }} />
              </div>
              <div>
                <div style={{ fontSize:11, fontWeight:700, color:'#64748b', marginBottom:4 }}>
                  결과물 예시 <span style={{ fontWeight:400, color:'#94a3b8' }}>(이 프롬프트 적용 시 기대 결과물)</span>
                </div>
                <textarea value={editSample} onChange={e=>setSample(e.target.value)}
                  placeholder="예시 결과물 한 단락..."
                  style={{ ...TA, minHeight:80 }} />
              </div>
            </div>
          </div>

          <div style={{ display:'flex', gap:8 }}>
            <button onClick={() => handleSave(false)} disabled={saving} className="btn btn-ghost" style={{ flex:1 }}>
              {saving ? '저장 중...' : '💾 저장 (미적용)'}
            </button>
            <button onClick={() => handleSave(true)} disabled={saving} className="btn btn-green" style={{ flex:1 }}>
              {saving ? '저장 중...' : '✅ 저장 + 적용'}
            </button>
          </div>
        </div>
      </div>
    </div>}
    </div>
  )
}
