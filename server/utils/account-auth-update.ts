import { createError, type H3Event } from 'h3'

export async function updateAuthAccount(
  event: H3Event,
  target: { id: string } | { accessToken: string },
  attributes: Record<string, unknown>,
) {
  const config = useRuntimeConfig(event)
  const { url, key } = config.public.supabase
  const adminKey = config.supabase.secretKey || config.supabase.serviceKey
  const apiKey = 'id' in target ? adminKey : key
  const token = 'id' in target ? adminKey : target.accessToken
  const path = 'id' in target ? `admin/users/${target.id}` : 'user'

  if (!apiKey || !token) {
    throw createError({ statusCode: 500, message: 'El servicio de cuentas no está disponible.' })
  }

  // El transporte predeterminado del módulo de Nuxt registra el cuerpo si falla la red.
  // Este envío mantiene las contraseñas fuera de los registros y conserva los códigos de Auth.
  const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/${path}`, {
    method: 'PUT',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      apikey: apiKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(attributes),
  }).catch(() => null)

  if (response?.ok) return null

  const error = await response?.json().catch(() => null)
  const code = error?.error_code ?? error?.code
  return { status: response?.status, code: typeof code === 'string' ? code : undefined }
}

export async function verifyAccountPassword(
  event: H3Event,
  user: { id: string, email?: string },
  password: string,
) {
  const { url, key } = useRuntimeConfig(event).public.supabase
  if (!user.email || !key) {
    throw createError({ statusCode: 403, message: 'La cuenta no admite el cambio de contraseña.' })
  }

  const authUrl = `${url.replace(/\/$/, '')}/auth/v1`
  // La comprobación usa un inicio de sesión separado de la sesión de Notarius.
  const response = await fetch(`${authUrl}/token?grant_type=password`, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify({ email: user.email, password }),
  }).catch(() => null)

  if (response?.status === 429) {
    throw createError({ statusCode: 429, message: 'Demasiados intentos. Inténtalo de nuevo más tarde.' })
  }
  if (response?.status === 400 || response?.status === 401) {
    throw createError({ statusCode: 400, message: 'La contraseña actual es incorrecta.' })
  }
  const result = response?.ok ? await response.json().catch(() => null) : null
  if (typeof result?.access_token !== 'string') {
    throw createError({ statusCode: 503, message: 'No se pudo verificar la contraseña actual.' })
  }

  const logout = await fetch(`${authUrl}/logout?scope=local`, {
    method: 'POST',
    redirect: 'error',
    headers: { apikey: key, Authorization: `Bearer ${result.access_token}` },
  }).catch(() => null)
  if (!logout?.ok) {
    throw createError({ statusCode: 503, message: 'No se pudo finalizar la verificación de la contraseña.' })
  }
  if (result?.user?.id !== user.id) {
    throw createError({ statusCode: 400, message: 'La contraseña actual es incorrecta.' })
  }
}
