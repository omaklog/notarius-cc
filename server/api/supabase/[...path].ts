import { createError, defineEventHandler, getRequestHeader, getRequestHost, getRequestURL, proxyRequest } from 'h3'

const authPaths = new Set([
  '/auth/v1/token',
  '/auth/v1/user',
  '/auth/v1/logout',
  '/auth/v1/.well-known/jwks.json',
])

export default defineEventHandler((event) => {
  const { devTunnelHost, supabase } = useRuntimeConfig(event).public
  if (!import.meta.dev || !devTunnelHost || getRequestHost(event) !== devTunnelHost || !supabase.url) {
    throw createError({ statusCode: 404 })
  }

  const upstream = new URL(supabase.url)
  if (!['localhost', '127.0.0.1', '[::1]'].includes(upstream.hostname)) {
    throw createError({ statusCode: 404 })
  }

  const { pathname, search } = getRequestURL(event)
  const apiPath = pathname.slice('/api/supabase'.length)
  if (!authPaths.has(apiPath) && !/^\/(rest|storage)\/v1(?:\/|$)/.test(apiPath)) {
    throw createError({ statusCode: 404 })
  }

  upstream.pathname = upstream.pathname.replace(/\/$/, '') + apiPath
  upstream.search = search
  return proxyRequest(event, upstream.href, {
    streamRequest: true,
    headers: { accept: getRequestHeader(event, 'accept') ?? '*/*', cookie: '' },
    fetchOptions: { redirect: 'manual' },
  })
})
