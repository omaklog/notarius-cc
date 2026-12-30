import { createError, getRequestHeader, getRouterParam, readBody, type H3Event } from 'h3'

export async function readAccountInput(event: H3Event) {
  if (getRequestHeader(event, 'content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw createError({ statusCode: 415, message: 'Envía los datos en formato JSON.' })
  }
  return readBody<Record<string, unknown>>(event)
}

export function readAccountId(event: H3Event) {
  const id = getRouterParam(event, 'id')
  if (!id || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) {
    throw createError({ statusCode: 400, message: 'El identificador de usuario no es válido.' })
  }
  return id
}

export function readNewPassword(body: Record<string, unknown> | undefined) {
  const password = body?.password
  if (typeof password !== 'string' || password.length < 6) {
    throw createError({ statusCode: 400, message: 'La contraseña debe tener al menos 6 caracteres.' })
  }
  if (password !== body?.confirmation) {
    throw createError({ statusCode: 400, message: 'Las contraseñas no coinciden.' })
  }
  return password
}
