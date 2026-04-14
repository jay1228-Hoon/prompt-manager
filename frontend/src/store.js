import { create } from 'zustand'
import { api } from './api.js'

export const useStore = create((set, get) => ({
  user: null, loading: false,
  initAuth: async () => {
    set({ loading: true })
    try {
      const token = localStorage.getItem('pm_token')
      if (!token) { set({ user: null, loading: false }); return }
      const r = await api.authCheck()
      set({ user: r.isLoggedIn ? { ...r.user, token } : null })
      if (!r.isLoggedIn) localStorage.removeItem('pm_token')
    } catch { set({ user: null }) }
    finally { set({ loading: false }) }
  },
  login: async (u, p) => {
    const r = await api.login(u, p)
    if (r.success) { localStorage.setItem('pm_token', r.token); set({ user: { ...r.user, token: r.token } }) }
    return r
  },
  logout: async () => {
    try { await api.logout() } catch {}
    localStorage.removeItem('pm_token')
    set({ user: null, prompts: {} })
  },

  // 프롬프트 데이터
  prompts: {},  // { [key]: { versions:[], activeVersion:'' } }
  loadPrompts: async () => {
    try { set({ prompts: await api.getPrompts() }) } catch {}
  },

  addVersion: async (key, data) => {
    const r = await api.addVersion(key, data)
    if (r.success) await get().loadPrompts()
    return r
  },
  updateVersion: async (key, vId, data) => {
    const r = await api.updateVersion(key, vId, data)
    if (r.success) await get().loadPrompts()
    return r
  },
  setActive: async (key, versionId) => {
    const r = await api.setActive(key, versionId)
    if (r.success) await get().loadPrompts()
    return r
  },
  deleteVersion: async (key, vId) => {
    await api.deleteVersion(key, vId)
    await get().loadPrompts()
  },
  deletePrompt: async (key) => {
    await api.deletePrompt(key)
    await get().loadPrompts()
  },

  aiLoading: false,
  recommendPrompt: async (data) => {
    set({ aiLoading: true })
    try { return await api.recommendPrompt(data) }
    finally { set({ aiLoading: false }) }
  },

  toasts: [],
  showToast: (msg, type='info') => {
    const id = Date.now()
    set(s => ({ toasts: [...s.toasts, { id, msg, type }] }))
    setTimeout(() => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })), 3500)
  },

    // 성과 데이터 조회 (스파크 백엔드)
    promptPerformance: {},
    loadPromptPerformance: async (ageId, areaId) => {
      try {
        const sparkBase = '/api/apps/spark'
        const r = await fetch(`${sparkBase}/review/performance/by-prompt?ageId=${encodeURIComponent(ageId)}&areaId=${encodeURIComponent(areaId)}`)
        const data = await r.json()
        if (data.success) {
          set(s => ({ promptPerformance: { ...s.promptPerformance, [`${ageId}__${areaId}`]: data } }))
        }
      } catch (_) {}
    },
  }))
