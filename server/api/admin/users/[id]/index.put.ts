import { randomUUID } from 'node:crypto'
import { createError, defineEventHandler } from 'h3'
import { updateAuthAccount } from '../../../../utils/account-auth-update'
import { requireAccountAdmin } from '../../../../utils/account-access'
import { readAccountId, readAccountInput } from '../../../../utils/account-input'

export default defineEventHandler(async (event) => {
  await requireAccountAdmin(event)
  const id = readAccountId(event)
  const body = await readAccountInput(event)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw createError({ statusCode: 400, message: 'Ingresa un correo válido.' })
  }
  if (typeof body.nombreCompleto !== 'string') {
    throw createError({ statusCode: 400, message: 'El nombre completo debe ser texto.' })
  }

  const error = await updateAuthAccount(event, { id }, {
    email,
    email_confirm: true,
    app_metadata: {
      notarius_profile_edit: { name: body.nombreCompleto.trim(), request_id: randomUUID() },
    },
  })

  // Algunas versiones de Auth devuelven el código de unicidad de Postgres.
  if (error?.code === 'email_exists' || error?.code === 'user_already_exists' || error?.code === '23505') {
    throw createError({ statusCode: 409, message: 'Ese correo ya está en uso.' })
  }
  if (error?.code === 'email_address_invalid' || error?.code === 'validation_failed') {
    throw createError({ statusCode: 400, message: 'Ingresa un correo válido.' })
  }
  if (error?.status === 404) {
    throw createError({ statusCode: 404, message: 'No se encontró el usuario.' })
  }
  if (error) {
    throw createError({ statusCode: 500, message: 'No se pudieron guardar los datos del usuario.' })
  }

  return { ok: true }
})
