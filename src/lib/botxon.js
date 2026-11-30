import { supabase } from './supabaseClient'

export async function createInvoice(orderId) {
  const { data, error } = await supabase.functions.invoke('create-invoice', {
    body: { orderId },
  })
  if (error) throw error
  return data
}

export async function checkInvoice(orderId) {
  const { data, error } = await supabase.functions.invoke('check-invoice', {
    body: { orderId },
  })
  if (error) throw error
  return data.status
}