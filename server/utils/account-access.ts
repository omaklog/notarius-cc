import { createError, type H3Event } from 'h3'
import { serverSupabaseClient } from '#supabase/server'

export async function requireAccount(event: H3Event) {
  const client = await serverSupabaseClient(event)
  const { data: { session } } = await client.auth.getSession()
  const accessToken = session?.access_token
  const verified = accessToken ? await client.auth.getUser(accessToken) : null
  if (!accessToken || verified?.error || !verified?.data.user) {
    throw createError({ statusCode: 401, message: 'Inicia sesión para continuar.' })
  }

  return { client, accessToken, user: verified.data.user }
}

export async function requireAccountAdmin(event: H3Event) {
  const { client } = await requireAccount(event)
  const { data, error } = await client.rpc('fn_has_permiso', {
    p_modulo: 'administracion',
    p_accion: 'acceso',
  })
  if (error || !data) {
    throw createError({ statusCode: 403, message: 'No tienes permiso para administrar usuarios.' })
  }
  return client
}
