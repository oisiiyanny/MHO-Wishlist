import { describe, expect, it } from 'vitest'
import { applyCancelCraft, applyCraft, canCancel, canCraft, setMissingMaterials, setProgress } from './mho'
import type { Equipment, EquipmentSet, Material } from './mho'

const materials: Material[] = [
  { id: 'mat-scale', name: '竜の上鱗', owned: 12, required: 20 },
  { id: 'mat-ore', name: '獄炎石', owned: 15, required: 15 },
]

function makeEquipment(overrides: Partial<Equipment> = {}): Equipment {
  return { id: 'eq-1', name: '火属性・双剣', type: '双剣', progress: 85, icon: '🔥', requirements: [{ materialId: 'mat-scale', required: 20 }], ...overrides }
}

describe('canCraft（作成できるかどうか）', () => {
  it('素材が足りないときは作成できない', () => {
    expect(canCraft(makeEquipment(), materials)).toBe(false)
  })

  it('素材が揃っているときは作成できる', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))
    expect(canCraft(makeEquipment(), enough)).toBe(true)
  })

  it('すでに完成（100%）の装備は作成できない', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))
    expect(canCraft(makeEquipment({ progress: 100 }), enough)).toBe(false)
  })

  it('必要素材が未登録の装備は作成できない', () => {
    expect(canCraft(makeEquipment({ requirements: [] }), materials)).toBe(false)
  })

  it('必要素材が削除されている装備は作成できない', () => {
    expect(canCraft(makeEquipment({ requirements: [{ materialId: 'deleted', required: 1 }] }), materials)).toBe(false)
  })
})

describe('applyCraft（作成の実行）', () => {
  it('素材を消費し、進捗を100%にし、作成前の進捗を保存する', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 25 } : m))
    const result = applyCraft([makeEquipment()], enough, 'eq-1')
    expect(result).not.toBeNull()
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(5)
    const crafted = result?.equipment.find((e) => e.id === 'eq-1')
    expect(crafted?.progress).toBe(100)
    expect(crafted?.preCraftProgress).toBe(85)
  })

  it('作成できない装備は null を返し、元のデータを変えない', () => {
    const result = applyCraft([makeEquipment()], materials, 'eq-1')
    expect(result).toBeNull()
    expect(materials.find((m) => m.id === 'mat-scale')?.owned).toBe(12)
  })

  it('存在しない装備は null を返す', () => {
    expect(applyCraft([makeEquipment()], materials, 'no-such-id')).toBeNull()
  })
})

describe('canCancel（作成取り消しできるかどうか）', () => {
  const crafted = makeEquipment({ progress: 100, preCraftProgress: 85 })

  it('作成済みで作成前の進捗が残っていれば取り消しできる', () => {
    expect(canCancel(crafted, materials)).toBe(true)
  })

  it('作成前の進捗が不明（preCraftProgress なし）の装備は取り消しできない', () => {
    expect(canCancel(makeEquipment({ progress: 100 }), materials)).toBe(false)
  })

  it('未完成の装備は取り消しできない', () => {
    expect(canCancel(makeEquipment({ progress: 85, preCraftProgress: 0 }), materials)).toBe(false)
  })

  it('必要素材が削除されている装備は取り消しできない', () => {
    const withDeleted = makeEquipment({ progress: 100, preCraftProgress: 85, requirements: [{ materialId: 'deleted', required: 1 }] })
    expect(canCancel(withDeleted, materials)).toBe(false)
  })
})

describe('applyCancelCraft（作成取り消しの実行）', () => {
  it('素材を返却し、作成前の進捗に戻す', () => {
    const crafted = makeEquipment({ progress: 100, preCraftProgress: 85 })
    const result = applyCancelCraft([crafted], materials, 'eq-1')
    expect(result).not.toBeNull()
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(32)
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(85)
  })

  it('取り消しできない装備は null を返す', () => {
    expect(applyCancelCraft([makeEquipment()], materials, 'eq-1')).toBeNull()
  })
})

describe('装備セットの計算', () => {
  const set: EquipmentSet = { id: 'set-1', name: 'プケプケ一式', equipmentIds: ['eq-1', 'eq-2'] }
  const equipment: Equipment[] = [
    makeEquipment({ id: 'eq-1', progress: 80 }),
    makeEquipment({ id: 'eq-2', name: '水属性・弓', type: '弓', progress: 60, requirements: [{ materialId: 'mat-scale', required: 5 }, { materialId: 'mat-ore', required: 3 }] }),
  ]

  it('セット進捗はメンバーの平均（四捨五入）', () => {
    expect(setProgress(set, equipment)).toBe(70)
  })

  it('メンバーがいないセットの進捗は 0', () => {
    expect(setProgress({ id: 'set-2', name: '空', equipmentIds: [] }, equipment)).toBe(0)
  })

  it('不足素材はセット全体で合計し、足りないものだけ返す', () => {
    // 竜の上鱗: 必要 20+5=25、所持 12 → あと 13。獄炎石: 必要 3、所持 15 → 不足なし
    const missing = setMissingMaterials(set, equipment, materials)
    expect(missing).toHaveLength(1)
    expect(missing[0]).toEqual({ name: '竜の上鱗', required: 25, owned: 12, missing: 13 })
  })

  it('不足がなければ空の配列を返す', () => {
    const rich = materials.map((m) => ({ ...m, owned: 100 }))
    expect(setMissingMaterials(set, equipment, rich)).toEqual([])
  })
})
