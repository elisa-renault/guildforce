import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { BattleNetConnect } from '@/components/BattleNetConnect';
import { translationsEn } from '@/i18n/translations.en';
import { getStoredOAuthParams } from '@/lib/battlenetOAuth';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: {}, session: { access_token: 'test' } }),
}));
vi.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: { ...translationsEn, lang: 'en' } }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  invoke.mockReset();
});

it('stores and sends the selected Battle.net region when the connect button is clicked', async () => {
  invoke.mockResolvedValue({ data: { authUrl: window.location.href }, error: null });
  render(<BattleNetConnect embedded />);
  fireEvent.click(screen.getByRole('button', { name: translationsEn.battlenet.connect }));
  await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
  const { state, region } = getStoredOAuthParams();
  expect(region).toBe('eu');
  expect(state).toBeTruthy();
  expect(invoke).toHaveBeenCalledWith('battlenet-auth/auth-url', {
    body: { region, state, redirectUri: window.location.origin + window.location.pathname },
  });
});
