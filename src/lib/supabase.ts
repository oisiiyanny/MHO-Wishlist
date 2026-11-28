// Supabase（クラウド保存）の接続と、データの送受信。
// 環境変数 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY が設定されていない場合は
// 動かない。設定されていない間は今まで通り localStorage だけを使う。
// データは mho_data テーブルの key='main' の1行にまとめて保存する。
// 注意: この実装は個人利用（利用者は開発者本人だけ）を前提にしている。
// 他の人にも公開する場合は Supabase Auth でのログイン制限が別途必要。

import { createClient } from '@supabase/supabase-js'
import type { Equipment, EquipmentSet, Material } from './mho'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export function isSupabaseConfigured(): boolean {
  return Boolean(url && anonKey)
}

const supabase = url && anonKey ? createClient(url, anonKey) : null

export type CloudData = { equipment: Equipment[]; materials: Material[]; sets: EquipmentSet[] }

// この端末のデータをクラウドに保存する
export async function pushToSupabase(data: CloudData): Promise<void> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const { error } = await supabase.from('mho_data').upsert({ key: 'main', data })
  if (error) throw error
}

// クラウドに保存されたデータを読み込む。保存されたデータがない場合は null
export async function pullFromSupabase(): Promise<CloudData | null> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const { data, error } = await supabase.from('mho_data').select('data').eq('key', 'main').maybeSingle()
  if (error) throw error
  if (!data) return null
  const parsed = data.data as Partial<CloudData>
  if (!Array.isArray(parsed.equipment) || !Array.isArray(parsed.materials)) return null
  return {
    equipment: parsed.equipment.map((item) => ({ ...item, requirements: item.requirements ?? [] })),
    materials: parsed.materials,
    sets: Array.isArray(parsed.sets) ? parsed.sets : [],
  }
}
