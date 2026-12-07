import AsyncStorage from '@react-native-async-storage/async-storage'

/** Purchases made through this app, kept on the device so the wallet screen can mark them. */
export interface PurchaseRecord {
  signature: string
  owner: string
  mint: string
  rwaId: string
  symbol: string
  company: string
  spendUsd: number
  createdAt: string
  status: 'submitted' | 'confirmed' | 'failed'
}

const KEY = 'shop-to-own:purchases:v1'

export async function listPurchases(): Promise<PurchaseRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as PurchaseRecord[]) : []
  } catch {
    return []
  }
}

export async function savePurchase(record: PurchaseRecord) {
  const all = await listPurchases()
  const next = [record, ...all.filter((p) => p.signature !== record.signature)].slice(0, 100)
  await AsyncStorage.setItem(KEY, JSON.stringify(next))
}

export async function updatePurchaseStatus(signature: string, status: PurchaseRecord['status']) {
  const all = await listPurchases()
  await AsyncStorage.setItem(KEY, JSON.stringify(all.map((p) => (p.signature === signature ? { ...p, status } : p))))
}
