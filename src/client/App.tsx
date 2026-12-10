import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { createQueryClient } from './api/hooks.ts';
import { AppShell } from './components/AppShell.tsx';
import { Dashboard } from './features/Dashboard.tsx';

export function App({ queryClient }: { queryClient?: QueryClient }) {
  const [client] = useState(() => queryClient ?? createQueryClient());
  return (
    <QueryClientProvider client={client}>
      <AppShell>
        <Dashboard />
      </AppShell>
    </QueryClientProvider>
  );
}
