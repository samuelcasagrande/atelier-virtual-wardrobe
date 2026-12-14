import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { localQueryPersister, queryClient } from '@/app/queryClient'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { AuthProvider } from '@/contexts/AuthContext'
import { AppRouter } from '@/app/router'

export function App() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: localQueryPersister }}
    >
      <ThemeProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ThemeProvider>
    </PersistQueryClientProvider>
  )
}
