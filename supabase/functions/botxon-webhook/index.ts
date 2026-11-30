import { createClient } from 'npm:@supabase/supabase-js@2'

const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

Deno.serve(async (req) => {
  const raw = await req.text()
  const sig = req.headers.get('x-botxon-signature') ?? ''

  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(Deno.env.get('BOTXON_WEBHOOK_SECRET')!),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = 'sha256=' + hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)))

  let diff = sig.length ^ expected.length
  for (let i = 0; i < Math.min(sig.length, expected.length); i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i)
  if (diff !== 0) return new Response('bad signature', { status: 401 })

  const evt = JSON.parse(raw)
  if (evt.event === 'invoice.paid') {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { error } = await admin.rpc('mark_order_paid', {
      p_order: evt.orderRef, p_amount: evt.amount, p_payload: evt,
    })
    if (error) return new Response(error.message, { status: 500 })
  }
  return Response.json({ ok: true })
})