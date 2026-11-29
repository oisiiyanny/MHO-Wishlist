// 装備の作成・取り消し・セット計算の純粋関数。
// App.tsx の画面ロジックと同じ動きをし、テストで確認できるように切り出したもの。
// ここでは画面の状態（useState）を触らない。データを受け取り、新しいデータを返すだけ。

export type Requirement = { materialId: string; required: number }
export type Equipment = { id: string; name: string; type: string; progress: number; icon: string; requirements: Requirement[]; preCraftProgress?: number; bestSetCharacters?: string[] }
export type Material = { id: string; name: string; owned: number; required: number }
export type EquipmentSet = { id: string; name: string; equipmentIds: string[] }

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

export function canCraft(equip: Equipment, materials: Material[]): boolean {
  if (equip.progress === 100) return false
  if (equip.requirements.length === 0) return false
  return equip.requirements.every((req) => {
    const mat = materials.find((m) => m.id === req.materialId)
    if (!mat) return false
    return mat.owned >= req.required
  })
}

export function canCancel(equip: Equipment, materials: Material[]): boolean {
  if (equip.progress !== 100) return false
  if (equip.preCraftProgress === undefined) return false
  if (equip.requirements.length === 0) return false
  for (const req of equip.requirements) {
    const mat = materials.find((m) => m.id === req.materialId)
    if (!mat) return false
  }
  return true
}

// 作成を実行する。素材を消費し、進捗を 100% にし、作成前の進捗を保存する。
// 作成できない場合は null を返す。元の配列は変更しない。
export function applyCraft(equipment: Equipment[], materials: Material[], equipmentId: string): { equipment: Equipment[]; materials: Material[] } | null {
  const equip = equipment.find((e) => e.id === equipmentId)
  if (!equip || !canCraft(equip, materials)) return null
  const nextMaterials = materials.map((mat) => {
    const req = equip.requirements.find((r) => r.materialId === mat.id)
    return req ? { ...mat, owned: Math.max(mat.owned - req.required, 0) } : mat
  })
  const nextEquipment = equipment.map((eq) => (eq.id === equipmentId ? { ...eq, progress: 100, preCraftProgress: eq.progress } : eq))
  return { equipment: nextEquipment, materials: nextMaterials }
}

// 作成取り消しを実行する。消費した素材を返却し、作成前の進捗に戻す。
// 取り消しできない場合は null を返す。元の配列は変更しない。
export function applyCancelCraft(equipment: Equipment[], materials: Material[], equipmentId: string): { equipment: Equipment[]; materials: Material[] } | null {
  const equip = equipment.find((e) => e.id === equipmentId)
  if (!equip || !canCancel(equip, materials)) return null
  const nextMaterials = materials.map((mat) => {
    const req = equip.requirements.find((r) => r.materialId === mat.id)
    return req ? { ...mat, owned: mat.owned + req.required } : mat
  })
  const nextEquipment = equipment.map((eq) => (eq.id === equipmentId ? { ...eq, progress: eq.preCraftProgress as number } : eq))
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
export function setMissingMaterials(set: EquipmentSet, equipment: Equipment[], materials: Material[]): MissingMaterial[] {
  const totals = new Map<string, number>()
  setMembers(set, equipment).forEach((item) => item.requirements.forEach((requirement) => totals.set(requirement.materialId, (totals.get(requirement.materialId) ?? 0) + requirement.required)))
  return [...totals.entries()].map(([materialId, required]) => {
    const material = materials.find((m) => m.id === materialId)
    return { name: material?.name ?? '削除された素材', required, owned: material?.owned ?? 0, missing: Math.max(required - (material?.owned ?? 0), 0) }
  }).filter((entry) => entry.missing > 0)
}
