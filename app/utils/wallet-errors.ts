/** Plain-language messages for wallet failures. Seeker Connect rejects with a `code`. */
export function walletErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code
  switch (code) {
    case 'cancelled':
      return 'You closed the wallet before approving. Nothing was signed.'
    case 'no-wallet-found':
      return 'No Solana wallet app is installed on this phone. Install one, then try again.'
    case 'association-failed':
      return 'The wallet app did not respond. Open it once, then try again.'
    case 'session-closed':
      return 'The wallet session ended before it finished. Try again.'
    case 'not-configured':
      return 'The wallet module is not available in this build.'
    default: {
      const message = err instanceof Error ? err.message : ''
      if (/declin|reject|cancel/i.test(message)) return 'The wallet declined the request. Nothing was signed.'
      return 'The wallet could not complete the request. Try again.'
    }
  }
}
