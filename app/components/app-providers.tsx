import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PropsWithChildren } from 'react'
import { SeekerWalletProvider } from '@/components/seeker-wallet-provider'
import { AppConfig } from '@/constants/app-config'
import { ApiError } from '@/api/client'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Do not hammer the server when the phone is offline or the input is wrong.
      retry: (count, err) =>
        count < 2 && !(err instanceof ApiError && ['bad-request', 'not-found', 'offline'].includes(err.kind)),
    },
  },
})

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <SeekerWalletProvider cluster={AppConfig.cluster} identity={AppConfig.identity}>
        {children}
      </SeekerWalletProvider>
    </QueryClientProvider>
  )
}
