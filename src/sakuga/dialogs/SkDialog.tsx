import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SkButton } from "../parts";

/** A Sakuga dialog: a native modal (focus stays inside; Esc closes) in an inked panel. */
export function SkDialog({ title, tag, onClose, children, className = "" }: {
  title: string; tag?: string; onClose: () => void; children: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className={`sk-dialog ${className}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sk-dialog-body">
        <header className="sk-dialog-head"><h2>{title}</h2>{tag && <span lang="ja" className="sk-kicker">{tag}</span>}</header>
        {children}
      </div>
    </dialog>
  );
}

/** One text field and Save / Cancel (New playlist, Rename). */
export function NameDialog({ title, tag, label, initial = "", action, onSubmit, onClose }: {
  title: string; tag: string; label: string; initial?: string; action: string;
  onSubmit: (name: string) => Promise<unknown>; onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(name.trim());
      onClose();
    } catch {
      setError("That didn’t work. Try again.");
      setBusy(false);
    }
  };
  return (
    <SkDialog title={title} tag={tag} onClose={onClose}>
      <form className="sk-dialog-form" onSubmit={submit}>
        <label className="sk-field">
          <span>{label}</span>
          <input className="sk-input" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <p className="sk-error" role="alert">{error}</p>}
        <div className="sk-dialog-actions">
          <SkButton type="submit" tone="primary" size="sm" disabled={!name.trim() || busy} fx="select">{busy ? "Saving…" : action}</SkButton>
          <SkButton size="sm" onClick={onClose}>Cancel</SkButton>
        </div>
      </form>
    </SkDialog>
  );
}

/** Are you sure? with a pink confirm button (Delete playlist). */
export function ConfirmDialog({ title, tag, message, action, onConfirm, onClose }: {
  title: string; tag: string; message: string; action: string; onConfirm: () => Promise<unknown>; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch {
      setError("That didn’t work. Try again.");
      setBusy(false);
    }
  };
  return (
    <SkDialog title={title} tag={tag} onClose={onClose}>
      <p className="sk-note">{message}</p>
      {error && <p className="sk-error" role="alert">{error}</p>}
      <div className="sk-dialog-actions">
        <SkButton tone="accent" size="sm" disabled={busy} onClick={() => void confirm()} fx="unlike">{busy ? "Working…" : action}</SkButton>
        <SkButton size="sm" onClick={onClose}>Cancel</SkButton>
      </div>
    </SkDialog>
  );
}
