import { createError, defineEventHandler } from 'h3'
import { updateAuthAccount } from '../../../../utils/account-auth-update'
import { requireAccountAdmin } from '../../../../utils/account-access'
import { readAccountId, readAccountInput, readNewPassword } from '../../../../utils/account-input'

export default defineEventHandler(async (event) => {
  await requireAccountAdmin(event)
  const id = readAccountId(event)
  const password = readNewPassword(await readAccountInput(event))
  const error = await updateAuthAccount(event, { id }, { password })

  if (error?.status === 404) {
    throw createError({ statusCode: 404, message: 'No se encontró el usuario.' })
  }
  if (error?.code === 'weak_password' || error?.code === 'validation_failed') {
    throw createError({ statusCode: 400, message: 'La contraseña no cumple los requisitos.' })
  }
  if (error) {
    throw createError({ statusCode: 500, message: 'No se pudo restablecer la contraseña.' })
  }
  return { ok: true }
})
