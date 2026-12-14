import { Check, Clock, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { api } from '@/api/client'
import { color, radius, space } from '@/constants/theme'
import { T } from './ui'

export type TxStatus = 'submitted' | 'confirmed' | 'failed'

/** Follows a sent transaction until Solana confirms or rejects it (about a minute at most). */
export function useSignatureStatus(signature: string, onSettled?: (status: Exclude<TxStatus, 'submitted'>) => void) {
  const [status, setStatus] = useState<TxStatus>('submitted')

  useEffect(() => {
    let stop = false
    let tries = 0
    const tick = async () => {
      if (stop) return
      tries++
      try {
        const s = await api.signatureStatus(signature)
        if (s?.err) {
          setStatus('failed')
          onSettled?.('failed')
          return
        }
        if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') {
          setStatus('confirmed')
          onSettled?.('confirmed')
          return
        }
      } catch {
        // Keep polling; the network can be slow.
      }
      if (tries < 30) setTimeout(tick, 2000)
    }
    tick()
    return () => {
      stop = true
    }
    // onSettled is a callback for side effects; re-subscribing when it changes identity would poll twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  return status
}

/** The large status mark at the top of a sent purchase or sale. */
export function OutcomeMark({ status }: { status: TxStatus }) {
  const look = {
    confirmed: { bg: color.accent, ring: color.accentWash, icon: <Check size={40} color={color.onAccent} strokeWidth={2.5} /> },
    submitted: { bg: color.cautionWash, ring: '#FFF8E8', icon: <Clock size={36} color={color.caution} strokeWidth={2} /> },
    failed: { bg: color.down, ring: color.downWash, icon: <X size={40} color={color.onAccent} strokeWidth={2.5} /> },
  }[status]
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 104, height: 104, borderRadius: radius.round, backgroundColor: look.ring, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: 76, height: 76, borderRadius: radius.round, backgroundColor: look.bg, alignItems: 'center', justifyContent: 'center' }}>
        {look.icon}
      </View>
    </View>
  )
}

export function OutcomeHeader({ status, title, body }: { status: TxStatus; title: string; body: string }) {
  return (
    <View style={{ marginTop: space[8], gap: space[4] }} accessibilityLiveRegion="polite">
      <OutcomeMark status={status} />
      <T variant="display">{title}</T>
      <T variant="body" style={{ color: color.inkSoft }}>
        {body}
      </T>
    </View>
  )
}
