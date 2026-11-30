import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { orderId } = await req.json()
    const url = Deno.env.get('SUPABASE_URL')!
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: order } = await userClient.from('orders').select('id, status').eq('id', orderId).single()
    if (!order) return json({ error: 'order not found' }, 404)
    if (order.status === 'paid') return json({ status: 'paid' })

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: pay } = await admin.from('payments')
      .select('invoice_id').eq('order_id', order.id).eq('provider', 'qpay')
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (!pay) return json({ status: 'pending' })

    const res = await fetch(Deno.env.get('BOTXON_GATEWAY_URL') + '/api/gateway/v1/invoices/' + pay.invoice_id, {
      headers: { Authorization: 'Bearer ' + Deno.env.get('BOTXON_GATEWAY_KEY') },
    })
    if (!res.ok) return json({ status: 'pending' })
    const inv = await res.json()

    if (inv.status === 'paid') {
      const { error } = await admin.rpc('mark_order_paid', {
        p_order: order.id,
        p_amount: inv.amount,
        p_payload: inv,
      })
      if (error) return json({ status: 'pending', error: error.message })
    }
    return json({ status: inv.status })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})