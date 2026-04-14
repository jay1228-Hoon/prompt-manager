import { useStore } from '../../store.js'
export default function ToastList() {
  const toasts = useStore(s => s.toasts)
  if (!toasts.length) return null
  return <div className="toast-container">{toasts.map(t=><div key={t.id} className={"toast toast-"+t.type}>{t.msg}</div>)}</div>
}
