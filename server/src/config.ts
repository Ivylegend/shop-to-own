import { z } from 'zod'

const schema = z.object({
  COINGECKO_API_KEY: z.string().min(10, 'COINGECKO_API_KEY is required'),
  COINGECKO_BASE_URL: z.string().url().default('https://pro-api.coingecko.com/api/v3'),
  PORT: z.coerce.number().int().positive().default(8787),
  HOST: z.string().default('0.0.0.0'),
  SOLANA_RPC_URL: z.string().url().default('https://api.mainnet-beta.solana.com'),
  JUPITER_BASE_URL: z.string().url().default('https://lite-api.jup.ag/swap/v1'),
  JUPITER_API_KEY: z.string().optional(),
  OFF_BASE_URL: z.string().url().default('https://world.openfoodfacts.org'),
  CORS_ORIGINS: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Outgoing CoinGecko budget. Analyst allows 500/min; stay well under. */
  COINGECKO_RPM: z.coerce.number().int().positive().default(300),
})

export type Config = z.infer<typeof schema>

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse({
    ...env,
    JUPITER_API_KEY: env.JUPITER_API_KEY || undefined,
    CORS_ORIGINS: env.CORS_ORIGINS || undefined,
  })
  if (!parsed.success) {
    // Print field names only, never values.
    const fields = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid server configuration: ${fields}`)
  }
  return parsed.data
}

export const APP_USER_AGENT = 'ShopToOwn/0.1 (Solana Seeker hackathon app; https://github.com/Ivylegend/shop-to-own)'
