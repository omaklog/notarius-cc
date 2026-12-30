import { createError, defineEventHandler, readBody } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'
import { requireAccountAdmin } from '../../utils/account-access'

interface InviteUserBody {
  email: string
  password?: string
  nombreCompleto?: string
  rolId?: string
}

// service_role solo se usa aquí, del lado servidor — nunca llega al cliente
// (01-infra-supabase/contracts/supabase-infra-contract.md).
export default defineEventHandler(async (event) => {
  await requireAccountAdmin(event)
  const body = await readBody<InviteUserBody>(event)

  if (!body?.email) {
    throw createError({ statusCode: 400, statusMessage: 'El correo es obligatorio.' })
  }

  const initialPassword = body.password?.trim() || process.env.DEFAULT_USER_PASSWORD || 'Password123!'
  if (initialPassword.length < 6) {
    throw createError({
      statusCode: 400,
      statusMessage: 'La contraseña debe tener al menos 6 caracteres.',
    })
  }

  const adminClient = serverSupabaseServiceRole(event)

  const { data, error } = await adminClient.auth.admin.createUser({
    email: body.email,
    password: initialPassword,
    email_confirm: true,
    user_metadata: body.nombreCompleto ? { full_name: body.nombreCompleto } : undefined,
  })

  if (error || !data.user) {
    throw createError({ statusCode: 400, statusMessage: error?.message ?? 'No se pudo crear el usuario.' })
  }

  if (body.rolId) {
    const { error: updateError } = await adminClient
      .from('profiles')
      .update({ rol_id: body.rolId })
      .eq('id', data.user.id)

    if (updateError) {
      throw createError({ statusCode: 400, statusMessage: updateError.message })
    }
  }

  return { id: data.user.id, email: data.user.email }
})
