import { useWorkspace } from './workspace';
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react';
import { X, type LucideIcon } from 'lucide-react';
export function Tool({
  icon: Icon,
  label,
  active,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      {...props}
    >
      <Icon size={16} strokeWidth={1.8} />
      {children}
    </button>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { notice } = useWorkspace();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <i className="spacer" />
        <Tool icon={X} label="Close" onClick={close} />
      </header>
      {children}
      {notice && (
        <p role="alert" className="warning">
          {notice}
        </p>
      )}
    </dialog>
  );
}
export function Numeric({
  value,
  label,
  min = -10000,
  max = 10000,
  step = 1,
  onChange,
  disabled = false,
}: {
  value: number;
  label: string;
  min?: number;
  max?: number;
  step?: number;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  const [input, set] = useState(String(value));
  useEffect(() => set(String(value)), [value]);
  return (
    <label className="field">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={input}
        disabled={disabled}
        onChange={(e) => set(e.target.value)}
        onBlur={() => {
          const n = Number(input);
          const next =
            !input.trim() || !Number.isFinite(n)
              ? value
              : Math.max(
                  min,
                  Math.min(max, Number(n.toFixed(step < 1 ? 2 : 0))),
                );
          set(String(next));
          if (next !== value) onChange(next);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') set(String(value));
        }}
      />
    </label>
  );
}
