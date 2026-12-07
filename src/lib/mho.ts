// 装備の作成・取り消し・セット計算の純粋関数。
// App.tsx の画面ロジックと同じ動きをし、テストで確認できるように切り出したもの。
// ここでは画面の状態（useState）を触らない。データを受け取り、新しいデータを返すだけ。

export type Requirement = { materialId: string; required: number }
export type Equipment = { id: string; name: string; type: string; progress: number; icon: string; requirements: Requirement[]; preCraftProgress?: number; bestSetCharacters?: string[]; craftedCount?: number; copiesRegistered?: number; upgradedTo?: number; craftedCharacters?: string[] }
export type Material = { id: string; name: string; owned: number; required: number }
export type EquipmentSet = { id: string; name: string; equipmentIds: string[] }

// 作成済みの個数。旧データ（項目なし）は進捗100%なら1個作ったものとみなす。
export function craftedCountOf(equip: Equipment): number {
  return typeof equip.craftedCount === 'number' ? Math.max(equip.craftedCount, 0) : equip.progress === 100 ? 1 : 0
}

// 素材管理に登録済みの個数（必要数×1個分の素材のうち、何個分を登録したか）。
// 旧データ（項目なし）は1個分登録済みとみなす。
export function copiesRegisteredOf(equip: Equipment): number {
  return typeof equip.copiesRegistered === 'number' ? Math.max(equip.copiesRegistered, 1) : 1
}


// 最強装備セットからウィッシュリストに追加された装備に、そのセットのキャラクターを記録する。
// bestSetCharacters は任意項目。古いデータ（項目なし）でもそのまま読め、表示はなしになる。
// 同じ装備が複数のキャラクターのセットに入っている場合は複数記録し、重複は除く。
export function withBestSetCharacter(equip: Equipment, character: string): Equipment {
  const current = bestSetCharactersOf(equip)
  if (current.includes(character)) return equip
  return { ...equip, bestSetCharacters: [...current, character] }
}

// 装備に記録された最強装備セットのキャラクター一覧を返す。
// 項目がない古いデータや、壊れた値（配列以外）の場合は空配列を返す。
export function bestSetCharactersOf(equip: Equipment): string[] {
  return Array.isArray(equip.bestSetCharacters) ? equip.bestSetCharacters.filter((character): character is string => typeof character === 'string') : []
}

// 必要数＝その装備のウィッシュリストへの追加元である最強装備セットの
// キャラクターの人数（重複なし）。1つの防具・武器は1人のキャラ分しか使えない。
// セット経由で追加されていない装備（図鑑から直接追加など）は1個。
// 同じキャラの複数ビルドは withBestSetCharacter の重複除去で1人と数える。
// 念のためここでも重複を除く。
export function neededCountOf(equip: Equipment): number {
  return Math.max(new Set(bestSetCharactersOf(equip)).size, 1)
}

// 作成済みの個数のうち、誰の分か記録されているキャラ一覧。
// 項目がない古いデータや、壊れた値（配列以外）の場合は空配列を返す（全個数が未記録扱い）。
// 重複は除く。推測でキャラを割り当てることはしない。
export function craftedCharactersOf(equip: Equipment): string[] {
  if (!Array.isArray(equip.craftedCharacters)) return []
  return [...new Set(equip.craftedCharacters.filter((character): character is string => typeof character === 'string'))]
}

// 作成済みだが誰の分か記録されていない個数。古いデータは全個数が未記録。
export function unrecordedCraftedCountOf(equip: Equipment): number {
  return Math.max(craftedCountOf(equip) - craftedCharactersOf(equip).length, 0)
}

// そのキャラの分が作成済みかどうか。
export function isCraftedFor(equip: Equipment, character: string): boolean {
  return craftedCharactersOf(equip).includes(character)
}

// まだ作成していないキャラ（使うキャラのうち、記録にない人）。
export function uncraftedCharactersOf(equip: Equipment): string[] {
  const crafted = craftedCharactersOf(equip)
  return bestSetCharactersOf(equip).filter((character) => !crafted.includes(character))
}

// 最強装備の構成表の手動チェックのキー。「（キャラ、装備）単位」で、
// 同じキャラの別のセットに同じ装備が出てきても同じキーになるため、
// 片方にチェックを入れると両方にチェックが入る。ほかのキャラの同じ装備は
// キーが違うので連動しない。装備はカタログID（piece.key）で区別する。
export function bestSetCheckKey(character: string, catalogId: string): string {
  return `${character}:${catalogId}`
}

// 保存済みのチェックの移行：旧キー「セットID:装備カタログID」を
// 新キー「キャラ:装備カタログID」へ書き換える。セットIDからキャラは
// setCharacterById で解決する（最強装備データから探す）。
// 解決できない旧エントリ（セットがもうないもの）は捨てる。
// 新キー形式のものはそのまま残し、同じ新キーに旧・新の両方があったら
// どちらかがチェック済みならチェック済みにする。
// 2回目以降の呼び出しでは何も変わらない（冪等）。
export function migrateBestSetChecks(checks: Record<string, boolean>, setCharacterById: (setId: string) => string | undefined): Record<string, boolean> {
  const next: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(checks)) {
    if (!value) continue
    const colon = key.indexOf(':')
    if (colon < 0) { next[key] = true; continue }
    const head = key.slice(0, colon)
    const catalogId = key.slice(colon + 1)
    const character = setCharacterById(head)
    if (character !== undefined) {
      next[bestSetCheckKey(character, catalogId)] = true
      continue
    }
    // セットIDのまま残っているのに解決できないものは旧エントリとして捨てる。
    // セットIDはすべて 'best-set-' で始まる。キャラ名はそうならない。
    if (head.startsWith('best-set-')) continue
    next[key] = true
  }
  return next
}

// 重複装備の整理（2026-12-05）：削除したカタログIDを残す方のIDへ移行する。
// 'catalog-legiana-vambrace'（レイギエナヴァンブレイスⅢ）は 'catalog-giena-arm'
// （ギエナアームⅢ）と、'catalog-pukei-helm'（プケプケヘルムⅠ・スキルも強化もない
// 空データ）は 'catalog-pukei-hood'（プケフードⅠ→改名してプケプケヘルムⅠ）と
// 同一装備のため、保存済みの装備エントリの id・表示名を書き換える。
// 両方が保存済みの場合は作成状態（作成済みキャラ・作成済み個数・強化段階・
// 進捗）を合算して1件にまとめる。もともと移行先 id だったエントリを土台にし、
// 移行してきた分の作成状態だけを合算する。表示名の改名だけのエントリ
// （移行先 id のまま名前だけ変わるもの）も同じ表で扱う。
// 2回目以降の呼び出しでは何も変わらない（冪等）。
export type EquipmentIdMigration = { toId: string; toName: string }
export function migrateEquipmentIds(
  equipment: Equipment[],
  migrations: Record<string, EquipmentIdMigration>,
): Equipment[] {
  const mapped = equipment.map((item) => {
    const migration = migrations[item.id]
    return migration ? { original: item, next: { ...item, id: migration.toId, name: migration.toName } } : { original: item, next: item }
  })
  const byId = new Map<string, { original: Equipment; next: Equipment }[]>()
  for (const pair of mapped) {
    const list = byId.get(pair.next.id) ?? []
    list.push(pair)
    byId.set(pair.next.id, list)
  }
  const mergeState = (kept: Equipment, incoming: Equipment): Equipment => ({
    ...kept,
    craftedCharacters: [...new Set([...craftedCharactersOf(kept), ...craftedCharactersOf(incoming)])],
    bestSetCharacters: [...new Set([...bestSetCharactersOf(kept), ...bestSetCharactersOf(incoming)])],
    craftedCount: Math.max(craftedCountOf(kept), craftedCountOf(incoming)),
    copiesRegistered: Math.max(copiesRegisteredOf(kept), copiesRegisteredOf(incoming)),
    upgradedTo: Math.max(upgradedCountOf(kept), upgradedCountOf(incoming)),
    progress: Math.max(kept.progress, incoming.progress),
    preCraftProgress: kept.preCraftProgress ?? incoming.preCraftProgress,
  })
  const result: Equipment[] = []
  for (const list of byId.values()) {
    const base = list.find((pair) => pair.original.id === pair.next.id) ?? list[0]
    let merged = base.next
    for (const pair of list) {
      if (pair === base) continue
      merged = mergeState(merged, pair.next)
    }
    result.push(merged)
  }
  return result
}

// 装備セット・ピン留めの装備IDの移行。削除したIDは残す方のIDに書き換える。
export function migrateEquipmentId(id: string, migrations: Record<string, EquipmentIdMigration>): string {
  return migrations[id]?.toId ?? id
}

// 装備セットの装備IDの移行。セット内の削除したIDを残す方のIDに書き換える。
export function migrateEquipmentSetIds(sets: EquipmentSet[], migrations: Record<string, EquipmentIdMigration>): EquipmentSet[] {
  return sets.map((set) => ({ ...set, equipmentIds: set.equipmentIds.map((id) => migrateEquipmentId(id, migrations)) }))
}

export function canCraft(equip: Equipment, materials: Material[], neededCount = 1): boolean {
  if (craftedCountOf(equip) >= Math.max(neededCount, 1)) return false
  if (equip.requirements.length === 0) return false
  return equip.requirements.every((req) => {
    const mat = materials.find((m) => m.id === req.materialId)
    if (!mat) return false
    return mat.owned >= req.required
  })
}

export function canCancel(equip: Equipment, materials: Material[]): boolean {
  if (craftedCountOf(equip) <= 0) return false
  if (equip.preCraftProgress === undefined) return false
  if (equip.requirements.length === 0) return false
  for (const req of equip.requirements) {
    const mat = materials.find((m) => m.id === req.materialId)
    if (!mat) return false
  }
  return true
}

// 作成を1個分だけ実行する。1個分の素材を消費し、作成済み個数を1増やす。
// 進捗は「作成済み個数 / 必要数」で決まり、必要数に達したときだけ100%になる。
// 作成できない場合は null を返す。元の配列は変更しない。
export function applyCraft(equipment: Equipment[], materials: Material[], equipmentId: string, neededCount = 1, character?: string): { equipment: Equipment[]; materials: Material[] } | null {
  const equip = equipment.find((e) => e.id === equipmentId)
  if (!equip || !canCraft(equip, materials, neededCount)) return null
  const nextMaterials = materials.map((mat) => {
    const req = equip.requirements.find((r) => r.materialId === mat.id)
    return req ? { ...mat, owned: Math.max(mat.owned - req.required, 0) } : mat
  })
  const crafted = craftedCountOf(equip) + 1
  const needed = Math.max(neededCount, 1)
  const currentList = craftedCharactersOf(equip)
  const nextList = typeof character === 'string' && character !== '' && !currentList.includes(character) ? [...currentList, character] : currentList
  const nextEquipment = equipment.map((eq) => (eq.id === equipmentId ? { ...eq, progress: Math.round((crafted / needed) * 100), preCraftProgress: eq.progress, craftedCount: crafted, craftedCharacters: nextList } : eq))
  return { equipment: nextEquipment, materials: nextMaterials }
}

// 作成取り消しを1個分だけ実行する。1個分の素材を返却し、作成済み個数を1減らす。
// 進捗はその1個を作る前の値に戻る。取り消しできない場合は null を返す。元の配列は変更しない。
export function applyCancelCraft(equipment: Equipment[], materials: Material[], equipmentId: string, character?: string): { equipment: Equipment[]; materials: Material[] } | null {
  const equip = equipment.find((e) => e.id === equipmentId)
  if (!equip || !canCancel(equip, materials)) return null
  const nextMaterials = materials.map((mat) => {
    const req = equip.requirements.find((r) => r.materialId === mat.id)
    return req ? { ...mat, owned: mat.owned + req.required } : mat
  })
  const currentList = craftedCharactersOf(equip)
  // 指定したキャラが記録にあればその人を外す。指定なし・記録になければ最後の1人を外す。
  // 記録が空の古いデータは数だけ減らす。記録の一覧と作成済み個数がずれないようにする。
  const nextList = typeof character === 'string' && character !== '' && currentList.includes(character) ? currentList.filter((c) => c !== character) : currentList.length > 0 ? currentList.slice(0, -1) : currentList
  const nextEquipment = equipment.map((eq) => (eq.id === equipmentId ? { ...eq, progress: eq.preCraftProgress as number, craftedCount: Math.max(craftedCountOf(eq) - 1, 0), craftedCharacters: nextList } : eq))
  return { equipment: nextEquipment, materials: nextMaterials }
}

export type UpgradeStageMaterial = { name: string; required: number }

// 今までに強化した段階の数。旧データ（項目なし）は生産時の0として扱う。
// 壊れた値（数値以外・負の数）も0として扱う。
export function upgradedCountOf(equip: Equipment): number {
  return typeof equip.upgradedTo === 'number' ? Math.max(Math.floor(equip.upgradedTo), 0) : 0
}

// 強化できるかどうか。作成が終わっている（必要数まで作り済み）ことが条件。
// 次の段階の素材がすべて素材管理にあり、必要数×個数分そろっていること。
// 段階の素材が空（強化段階がない・最大まで強化済み）のときは強化できない。
export function canUpgrade(equip: Equipment, materials: Material[], stageMaterials: UpgradeStageMaterial[], neededCount = 1): boolean {
  if (craftedCountOf(equip) < Math.max(neededCount, 1)) return false
  if (stageMaterials.length === 0) return false
  const copies = Math.max(neededCount, 1)
  return stageMaterials.every((stage) => {
    const mat = materials.find((m) => m.name === stage.name)
    if (!mat) return false
    return mat.owned >= stage.required * copies
  })
}

// 強化を取り消せるかどうか。1段階以上強化してあり、今の段階の素材が
// すべて素材管理にあること（削除された素材があるときは取り消せない）。
export function canCancelUpgrade(equip: Equipment, materials: Material[], stageMaterials: UpgradeStageMaterial[]): boolean {
  if (upgradedCountOf(equip) <= 0) return false
  if (stageMaterials.length === 0) return false
  return stageMaterials.every((stage) => materials.some((m) => m.name === stage.name))
}

// 強化を1段階だけ実行する。段階の素材を必要数個分だけ消費し、強化段階を1増やす。
// 強化できない場合は null を返す。元の配列は変更しない。進捗・作成済み個数は変えない。
export function applyUpgrade(equipment: Equipment[], materials: Material[], equipmentId: string, stageMaterials: UpgradeStageMaterial[], neededCount = 1): { equipment: Equipment[]; materials: Material[] } | null {
  const equip = equipment.find((e) => e.id === equipmentId)
  if (!equip || !canUpgrade(equip, materials, stageMaterials, neededCount)) return null
  const copies = Math.max(neededCount, 1)
  const nextMaterials = materials.map((mat) => {
    const stage = stageMaterials.find((s) => s.name === mat.name)
    return stage ? { ...mat, owned: Math.max(mat.owned - stage.required * copies, 0) } : mat
  })
  const nextEquipment = equipment.map((eq) => (eq.id === equipmentId ? { ...eq, upgradedTo: upgradedCountOf(eq) + 1 } : eq))
  return { equipment: nextEquipment, materials: nextMaterials }
}

// 強化取り消しを1段階だけ実行する。今の段階の素材を必要数個分だけ返却し、強化段階を1減らす。
// 取り消しできない場合は null を返す。元の配列は変更しない。進捗・作成済み個数は変えない。
export function applyCancelUpgrade(equipment: Equipment[], materials: Material[], equipmentId: string, stageMaterials: UpgradeStageMaterial[], neededCount = 1): { equipment: Equipment[]; materials: Material[] } | null {
  const equip = equipment.find((e) => e.id === equipmentId)
  if (!equip || !canCancelUpgrade(equip, materials, stageMaterials)) return null
  const copies = Math.max(neededCount, 1)
  const nextMaterials = materials.map((mat) => {
    const stage = stageMaterials.find((s) => s.name === mat.name)
    return stage ? { ...mat, owned: mat.owned + stage.required * copies } : mat
  })
  const nextEquipment = equipment.map((eq) => (eq.id === equipmentId ? { ...eq, upgradedTo: Math.max(upgradedCountOf(eq) - 1, 0) } : eq))
  return { equipment: nextEquipment, materials: nextMaterials }
}

export function setMembers(set: EquipmentSet, equipment: Equipment[]): Equipment[] {
  return set.equipmentIds.map((id) => equipment.find((item) => item.id === id)).filter((item): item is Equipment => item !== undefined)
}

export function setProgress(set: EquipmentSet, equipment: Equipment[]): number {
  const members = setMembers(set, equipment)
  if (members.length === 0) return 0
  return Math.round(members.reduce((total, item) => total + item.progress, 0) / members.length)
}

export type MissingMaterial = { name: string; required: number; owned: number; missing: number }

// セット全体の必要素材を合計し、所持数と比べた不足分だけを返す
// remainingCopies はメンバーごとに残りの個数を返す関数（未指定なら1個分）。
export function setMissingMaterials(set: EquipmentSet, equipment: Equipment[], materials: Material[], remainingCopies?: (equip: Equipment) => number): MissingMaterial[] {
  const totals = new Map<string, number>()
  setMembers(set, equipment).forEach((item) => {
    const copies = Math.max(remainingCopies ? remainingCopies(item) : 1, 0)
    item.requirements.forEach((requirement) => totals.set(requirement.materialId, (totals.get(requirement.materialId) ?? 0) + requirement.required * copies))
  })
  return [...totals.entries()].map(([materialId, required]) => {
    const material = materials.find((m) => m.id === materialId)
    return { name: material?.name ?? '削除された素材', required, owned: material?.owned ?? 0, missing: Math.max(required - (material?.owned ?? 0), 0) }
  }).filter((entry) => entry.missing > 0)
}

// そのキャラの装備（最強装備セット経由で追加されたもの）のうち、
// そのキャラの分がまだ未作成のものについて、生産時の必要素材を1個分ずつ合計し、
// 所持数を引いた不足分だけを返す（不足が多い順）。
// 強化素材は含めない（各カードの強化セクションで見れるため）。
// 手入力の装備（bestSetCharacters がないもの）は対象外。
export function characterMissingMaterials(equipment: Equipment[], materials: Material[], character: string): MissingMaterial[] {
  const totals = new Map<string, number>()
  equipment.filter((item) => bestSetCharactersOf(item).includes(character) && !isCraftedFor(item, character)).forEach((item) => {
    item.requirements.forEach((requirement) => totals.set(requirement.materialId, (totals.get(requirement.materialId) ?? 0) + requirement.required))
  })
  return [...totals.entries()].map(([materialId, required]) => {
    const material = materials.find((m) => m.id === materialId)
    return { name: material?.name ?? '削除された素材', required, owned: material?.owned ?? 0, missing: Math.max(required - (material?.owned ?? 0), 0) }
  }).filter((entry) => entry.missing > 0).sort((a, b) => b.missing - a.missing)
}

// 防具の最高防御力の合計。数値でないもの・負数・NaN は無視する。
export function totalDefenseOf(defenses: unknown[]): number {
  return defenses.reduce<number>((total, value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? total + value : total), 0)
}

// 不足素材を集め終わるまでの討伐回数の目安。
// 1回の討伐で各素材が1個ずつ取れると仮定し、不足個数が一番多い素材の個数を回数とする。
// ドロップは毎回確定ではないため、あくまで目安。不足がなければ 0。
export function estimateHuntsNeeded(missingCounts: unknown[]): number {
  return missingCounts.reduce<number>((max, value) => (typeof value === 'number' && Number.isFinite(value) && value > max ? value : max), 0)
}

// パーティ編成。メイン1人＋サブ3人の枠。各枠はキャラ・最強装備ビルド・Buddy（オトモ）・絵装の選択。
export type PartyMember = { character: string; buildSetId: string; buddy: string; esouChoice: string }
export type PartyState = { main: PartyMember; subs: PartyMember[] }

export function emptyPartyMember(): PartyMember {
  return { character: '', buildSetId: '', buddy: '', esouChoice: '' }
}

export function emptyPartyState(): PartyState {
  return { main: emptyPartyMember(), subs: [emptyPartyMember(), emptyPartyMember(), emptyPartyMember()] }
}

// パーティの全メンバー（メイン＋サブ3人）。壊れた値の場合は空の枠で補う。古いデータにない絵装の選択は「おすすめ絵装」扱いにする。
export function partyMembers(party: PartyState): PartyMember[] {
  if (!party || typeof party !== 'object') return [emptyPartyMember(), emptyPartyMember(), emptyPartyMember(), emptyPartyMember()]
  const normalizeMember = (member: unknown): PartyMember => {
    if (!member || typeof member !== 'object') return emptyPartyMember()
    const m = member as Partial<PartyMember>
    return {
      character: typeof m.character === 'string' ? m.character : '',
      buildSetId: typeof m.buildSetId === 'string' ? m.buildSetId : '',
      buddy: typeof m.buddy === 'string' ? m.buddy : '',
      esouChoice: typeof m.esouChoice === 'string' ? m.esouChoice : 'main',
    }
  }
  const main = normalizeMember(party.main)
  const subs = Array.isArray(party.subs) ? party.subs.slice(0, 3).map(normalizeMember) : []
  while (subs.length < 3) subs.push(emptyPartyMember())
  return [main, ...subs]
}

// パーティの状態が正しい形かどうか（古いバックアップや壊れた値を読み込んだときのガード）。
export function isValidPartyState(value: unknown): value is PartyState {
  if (!value || typeof value !== 'object') return false
  const party = value as PartyState
  const memberOk = (member: unknown): member is PartyMember => {
    if (!member || typeof member !== 'object') return false
    const m = member as Partial<PartyMember>
    // esouChoice は push190 で追加した項目で、古いデータにはないのでなくてもよい。
    return typeof m.character === 'string' && typeof m.buildSetId === 'string' && typeof m.buddy === 'string' && (m.esouChoice === undefined || typeof m.esouChoice === 'string')
  }
  return memberOk(party.main) && Array.isArray(party.subs) && party.subs.length === 3 && party.subs.every(memberOk)
}

// 同じキャラが2つの枠に入っているかどうか。
export function partyHasDuplicateCharacter(party: PartyState): boolean {
  const names = partyMembers(party).map((member) => member.character).filter((character) => character !== '')
  return new Set(names).size !== names.length
}

// そのキャラが、指定した枠以外で使われているかどうか（枠は0=メイン、1〜3=サブ）。
export function isPartyCharacterUsed(party: PartyState, character: string, exceptIndex: number): boolean {
  if (character === '') return false
  return partyMembers(party).some((member, index) => index !== exceptIndex && member.character === character)
}

// 複数のパーティ（名前付き）。localStorage 'mho-party' にはこの形で保存する。
export type NamedParty = { name: string; state: PartyState }
export type PartyCollection = { parties: NamedParty[]; activeIndex: number }

export function emptyPartyCollection(): PartyCollection {
  return { parties: [{ name: 'パーティ1', state: emptyPartyState() }], activeIndex: 0 }
}

// パーティの状態を正しい形に直す（壊れた値は空の枠で補う）。
function normalizePartyState(value: unknown): PartyState {
  const members = partyMembers(value as PartyState)
  return { main: members[0], subs: [members[1], members[2], members[3]] }
}

// パーティの集まりを正しい形に直す。古い単一パーティ（PartyState）も受け付け、最初のパーティ（パーティ1）にする。
export function migratePartyCollection(value: unknown): PartyCollection {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as { parties?: unknown; activeIndex?: unknown; main?: unknown; subs?: unknown }
    if (Array.isArray(v.parties) && v.parties.length > 0) {
      const parties: NamedParty[] = v.parties.slice(0, 10).map((entry, index) => {
        const e = (entry && typeof entry === 'object' ? entry : {}) as Partial<NamedParty>
        return { name: typeof e.name === 'string' && e.name.trim() !== '' ? e.name : `パーティ${index + 1}`, state: normalizePartyState(e.state) }
      })
      const activeIndex = typeof v.activeIndex === 'number' && Number.isFinite(v.activeIndex) ? Math.min(Math.max(Math.floor(v.activeIndex), 0), parties.length - 1) : 0
      return { parties, activeIndex }
    }
    if (v.main !== undefined || v.subs !== undefined) {
      return { parties: [{ name: 'パーティ1', state: normalizePartyState(value) }], activeIndex: 0 }
    }
  }
  return emptyPartyCollection()
}

// パーティの集まりが正しい形かどうか（バックアップやクラウドから読み込んだときのガード）。
export function isValidPartyCollection(value: unknown): value is PartyCollection {
  if (!value || typeof value !== 'object') return false
  const v = value as PartyCollection
  return Array.isArray(v.parties) && v.parties.length >= 1 && v.parties.length <= 10 &&
    v.parties.every((entry) => entry && typeof entry === 'object' && typeof entry.name === 'string' && entry.name !== '' && isValidPartyState(entry.state)) &&
    typeof v.activeIndex === 'number' && Number.isInteger(v.activeIndex) && v.activeIndex >= 0 && v.activeIndex < v.parties.length
}

// おすすめ編成の4人（メイン＋サブ3人）のキャラ名から、新しいパーティを作る。最強装備・絵装・Buddy は未選択のままにする。
export function partyStateFromCharacters(characters: string[]): PartyState {
  const members = [0, 1, 2, 3].map((index) => ({ ...emptyPartyMember(), character: typeof characters[index] === 'string' ? characters[index] : '' }))
  return { main: members[0], subs: [members[1], members[2], members[3]] }
}

// パーティを追加する（上限10。追加したパーティを選択する）。上限に達していたらそのまま返す。
export function addPartyToCollection(collection: PartyCollection): PartyCollection {
  const base = migratePartyCollection(collection)
  if (base.parties.length >= 10) return base
  const usedNames = new Set(base.parties.map((entry) => entry.name))
  let n = 1
  while (usedNames.has(`パーティ${n}`)) n++
  return { parties: [...base.parties, { name: `パーティ${n}`, state: emptyPartyState() }], activeIndex: base.parties.length }
}

// パーティを削除する（最低1つ残す。削除したのが選択中の場合は、ひとつ前のパーティを選ぶ）。
export function removePartyFromCollection(collection: PartyCollection, index: number): PartyCollection {
  const base = migratePartyCollection(collection)
  if (base.parties.length <= 1) return base
  if (index < 0 || index >= base.parties.length) return base
  const parties = base.parties.filter((_, i) => i !== index)
  const activeIndex = base.activeIndex === index ? Math.max(index - 1, 0) : base.activeIndex > index ? base.activeIndex - 1 : base.activeIndex
  return { parties, activeIndex }
}

// パーティの名前を変える。空文字・空白だけの名前や、ほかのパーティと重複する名前は受け付けない（そのまま返す）。
export function renamePartyInCollection(collection: PartyCollection, index: number, name: string): PartyCollection {
  const base = migratePartyCollection(collection)
  if (index < 0 || index >= base.parties.length) return base
  const trimmed = name.trim()
  if (trimmed === '') return base
  if (base.parties.some((entry, i) => i !== index && entry.name.trim() === trimmed)) return base
  return { ...base, parties: base.parties.map((entry, i) => i === index ? { ...entry, name: trimmed } : entry) }
}

// 2つの日付のカレンダー上の日数の差。同じ日なら0、明日なら1、昨日なら-1。
// 時刻は無視して日付だけで比べる（イベントの「あとN日」用）。
// 日付の変わり目（サマータイムのある地域の23時間・25時間の日）でも
// Math.round で1日単位に丸めるため、端数でずれない。
export function daysUntil(target: Date, now: Date): number {
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  return Math.round((startOfDay(target) - startOfDay(now)) / 86400000)
}

export type WeaponAttribute = '火' | '水' | '雷' | '氷' | '龍' | '無属性'

// 武器の属性（element）から属性を取り出す。'火 17' のように先頭が
// 火・水・雷・氷・龍ならその属性、それ以外（'—'・空・状態異常など）は無属性。
export function weaponAttributeOf(element: string): WeaponAttribute {
  const first = element.trim().charAt(0)
  if (first === '火' || first === '水' || first === '雷' || first === '氷' || first === '龍') return first
  return '無属性'
}

export type EquipmentMemos = Record<string, string>

// 装備のメモを正しい形に直す。装備IDをキー、メモ文を値とする。
// 文字列以外の値や、空白だけのメモは捨てる。壊れた値は空にする。
// 2回目以降の呼び出しでは何も変わらない（冪等）。
export function normalizeEquipmentMemos(value: unknown): EquipmentMemos {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const next: EquipmentMemos = {}
  for (const [key, memo] of Object.entries(value as Record<string, unknown>)) {
    if (typeof memo !== 'string') continue
    const trimmed = memo.trim()
    if (trimmed === '') continue
    next[key] = trimmed
  }
  return next
}

export type ActivityLogEntryType = 'craft' | 'hunt'

export type ActivityLogEntry = { type: ActivityLogEntryType; name: string; at: string }

// 作成・討伐の履歴を正しい形に直す。type・name・at が揃った件だけ残し、
// 日付として読めない at や空の name は捨てる。新しい順に並べ替え、
// 最新20件までに絞る。壊れた値は空にする。2回目以降は変わらない（冪等）。
export function normalizeActivityLog(value: unknown): ActivityLogEntry[] {
  if (!Array.isArray(value)) return []
  const next: ActivityLogEntry[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const { type, name, at } = entry as Record<string, unknown>
    if (type !== 'craft' && type !== 'hunt') continue
    if (typeof name !== 'string' || name.trim() === '') continue
    if (typeof at !== 'string' || Number.isNaN(new Date(at).getTime())) continue
    next.push({ type, name: name.trim(), at })
  }
  return next.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 20)
}

// 作成・討伐の履歴に1件追加する。先頭（最新）に追加し、最新20件までに絞る。
export function addActivityLog(log: ActivityLogEntry[], entry: ActivityLogEntry): ActivityLogEntry[] {
  return normalizeActivityLog([entry, ...log])
}
