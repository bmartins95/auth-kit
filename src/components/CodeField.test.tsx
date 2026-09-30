import { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CodeField from './CodeField';

function Harness() {
  const [code, setCode] = useState('');
  return <CodeField label="Código" value={code} onChange={setCode} />;
}

function boxes(): string[] {
  return Array.from(document.querySelectorAll('.auth-code-box')).map(box => box.textContent ?? '');
}

describe('CodeField', () => {
  it('is one labelled input the OS can autofill with a one-time code', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Código');
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.getAttribute('maxlength')).toBe('6');
    expect(boxes()).toEqual(['', '', '', '', '', '']);
  });

  it('keeps only digits, up to six, and draws each one in its box', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Código');
    fireEvent.change(input, { target: { value: '48 1-2a9' } });
    expect((input as HTMLInputElement).value).toBe('48129');
    expect(boxes()).toEqual(['4', '8', '1', '2', '9', '']);
    fireEvent.change(input, { target: { value: '4812937' } });
    expect((input as HTMLInputElement).value).toBe('481293');
  });

  it('highlights the next box while focused, and the last one once full', () => {
    render(<Harness />);
    const input = screen.getByLabelText('Código');
    const active = () => Array.from(document.querySelectorAll('.auth-code-box')).findIndex(b => b.classList.contains('auth-code-box-active'));
    expect(active()).toBe(-1);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '48' } });
    expect(active()).toBe(2);
    fireEvent.change(input, { target: { value: '481293' } });
    expect(active()).toBe(5);
    fireEvent.blur(input);
    expect(active()).toBe(-1);
  });
});
