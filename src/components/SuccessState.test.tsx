import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SuccessState from './SuccessState';

describe('SuccessState', () => {
  it('renders the title and subtitle', () => {
    render(<SuccessState title="All set" subtitle="Your account is ready." />);
    expect(screen.getByRole('heading', { name: 'All set' })).toBeInTheDocument();
    expect(screen.getByText('Your account is ready.')).toBeInTheDocument();
  });
});
