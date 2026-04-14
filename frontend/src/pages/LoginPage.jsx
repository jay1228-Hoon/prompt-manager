import { useState } from 'react'
import { useStore } from '../store.js'
import { Form, Input, Button, Alert, Typography } from 'antd'
import { UserOutlined, LockOutlined, AppstoreOutlined } from '@ant-design/icons'

const { Text } = Typography

export default function LoginPage() {
  const login = useStore(s => s.login)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function onFinish({ u, p }) {
    setBusy(true); setErr('')
    try {
      const r = await login(u, p)
      if (!r.success) setErr(r.error || '로그인 실패')
    } catch(e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  return (
      <div style={{
        position:'fixed', inset:0, display:'flex', alignItems:'center', justifyContent:'center',
        background:'linear-gradient(150deg, #eef2ff 0%, #e0e7ff 50%, #ede9fe 100%)',
        fontFamily:"'Noto Sans KR',sans-serif",
      }}>
        <div style={{ position:'fixed', inset:0, pointerEvents:'none', overflow:'hidden' }}>
          <div style={{ position:'absolute', top:'5%', right:'10%', width:320, height:320,
            borderRadius:'50%', background:'rgba(79,70,229,0.08)' }}/>
          <div style={{ position:'absolute', bottom:'10%', left:'5%', width:240, height:240,
            borderRadius:'50%', background:'rgba(124,58,237,0.07)' }}/>
        </div>

        <div style={{
          position:'relative', zIndex:1,
          background:'#fff', borderRadius:24, padding:'44px 40px',
          width:'90%', maxWidth:380, textAlign:'center',
          boxShadow:'0 24px 64px rgba(79,70,229,0.13)',
        }}>
          <div style={{
            width:68, height:68, borderRadius:20, margin:'0 auto 16px',
            background:'linear-gradient(135deg,#4f46e5,#7c3aed)',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:30, boxShadow:'0 8px 24px rgba(79,70,229,0.4)',
          }}>🗂</div>
          <div style={{ fontSize:22, fontWeight:900, color:'#1e1b4b', marginBottom:2 }}>프롬프트 관리</div>
          <Text type="secondary" style={{ fontSize:13 }}>Prompt Manager v1.0</Text>

          <div style={{ height:28 }}/>

          <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
            <Form.Item name="u" rules={[{required:true, message:'아이디를 입력하세요'}]}>
              <Input prefix={<UserOutlined style={{ color:'#c4b5fd' }}/>}
                placeholder="아이디" size="large" style={{ borderRadius:12 }}/>
            </Form.Item>
            <Form.Item name="p" rules={[{required:true, message:'비밀번호를 입력하세요'}]}>
              <Input.Password prefix={<LockOutlined style={{ color:'#c4b5fd' }}/>}
                placeholder="비밀번호" size="large" style={{ borderRadius:12 }}/>
            </Form.Item>
            {err && <Form.Item><Alert message={err} type="error" showIcon style={{ borderRadius:10 }}/></Form.Item>}
            <Form.Item style={{ marginBottom:0, marginTop:4 }}>
              <Button type="primary" htmlType="submit" block size="large" loading={busy}
                icon={<AppstoreOutlined/>}
                style={{ borderRadius:12, height:46, fontWeight:700, fontSize:15,
                  background:'linear-gradient(135deg,#4f46e5,#7c3aed)', border:'none',
                  boxShadow:'0 4px 16px rgba(79,70,229,0.45)' }}>
                로그인
              </Button>
            </Form.Item>
          </Form>
        </div>
      </div>
  )
}
