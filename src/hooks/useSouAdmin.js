import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useConta } from '../lib/conta'

/** true quando a conta logada é admin do portal (para mostrar o atalho do painel). */
export function useSouAdmin() {
  const { user } = useConta()
  const [admin, setAdmin] = useState(false)
  useEffect(() => {
    if (!user) { setAdmin(false); return }
    let vivo = true
    supabase.rpc('sou_admin').then(({ data }) => vivo && setAdmin(data === true))
    return () => { vivo = false }
  }, [user])
  return admin
}
