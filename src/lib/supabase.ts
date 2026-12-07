// Supabase（クラウド保存）の接続と、データの送受信。
// 環境変数 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY が設定されていない場合は
// 動かない。設定されていない間は今まで通り localStorage だけを使う。
// データは mho_data テーブルの1行にまとめて保存する。キーはログイン中の
// ユーザーのIDで、他のユーザーからは読めない（RLSポリシー）。
// ログインしていない間はクラウド保存・読み込みは使えない。

import { createClient } from '@supabase/supabase-js'
import type { AuthChangeEvent, User } from '@supabase/supabase-js'
import type { ActivityLogEntry, Equipment, EquipmentSet, Material, PartyCollection } from './mho'
import { migratePartyCollection, normalizeActivityLog } from './mho'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export function isSupabaseConfigured(): boolean {
  return Boolean(url && anonKey)
}

const supabase = url && anonKey ? createClient(url, anonKey) : null

export type CloudData = { equipment: Equipment[]; materials: Material[]; sets: EquipmentSet[]; huntCounts: Record<string, number>; pinnedEquipmentIds: string[]; bestSetChecks?: Record<string, boolean>; party?: PartyCollection; equipmentMemos?: Record<string, string>; activityLog?: ActivityLogEntry[] }

// ログイン中のユーザーを返す。ログインしていない場合は null
export async function getCurrentUser(): Promise<User | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getUser()
  return data.user
}

// ログイン状態が変わったときに呼ばれる関数を登録する。解除用の関数を返す
export function onAuthStateChange(callback: (user: User | null, event: AuthChangeEvent) => void): () => void {
  if (!supabase) return () => undefined
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(session?.user ?? null, event)
  })
  return () => data.subscription.unsubscribe()
}

// メールアドレスとパスワードで新規登録する。確認メールが必要な場合は
// セッションなしで成功し、メール内のリンクを開いてからログインする
export async function signUpWithEmail(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  return { needsConfirmation: !data.session }
}

// メールアドレスとパスワードでログインする
export async function signInWithEmail(email: string, password: string): Promise<void> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

// パスワード再設定メールを送る。メール内のリンクを開くとアプリに戻り、
// 新しいパスワードを入力できる（回復セッションになる）。
// 戻り先は今開いているサイトのトップ（公開サイト https://mho-wishlist.vercel.app）。
export async function sendPasswordResetEmail(email: string): Promise<void> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
  if (error) throw error
}

// 新しいパスワードに変更する（再設定メールのリンクから戻った回復セッション用）
export async function updatePassword(password: string): Promise<void> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

// ログアウトする
export async function signOut(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signOut()
}

async function requireUserId(): Promise<string> {
  const user = await getCurrentUser()
  if (!user) throw new Error('ログインが必要です')
  return user.id
}

// この端末のデータをクラウドに保存する（ログイン中のユーザーの行に保存）
export async function pushToSupabase(data: CloudData): Promise<void> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const userId = await requireUserId()
  const { error } = await supabase.from('mho_data').upsert({ key: userId, data })
  if (error) throw error
}

// クラウドに保存されたデータを読み込む。保存されたデータがない場合は null
export async function pullFromSupabase(): Promise<CloudData | null> {
  if (!supabase) throw new Error('Supabaseが未設定です')
  const userId = await requireUserId()
  const { data, error } = await supabase.from('mho_data').select('data').eq('key', userId).maybeSingle()
  if (error) throw error
  if (!data) return null
  const parsed = data.data as Partial<CloudData>
  if (!Array.isArray(parsed.equipment) || !Array.isArray(parsed.materials)) return null
  return {
    equipment: parsed.equipment.map((item) => ({ ...item, requirements: item.requirements ?? [] })),
    materials: parsed.materials,
    sets: Array.isArray(parsed.sets) ? parsed.sets : [],
    huntCounts: parsed.huntCounts && typeof parsed.huntCounts === 'object' && !Array.isArray(parsed.huntCounts) ? (parsed.huntCounts as Record<string, number>) : {},
    pinnedEquipmentIds: Array.isArray(parsed.pinnedEquipmentIds) ? parsed.pinnedEquipmentIds : [],
    bestSetChecks: parsed.bestSetChecks && typeof parsed.bestSetChecks === 'object' && !Array.isArray(parsed.bestSetChecks) ? (parsed.bestSetChecks as Record<string, boolean>) : {},
    party: parsed.party === undefined ? undefined : migratePartyCollection(parsed.party),
    equipmentMemos: parsed.equipmentMemos && typeof parsed.equipmentMemos === 'object' && !Array.isArray(parsed.equipmentMemos) ? (parsed.equipmentMemos as Record<string, string>) : {},
    activityLog: normalizeActivityLog(parsed.activityLog),
  }
}
