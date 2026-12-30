import { createError, defineEventHandler } from 'h3'
import { updateAuthAccount, verifyAccountPassword } from '../../utils/account-auth-update'
import { requireAccount } from '../../utils/account-access'
import { readAccountInput, readNewPassword } from '../../utils/account-input'

export default defineEventHandler(async (event) => {
  const { accessToken, user } = await requireAccount(event)
  const body = await readAccountInput(event)
  const password = readNewPassword(body)
  const currentPassword = body?.currentPassword
  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw createError({ statusCode: 400, message: 'Ingresa tu contraseña actual.' })
  }
  if (currentPassword === password) {
    throw createError({ statusCode: 400, message: 'La contraseña nueva debe ser distinta de la actual.' })
  }

  await verifyAccountPassword(event, user, currentPassword)
  const error = await updateAuthAccount(event, { accessToken }, { password, current_password: currentPassword })

  if (['invalid_credentials', 'current_password_mismatch', 'current_password_invalid'].includes(error?.code ?? '')) {
    throw createError({ statusCode: 400, message: 'La contraseña actual es incorrecta.' })
  }
  if (error?.code === 'weak_password' || error?.code === 'same_password' || error?.code === 'validation_failed') {
    throw createError({ statusCode: 400, message: 'La contraseña nueva no cumple los requisitos.' })
  }
  if (error) {
    throw createError({ statusCode: 500, message: 'No se pudo cambiar la contraseña.' })
  }
  return { ok: true }
})
