import { useId, useState } from 'react';

const CODE_LENGTH = 6;

interface CodeFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

// One real input under six drawn boxes, so the OS can autofill the whole code from SMS or email.
export default function CodeField({ label, value, onChange }: CodeFieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-code">
        <input
          id={id}
          className="auth-inp auth-code-input"
          value={value}
          onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          maxLength={CODE_LENGTH}
          required
        />
        <div className="auth-code-boxes" aria-hidden="true">
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <span key={i} className={`auth-code-box${focused && i === active ? ' auth-code-box-active' : ''}`}>
              {value.charAt(i)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
