'use client';
import { useRef } from 'react';
// A button that opens a dialog. The dialog closes when a form inside it is submitted.
export default function Modal({ label, title, intro, children, className = 'btn' }) {
  const ref = useRef(null);
  return (<>
    <button type="button" className={className} onClick={() => ref.current?.showModal()}>{label}</button>
    <dialog ref={ref} className="modal" onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="modal-body">
        <div className="modal-head"><div><h2>{title}</h2>{intro && <p className="muted">{intro}</p>}</div><button type="button" className="x" aria-label="Close" onClick={() => ref.current?.close()}>×</button></div>
        {children}
      </div>
    </dialog>
  </>);
}
