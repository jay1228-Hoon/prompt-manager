import { useEffect } from 'react'
import { useStore } from './store.js'
import LoginPage from './pages/LoginPage.jsx'
import MainPage  from './pages/MainPage.jsx'
import ToastList from './components/common/ToastList.jsx'
import { ConfigProvider, theme } from 'antd'
import { StyleProvider } from '@ant-design/cssinjs'

export default function App() {
  const user    = useStore(s => s.user)
  const loading = useStore(s => s.loading)
  const initAuth= useStore(s => s.initAuth)
  useEffect(() => { initAuth() }, [])

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center',
      height:'100vh', background:'#f0f4ff', flexDirection:'column', gap:12 }}>
      <div style={{ fontSize:36 }}>🗂</div>
      <div style={{ fontSize:13, color:'#64748b', fontWeight:600 }}>프롬프트 관리 로딩 중...</div>
    </div>
  )

  return (
    <StyleProvider hashPriority="high">
      <ConfigProvider theme={{
        algorithm: theme.defaultAlgorithm,
        token: { colorPrimary:'#4f46e5', borderRadius:10, fontFamily:"'Noto Sans KR',sans-serif" },
      }}>
        {user ? <MainPage /> : <LoginPage />}
        <ToastList />
      </ConfigProvider>
    </StyleProvider>
  )
}
