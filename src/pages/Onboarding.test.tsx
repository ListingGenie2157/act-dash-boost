import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Onboarding from './Onboarding';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const db = vi.hoisted(() => ({
  profile: { onboarding_complete: false, first_name: null as string | null },
  profileUpdates: [] as Record<string, unknown>[],
  upserts: [] as Record<string, unknown>[],
  invokes: [] as Array<{ name: string; body: unknown }>,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1', user_metadata: {} } } }),
      getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.profile }) }) }),
      update: (row: Record<string, unknown>) => {
        db.profileUpdates.push(row);
        return { eq: async () => ({ error: null }) };
      },
      upsert: async (row: Record<string, unknown>) => {
        db.upserts.push(row);
        return { error: null };
      },
    }),
    functions: {
      invoke: async (name: string, opts: { body: unknown }) => {
        db.invokes.push({ name, body: opts.body });
        return { error: null };
      },
    },
  },
}));

beforeEach(() => {
  db.profile = { onboarding_complete: false, first_name: null };
  db.profileUpdates = [];
  db.upserts = [];
  db.invokes = [];
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/onboarding']}>
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/diagnostic" element={<p>diagnostic page</p>} />
        <Route path="/dashboard" element={<p>dashboard page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function completeForm() {
  fireEvent.change(await screen.findByLabelText(/first name/i), { target: { value: 'Sam' } });
  for (const id of ['age', 'tos', 'privacy']) {
    fireEvent.click(document.getElementById(id)!);
  }
  fireEvent.click(screen.getByRole('button', { name: /get started/i }));
}

describe('Onboarding finish', () => {
  it('offers the diagnostic or skipping, instead of jumping to the dashboard', async () => {
    renderPage();
    await completeForm();
    expect(await screen.findByRole('button', { name: /take the diagnostic/i })).toBeTruthy();
    expect(screen.queryByText('dashboard page')).toBeNull();
  });

  it('skip goes to the dashboard', async () => {
    renderPage();
    await completeForm();
    fireEvent.click(await screen.findByRole('button', { name: /skip for now/i }));
    expect(await screen.findByText('dashboard page')).toBeTruthy();
  });

  it('take the diagnostic goes to the diagnostic', async () => {
    renderPage();
    await completeForm();
    fireEvent.click(await screen.findByRole('button', { name: /take the diagnostic/i }));
    expect(await screen.findByText('diagnostic page')).toBeTruthy();
  });
});

describe('Onboarding questions', () => {
  it('does not ask for a first name signup already gave', async () => {
    db.profile = { onboarding_complete: false, first_name: 'Riley' };
    renderPage();
    expect(await screen.findByText('Welcome, Riley.')).toBeTruthy();
    expect(screen.queryByLabelText(/first name/i)).toBeNull();
  });

  it('saves extended time, target score and test date', async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText(/first name/i), { target: { value: 'Sam' } });
    fireEvent.click(document.getElementById('time_1.5')!);
    fireEvent.change(screen.getByLabelText(/target score/i), { target: { value: '28' } });
    fireEvent.change(screen.getByLabelText(/test date/i), { target: { value: '2099-06-13' } });
    for (const id of ['age', 'tos', 'privacy']) fireEvent.click(document.getElementById(id)!);
    fireEvent.click(screen.getByRole('button', { name: /get started/i }));

    await screen.findByRole('button', { name: /take the diagnostic/i });
    expect(db.profileUpdates[0]).toMatchObject({ first_name: 'Sam', target_score: 28, onboarding_complete: true });
    expect(db.upserts[0]).toMatchObject({ user_id: 'u1', time_multiplier: 1.5 });
    expect(db.invokes).toContainEqual({ name: 'set-test-date', body: { testDate: '2099-06-13' } });
  });

  it('blocks a target score outside 1 to 36', async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText(/first name/i), { target: { value: 'Sam' } });
    fireEvent.change(screen.getByLabelText(/target score/i), { target: { value: '40' } });
    for (const id of ['age', 'tos', 'privacy']) fireEvent.click(document.getElementById(id)!);
    expect(screen.getByText('ACT scores run from 1 to 36.')).toBeTruthy();
    expect((screen.getByRole('button', { name: /get started/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
