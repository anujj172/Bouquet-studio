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

    // Хэрэглэгчийн эрхээр: зөвхөн өөрийн захиалгыг харна (RLS)
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: order, error } = await userClient
      .from('orders').select('id, order_no, total, status').eq('id', orderId).single()
    if (error || !order) return json({ error: 'order not found' }, 404)
    if (order.status === 'paid') return json({ error: 'already paid' }, 409)

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Өмнө үүсгэсэн хүчинтэй QPay нэхэмжлэл байвал дахин ашиглана
    const { data: old } = await admin.from('payments')
      .select('raw_payload').eq('order_id', order.id).eq('provider', 'qpay').eq('status', 'pending')
      .limit(1).maybeSingle()
    if (old?.raw_payload?.invoice) return json(old.raw_payload.invoice)

    // Дүнг клиентээс биш, өгөгдлийн сангаас авна
    const res = await fetch(Deno.env.get('BOTXON_GATEWAY_URL') + '/api/gateway/v1/invoices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + Deno.env.get('BOTXON_GATEWAY_KEY'),
      },
      body: JSON.stringify({
        amount: Math.round(Number(order.total)),
        description: 'Захиалга #' + order.order_no,
        orderRef: order.id,
      }),
    })
    if (!res.ok) return json({ error: 'gateway ' + res.status }, 502)
    const invoice = await res.json()

    await admin.from('payments').insert({
      order_id: order.id,
      provider: 'qpay',
      invoice_id: invoice.id,
      amount: Math.round(Number(order.total)),
      status: 'pending',
      raw_payload: { invoice },
    })
    return json(invoice)
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})