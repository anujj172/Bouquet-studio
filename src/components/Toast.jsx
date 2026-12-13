/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, X } from 'lucide-react'

const ToastContext = createContext(null)

// Хэрэглээ: const toast = useToast();  toast.success('Хадгалагдлаа');  toast.error('Алдаа гарлаа')
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setItems((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (type, message) => {
      const id = crypto.randomUUID()
      setItems((list) => [...list.slice(-3), { id, type, message }])
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), type === 'error' ? 5000 : 3000)
      )
    },
    [dismiss]
  )

  const value = useMemo(
    () => ({ success: (m) => push('success', m), error: (m) => push('error', m) }),
    [push]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-100 flex w-[min(92vw,360px)] flex-col gap-2"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lg"
          >
            {t.type === 'error' ? (
              <AlertTriangle size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-red-300" />
            ) : (
              <CheckCircle2 size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-green-300" />
            )}
            <p className="min-w-0 flex-1">{t.message}</p>
            <button type="button" aria-label="Хаах" onClick={() => dismiss(t.id)} className="shrink-0 text-white/60 hover:text-white">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

const FALLBACK = { success: () => {}, error: () => {} }

export function useToast() {
  return useContext(ToastContext) ?? FALLBACK
}