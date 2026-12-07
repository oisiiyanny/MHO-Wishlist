import { describe, expect, it } from 'vitest'
import { addActivityLog, addPartyToCollection, applyCancelCraft, applyCancelUpgrade, applyCraft, applyUpgrade, bestSetCheckKey, canCancel, daysUntil, canCancelUpgrade, canCraft, canUpgrade, characterMissingMaterials, craftedCharactersOf, craftedCountOf, emptyPartyCollection, emptyPartyMember, emptyPartyState, estimateHuntsNeeded, isCraftedFor, isPartyCharacterUsed, isValidPartyCollection, isValidPartyState, migrateBestSetChecks, migrateEquipmentId, migrateEquipmentIds, migrateEquipmentSetIds, migratePartyCollection, neededCountOf, normalizeActivityLog, normalizeEquipmentMemos, partyHasDuplicateCharacter, partyMembers, partyStateFromCharacters, removePartyFromCollection, renamePartyInCollection, setMissingMaterials, setProgress, totalDefenseOf, uncraftedCharactersOf, unrecordedCraftedCountOf, upgradedCountOf, weaponAttributeOf, withBestSetCharacter } from './mho'
import type { ActivityLogEntry, Equipment, EquipmentIdMigration, EquipmentSet, Material, PartyCollection, PartyState } from './mho'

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

  it('残りの個数を指定すると、その個数分の素材を合計する', () => {
    // eq-1 は残り2個（必要 20×2=40）。eq-2 は残り1個（必要 5）。竜の上鱗: 合計 45、所持 12 → あと 33。獄炎石: 必要 3、所持 15 → 不足なし
    const missing = setMissingMaterials(set, equipment, materials, (equip) => (equip.id === 'eq-1' ? 2 : 1))
    expect(missing).toHaveLength(1)
    expect(missing[0]).toEqual({ name: '竜の上鱗', required: 45, owned: 12, missing: 33 })
  })
})

describe('craftedCountOf（旧データの作成済み個数）', () => {
  it('項目がない旧データは進捗100%なら1個、未完成なら0個とみなす', () => {
    expect(craftedCountOf(makeEquipment({ progress: 100 }))).toBe(1)
    expect(craftedCountOf(makeEquipment({ progress: 85 }))).toBe(0)
  })

  it('項目があるデータはその値をそのまま使う', () => {
    expect(craftedCountOf(makeEquipment({ craftedCount: 2 }))).toBe(2)
  })
})

describe('neededCountOf（必要数の数え方）', () => {
  it('記録がない装備（図鑑から直接追加など）は1個', () => {
    expect(neededCountOf(makeEquipment())).toBe(1)
    expect(neededCountOf(makeEquipment({ bestSetCharacters: [] }))).toBe(1)
  })

  it('主人公のセットだけ追加した装備は1個（図鑑全体では14人分でも、追加したセットのキャラだけ数える）', () => {
    expect(neededCountOf(makeEquipment({ bestSetCharacters: ['主人公'] }))).toBe(1)
  })

  it('2人のキャラのセットで使う装備は2個', () => {
    expect(neededCountOf(makeEquipment({ bestSetCharacters: ['主人公', 'エンショウ'] }))).toBe(2)
  })

  it('同じキャラが重複して記録されていても1人と数える', () => {
    expect(neededCountOf(makeEquipment({ bestSetCharacters: ['主人公', '主人公'] }))).toBe(1)
  })

  it('あとから別キャラのセットを追加すると必要数が増える', () => {
    const one = withBestSetCharacter(makeEquipment(), '主人公')
    expect(neededCountOf(one)).toBe(1)
    const two = withBestSetCharacter(one, 'エンショウ')
    expect(neededCountOf(two)).toBe(2)
    expect(two.bestSetCharacters).toEqual(['主人公', 'エンショウ'])
  })

  it('同じキャラのセットをもう一度追加しても必要数は増えない', () => {
    const one = withBestSetCharacter(makeEquipment(), '主人公')
    const again = withBestSetCharacter(one, '主人公')
    expect(again).toBe(one)
    expect(neededCountOf(again)).toBe(1)
  })
})

describe('人数分作成（必要数が複数）', () => {
  const rich = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 60 } : m))

  it('必要数に達するまでは作成でき、達したら作成できない', () => {
    expect(canCraft(makeEquipment({ craftedCount: 1 }), rich, 3)).toBe(true)
    expect(canCraft(makeEquipment({ craftedCount: 3 }), rich, 3)).toBe(false)
  })

  it('1個ずつ作り、進捗は作成済み個数/必要数になり、最後だけ100%になる', () => {
    const first = applyCraft([makeEquipment()], rich, 'eq-1', 3)
    expect(first?.equipment.find((e) => e.id === 'eq-1')?.craftedCount).toBe(1)
    expect(first?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(33)
    expect(first?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(40)
    const second = applyCraft(first?.equipment ?? [], first?.materials ?? [], 'eq-1', 3)
    expect(second?.equipment.find((e) => e.id === 'eq-1')?.craftedCount).toBe(2)
    expect(second?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(67)
    const third = applyCraft(second?.equipment ?? [], second?.materials ?? [], 'eq-1', 3)
    expect(third?.equipment.find((e) => e.id === 'eq-1')?.craftedCount).toBe(3)
    expect(third?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(100)
    expect(third?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(0)
    expect(applyCraft(third?.equipment ?? [], third?.materials ?? [], 'eq-1', 3)).toBeNull()
  })

  it('融光種リオハートヘルムⅤの例：主人公のセットだけ追加した場合は1個で完成になる', () => {
    // 図鑑全体では14人分使う装備でも、追加したセットのキャラが主人公だけなら必要数1個。
    const equip = makeEquipment({ bestSetCharacters: ['主人公'], requirements: [{ materialId: 'mat-scale', required: 3 }], progress: 0 })
    expect(neededCountOf(equip)).toBe(1)
    const mats = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 3 } : m))
    const result = applyCraft([equip], mats, 'eq-1', neededCountOf(equip))
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.craftedCount).toBe(1)
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(100)
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(0)
    expect(canCraft(result?.equipment[0] as Equipment, result?.materials ?? [], neededCountOf(result?.equipment[0] as Equipment))).toBe(false)
  })

  it('3人のキャラのセットで使う装備は3個作るまで完成にならない', () => {
    const equip = makeEquipment({ bestSetCharacters: ['主人公', 'エンショウ', 'ミドリ'], requirements: [{ materialId: 'mat-scale', required: 3 }], progress: 0 })
    expect(neededCountOf(equip)).toBe(3)
    let eqs = [equip]
    let mats = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 9 } : m))
    for (let i = 1; i <= 3; i++) {
      const result = applyCraft(eqs, mats, 'eq-1', neededCountOf(eqs[0]))
      expect(result).not.toBeNull()
      eqs = result?.equipment ?? []
      mats = result?.materials ?? []
      expect(eqs[0]?.craftedCount).toBe(i)
      expect(eqs[0]?.progress).toBe(Math.round((i / 3) * 100))
      expect(mats.find((m) => m.id === 'mat-scale')?.owned).toBe(9 - 3 * i)
    }
    expect(eqs[0]?.progress).toBe(100)
    expect(canCraft(eqs[0], mats, neededCountOf(eqs[0]))).toBe(false)
  })

  it('かぶっていない装備は今まで通り1個で完成になる', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 25 } : m))
    const result = applyCraft([makeEquipment()], enough, 'eq-1', 1)
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.craftedCount).toBe(1)
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(100)
  })

  it('取り消しは1個分だけ戻し、素材を1個分だけ返却する', () => {
    const crafted = makeEquipment({ progress: 67, preCraftProgress: 33, craftedCount: 2 })
    const result = applyCancelCraft([crafted], materials, 'eq-1')
    expect(result).not.toBeNull()
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.craftedCount).toBe(1)
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.progress).toBe(33)
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(32)
    // 1個作った状態でも取り消しできる（進捗100%でなくてもよい）
    expect(canCancel(makeEquipment({ progress: 33, preCraftProgress: 0, craftedCount: 1 }), materials)).toBe(true)
    expect(canCancel(makeEquipment({ progress: 33, preCraftProgress: 0, craftedCount: 0 }), materials)).toBe(false)
  })
})

describe('upgradedCountOf（強化段階の数え方）', () => {
  it('項目がない旧データは生産時の0とみなす', () => {
    expect(upgradedCountOf(makeEquipment())).toBe(0)
  })

  it('項目があるデータはその値をそのまま使う', () => {
    expect(upgradedCountOf(makeEquipment({ upgradedTo: 3 }))).toBe(3)
  })

  it('負の数や小数は0以上の整数に直す', () => {
    expect(upgradedCountOf(makeEquipment({ upgradedTo: -2 }))).toBe(0)
    expect(upgradedCountOf(makeEquipment({ upgradedTo: 1.8 }))).toBe(1)
  })
})

describe('canUpgrade（強化できるかどうか）', () => {
  const stage = [{ name: '竜の上鱗', required: 2 }, { name: '獄炎石', required: 3 }]
  const crafted = makeEquipment({ progress: 100, craftedCount: 1 })

  it('作成が終わっていて段階の素材がそろっていれば強化できる', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))
    expect(canUpgrade(crafted, enough, stage)).toBe(true)
  })

  it('未作成の装備は強化できない', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))
    expect(canUpgrade(makeEquipment({ progress: 85, craftedCount: 0 }), enough, stage)).toBe(false)
  })

  it('段階の素材が足りないときは強化できない', () => {
    expect(canUpgrade(crafted, materials, [{ name: '竜の上鱗', required: 13 }, { name: '獄炎石', required: 3 }])).toBe(false)
  })

  it('段階の素材が素材管理にないときは強化できない', () => {
    expect(canUpgrade(crafted, materials, [{ name: '存在しない素材', required: 1 }])).toBe(false)
  })

  it('強化段階がない（段階の素材が空の）装備は強化できない', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))
    expect(canUpgrade(crafted, enough, [])).toBe(false)
  })

  it('必要数が2個の装備は2個分の素材が必要', () => {
    const two = makeEquipment({ progress: 100, craftedCount: 2, bestSetCharacters: ['主人公', 'エンショウ'] })
    const oneCopy = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 2 } : m))
    expect(canUpgrade(two, oneCopy, stage, 2)).toBe(false)
    const twoCopies = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 4 } : m))
    expect(canUpgrade(two, twoCopies, stage, 2)).toBe(true)
  })
})

describe('applyUpgrade（強化の実行）', () => {
  const stage = [{ name: '竜の上鱗', required: 2 }, { name: '獄炎石', required: 3 }]
  const crafted = makeEquipment({ progress: 100, craftedCount: 1 })
  const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))

  it('段階の素材を消費し、強化段階が1増える（進捗・作成済み個数は変わらない）', () => {
    const result = applyUpgrade([crafted], enough, 'eq-1', stage)
    expect(result).not.toBeNull()
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(18)
    expect(result?.materials.find((m) => m.id === 'mat-ore')?.owned).toBe(12)
    const upgraded = result?.equipment.find((e) => e.id === 'eq-1')
    expect(upgraded?.upgradedTo).toBe(1)
    expect(upgraded?.progress).toBe(100)
    expect(upgraded?.craftedCount).toBe(1)
  })

  it('強化できない装備は null を返し、元のデータを変えない', () => {
    const result = applyUpgrade([crafted], materials, 'eq-1', [{ name: '竜の上鱗', required: 13 }, { name: '獄炎石', required: 3 }])
    expect(result).toBeNull()
    expect(materials.find((m) => m.id === 'mat-scale')?.owned).toBe(12)
  })

  it('強化を繰り返すと段階が1つずつ上がる', () => {
    const first = applyUpgrade([crafted], enough, 'eq-1', stage)
    expect(first?.equipment.find((e) => e.id === 'eq-1')?.upgradedTo).toBe(1)
    const second = applyUpgrade(first?.equipment ?? [], first?.materials ?? [], 'eq-1', stage)
    expect(second?.equipment.find((e) => e.id === 'eq-1')?.upgradedTo).toBe(2)
    expect(second?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(16)
  })

  it('必要数が2個の装備は1段階で2個分の素材を消費する', () => {
    const two = makeEquipment({ progress: 100, craftedCount: 2, bestSetCharacters: ['主人公', 'エンショウ'] })
    const rich = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 20 } : m))
    const result = applyUpgrade([two], rich, 'eq-1', stage, 2)
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(16)
    expect(result?.equipment.find((e) => e.id === 'eq-1')?.upgradedTo).toBe(1)
  })
})

describe('canCancelUpgrade・applyCancelUpgrade（強化取り消し）', () => {
  const stage = [{ name: '竜の上鱗', required: 2 }, { name: '獄炎石', required: 3 }]
  const upgraded = makeEquipment({ progress: 100, craftedCount: 1, upgradedTo: 2 })

  it('強化していない装備は取り消しできない', () => {
    expect(canCancelUpgrade(makeEquipment({ progress: 100, craftedCount: 1 }), materials, stage)).toBe(false)
  })

  it('強化済みで段階の素材が素材管理にあれば取り消しできる', () => {
    expect(canCancelUpgrade(upgraded, materials, stage)).toBe(true)
  })

  it('段階の素材が削除されている装備は取り消しできない', () => {
    expect(canCancelUpgrade(upgraded, materials, [{ name: '存在しない素材', required: 1 }])).toBe(false)
  })

  it('取り消すと段階の素材が返却され、強化段階が1減る', () => {
    const result = applyCancelUpgrade([upgraded], materials, 'eq-1', stage)
    expect(result).not.toBeNull()
    expect(result?.materials.find((m) => m.id === 'mat-scale')?.owned).toBe(14)
    expect(result?.materials.find((m) => m.id === 'mat-ore')?.owned).toBe(18)
    const downgraded = result?.equipment.find((e) => e.id === 'eq-1')
    expect(downgraded?.upgradedTo).toBe(1)
    expect(downgraded?.progress).toBe(100)
    expect(downgraded?.craftedCount).toBe(1)
  })

  it('取り消しを繰り返すと生産時に戻る（0より下がらない）', () => {
    const first = applyCancelUpgrade([upgraded], materials, 'eq-1', stage)
    expect(first?.equipment.find((e) => e.id === 'eq-1')?.upgradedTo).toBe(1)
    const second = applyCancelUpgrade(first?.equipment ?? [], first?.materials ?? [], 'eq-1', stage)
    expect(second?.equipment.find((e) => e.id === 'eq-1')?.upgradedTo).toBe(0)
    expect(applyCancelUpgrade(second?.equipment ?? [], second?.materials ?? [], 'eq-1', stage)).toBeNull()
  })

  it('取り消しできない装備は null を返す', () => {
    expect(applyCancelUpgrade([makeEquipment()], materials, 'eq-1', stage)).toBeNull()
  })
})

describe('craftedCharactersOf・isCraftedFor・unrecordedCraftedCountOf（誰の分か記録）', () => {
  const twoCharacters = makeEquipment({ progress: 0, craftedCount: 0, bestSetCharacters: ['エンショウ', 'ミドリ'] })

  it('記録がない古いデータは空の一覧で、全個数が未記録', () => {
    const old = makeEquipment({ progress: 100, craftedCount: 2, bestSetCharacters: ['エンショウ', 'ミドリ'] })
    expect(craftedCharactersOf(old)).toEqual([])
    expect(unrecordedCraftedCountOf(old)).toBe(2)
    expect(isCraftedFor(old, 'エンショウ')).toBe(false)
  })

  it('記録がある分だけ未記録は減る', () => {
    const recorded = makeEquipment({ progress: 50, craftedCount: 2, bestSetCharacters: ['エンショウ', 'ミドリ'], craftedCharacters: ['エンショウ'] })
    expect(craftedCharactersOf(recorded)).toEqual(['エンショウ'])
    expect(unrecordedCraftedCountOf(recorded)).toBe(1)
    expect(isCraftedFor(recorded, 'エンショウ')).toBe(true)
    expect(isCraftedFor(recorded, 'ミドリ')).toBe(false)
  })

  it('壊れた値は空の一覧として扱う（重複・文字列以外を除く）', () => {
    const broken = makeEquipment({ progress: 0, craftedCount: 1, craftedCharacters: ['エンショウ', 'エンショウ', 123 as unknown as string] })
    expect(craftedCharactersOf(broken)).toEqual(['エンショウ'])
  })

  it('まだ作成していないキャラだけを返す', () => {
    const recorded = makeEquipment({ progress: 50, craftedCount: 1, bestSetCharacters: ['エンショウ', 'ミドリ'], craftedCharacters: ['エンショウ'] })
    expect(uncraftedCharactersOf(recorded)).toEqual(['ミドリ'])
    expect(uncraftedCharactersOf(twoCharacters)).toEqual(['エンショウ', 'ミドリ'])
  })
})

describe('applyCraft（キャラを指定して作成）', () => {
  const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 45 } : m))
  const twoCharacters = makeEquipment({ progress: 0, craftedCount: 0, bestSetCharacters: ['エンショウ', 'ミドリ'] })

  it('キャラを指定して作るとそのキャラが記録される', () => {
    const result = applyCraft([twoCharacters], enough, 'eq-1', 2, 'エンショウ')
    const crafted = result?.equipment.find((e) => e.id === 'eq-1')
    expect(crafted?.craftedCharacters).toEqual(['エンショウ'])
    expect(crafted?.craftedCount).toBe(1)
    expect(crafted?.progress).toBe(50)
  })

  it('2人目を作ると記録が追加される', () => {
    const first = applyCraft([twoCharacters], enough, 'eq-1', 2, 'エンショウ')
    const second = applyCraft(first?.equipment ?? [], first?.materials ?? [], 'eq-1', 2, 'ミドリ')
    const crafted = second?.equipment.find((e) => e.id === 'eq-1')
    expect(crafted?.craftedCharacters).toEqual(['エンショウ', 'ミドリ'])
    expect(crafted?.craftedCount).toBe(2)
    expect(crafted?.progress).toBe(100)
  })

  it('同じキャラを2回指定しても記録は増えない', () => {
    const first = applyCraft([twoCharacters], enough, 'eq-1', 2, 'エンショウ')
    const second = applyCraft(first?.equipment ?? [], first?.materials ?? [], 'eq-1', 2, 'エンショウ')
    const crafted = second?.equipment.find((e) => e.id === 'eq-1')
    expect(crafted?.craftedCharacters).toEqual(['エンショウ'])
    expect(crafted?.craftedCount).toBe(2)
  })

  it('キャラを指定しない作成は記録を変えない（手入力の装備と同じ）', () => {
    const result = applyCraft([twoCharacters], enough, 'eq-1', 2)
    const crafted = result?.equipment.find((e) => e.id === 'eq-1')
    expect(crafted?.craftedCharacters).toEqual([])
    expect(crafted?.craftedCount).toBe(1)
    expect(unrecordedCraftedCountOf(crafted as Equipment)).toBe(1)
  })
})

describe('applyCancelCraft（キャラを指定して取り消し）', () => {
  const twoCrafted = makeEquipment({ progress: 100, preCraftProgress: 50, craftedCount: 2, bestSetCharacters: ['エンショウ', 'ミドリ'], craftedCharacters: ['エンショウ', 'ミドリ'] })

  it('指定したキャラを記録から外し、個数を1減らす', () => {
    const result = applyCancelCraft([twoCrafted], materials, 'eq-1', 'ミドリ')
    const cancelled = result?.equipment.find((e) => e.id === 'eq-1')
    expect(cancelled?.craftedCharacters).toEqual(['エンショウ'])
    expect(cancelled?.craftedCount).toBe(1)
  })

  it('指定しない取り消しは最後の1人を外す', () => {
    const result = applyCancelCraft([twoCrafted], materials, 'eq-1')
    const cancelled = result?.equipment.find((e) => e.id === 'eq-1')
    expect(cancelled?.craftedCharacters).toEqual(['エンショウ'])
    expect(cancelled?.craftedCount).toBe(1)
  })

  it('記録がない古いデータは数だけ減らす', () => {
    const old = makeEquipment({ progress: 100, preCraftProgress: 85, craftedCount: 2, bestSetCharacters: ['エンショウ', 'ミドリ'] })
    const result = applyCancelCraft([old], materials, 'eq-1')
    const cancelled = result?.equipment.find((e) => e.id === 'eq-1')
    expect(cancelled?.craftedCharacters).toEqual([])
    expect(cancelled?.craftedCount).toBe(1)
    expect(unrecordedCraftedCountOf(cancelled as Equipment)).toBe(1)
  })
})

describe('characterMissingMaterials（キャラの足りない素材）', () => {
  const midoriEq1 = makeEquipment({ id: 'eq-m1', name: 'ミドリの装備1', bestSetCharacters: ['ミドリ'], requirements: [{ materialId: 'mat-scale', required: 20 }] })
  const midoriEq2 = makeEquipment({ id: 'eq-m2', name: 'ミドリの装備2', bestSetCharacters: ['ミドリ'], requirements: [{ materialId: 'mat-scale', required: 5 }, { materialId: 'mat-ore', required: 10 }] })
  const midoriEq3 = makeEquipment({ id: 'eq-m3', name: 'ミドリの装備3', bestSetCharacters: ['ミドリ'], requirements: [{ materialId: 'mat-ore', required: 20 }] })
  const midoriCrafted = makeEquipment({ id: 'eq-mc', name: 'ミドリの作成済み装備', progress: 100, craftedCount: 1, bestSetCharacters: ['ミドリ'], craftedCharacters: ['ミドリ'], requirements: [{ materialId: 'mat-scale', required: 100 }] })
  const enshouEq = makeEquipment({ id: 'eq-e1', name: 'エンショウの装備', bestSetCharacters: ['エンショウ'], requirements: [{ materialId: 'mat-scale', required: 100 }] })
  const handEq = makeEquipment({ id: 'eq-h1', name: '手入力の装備', requirements: [{ materialId: 'mat-scale', required: 100 }] })
  const allEquipment = [midoriEq1, midoriEq2, midoriEq3, midoriCrafted, enshouEq, handEq]

  it('未作成の装備だけが対象になり、同じ素材は合計されて不足が多い順に並ぶ', () => {
    // 鱗：20 + 5 = 25、所持12 → 不足13。鉱石：10 + 20 = 30、所持15 → 不足15。
    const result = characterMissingMaterials(allEquipment, materials, 'ミドリ')
    expect(result).toEqual([
      { name: '獄炎石', required: 30, owned: 15, missing: 15 },
      { name: '竜の上鱗', required: 25, owned: 12, missing: 13 },
    ])
  })

  it('作成済みのキャラ分は除外される', () => {
    // ミドリの作成済み装備（鱗100個分）が入っていても、鱗の必要数は25のまま。
    const result = characterMissingMaterials(allEquipment, materials, 'ミドリ')
    expect(result.find((entry) => entry.name === '竜の上鱗')?.required).toBe(25)
  })

  it('ほかのキャラの装備と手入力の装備は対象外', () => {
    const result = characterMissingMaterials(allEquipment, materials, 'ミドリ')
    expect(result.find((entry) => entry.name === '竜の上鱗')?.required).toBe(25)
    expect(characterMissingMaterials([enshouEq, handEq], materials, 'ミドリ')).toEqual([])
  })

  it('所持数が足りている素材は出ない（不足0は出ない）', () => {
    const enough = materials.map((m) => (m.id === 'mat-scale' ? { ...m, owned: 30 } : m))
    const result = characterMissingMaterials([midoriEq1, midoriEq2], enough, 'ミドリ')
    expect(result).toEqual([])
  })

  it('足りない素材が1つもなければ空配列を返す', () => {
    const rich = materials.map((m) => ({ ...m, owned: 100 }))
    expect(characterMissingMaterials(allEquipment, rich, 'ミドリ')).toEqual([])
  })

  it('削除された素材は「削除された素材」として所持0で数える', () => {
    const deleted = makeEquipment({ id: 'eq-d1', name: '削除素材の装備', bestSetCharacters: ['ミドリ'], requirements: [{ materialId: 'deleted', required: 3 }] })
    expect(characterMissingMaterials([deleted], materials, 'ミドリ')).toEqual([{ name: '削除された素材', required: 3, owned: 0, missing: 3 }])
  })
})

describe('パーティ編成（重複チェック）', () => {
  const party: PartyState = { main: { character: 'ミドリ', buildSetId: 'best-set-midori', buddy: 'Barim', esouChoice: 'main' }, subs: [{ character: 'フィーヤ', buildSetId: '', buddy: '', esouChoice: '' }, { character: 'リュウノスケ', buildSetId: '', buddy: '', esouChoice: '' }, { character: '', buildSetId: '', buddy: '', esouChoice: '' }] }

  it('空のパーティは重複なしでメンバーは4人分', () => {
    expect(partyHasDuplicateCharacter(emptyPartyState())).toBe(false)
    expect(partyMembers(emptyPartyState())).toHaveLength(4)
  })

  it('同じキャラが2つの枠に入ると重複あり', () => {
    const dup: PartyState = { main: { character: 'ミドリ', buildSetId: '', buddy: '', esouChoice: '' }, subs: [{ character: 'ミドリ', buildSetId: '', buddy: '', esouChoice: '' }, emptyPartyMember(), emptyPartyMember()] }
    expect(partyHasDuplicateCharacter(dup)).toBe(true)
    expect(partyHasDuplicateCharacter(party)).toBe(false)
  })

  it('指定した枠以外で使われているキャラが分かる', () => {
    expect(isPartyCharacterUsed(party, 'フィーヤ', 0)).toBe(true)
    expect(isPartyCharacterUsed(party, 'フィーヤ', 1)).toBe(false)
    expect(isPartyCharacterUsed(party, 'スティリア', 0)).toBe(false)
    expect(isPartyCharacterUsed(party, '', 0)).toBe(false)
  })

  it('壊れた値は正しい形ではないと判定し、メンバーは空の枠で補う', () => {
    expect(isValidPartyState(emptyPartyState())).toBe(true)
    expect(isValidPartyState({ main: { character: 'ミドリ' } })).toBe(false)
    expect(isValidPartyState(null)).toBe(false)
    expect(partyMembers(null as unknown as PartyState)).toHaveLength(4)
  })

  it('絵装の選択は空で始まり、古いデータはおすすめ絵装扱いになる', () => {
    expect(emptyPartyMember().esouChoice).toBe('')
    const old = { main: { character: 'ミドリ', buildSetId: '', buddy: '' }, subs: [emptyPartyMember(), emptyPartyMember(), emptyPartyMember()] } as unknown as PartyState
    expect(partyMembers(old)[0].esouChoice).toBe('main')
    const explicit = { main: { character: 'ミドリ', buildSetId: '', buddy: '', esouChoice: '' }, subs: [emptyPartyMember(), emptyPartyMember(), emptyPartyMember()] }
    expect(partyMembers(explicit)[0].esouChoice).toBe('')
  })

  it('絵装の選択がない古いデータも正しい形と判定する', () => {
    const old = { main: { character: 'ミドリ', buildSetId: '', buddy: '' }, subs: [{ character: '', buildSetId: '', buddy: '' }, { character: '', buildSetId: '', buddy: '' }, { character: '', buildSetId: '', buddy: '' }] } as unknown as PartyState
    expect(isValidPartyState(old)).toBe(true)
    const broken = { main: { character: 'ミドリ', buildSetId: '', buddy: '', esouChoice: 1 }, subs: [emptyPartyMember(), emptyPartyMember(), emptyPartyMember()] } as unknown as PartyState
    expect(isValidPartyState(broken)).toBe(false)
  })

  describe('複数パーティ', () => {
    it('古い単一パーティを最初のパーティ（パーティ1）に移行する', () => {
      const migrated = migratePartyCollection(party)
      expect(migrated.parties).toHaveLength(1)
      expect(migrated.parties[0].name).toBe('パーティ1')
      expect(migrated.parties[0].state.main.character).toBe('ミドリ')
      expect(migrated.activeIndex).toBe(0)
      expect(isValidPartyCollection(migrated)).toBe(true)
    })
    it('新しい形のデータはそのまま読める', () => {
      const collection = migratePartyCollection(party)
      const again = migratePartyCollection(collection)
      expect(again.parties).toHaveLength(1)
      expect(again.parties[0].state.main.character).toBe('ミドリ')
      expect(isValidPartyCollection(again)).toBe(true)
    })
    it('壊れた値は空のパーティ1つになる', () => {
      expect(migratePartyCollection(null).parties).toHaveLength(1)
      expect(migratePartyCollection({}).parties).toHaveLength(1)
      expect(migratePartyCollection([]).parties).toHaveLength(1)
      expect(migratePartyCollection('x').parties).toHaveLength(1)
      expect(migratePartyCollection(undefined).parties).toHaveLength(1)
    })
    it('おすすめ編成のコピーで4人のキャラが入り、装備・絵装・Buddyは未選択', () => {
      const copied = partyStateFromCharacters(['ミドリ', 'フィーヤ', 'リュウノスケ', 'スティリア'])
      expect(partyMembers(copied).map((m) => m.character)).toEqual(['ミドリ', 'フィーヤ', 'リュウノスケ', 'スティリア'])
      expect(partyMembers(copied).every((m) => m.buildSetId === '' && m.buddy === '' && m.esouChoice === '')).toBe(true)
    })
    it('パーティを追加できる（上限10）', () => {
      const added = addPartyToCollection(emptyPartyCollection())
      expect(added.parties).toHaveLength(2)
      expect(added.parties[1].name).toBe('パーティ2')
      expect(added.activeIndex).toBe(1)
      let many: PartyCollection = emptyPartyCollection()
      for (let i = 0; i < 20; i++) many = addPartyToCollection(many)
      expect(many.parties).toHaveLength(10)
    })
    it('パーティを削除できるが最低1つ残る', () => {
      const two = addPartyToCollection(emptyPartyCollection())
      const removed = removePartyFromCollection(two, 1)
      expect(removed.parties).toHaveLength(1)
      expect(removed.activeIndex).toBe(0)
      expect(removePartyFromCollection(emptyPartyCollection(), 0).parties).toHaveLength(1)
    })
    it('選択中のパーティを削除するとひとつ前が選ばれる', () => {
      let collection = emptyPartyCollection()
      collection = addPartyToCollection(collection)
      collection = addPartyToCollection(collection)
      const removed = removePartyFromCollection(collection, 2)
      expect(removed.parties).toHaveLength(2)
      expect(removed.activeIndex).toBe(1)
    })
    it('パーティ名は空・空白だけ・重複は受け付けない', () => {
      const two = addPartyToCollection(emptyPartyCollection())
      expect(renamePartyInCollection(two, 1, '').parties[1].name).toBe('パーティ2')
      expect(renamePartyInCollection(two, 1, '   ').parties[1].name).toBe('パーティ2')
      expect(renamePartyInCollection(two, 1, 'パーティ1').parties[1].name).toBe('パーティ2')
      expect(renamePartyInCollection(two, 1, 'パーティ1 ').parties[1].name).toBe('パーティ2')
      expect(renamePartyInCollection(two, 1, '火パーティ').parties[1].name).toBe('火パーティ')
      expect(renamePartyInCollection(two, 1, '  火パーティ  ').parties[1].name).toBe('火パーティ')
    })
  })
})

describe('bestSetCheckKey（最強装備チェックのキー）', () => {
  it('キャラと装備カタログIDを「:」でつなげたキーを返す', () => {
    expect(bestSetCheckKey('ミドリ', 'catalog-rad-riohart-helm')).toBe('ミドリ:catalog-rad-riohart-helm')
  })
  it('同じ装備でもキャラが違えばキーが違う', () => {
    expect(bestSetCheckKey('ミドリ', 'catalog-rad-riohart-helm')).not.toBe(bestSetCheckKey('リュウノスケ', 'catalog-rad-riohart-helm'))
  })
  it('同じキャラの同じ装備はどのセットでも同じキーになる', () => {
    expect(bestSetCheckKey('ミドリ', 'catalog-rad-riohart-helm')).toBe(bestSetCheckKey('ミドリ', 'catalog-rad-riohart-helm'))
  })
})

describe('migrateBestSetChecks（最強装備チェックの移行）', () => {
  const setCharacterById = (setId: string): string | undefined => ({ 'best-set-midori': 'ミドリ', 'best-set-midori-anti': 'ミドリ', 'best-set-ryuunosuke': 'リュウノスケ' } as Record<string, string>)[setId]
  it('旧キー「セットID:装備」を新キー「キャラ:装備」に書き換える', () => {
    expect(migrateBestSetChecks({ 'best-set-midori:catalog-rad-riohart-helm': true }, setCharacterById)).toEqual({ 'ミドリ:catalog-rad-riohart-helm': true })
  })
  it('同じキャラの別セットの同じ装備は1つの新キーにまとまる', () => {
    expect(migrateBestSetChecks({ 'best-set-midori:catalog-x': true, 'best-set-midori-anti:catalog-x': true }, setCharacterById)).toEqual({ 'ミドリ:catalog-x': true })
  })
  it('ほかのキャラの同じ装備は別キーになる', () => {
    expect(migrateBestSetChecks({ 'best-set-midori:catalog-x': true, 'best-set-ryuunosuke:catalog-x': true }, setCharacterById)).toEqual({ 'ミドリ:catalog-x': true, 'リュウノスケ:catalog-x': true })
  })
  it('解決できない旧エントリは捨てる', () => {
    expect(migrateBestSetChecks({ 'best-set-deleted:catalog-x': true }, setCharacterById)).toEqual({})
  })
  it('新キー形式のものはそのまま残す', () => {
    expect(migrateBestSetChecks({ 'ミドリ:catalog-x': true }, setCharacterById)).toEqual({ 'ミドリ:catalog-x': true })
  })
  it('2回呼んでも結果が変わらない（冪等）', () => {
    const once = migrateBestSetChecks({ 'best-set-midori:catalog-x': true, 'ミドリ:catalog-y': true }, setCharacterById)
    expect(migrateBestSetChecks(once, setCharacterById)).toEqual(once)
  })
  it('チェックが外れている（false）のエントリは残さない', () => {
    expect(migrateBestSetChecks({ 'best-set-midori:catalog-x': false }, setCharacterById)).toEqual({})
  })
})

describe('migrateEquipmentIds（重複装備のID移行）', () => {
  const migrations: Record<string, EquipmentIdMigration> = {
    'catalog-legiana-vambrace': { toId: 'catalog-giena-arm', toName: 'ギエナアームⅢ' },
    'catalog-pukei-helm': { toId: 'catalog-pukei-hood', toName: 'プケプケヘルムⅠ' },
    'catalog-pukei-hood': { toId: 'catalog-pukei-hood', toName: 'プケプケヘルムⅠ' },
  }
  it('削除したIDのエントリを残す方のID・表示名に書き換える', () => {
    const result = migrateEquipmentIds([makeEquipment({ id: 'catalog-legiana-vambrace', name: 'レイギエナヴァンブレイスⅢ' })], migrations)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('catalog-giena-arm')
    expect(result[0].name).toBe('ギエナアームⅢ')
  })
  it('フード側の表示名もプケプケヘルムⅠに直る（IDはそのまま）', () => {
    const result = migrateEquipmentIds([makeEquipment({ id: 'catalog-pukei-hood', name: 'プケフードⅠ' })], migrations)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('catalog-pukei-hood')
    expect(result[0].name).toBe('プケプケヘルムⅠ')
  })
  it('両方が保存済みの場合は作成状態を合算して1件になる', () => {
    const result = migrateEquipmentIds([
      makeEquipment({ id: 'catalog-giena-arm', name: 'ギエナアームⅢ', progress: 100, craftedCount: 1, craftedCharacters: ['ミドリ'], upgradedTo: 2 }),
      makeEquipment({ id: 'catalog-legiana-vambrace', name: 'レイギエナヴァンブレイスⅢ', progress: 100, craftedCount: 1, craftedCharacters: ['リュウノスケ'], upgradedTo: 1 }),
    ], migrations)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('catalog-giena-arm')
    expect(result[0].name).toBe('ギエナアームⅢ')
    expect(result[0].craftedCharacters).toEqual(['ミドリ', 'リュウノスケ'])
    expect(result[0].craftedCount).toBe(1)
    expect(result[0].upgradedTo).toBe(2)
  })
  it('順番が逆でも残す方のエントリが土台になる', () => {
    const result = migrateEquipmentIds([
      makeEquipment({ id: 'catalog-legiana-vambrace', name: 'レイギエナヴァンブレイスⅢ', progress: 100, craftedCount: 1, craftedCharacters: ['リュウノスケ'] }),
      makeEquipment({ id: 'catalog-giena-arm', name: 'ギエナアームⅢ', progress: 0, craftedCount: 0, craftedCharacters: [] }),
    ], migrations)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('catalog-giena-arm')
    expect(result[0].name).toBe('ギエナアームⅢ')
    expect(result[0].craftedCharacters).toEqual(['リュウノスケ'])
    expect(result[0].craftedCount).toBe(1)
  })
  it('関係ないエントリは変わらない', () => {
    const result = migrateEquipmentIds([makeEquipment({ id: 'catalog-other', name: 'ほかの装備' })], migrations)
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('catalog-other')
    expect(result[0].name).toBe('ほかの装備')
  })
  it('2回呼んでも結果が変わらない（冪等）', () => {
    const once = migrateEquipmentIds([
      makeEquipment({ id: 'catalog-legiana-vambrace', name: 'レイギエナヴァンブレイスⅢ', progress: 100, craftedCount: 1, craftedCharacters: ['ミドリ'] }),
      makeEquipment({ id: 'catalog-pukei-hood', name: 'プケフードⅠ' }),
    ], migrations)
    expect(migrateEquipmentIds(once, migrations)).toEqual(once)
  })
})

describe('migrateEquipmentId / migrateEquipmentSetIds（セット・ピン留めのID移行）', () => {
  const migrations: Record<string, EquipmentIdMigration> = {
    'catalog-legiana-vambrace': { toId: 'catalog-giena-arm', toName: 'ギエナアームⅢ' },
    'catalog-pukei-helm': { toId: 'catalog-pukei-hood', toName: 'プケプケヘルムⅠ' },
  }
  it('削除したIDは残す方のIDに書き換え、知らないIDはそのまま', () => {
    expect(migrateEquipmentId('catalog-legiana-vambrace', migrations)).toBe('catalog-giena-arm')
    expect(migrateEquipmentId('catalog-giena-arm', migrations)).toBe('catalog-giena-arm')
    expect(migrateEquipmentId('catalog-other', migrations)).toBe('catalog-other')
  })
  it('セット内の削除したIDを残す方のIDに書き換える', () => {
    const sets: EquipmentSet[] = [{ id: 'set-1', name: 'セット1', equipmentIds: ['catalog-legiana-vambrace', 'catalog-other'] }]
    expect(migrateEquipmentSetIds(sets, migrations)).toEqual([{ id: 'set-1', name: 'セット1', equipmentIds: ['catalog-giena-arm', 'catalog-other'] }])
  })
})

describe('daysUntil（イベントの残り日数）', () => {
  it('同じ日は0日', () => {
    expect(daysUntil(new Date(2026, 11, 6, 15, 30), new Date(2026, 11, 6, 9, 0))).toBe(0)
  })
  it('明日は1日、昨日は-1日', () => {
    expect(daysUntil(new Date(2026, 11, 7), new Date(2026, 11, 6))).toBe(1)
    expect(daysUntil(new Date(2026, 11, 5), new Date(2026, 11, 6))).toBe(-1)
  })
  it('時刻が違っても日付だけで比べる', () => {
    expect(daysUntil(new Date(2026, 11, 17, 23, 59), new Date(2026, 11, 6, 0, 1))).toBe(11)
  })
  it('月をまたいでも数えられる', () => {
    expect(daysUntil(new Date(2026, 11, 25), new Date(2026, 11, 6))).toBe(19)
    expect(daysUntil(new Date(2027, 0, 1), new Date(2026, 11, 31))).toBe(1)
  })
})

describe('totalDefenseOf（最高防御力の合計）', () => {
  it('最高防御力を合計する', () => {
    expect(totalDefenseOf([95, 190, 177])).toBe(462)
    expect(totalDefenseOf([110])).toBe(110)
  })
  it('空なら0', () => {
    expect(totalDefenseOf([])).toBe(0)
  })
  it('数値以外・負数・NaN は無視する', () => {
    expect(totalDefenseOf([100, 'x', -5, NaN, null, undefined, 50])).toBe(150)
  })
  it('0だけなら0', () => {
    expect(totalDefenseOf([0, 0])).toBe(0)
  })
})

describe('estimateHuntsNeeded（あと何回狩れば足りるかの目安）', () => {
  it('不足個数が一番多い素材の個数を返す', () => {
    expect(estimateHuntsNeeded([3, 5, 2])).toBe(5)
    expect(estimateHuntsNeeded([1])).toBe(1)
  })
  it('空・0のみなら0', () => {
    expect(estimateHuntsNeeded([])).toBe(0)
    expect(estimateHuntsNeeded([0, 0])).toBe(0)
  })
  it('数値以外・負数は無視する', () => {
    expect(estimateHuntsNeeded([2, 'x', -1, NaN, null, undefined])).toBe(2)
  })
})

describe('weaponAttributeOf（武器の属性）', () => {
  it('先頭の文字が属性になる', () => {
    expect(weaponAttributeOf('火 17')).toBe('火')
    expect(weaponAttributeOf('水 539')).toBe('水')
    expect(weaponAttributeOf('雷 322')).toBe('雷')
    expect(weaponAttributeOf('氷 173')).toBe('氷')
    expect(weaponAttributeOf('龍 484')).toBe('龍')
  })
  it('属性なし・空・状態異常は無属性になる', () => {
    expect(weaponAttributeOf('—')).toBe('無属性')
    expect(weaponAttributeOf('')).toBe('無属性')
    expect(weaponAttributeOf('睡眠 72')).toBe('無属性')
  })
})

describe('normalizeEquipmentMemos（装備メモの正規化）', () => {
  it('文字列のメモだけ残し、空白だけのものは捨てる', () => {
    expect(normalizeEquipmentMemos({ 'id-1': 'あとで作る', 'id-2': '   ', 'id-3': 123, 'id-4': '  強い  ' })).toEqual({ 'id-1': 'あとで作る', 'id-4': '強い' })
  })
  it('壊れた値は空にする', () => {
    expect(normalizeEquipmentMemos(null)).toEqual({})
    expect(normalizeEquipmentMemos('メモ')).toEqual({})
    expect(normalizeEquipmentMemos(['メモ'])).toEqual({})
  })
  it('2回呼んでも結果が変わらない（冪等）', () => {
    const once = normalizeEquipmentMemos({ 'id-1': 'メモ' })
    expect(normalizeEquipmentMemos(once)).toEqual(once)
  })
})

describe('normalizeActivityLog（作成・討伐の履歴の正規化）', () => {
  it('正しい形の件だけ残す', () => {
    expect(normalizeActivityLog([
      { type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:40:00.000Z' },
      { type: 'hunt', name: '融光種ネルギガンテ', at: '2026-12-07T09:41:00.000Z' },
    ])).toEqual([
      { type: 'hunt', name: '融光種ネルギガンテ', at: '2026-12-07T09:41:00.000Z' },
      { type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:40:00.000Z' },
    ])
  })
  it('壊れた件は捨てる', () => {
    expect(normalizeActivityLog([
      { type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:40:00.000Z' },
      { type: 'other', name: 'なにか', at: '2026-12-07T09:40:00.000Z' },
      { type: 'hunt', name: '   ', at: '2026-12-07T09:40:00.000Z' },
      { type: 'hunt', name: 'ネルギガンテ', at: 'いつか' },
      { type: 'hunt', name: 'ネルギガンテ' },
      null,
      '討伐',
    ])).toEqual([{ type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:40:00.000Z' }])
  })
  it('名前の前後の空白を取る', () => {
    expect(normalizeActivityLog([{ type: 'hunt', name: '  ネルギガンテ  ', at: '2026-12-07T09:40:00.000Z' }])).toEqual([{ type: 'hunt', name: 'ネルギガンテ', at: '2026-12-07T09:40:00.000Z' }])
  })
  it('壊れた値は空にする', () => {
    expect(normalizeActivityLog(null)).toEqual([])
    expect(normalizeActivityLog('履歴')).toEqual([])
    expect(normalizeActivityLog({})).toEqual([])
  })
  it('古い順に渡しても新しい順に並べ替え、最新20件までに絞る', () => {
    const entries: ActivityLogEntry[] = Array.from({ length: 25 }, (_, i) => ({ type: 'hunt' as const, name: `モンスター${i}`, at: `2026-12-${String(i + 1).padStart(2, '0')}T09:00:00.000Z` }))
    const result = normalizeActivityLog(entries)
    expect(result).toHaveLength(20)
    expect(result[0].name).toBe('モンスター24')
    expect(result[19].name).toBe('モンスター5')
  })
  it('2回呼んでも結果が変わらない（冪等）', () => {
    const once = normalizeActivityLog([{ type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:40:00.000Z' }])
    expect(normalizeActivityLog(once)).toEqual(once)
  })
})

describe('addActivityLog（作成・討伐の履歴への追加）', () => {
  it('先頭（最新）に追加する', () => {
    const log: ActivityLogEntry[] = [{ type: 'hunt', name: 'ネルギガンテ', at: '2026-12-07T09:40:00.000Z' }]
    expect(addActivityLog(log, { type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:41:00.000Z' })).toEqual([
      { type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:41:00.000Z' },
      { type: 'hunt', name: 'ネルギガンテ', at: '2026-12-07T09:40:00.000Z' },
    ])
  })
  it('20件を超えたら古いものから切り捨てる', () => {
    const log: ActivityLogEntry[] = Array.from({ length: 20 }, (_, i) => ({ type: 'hunt' as const, name: `モンスター${i}`, at: `2026-12-01T09:${String(i).padStart(2, '0')}:00.000Z` }))
    const result = addActivityLog(log, { type: 'craft', name: '新しい装備', at: '2026-12-07T09:41:00.000Z' })
    expect(result).toHaveLength(20)
    expect(result[0].name).toBe('新しい装備')
    expect(result.some((entry) => entry.name === 'モンスター0')).toBe(false)
  })
  it('元の配列を変えない', () => {
    const log: ActivityLogEntry[] = [{ type: 'hunt', name: 'ネルギガンテ', at: '2026-12-07T09:40:00.000Z' }]
    addActivityLog(log, { type: 'craft', name: 'ギエナアームⅢ', at: '2026-12-07T09:41:00.000Z' })
    expect(log).toHaveLength(1)
  })
})
