import { redirect } from 'next/navigation'
import { INICIO } from '@/lib/modulos'

export default function Home() {
  redirect(INICIO)
}
