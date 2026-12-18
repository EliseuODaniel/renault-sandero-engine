import { X } from 'lucide-react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { IconButton } from '../controls/inputs'

export function Dialog({ title, children, close }: { title: string, children: ReactNode, close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} aria-label={title} onClick={e => { if (e.target === dialog.current) close() }} onCancel={event => { event.preventDefault(); close() }}>
    <div className="dialog-head"><h2>{title}</h2><IconButton label="Fechar" onClick={close}><X size={19} /></IconButton></div>
    {children}
  </dialog>
}
