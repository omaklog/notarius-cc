import { createError, defineEventHandler, setResponseHeader } from 'h3'
import { requireAccountAdmin } from '../../../utils/account-access'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  const client = await requireAccountAdmin(event)
  const { data, error } = await client.rpc('fn_admin_listar_usuarios')
  if (error) {
    throw createError({ statusCode: 500, message: 'No se pudo cargar la lista de usuarios.' })
  }
  return data
})
