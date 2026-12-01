import { describe, test, expect, vi, beforeEach } from 'vitest'
import { GET, safeNext } from '@/app/auth/callback/route'

const exchangeCodeForSession = vi.fn()

vi.mock('@/lib/supabase-server', () => ({
  supabaseServer: vi.fn(async () => ({
    auth: { exchangeCodeForSession },
  })),
}))

beforeEach(() => {
  exchangeCodeForSession.mockReset()
  exchangeCodeForSession.mockResolvedValue({ error: null })
})

function locationOf(res: Response): string {
  const url = res.headers.get('location')
  expect(url).not.toBeNull()
  return url!
}

describe('GET /auth/callback', () => {
  test('forwards a recovery link to the password form in ?next=', async () => {
    const res = await GET(
      new Request('https://kcalup.test/auth/callback?code=abc&next=/reset-password'),
    )
    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc')
    expect(locationOf(res)).toBe('https://kcalup.test/reset-password')
  })

  test('defaults to /onboarding when ?next= is absent', async () => {
    const res = await GET(new Request('https://kcalup.test/auth/callback?code=abc'))
    expect(locationOf(res)).toBe('https://kcalup.test/onboarding')
  })

  test('bounces a missing code back to login with the provider error', async () => {
    const res = await GET(
      new Request(
        'https://kcalup.test/auth/callback?error_description=Email+link+is+invalid+or+has+expired',
      ),
    )
    expect(exchangeCodeForSession).not.toHaveBeenCalled()
    expect(locationOf(res)).toBe(
      'https://kcalup.test/login?error=Email%20link%20is%20invalid%20or%20has%20expired',
    )
  })

  test('bounces a failed exchange back to login', async () => {
    exchangeCodeForSession.mockResolvedValue({ error: new Error('expired') })
    const res = await GET(new Request('https://kcalup.test/auth/callback?code=stale'))
    expect(locationOf(res)).toContain('https://kcalup.test/login?error=')
  })

  test('ignores an external ?next= (open redirect)', async () => {
    const res = await GET(
      new Request('https://kcalup.test/auth/callback?code=abc&next=https://evil.com'),
    )
    expect(locationOf(res)).toBe('https://kcalup.test/onboarding')
  })
})

describe('safeNext', () => {
  test('keeps a relative path', () => {
    expect(safeNext('/account')).toBe('/account')
  })

  test('falls back to onboarding when absent', () => {
    expect(safeNext(null)).toBe('/onboarding')
    expect(safeNext('')).toBe('/onboarding')
  })

  test('rejects a protocol-relative host, which is the open-redirect trick', () => {
    expect(safeNext('//evil.com')).toBe('/onboarding')
  })

  test('rejects an absolute URL', () => {
    expect(safeNext('https://evil.com')).toBe('/onboarding')
    expect(safeNext('javascript:alert(1)')).toBe('/onboarding')
  })
})
