import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import './App.css'
import { addActivityLog, addPartyToCollection, applyCancelCraft, applyCancelUpgrade, applyCraft, applyUpgrade, bestSetCharactersOf, bestSetCheckKey, canCancel, canCancelUpgrade, canCraft, canUpgrade, characterMissingMaterials, daysUntil, estimateHuntsNeeded, copiesRegisteredOf, craftedCharactersOf, craftedCountOf, emptyPartyMember, emptyPartyState, isCraftedFor, isPartyCharacterUsed, migrateBestSetChecks, migrateEquipmentId, migrateEquipmentIds, migrateEquipmentSetIds, migratePartyCollection, neededCountOf, normalizeActivityLog, normalizeEquipmentMemos, partyHasDuplicateCharacter, partyMembers, partyStateFromCharacters, removePartyFromCollection, renamePartyInCollection, setMembers as libSetMembers, setMissingMaterials as libSetMissingMaterials, setProgress as libSetProgress, totalDefenseOf, uncraftedCharactersOf, unrecordedCraftedCountOf, upgradedCountOf, weaponAttributeOf, withBestSetCharacter } from './lib/mho'
import type { ActivityLogEntry, Equipment, EquipmentSet, Material, PartyCollection, PartyMember, PartyState, Requirement, WeaponAttribute } from './lib/mho'
import { getCurrentUser, isSupabaseConfigured, onAuthStateChange, pullFromSupabase, pushToSupabase, sendPasswordResetEmail, signInWithEmail, signOut, signUpWithEmail, updatePassword } from './lib/supabase'

// デフォルトのサンプル装備・素材はなし（2026-11-30に相棒の要望で削除）。
// はじめて開いたときはウィッシュリストも素材管理も空っぽで表示される。
// readStorage の第2引数として使うため、空の配列のまま残しておく。
const sampleEquipment: Equipment[] = []

const sampleMaterials: Material[] = []

type CatalogMaterial = { name: string; required: number }
type CatalogEquipmentUpgrade = { label: string; defense: string; materials: CatalogMaterial[] }
type CatalogEquipment = { id: string; name: string; type: string; skill: string; source: string; materials: CatalogMaterial[]; upgrades: CatalogEquipmentUpgrade[] }

// 装備図鑑のデータ。出典: ゲームウィズ「プケプケ装備の性能と見た目」
// （https://gamewith.jp/mhoutlanders/584297）と BlueStacks の生産ガイド。
// 文章のコピーではなく、生産に必要な素材の一覧を自分でまとめたもの。2026-11-28 確認。
const catalogEquipment: CatalogEquipment[] = [
  { id: 'catalog-pukei-mail', name: 'プケプケメイルⅠ', type: '防具・胴', skill: '溜めパワーショット Lv1', source: 'プケプケ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の鱗Ⅱ', required: 2 }, { name: '毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の鱗Ⅱ', required: 2 }, { name: '毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の鱗Ⅲ', required: 3 }, { name: '毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の鱗Ⅲ', required: 3 }, { name: '毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の鱗Ⅳ', required: 3 }, { name: '毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の鱗Ⅳ', required: 3 }, { name: '毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の鱗Ⅴ', required: 4 }, { name: '毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の鱗Ⅴ', required: 4 }, { name: '毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の鱗Ⅵ', required: 4 }, { name: '毒妖鳥の甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の鱗Ⅵ', required: 4 }, { name: '毒妖鳥の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-pukei-arm', name: 'プケプケアームⅠ', type: '防具・腕', skill: '—', source: 'プケプケ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の羽根Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の羽根Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の羽根Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の羽根Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の鱗Ⅱ', required: 2 }, { name: '毒妖鳥の羽根Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の鱗Ⅱ', required: 2 }, { name: '毒妖鳥の羽根Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の鱗Ⅲ', required: 3 }, { name: '毒妖鳥の羽根Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の鱗Ⅲ', required: 3 }, { name: '毒妖鳥の羽根Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の鱗Ⅳ', required: 3 }, { name: '毒妖鳥の羽根Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の鱗Ⅳ', required: 3 }, { name: '毒妖鳥の羽根Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の鱗Ⅴ', required: 4 }, { name: '毒妖鳥の羽根Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の鱗Ⅴ', required: 4 }, { name: '毒妖鳥の羽根Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の鱗Ⅵ', required: 4 }, { name: '毒妖鳥の羽根Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の鱗Ⅵ', required: 4 }, { name: '毒妖鳥の羽根Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-pukei-coil', name: 'プケプケコイルⅠ', type: '防具・腰', skill: '毒耐性 Lv1', source: 'プケプケ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }, { name: '毒妖鳥の尻尾Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }, { name: '毒妖鳥の尻尾Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }, { name: '毒妖鳥の尻尾Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }, { name: '毒妖鳥の尻尾Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の甲殻Ⅱ', required: 2 }, { name: '毒妖鳥の尻尾Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の甲殻Ⅱ', required: 2 }, { name: '毒妖鳥の尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の甲殻Ⅲ', required: 3 }, { name: '毒妖鳥の尻尾Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の甲殻Ⅲ', required: 3 }, { name: '毒妖鳥の尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の甲殻Ⅳ', required: 3 }, { name: '毒妖鳥の尻尾Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の甲殻Ⅳ', required: 3 }, { name: '毒妖鳥の尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の甲殻Ⅴ', required: 4 }, { name: '毒妖鳥の尻尾Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の甲殻Ⅴ', required: 4 }, { name: '毒妖鳥の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の甲殻Ⅵ', required: 4 }, { name: '毒妖鳥の尻尾Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の甲殻Ⅵ', required: 4 }, { name: '毒妖鳥の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-pukei-greaves', name: 'プケプケグリーヴⅠ', type: '防具・脚', skill: '—', source: 'プケプケ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-ingot-mail', name: 'インゴットメイルⅡ', type: '防具・胴', skill: '—', source: '鉱骸群生地・物資管理所', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ] },
  // --- アンジャナフ装備（出典: gamewith.ai の各防具ページ。生産時の素材のみ） ---
  { id: 'catalog-anja-helm', name: 'ジャナフヘルムⅠ', type: '防具・頭', skill: '—', source: 'アンジャナフ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }, { name: 'アンジャナフの鼻骨Ⅰ', required: 1 }, { name: 'アンジャナフの逆鱗Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }, { name: 'アンジャナフの鼻骨Ⅰ', required: 1 }, { name: 'アンジャナフの逆鱗Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 2 }, { name: 'アンジャナフの牙Ⅰ', required: 2 }, { name: 'アンジャナフの鼻骨Ⅰ', required: 2 }, { name: 'アンジャナフの逆鱗Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅱ', required: 2 }, { name: 'アンジャナフの牙Ⅱ', required: 2 }, { name: 'アンジャナフの鼻骨Ⅱ', required: 2 }, { name: 'アンジャナフの逆鱗Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅱ', required: 3 }, { name: 'アンジャナフの牙Ⅱ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅱ', required: 3 }, { name: 'アンジャナフの逆鱗Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅲ', required: 3 }, { name: 'アンジャナフの逆鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅲ', required: 3 }, { name: 'アンジャナフの逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅳ', required: 3 }, { name: 'アンジャナフの牙Ⅳ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅳ', required: 3 }, { name: 'アンジャナフの逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅳ', required: 4 }, { name: 'アンジャナフの牙Ⅳ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅳ', required: 4 }, { name: 'アンジャナフの逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅴ', required: 4 }, { name: 'アンジャナフの逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅴ', required: 4 }, { name: 'アンジャナフの逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅵ', required: 4 }, { name: 'アンジャナフの牙Ⅵ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅵ', required: 4 }, { name: 'アンジャナフの逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-anja-mail', name: 'ジャナフメイルⅠ', type: '防具・胴', skill: '火耐性 Lv1', source: 'アンジャナフ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 2 }, { name: 'アンジャナフの牙Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅱ', required: 2 }, { name: 'アンジャナフの牙Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅱ', required: 3 }, { name: 'アンジャナフの牙Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅳ', required: 3 }, { name: 'アンジャナフの牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅳ', required: 4 }, { name: 'アンジャナフの牙Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅵ', required: 4 }, { name: 'アンジャナフの牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-anja-arm', name: 'ジャナフアームⅠ', type: '防具・腕', skill: '—', source: 'アンジャナフ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 2 }, { name: 'アンジャナフの毛皮Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅱ', required: 2 }, { name: 'アンジャナフの毛皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅱ', required: 3 }, { name: 'アンジャナフの毛皮Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅳ', required: 3 }, { name: 'アンジャナフの毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅳ', required: 4 }, { name: 'アンジャナフの毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-anja-coil', name: 'ジャナフコイルⅠ', type: '防具・腰', skill: '火属性攻撃強化 Lv1', source: 'アンジャナフ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }, { name: 'アンジャナフの鼻骨Ⅰ', required: 1 }, { name: 'アンジャナフの尻尾Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }, { name: 'アンジャナフの鼻骨Ⅰ', required: 1 }, { name: 'アンジャナフの尻尾Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 2 }, { name: 'アンジャナフの牙Ⅰ', required: 2 }, { name: 'アンジャナフの鼻骨Ⅰ', required: 2 }, { name: 'アンジャナフの尻尾Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅱ', required: 2 }, { name: 'アンジャナフの牙Ⅱ', required: 2 }, { name: 'アンジャナフの鼻骨Ⅱ', required: 2 }, { name: 'アンジャナフの尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅱ', required: 3 }, { name: 'アンジャナフの牙Ⅱ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅱ', required: 3 }, { name: 'アンジャナフの尻尾Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅲ', required: 3 }, { name: 'アンジャナフの尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅲ', required: 3 }, { name: 'アンジャナフの尻尾Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅳ', required: 3 }, { name: 'アンジャナフの牙Ⅳ', required: 3 }, { name: 'アンジャナフの鼻骨Ⅳ', required: 3 }, { name: 'アンジャナフの尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅳ', required: 4 }, { name: 'アンジャナフの牙Ⅳ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅳ', required: 4 }, { name: 'アンジャナフの尻尾Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅴ', required: 4 }, { name: 'アンジャナフの尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅴ', required: 4 }, { name: 'アンジャナフの尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅵ', required: 4 }, { name: 'アンジャナフの牙Ⅵ', required: 4 }, { name: 'アンジャナフの鼻骨Ⅵ', required: 4 }, { name: 'アンジャナフの尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-anja-greaves', name: 'ジャナフグリーヴⅠ', type: '防具・脚', skill: '火属性攻撃強化 Lv1', source: 'アンジャナフ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅰ', required: 2 }, { name: 'アンジャナフの毛皮Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの鱗Ⅱ', required: 2 }, { name: 'アンジャナフの毛皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅱ', required: 3 }, { name: 'アンジャナフの毛皮Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅲ', required: 3 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの鱗Ⅳ', required: 3 }, { name: 'アンジャナフの毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅳ', required: 4 }, { name: 'アンジャナフの毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの鱗Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅵ', required: 4 }] },
  ] },
  // --- クルルヤック装備 ---
  { id: 'catalog-kulu-head', name: 'クルルヘルムⅠ', type: '防具・頭', skill: '—', source: 'クルルヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの嘴Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの嘴Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの嘴Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの嘴Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの鱗Ⅱ', required: 2 }, { name: 'クルルヤックの嘴Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの鱗Ⅱ', required: 2 }, { name: 'クルルヤックの嘴Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの鱗Ⅲ', required: 3 }, { name: 'クルルヤックの嘴Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの鱗Ⅲ', required: 3 }, { name: 'クルルヤックの嘴Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの鱗Ⅳ', required: 3 }, { name: 'クルルヤックの嘴Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの鱗Ⅳ', required: 3 }, { name: 'クルルヤックの嘴Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの鱗Ⅴ', required: 4 }, { name: 'クルルヤックの嘴Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの鱗Ⅴ', required: 4 }, { name: 'クルルヤックの嘴Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの鱗Ⅵ', required: 4 }, { name: 'クルルヤックの嘴Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの鱗Ⅵ', required: 4 }, { name: 'クルルヤックの嘴Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kulu-mail', name: 'クルルメイルⅠ', type: '防具・胴', skill: '弱点攻撃 Lv1', source: 'クルルヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの鱗Ⅱ', required: 2 }, { name: 'クルルヤックの皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの鱗Ⅱ', required: 2 }, { name: 'クルルヤックの皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの鱗Ⅲ', required: 3 }, { name: 'クルルヤックの皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの鱗Ⅲ', required: 3 }, { name: 'クルルヤックの皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの鱗Ⅳ', required: 3 }, { name: 'クルルヤックの皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの鱗Ⅳ', required: 3 }, { name: 'クルルヤックの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの鱗Ⅴ', required: 4 }, { name: 'クルルヤックの皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの鱗Ⅴ', required: 4 }, { name: 'クルルヤックの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの鱗Ⅵ', required: 4 }, { name: 'クルルヤックの皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの鱗Ⅵ', required: 4 }, { name: 'クルルヤックの皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kulu-greaves', name: 'クルルグリーヴⅠ', type: '防具・脚', skill: '—', source: 'クルルヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの皮Ⅵ', required: 4 }] },
  ] },
  // --- ドスジャグラス装備 ---
  { id: 'catalog-jagras-arm', name: 'ジャグラスアームⅠ', type: '防具・腕', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の爪Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の爪Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の爪Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の爪Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗Ⅱ', required: 2 }, { name: '賊竜の爪Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗Ⅱ', required: 2 }, { name: '賊竜の爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗Ⅲ', required: 3 }, { name: '賊竜の爪Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗Ⅲ', required: 3 }, { name: '賊竜の爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗Ⅳ', required: 3 }, { name: '賊竜の爪Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗Ⅳ', required: 3 }, { name: '賊竜の爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗Ⅴ', required: 4 }, { name: '賊竜の爪Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗Ⅴ', required: 4 }, { name: '賊竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗Ⅵ', required: 4 }, { name: '賊竜の爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗Ⅵ', required: 4 }, { name: '賊竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-jagras-coil', name: 'ジャグラスコイルⅠ', type: '防具・腰', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮Ⅵ', required: 4 }] },
  ] },
  // --- ボルボロス装備 ---
  { id: 'catalog-barroth-helm', name: 'ボロスヘルムⅠ', type: '防具・頭', skill: '—', source: 'ボルボロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }, { name: 'ボルボロスの爪Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }, { name: 'ボルボロスの爪Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }, { name: 'ボルボロスの爪Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }, { name: 'ボルボロスの爪Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }, { name: 'ボルボロスの爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }, { name: 'ボルボロスの爪Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }, { name: 'ボルボロスの爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }, { name: 'ボルボロスの爪Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }, { name: 'ボルボロスの爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }, { name: 'ボルボロスの爪Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }, { name: 'ボルボロスの爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }, { name: 'ボルボロスの爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }, { name: 'ボルボロスの爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-barroth-mail', name: 'ボロスメイルⅠ', type: '防具・胴', skill: '—', source: 'ボルボロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-barroth-greaves', name: 'ボロスグリーヴⅠ', type: '防具・脚', skill: '—', source: 'ボルボロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }] },
  ] },
  // --- ジュラトドス装備 ---
  { id: 'catalog-jyura-helm', name: 'ジュラヘルムⅠ', type: '防具・頭', skill: '—', source: 'ジュラトドス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの牙Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの牙Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスの牙Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスの牙Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスの牙Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスの牙Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスの牙Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスの牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスの牙Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスの牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスの牙Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスの牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-jyura-greaves', name: 'ジュラグリーヴⅠ', type: '防具・脚', skill: '—', source: 'ジュラトドス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスのヒレⅠ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスのヒレⅠ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスのヒレⅠ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスのヒレⅡ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスのヒレⅡ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスのヒレⅢ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスのヒレⅢ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスのヒレⅣ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスのヒレⅣ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスのヒレⅤ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスのヒレⅤ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスのヒレⅥ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスのヒレⅥ', required: 4 }] },
  ] },
  // --- チェーン装備 ---
  { id: 'catalog-chainmail-gloves', name: 'チェーングラブⅠ', type: '防具・腕', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-chainmail-belt', name: 'チェーンベルトⅠ', type: '防具・腰', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-chainmail-trousers', name: 'チェーンパンツⅠ', type: '防具・脚', skill: '威嚇 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  // --- ギルオス装備 ---
  { id: 'catalog-girros-coil', name: 'ギルオスコイルⅠ', type: '防具・腰', skill: 'オトモ強化 Lv1 / 徹底追撃 Lv2', source: 'ドスギルオス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }, { name: '痺賊竜の頭巾殻Ⅰ', required: 1 }, { name: '痺賊竜の尻尾Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }, { name: '痺賊竜の頭巾殻Ⅰ', required: 1 }, { name: '痺賊竜の尻尾Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }, { name: '痺賊竜の頭巾殻Ⅰ', required: 1 }, { name: '痺賊竜の尻尾Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }, { name: '痺賊竜の頭巾殻Ⅱ', required: 2 }, { name: '痺賊竜の尻尾Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }, { name: '痺賊竜の頭巾殻Ⅱ', required: 2 }, { name: '痺賊竜の尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅲ', required: 3 }, { name: '痺賊竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅲ', required: 3 }, { name: '痺賊竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅳ', required: 3 }, { name: '痺賊竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅳ', required: 3 }, { name: '痺賊竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅴ', required: 4 }, { name: '痺賊竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅴ', required: 4 }, { name: '痺賊竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅵ', required: 4 }, { name: '痺賊竜の尻尾Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅵ', required: 4 }, { name: '痺賊竜の尻尾Ⅵ', required: 4 }] },
  ] },
  // --- ボーン装備 ---
  { id: 'catalog-bone-helm', name: 'ボーンヘルムⅠ', type: '防具・頭', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  // --- プケプケ装備（弓用） ---
  { id: 'catalog-pukei-hood', name: 'プケプケヘルムⅠ', type: '防具・頭', skill: '弾道強化 Lv1', source: 'プケプケ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の喉袋Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の喉袋Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の喉袋Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '毒妖鳥の鱗Ⅰ', required: 1 }, { name: '毒妖鳥の喉袋Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の鱗Ⅱ', required: 2 }, { name: '毒妖鳥の喉袋Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '毒妖鳥の鱗Ⅱ', required: 2 }, { name: '毒妖鳥の喉袋Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の鱗Ⅲ', required: 3 }, { name: '毒妖鳥の喉袋Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '毒妖鳥の鱗Ⅲ', required: 3 }, { name: '毒妖鳥の喉袋Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の鱗Ⅳ', required: 3 }, { name: '毒妖鳥の喉袋Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '毒妖鳥の鱗Ⅳ', required: 3 }, { name: '毒妖鳥の喉袋Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の鱗Ⅴ', required: 4 }, { name: '毒妖鳥の喉袋Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '毒妖鳥の鱗Ⅴ', required: 4 }, { name: '毒妖鳥の喉袋Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の鱗Ⅵ', required: 4 }, { name: '毒妖鳥の喉袋Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '毒妖鳥の鱗Ⅵ', required: 4 }, { name: '毒妖鳥の喉袋Ⅵ', required: 4 }] },
  ] },
  // --- ハイメタル装備（出典: mhoutlandersbuild.com の防具一覧。初回作成レシピ） ---
  { id: 'catalog-highmetal-helm', name: 'ハイメタルヘルムⅠ', type: '防具・頭', skill: '咆哮耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-highmetal-mail', name: 'ハイメタルメイルⅠ', type: '防具・胴', skill: '氷属性攻撃強化 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-highmetal-bracer', name: 'ハイメタアームⅠ', type: '防具・腕', skill: '氷耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-highmetal-coil', name: 'ハイメタルコイルⅠ', type: '防具・腰', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: '鋭い爪', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
  ] },
  { id: 'catalog-highmetal-greaves', name: 'ハイメタルグリーヴⅠ', type: '防具・脚', skill: '咆哮耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: '鋭い爪', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: '鋭い爪', required: 4 }] },
  ] },
  // --- アロイ装備 ---
  { id: 'catalog-alloy-helm', name: 'アロイヘルムⅠ', type: '防具・頭', skill: '水耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大地の結晶', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大地の結晶', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ] },
  { id: 'catalog-alloy-mail', name: 'アロイメイルⅠ', type: '防具・胴', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }, { name: '大地の結晶', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }, { name: '大地の結晶', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ] },
  { id: 'catalog-alloy-vambrace', name: 'アロイアームⅠ', type: '防具・腕', skill: '風圧耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大地の結晶', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大地の結晶', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ] },
  { id: 'catalog-alloy-coil', name: 'アロイコイルⅠ', type: '防具・腰', skill: '風圧耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-alloy-greaves', name: 'アロイグリーヴⅠ', type: '防具・脚', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  // --- ボーン装備（ボーンヘルムⅠは図鑑済みのため残り4部位） ---
  { id: 'catalog-bone-mail', name: 'ボーンメイルⅠ', type: '防具・胴', skill: '龍属性攻撃強化 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  { id: 'catalog-bone-vambrace', name: 'ボーンアームⅠ', type: '防具・腕', skill: '破壊王 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  { id: 'catalog-bone-coil', name: 'ボーンコイルⅠ', type: '防具・腰', skill: '—', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  { id: 'catalog-bone-greaves', name: 'ボーングリーヴⅠ', type: '防具・脚', skill: '気絶耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  // --- ハンター装備（出典: gamewith.ai のハンター防具ページ） ---
  { id: 'catalog-hunter-headgear', name: 'ハンターヘッドギアⅠ', type: '防具・頭', skill: '洞察 Lv1', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
  ] },
  { id: 'catalog-hunter-mail', name: 'ハンターメイルⅠ', type: '防具・胴', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮', required: 2 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮', required: 2 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  { id: 'catalog-hunter-vambrace', name: 'ハンターヴァンブレイスⅠ', type: '防具・腕', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
  ] },
  { id: 'catalog-hunter-coil', name: 'ハンターコイルⅠ', type: '防具・腰', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
  ] },
  { id: 'catalog-hunter-greaves', name: 'ハンターグリーヴⅠ', type: '防具・脚', skill: '洞察 Lv1', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
  ] },
  // --- 冒険者装備 ---
  { id: 'catalog-adventurer-helm', name: '冒険者ヘルムⅠ', type: '防具・頭', skill: '洞察 Lv1 / 地質専門家 Lv1（R5〜） / 体力回復 Lv1（R7〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
  ] },
  { id: 'catalog-adventurer-mail', name: '冒険者メイルⅠ', type: '防具・胴', skill: '環境の活用 Lv1 / 弩弾強化 Lv2 / 弱点攻撃 Lv1', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮', required: 2 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮', required: 2 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮', required: 3 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮', required: 4 }, { name: '竜骨【小】', required: 4 }] },
  ] },
  { id: 'catalog-adventurer-arm', name: '冒険者アームⅠ', type: '防具・腕', skill: '標本の達人 Lv1 / 体力回復 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '賊竜の皮', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '賊竜の皮', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '賊竜の皮', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '賊竜の皮', required: 4 }] },
  ] },
  { id: 'catalog-adventurer-coil', name: '冒険者コイルⅠ', type: '防具・腰', skill: '弩弾強化 Lv2 / 地質専門家 Lv1 / 弱点攻撃 Lv1', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
  ] },
  { id: 'catalog-adventurer-greaves', name: '冒険者グリーヴⅠ', type: '防具・脚', skill: '洞察 Lv1 / 壁登りの達人 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '鋭い爪', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗', required: 2 }, { name: '竜骨【小】', required: 2 }, { name: '鋭い爪', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗', required: 3 }, { name: '竜骨【小】', required: 3 }, { name: '鋭い爪', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '鋭い爪', required: 4 }] },
  ] },
  // --- 冒険団装備 ---
  { id: 'catalog-guild-helm', name: '冒険団ヘルムⅠ', type: '防具・頭', skill: '冒険団の力・ヘルム Lv1（R11でLv11） / 復活 Lv1 / 早食い術 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [] },
  { id: 'catalog-guild-mail', name: '冒険団メイルⅠ', type: '防具・胴', skill: '冒険団の力・メイル Lv1（R11でLv11） / 加護 Lv1 / 早食い術 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [] },
  { id: 'catalog-guild-arm', name: '冒険団アームⅠ', type: '防具・腕', skill: '冒険団の力・アーム Lv1（R11でLv11） / 加護 Lv1 / 復活 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [] },
  { id: 'catalog-guild-coil', name: '冒険団コイルⅠ', type: '防具・腰', skill: '冒険団の力・コイル Lv1（R11でLv11） / 加護 Lv1 / のけぞり軽減 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [] },
  { id: 'catalog-guild-greaves', name: '冒険団グリーブⅠ', type: '防具・脚', skill: '冒険団の力・グリーブ Lv1（R11でLv11） / 早食い術 Lv1 / 復活 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [] },
  // --- ホーネットール装備（小型モンスター素材） ---
  { id: 'catalog-hornetaur-helm', name: 'ホーネットールヘルムⅠ', type: '防具・頭', skill: '龍耐性 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 1 }, { name: 'オオスズメバチの羽', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: 'オオスズメバチの羽', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: 'オオスズメバチの羽', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
  ] },
  { id: 'catalog-hornetaur-mail', name: 'ホーネットールメイルⅠ', type: '防具・胴', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'オオスズメバチの羽', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-hornetaur-vambrace', name: 'ホーネットールアームⅠ', type: '防具・腕', skill: '会心撃【属性】 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 1 }, { name: 'オオスズメバチの羽', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: 'オオスズメバチの羽', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: 'オオスズメバチの羽', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: 'オオスズメバチの羽', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: 'オオスズメバチの羽', required: 4 }] },
  ] },
  { id: 'catalog-hornetaur-coil', name: 'ホーネットールコイルⅠ', type: '防具・腰', skill: '龍属性攻撃強化 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
  ] },
  { id: 'catalog-hornetaur-greaves', name: 'ホーネットールグリーヴⅠ', type: '防具・脚', skill: '龍耐性 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'オオスズメバチの頭', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'オオスズメバチの頭', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'オオスズメバチの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'オオスズメバチの頭', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'オオスズメバチの頭', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'オオスズメバチの頭', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'オオスズメバチの頭', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オオスズメバチの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'オオスズメバチの頭', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'オオスズメバチの頭', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'オオスズメバチの頭', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'オオスズメバチの頭', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オオスズメバチの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'オオスズメバチの頭', required: 4 }] },
  ] },
  // --- バタフライ装備 ---
  { id: 'catalog-butterfly-vertex', name: 'バタフライバーテックスⅠ', type: '防具・頭', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-butterfly-thorax', name: 'バタフライソラックスⅠ', type: '防具・胴', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'モンスターの体液', required: 1 }, { name: 'マカライト鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-butterfly-brachia', name: 'バタフライブラキアⅠ', type: '防具・腕', skill: '睡眠耐性 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-butterfly-elytra', name: 'バタフライエリトラⅠ', type: '防具・腰', skill: '睡眠耐性 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'モンスターの体液', required: 1 }, { name: '大羽虫の甲殻', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の甲殻', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の甲殻', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
  ] },
  { id: 'catalog-butterfly-crura', name: 'バタフライクルラⅠ', type: '防具・脚', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'モンスターの体液', required: 1 }, { name: '大羽虫の羽', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
  ] },
  // --- キングビートル装備 ---
  { id: 'catalog-kingbeetle-vertex', name: 'キングビートルバーテックスⅠ', type: '防具・頭', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-kingbeetle-thorax', name: 'キングビートルソラックスⅠ', type: '防具・胴', skill: '加護 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'モンスターの体液', required: 1 }, { name: 'マカライト鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-kingbeetle-brachia', name: 'キングビートルブラキアⅠ', type: '防具・腕', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'マカライト鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-kingbeetle-elytra', name: 'キングビートルエリトラⅠ', type: '防具・腰', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'モンスターの体液', required: 1 }, { name: '大羽虫の甲殻', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の甲殻', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の甲殻', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の甲殻', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の甲殻', required: 4 }] },
  ] },
  { id: 'catalog-kingbeetle-crura', name: 'キングビートルクルラⅠ', type: '防具・脚', skill: 'リロード強化 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'モンスターの体液', required: 1 }, { name: '大羽虫の羽', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'モンスターの体液', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'モンスターの体液', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'モンスターの体液', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
  ] },
  // --- ヴェスパイド装備 ---
  { id: 'catalog-vespoid-helm', name: 'ヴェスパイドヘルムⅠ', type: '防具・頭', skill: '麻痺耐性 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '大羽虫の羽', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '大羽虫の羽', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '大羽虫の羽', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
  ] },
  { id: 'catalog-vespoid-mail', name: 'ヴェスパイドメイルⅠ', type: '防具・胴', skill: '会心撃【属性】 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の羽', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の羽', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の羽', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-vespoid-vambrace', name: 'ヴェスパイドアームⅠ', type: '防具・腕', skill: '麻痺耐性 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '大羽虫の羽', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '大羽虫の羽', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '大羽虫の羽', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '大羽虫の羽', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '大羽虫の羽', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '大羽虫の羽', required: 4 }] },
  ] },
  { id: 'catalog-vespoid-coil', name: 'ヴェスパイドコイルⅠ', type: '防具・腰', skill: '会心撃【属性】 Lv1', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
  ] },
  { id: 'catalog-vespoid-greaves', name: 'ヴェスパイドグリーヴⅠ', type: '防具・脚', skill: '—', source: '小型モンスター', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '大羽虫の甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大羽虫の甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大羽虫の甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大羽虫の甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
  ] },
  // --- トビカガチ装備（スキルは未確認のためすべて '—'） ---
  { id: 'catalog-kadachi-helm', name: 'カガチヘルムⅡ', type: '防具・頭', skill: '—', source: 'トビカガチ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの膜Ⅱ', required: 2 }, { name: 'トビカガチの電極Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの膜Ⅱ', required: 2 }, { name: 'トビカガチの電極Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの膜Ⅲ', required: 3 }, { name: 'トビカガチの電極Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの膜Ⅲ', required: 3 }, { name: 'トビカガチの電極Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの膜Ⅳ', required: 3 }, { name: 'トビカガチの電極Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの膜Ⅳ', required: 3 }, { name: 'トビカガチの電極Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'トビカガチの鱗Ⅴ', required: 4 }, { name: 'トビカガチの膜Ⅴ', required: 4 }, { name: 'トビカガチの電極Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの膜Ⅵ', required: 4 }, { name: 'トビカガチの電極Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの膜Ⅵ', required: 4 }, { name: 'トビカガチの電極Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kadachi-mail', name: 'カガチメイルⅡ', type: '防具・胴', skill: '—', source: 'トビカガチ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの毛皮Ⅱ', required: 2 }, { name: 'トビカガチの膜Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの毛皮Ⅱ', required: 2 }, { name: 'トビカガチの膜Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの毛皮Ⅲ', required: 3 }, { name: 'トビカガチの膜Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの毛皮Ⅲ', required: 3 }, { name: 'トビカガチの膜Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの毛皮Ⅳ', required: 3 }, { name: 'トビカガチの膜Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの毛皮Ⅳ', required: 3 }, { name: 'トビカガチの膜Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'トビカガチの毛皮Ⅴ', required: 4 }, { name: 'トビカガチの膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの毛皮Ⅵ', required: 4 }, { name: 'トビカガチの膜Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの毛皮Ⅵ', required: 4 }, { name: 'トビカガチの膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kadachi-vambrace', name: 'カガチアームⅡ', type: '防具・腕', skill: '—', source: 'トビカガチ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの膜Ⅱ', required: 2 }, { name: 'トビカガチの爪Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの膜Ⅱ', required: 2 }, { name: 'トビカガチの爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの膜Ⅲ', required: 3 }, { name: 'トビカガチの爪Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの膜Ⅲ', required: 3 }, { name: 'トビカガチの爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの膜Ⅳ', required: 3 }, { name: 'トビカガチの爪Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの膜Ⅳ', required: 3 }, { name: 'トビカガチの爪Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'トビカガチの鱗Ⅴ', required: 4 }, { name: 'トビカガチの膜Ⅴ', required: 4 }, { name: 'トビカガチの爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの膜Ⅵ', required: 4 }, { name: 'トビカガチの爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの膜Ⅵ', required: 4 }, { name: 'トビカガチの爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kadachi-coil', name: 'カガチコイルⅡ', type: '防具・腰', skill: '—', source: 'トビカガチ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの毛皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの毛皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの毛皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの毛皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの毛皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'トビカガチの鱗Ⅴ', required: 4 }, { name: 'トビカガチの毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの毛皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kadachi-greaves', name: 'カガチグリーヴⅡ', type: '防具・脚', skill: '—', source: 'トビカガチ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの毛皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'トビカガチの鱗Ⅱ', required: 2 }, { name: 'トビカガチの毛皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの毛皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'トビカガチの鱗Ⅲ', required: 3 }, { name: 'トビカガチの毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの毛皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'トビカガチの鱗Ⅳ', required: 3 }, { name: 'トビカガチの毛皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'トビカガチの鱗Ⅴ', required: 4 }, { name: 'トビカガチの毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの毛皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'トビカガチの鱗Ⅵ', required: 4 }, { name: 'トビカガチの毛皮Ⅵ', required: 4 }] },
  ] },
  // --- ディアブロス装備（出典: game8.jp のディアブロス素材一覧） ---
  { id: 'catalog-diablos-helm', name: 'ディアブロヘルムⅢ', type: '防具・頭', skill: '防御力UP Lv1', source: 'ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: 'ねじれた角Ⅲ', required: 3 }, { name: '角竜の骨髄Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: 'ねじれた角Ⅲ', required: 3 }, { name: '角竜の骨髄Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅳ', required: 3 }, { name: 'ねじれた角Ⅳ', required: 3 }, { name: '角竜の骨髄Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅳ', required: 4 }, { name: 'ねじれた角Ⅳ', required: 4 }, { name: '角竜の骨髄Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: 'ねじれた角Ⅴ', required: 4 }, { name: '角竜の骨髄Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: 'ねじれた角Ⅴ', required: 4 }, { name: '角竜の骨髄Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅵ', required: 4 }, { name: 'ねじれた角Ⅵ', required: 4 }, { name: '角竜の骨髄Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-diablos-mail', name: 'ディアブロメイルⅢ', type: '防具・胴', skill: '龍属性攻撃強化 Lv2 / 防御力UP Lv1', source: 'ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の背甲Ⅲ', required: 3 }, { name: '角竜の甲殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: '角竜の背甲Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅳ', required: 3 }, { name: '角竜の背甲Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅳ', required: 4 }, { name: '角竜の背甲Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: '角竜の背甲Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: '角竜の背甲Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅵ', required: 4 }, { name: '角竜の背甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-diablos-arm', name: 'ディアブロアームⅢ', type: '防具・腕', skill: '—', source: 'ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の牙Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の牙Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の牙Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-diablos-coil', name: 'ディアブロコイルⅢ', type: '防具・腰', skill: '—', source: 'ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の牙Ⅲ', required: 3 }, { name: '角竜の尾甲Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の牙Ⅲ', required: 3 }, { name: '角竜の尾甲Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の牙Ⅳ', required: 3 }, { name: '角竜の尾甲Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の牙Ⅳ', required: 4 }, { name: '角竜の尾甲Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }, { name: '角竜の尾甲Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }, { name: '角竜の尾甲Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }, { name: '角竜の尾甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-diablos-greaves', name: 'ディアブログリーヴⅢ', type: '防具・脚', skill: '防御力UP Lv1', source: 'ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: '角竜の牙Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: '角竜の牙Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅳ', required: 3 }, { name: '角竜の牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅳ', required: 4 }, { name: '角竜の牙Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ] },
  // --- パオウルムー装備（出典: mhoutlandersbuild.com の防具一覧。初回作成レシピ） ---
  { id: 'catalog-lumu-hat', name: 'ウルムーヘルムⅢ', type: '防具・頭', skill: '風圧耐性 Lv1', source: 'パオウルムー（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '浮空竜の毛皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-lumu-mail', name: 'ウルムーメイルⅢ', type: '防具・胴', skill: '加護 Lv1', source: 'パオウルムー（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '浮空竜の鱗Ⅲ', required: 3 }, { name: '浮空竜の毛皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の鱗Ⅲ', required: 3 }, { name: '浮空竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の鱗Ⅳ', required: 3 }, { name: '浮空竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の鱗Ⅳ', required: 4 }, { name: '浮空竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の鱗Ⅴ', required: 4 }, { name: '浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の鱗Ⅴ', required: 4 }, { name: '浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の鱗Ⅵ', required: 4 }, { name: '浮空竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-lumu-vambrace', name: 'ウルムーアームⅢ', type: '防具・腕', skill: '風圧耐性 Lv1', source: 'パオウルムー（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '浮空竜の鱗Ⅲ', required: 3 }, { name: '浮空竜の翼膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の鱗Ⅲ', required: 3 }, { name: '浮空竜の翼膜Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の鱗Ⅳ', required: 3 }, { name: '浮空竜の翼膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の鱗Ⅳ', required: 4 }, { name: '浮空竜の翼膜Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の鱗Ⅴ', required: 4 }, { name: '浮空竜の翼膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の鱗Ⅴ', required: 4 }, { name: '浮空竜の翼膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の鱗Ⅵ', required: 4 }, { name: '浮空竜の翼膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-lumu-coil', name: 'ウルムーコイルⅢ', type: '防具・腰', skill: '加護 Lv1', source: 'パオウルムー（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '浮空竜の毛皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-lumu-greaves', name: 'ウルムーグリーヴⅢ', type: '防具・脚', skill: '防御反撃 Lv1（R10〜Lv2） / 無垢 Lv1 / 風圧耐性 Lv1', source: 'パオウルムー（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '浮空竜の鱗Ⅲ', required: 3 }, { name: 'ゴム質の甲殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の鱗Ⅲ', required: 3 }, { name: 'ゴム質の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '浮空竜の鱗Ⅳ', required: 3 }, { name: 'ゴム質の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の鱗Ⅳ', required: 4 }, { name: 'ゴム質の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '浮空竜の鱗Ⅴ', required: 4 }, { name: 'ゴム質の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の鱗Ⅴ', required: 4 }, { name: 'ゴム質の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '浮空竜の鱗Ⅵ', required: 4 }, { name: 'ゴム質の甲殻Ⅵ', required: 4 }] },
  ] },
  // --- リオレウス装備（出典: game8.jp のレウス防具ページ） ---
  { id: 'catalog-rathalos-helm', name: 'レウスヘルムⅡ', type: '防具・頭', skill: '火属性ダメージUP Lv1 / 破壊王 Lv1', source: 'リオレウス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathalos-mail', name: 'レウスメイルⅡ', type: '防具・胴', skill: '火属性ダメージUP Lv2', source: 'リオレウス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '火竜の鱗Ⅱ', required: 2 }, { name: '火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の鱗Ⅱ', required: 3 }, { name: '火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の甲殻Ⅲ', required: 3 }, { name: '火竜の鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅲ', required: 3 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅳ', required: 3 }, { name: '火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅳ', required: 4 }, { name: '火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅵ', required: 4 }, { name: '火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathalos-arm', name: 'レウスアームⅡ', type: '防具・腕', skill: '威嚇 Lv1 / 火耐性 Lv1', source: 'リオレウス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '火竜の鱗Ⅱ', required: 2 }, { name: '火竜の翼膜Ⅱ', required: 2 }, { name: '火竜の逆鱗Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の鱗Ⅱ', required: 3 }, { name: '火竜の翼膜Ⅱ', required: 3 }, { name: '火竜の逆鱗Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の翼膜Ⅲ', required: 3 }, { name: '火竜の逆鱗Ⅲ', required: 3 }, { name: '火竜の鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅲ', required: 3 }, { name: '火竜の翼膜Ⅲ', required: 3 }, { name: '火竜の逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅳ', required: 3 }, { name: '火竜の翼膜Ⅳ', required: 3 }, { name: '火竜の逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅳ', required: 4 }, { name: '火竜の翼膜Ⅳ', required: 4 }, { name: '火竜の逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の翼膜Ⅴ', required: 4 }, { name: '火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の翼膜Ⅴ', required: 4 }, { name: '火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅵ', required: 4 }, { name: '火竜の翼膜Ⅵ', required: 4 }, { name: '火竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathalos-coil', name: 'レウスコイルⅡ', type: '防具・腰', skill: '破砕 Lv1 / 弱点攻撃 Lv1', source: 'リオレウス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '火竜の鱗Ⅱ', required: 2 }, { name: '火竜の翼膜Ⅱ', required: 2 }, { name: '火竜の尻尾Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の鱗Ⅱ', required: 3 }, { name: '火竜の翼膜Ⅱ', required: 3 }, { name: '火竜の尻尾Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の翼膜Ⅲ', required: 3 }, { name: '火竜の尻尾Ⅲ', required: 3 }, { name: '火竜の鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅲ', required: 3 }, { name: '火竜の翼膜Ⅲ', required: 3 }, { name: '火竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅳ', required: 3 }, { name: '火竜の翼膜Ⅳ', required: 3 }, { name: '火竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅳ', required: 4 }, { name: '火竜の翼膜Ⅳ', required: 4 }, { name: '火竜の尻尾Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の翼膜Ⅴ', required: 4 }, { name: '火竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の翼膜Ⅴ', required: 4 }, { name: '火竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅵ', required: 4 }, { name: '火竜の翼膜Ⅵ', required: 4 }, { name: '火竜の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathalos-greaves', name: 'レウスグリーヴⅡ', type: '防具・脚', skill: '火耐性 Lv1 / 破砕 Lv1', source: 'リオレウス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  // --- リオレイア装備（出典: game8.jp のレイア防具ページ） ---
  { id: 'catalog-rathian-helm', name: 'レイアヘルムⅡ', type: '防具・頭', skill: '練気をまといし刃 Lv1 / 狩人の第六感 Lv1', source: 'リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '雌火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathian-mail', name: 'レイアメイルⅡ', type: '防具・胴', skill: '毒耐性 Lv1', source: 'リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '雌火竜の鱗Ⅱ', required: 2 }, { name: '雌火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の鱗Ⅱ', required: 3 }, { name: '雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の甲殻Ⅲ', required: 3 }, { name: '雌火竜の鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の鱗Ⅲ', required: 3 }, { name: '雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の鱗Ⅳ', required: 3 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の鱗Ⅳ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の鱗Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の鱗Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の鱗Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathian-arm', name: 'レイアアームⅡ', type: '防具・腕', skill: '植物専門家 Lv1', source: 'リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '雌火竜の鱗Ⅱ', required: 2 }, { name: '雌火竜の翼膜Ⅱ', required: 2 }, { name: '雌火竜の逆鱗Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の鱗Ⅱ', required: 3 }, { name: '雌火竜の翼膜Ⅱ', required: 3 }, { name: '雌火竜の逆鱗Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の翼膜Ⅲ', required: 3 }, { name: '雌火竜の逆鱗Ⅲ', required: 3 }, { name: '雌火竜の鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の鱗Ⅲ', required: 3 }, { name: '雌火竜の翼膜Ⅲ', required: 3 }, { name: '雌火竜の逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の鱗Ⅳ', required: 3 }, { name: '雌火竜の翼膜Ⅳ', required: 3 }, { name: '雌火竜の逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の鱗Ⅳ', required: 4 }, { name: '雌火竜の翼膜Ⅳ', required: 4 }, { name: '雌火竜の逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の鱗Ⅴ', required: 4 }, { name: '雌火竜の翼膜Ⅴ', required: 4 }, { name: '雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の鱗Ⅴ', required: 4 }, { name: '雌火竜の翼膜Ⅴ', required: 4 }, { name: '雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の鱗Ⅵ', required: 4 }, { name: '雌火竜の翼膜Ⅵ', required: 4 }, { name: '雌火竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathian-coil', name: 'レイアコイルⅡ', type: '防具・腰', skill: '咆哮耐性 Lv1', source: 'リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '雌火竜の鱗Ⅱ', required: 2 }, { name: '雌火竜の翼膜Ⅱ', required: 2 }, { name: '雌火竜の棘Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の鱗Ⅱ', required: 3 }, { name: '雌火竜の翼膜Ⅱ', required: 3 }, { name: '雌火竜の棘Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の翼膜Ⅲ', required: 3 }, { name: '雌火竜の棘Ⅲ', required: 3 }, { name: '雌火竜の鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の鱗Ⅲ', required: 3 }, { name: '雌火竜の翼膜Ⅲ', required: 3 }, { name: '雌火竜の棘Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の鱗Ⅳ', required: 3 }, { name: '雌火竜の翼膜Ⅳ', required: 3 }, { name: '雌火竜の棘Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の鱗Ⅳ', required: 4 }, { name: '雌火竜の翼膜Ⅳ', required: 4 }, { name: '雌火竜の棘Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の鱗Ⅴ', required: 4 }, { name: '雌火竜の翼膜Ⅴ', required: 4 }, { name: '雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の鱗Ⅴ', required: 4 }, { name: '雌火竜の翼膜Ⅴ', required: 4 }, { name: '雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の鱗Ⅵ', required: 4 }, { name: '雌火竜の翼膜Ⅵ', required: 4 }, { name: '雌火竜の棘Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathian-greaves', name: 'レイアグリーヴⅡ', type: '防具・脚', skill: '体力強化 Lv1 / 咆哮耐性 Lv1', source: 'リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '雌火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  // --- レイギエナ装備 ---
  { id: 'catalog-legiana-helm', name: 'ギエナヘルムⅢ', type: '防具・頭', skill: '氷耐性 Lv2 / 加護 Lv1', source: 'レイギエナ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅳ', required: 3 }, { name: 'レイギエナの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅳ', required: 4 }, { name: 'レイギエナの皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅵ', required: 4 }, { name: 'レイギエナの皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-legiana-mail', name: 'ギエナメイルⅢ', type: '防具・胴', skill: '弱点攻撃 Lv1', source: 'レイギエナ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'レイギエナの皮Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの皮Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの皮Ⅳ', required: 3 }, { name: 'レイギエナの爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅳ', required: 4 }, { name: 'レイギエナの爪Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの皮Ⅵ', required: 4 }, { name: 'レイギエナの爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-legiana-coil', name: 'ギエナコイルⅢ', type: '防具・腰', skill: '加護 Lv2 / 氷属性攻撃強化 Lv1', source: 'レイギエナ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅳ', required: 3 }, { name: 'レイギエナの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅳ', required: 4 }, { name: 'レイギエナの皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅵ', required: 4 }, { name: 'レイギエナの皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-legiana-greaves', name: 'ギエナグリーヴⅢ', type: '防具・脚', skill: '—', source: 'レイギエナ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'レイギエナの尾膜Ⅲ', required: 3 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }, { name: 'レイギエナの尾膜Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅳ', required: 3 }, { name: 'レイギエナの爪Ⅳ', required: 3 }, { name: 'レイギエナの尾膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅳ', required: 4 }, { name: 'レイギエナの爪Ⅳ', required: 4 }, { name: 'レイギエナの尾膜Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }, { name: 'レイギエナの尾膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }, { name: 'レイギエナの尾膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅵ', required: 4 }, { name: 'レイギエナの爪Ⅵ', required: 4 }, { name: 'レイギエナの尾膜Ⅵ', required: 4 }] },
  ] },
  // --- オドガロン装備（出典: game8.co のオドガロン防具ページ） ---
  { id: 'catalog-odogaron-helm', name: 'ガロンヘルムⅢ', type: '防具・頭', skill: '狩人の第六感 Lv1 / 復活 Lv1', source: 'オドガロン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの牙Ⅲ', required: 3 }, { name: 'オドガロンの逆鱗Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの牙Ⅲ', required: 3 }, { name: 'オドガロンの逆鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの牙Ⅲ', required: 3 }, { name: 'オドガロンの逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの鱗Ⅳ', required: 3 }, { name: 'オドガロンの牙Ⅳ', required: 3 }, { name: 'オドガロンの逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの鱗Ⅳ', required: 4 }, { name: 'オドガロンの牙Ⅳ', required: 4 }, { name: 'オドガロンの逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの鱗Ⅴ', required: 4 }, { name: 'オドガロンの牙Ⅴ', required: 4 }, { name: 'オドガロンの逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの鱗Ⅴ', required: 4 }, { name: 'オドガロンの牙Ⅴ', required: 4 }, { name: 'オドガロンの逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの鱗Ⅵ', required: 4 }, { name: 'オドガロンの牙Ⅵ', required: 4 }, { name: 'オドガロンの逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-odogaron-mail', name: 'ガロンメイルⅢ', type: '防具・胴', skill: '復活 Lv1', source: 'オドガロン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの腱Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの腱Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの腱Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの鱗Ⅳ', required: 3 }, { name: 'オドガロンの腱Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの鱗Ⅳ', required: 4 }, { name: 'オドガロンの腱Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの鱗Ⅴ', required: 4 }, { name: 'オドガロンの腱Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの鱗Ⅴ', required: 4 }, { name: 'オドガロンの腱Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの鱗Ⅵ', required: 4 }, { name: 'オドガロンの腱Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-odogaron-arm', name: 'ガロンアームⅢ', type: '防具・腕', skill: '裂傷耐性 Lv2', source: 'オドガロン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの鱗Ⅲ', required: 3 }, { name: 'オドガロンの爪Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの鱗Ⅳ', required: 3 }, { name: 'オドガロンの爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの鱗Ⅳ', required: 4 }, { name: 'オドガロンの爪Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの鱗Ⅴ', required: 4 }, { name: 'オドガロンの爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの鱗Ⅴ', required: 4 }, { name: 'オドガロンの爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの鱗Ⅵ', required: 4 }, { name: 'オドガロンの爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-odogaron-coil', name: 'ガロンコイルⅢ', type: '防具・腰', skill: '—', source: 'オドガロン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの腱Ⅲ', required: 3 }, { name: 'オドガロンの尻尾Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの腱Ⅲ', required: 3 }, { name: 'オドガロンの尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの腱Ⅲ', required: 3 }, { name: 'オドガロンの尻尾Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの腱Ⅳ', required: 3 }, { name: 'オドガロンの尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの腱Ⅳ', required: 4 }, { name: 'オドガロンの尻尾Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの腱Ⅴ', required: 4 }, { name: 'オドガロンの尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの腱Ⅴ', required: 4 }, { name: 'オドガロンの尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの腱Ⅵ', required: 4 }, { name: 'オドガロンの尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-odogaron-greaves', name: 'ガロングリーヴⅢ', type: '防具・脚', skill: '弱点攻撃 Lv1 / 復活 Lv1', source: 'オドガロン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの腱Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'オドガロンの腱Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの腱Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'オドガロンの腱Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの腱Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'オドガロンの腱Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの腱Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'オドガロンの腱Ⅵ', required: 4 }] },
  ] },
  // --- ラドバルキン装備 ---
  { id: 'catalog-radobaan-helm', name: 'バルキンヘルムⅢ', type: '防具・頭', skill: '裂傷耐性 Lv1', source: 'ラドバルキン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅳ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅳ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅵ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-radobaan-mail', name: 'バルキンメイルⅢ', type: '防具・胴', skill: '裂傷耐性 Lv1 / 威嚇 Lv1', source: 'ラドバルキン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの甲殻Ⅳ', required: 3 }, { name: 'ラドバルキンの油殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅳ', required: 4 }, { name: 'ラドバルキンの油殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅴ', required: 4 }, { name: 'ラドバルキンの油殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅴ', required: 4 }, { name: 'ラドバルキンの油殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅵ', required: 4 }, { name: 'ラドバルキンの油殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-radobaan-arm', name: 'バルキンアームⅢ', type: '防具・腕', skill: '—', source: 'ラドバルキン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅳ', required: 3 }, { name: 'ラドバルキンの甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅳ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅵ', required: 4 }, { name: 'ラドバルキンの甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-radobaan-coil', name: 'バルキンコイルⅢ', type: '防具・腰', skill: '睡眠耐性 Lv1', source: 'ラドバルキン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの骨髄Ⅲ', required: 3 }, { name: '竜骨塊Ⅲ', required: 3 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }, { name: '竜骨塊Ⅲ', required: 3 }, { name: 'ラドバルキンの骨髄Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }, { name: '竜骨塊Ⅲ', required: 3 }, { name: 'ラドバルキンの骨髄Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅳ', required: 3 }, { name: 'ラドバルキンの油殻Ⅳ', required: 3 }, { name: '竜骨塊Ⅳ', required: 3 }, { name: 'ラドバルキンの骨髄Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅳ', required: 4 }, { name: 'ラドバルキンの油殻Ⅳ', required: 4 }, { name: '竜骨塊Ⅳ', required: 4 }, { name: 'ラドバルキンの骨髄Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの油殻Ⅴ', required: 4 }, { name: '竜骨塊Ⅴ', required: 4 }, { name: 'ラドバルキンの骨髄Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの油殻Ⅴ', required: 4 }, { name: '竜骨塊Ⅴ', required: 4 }, { name: 'ラドバルキンの骨髄Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅵ', required: 4 }, { name: 'ラドバルキンの油殻Ⅵ', required: 4 }, { name: '竜骨塊Ⅵ', required: 4 }, { name: 'ラドバルキンの骨髄Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-radobaan-greaves', name: 'バルキングリーヴⅢ', type: '防具・脚', skill: '裂傷耐性 Lv1', source: 'ラドバルキン（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }, { name: '竜骨塊Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }, { name: '竜骨塊Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅲ', required: 3 }, { name: 'ラドバルキンの油殻Ⅲ', required: 3 }, { name: '竜骨塊Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ラドバルキンの鱗Ⅳ', required: 3 }, { name: 'ラドバルキンの油殻Ⅳ', required: 3 }, { name: '竜骨塊Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅳ', required: 4 }, { name: 'ラドバルキンの油殻Ⅳ', required: 4 }, { name: '竜骨塊Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの油殻Ⅴ', required: 4 }, { name: '竜骨塊Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅴ', required: 4 }, { name: 'ラドバルキンの油殻Ⅴ', required: 4 }, { name: '竜骨塊Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ラドバルキンの鱗Ⅵ', required: 4 }, { name: 'ラドバルキンの油殻Ⅵ', required: 4 }, { name: '竜骨塊Ⅵ', required: 4 }] },
  ] },
  // --- ツィツィヤック装備（出典: game8.jp のツィツィ防具ページ） ---
  { id: 'catalog-tzitzi-helm', name: 'ツィツィヘルムⅢ', type: '防具・頭', skill: '一撃貫通 Lv1 / 徹底追撃 Lv1 / 加護 Lv1', source: 'ツィツィヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅲ', required: 3 }, { name: 'ツィツィヤックの爪Ⅲ', required: 3 }, { name: '眩鳥の発光膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }, { name: '眩鳥の発光膜Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }, { name: '眩鳥の発光膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }, { name: '眩鳥の発光膜Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }, { name: '眩鳥の発光膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }, { name: '眩鳥の発光膜Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }, { name: '眩鳥の発光膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-tzitzi-mail', name: 'ツィツィメイルⅢ', type: '防具・胴', skill: '水属性ダメージUP Lv2 / 加護 Lv1', source: 'ツィツィヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ツィツィヤックの皮Ⅲ', required: 3 }, { name: 'ツィツィヤックの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-tzitzi-arm', name: 'ツィツィアームⅢ', type: '防具・腕', skill: '一撃貫通 Lv2 / 睡眠耐性 Lv1', source: 'ツィツィヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅲ', required: 3 }, { name: 'ツィツィヤックの皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-tzitzi-coil', name: 'ツィツィコイルⅢ', type: '防具・腰', skill: '水属性ダメージUP Lv1 / 徹底追撃 Lv1 / 気絶耐性 Lv1', source: 'ツィツィヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅲ', required: 3 }, { name: 'ツィツィヤックの爪Ⅲ', required: 3 }, { name: '眩鳥の発光膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }, { name: '眩鳥の発光膜Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }, { name: '眩鳥の発光膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }, { name: '眩鳥の発光膜Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }, { name: '眩鳥の発光膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }, { name: '眩鳥の発光膜Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }, { name: '眩鳥の発光膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-tzitzi-greaves', name: 'ツィツィグリーヴⅢ', type: '防具・脚', skill: '気絶耐性 Lv1 / 加護 Lv1', source: 'ツィツィヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅲ', required: 3 }, { name: 'ツィツィヤックの皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの鱗Ⅳ', required: 3 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの鱗Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }] },
  ] },
  // --- 桜火竜リオレイア装備（出典: game8.jp のリオハート防具ページ。防具名は仮訳） ---
  { id: 'catalog-rathheart-helm', name: 'リオハートヘルムⅣ', type: '防具・頭', skill: '火属性ダメージUP Lv2 / 狩人の第六感 Lv1 / 体力強化 Lv1', source: '桜火竜リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の堅殻Ⅳ', required: 3 }, { name: '雌火竜の逆鱗Ⅳ', required: 3 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }, { name: '桜火竜の堅殻Ⅳ', required: 3 }, { name: '雌火竜の逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅳ', required: 4 }, { name: '桜火竜の堅殻Ⅳ', required: 4 }, { name: '雌火竜の逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '桜火竜の堅殻Ⅴ', required: 4 }, { name: '雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '桜火竜の堅殻Ⅴ', required: 4 }, { name: '雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅵ', required: 4 }, { name: '桜火竜の堅殻Ⅵ', required: 4 }, { name: '雌火竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathheart-mail', name: 'リオハートメイルⅣ', type: '防具・胴', skill: '毒耐性 Lv2 / 復活 Lv1', source: '桜火竜リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅳ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathheart-arm', name: 'リオハートアームⅣ', type: '防具・腕', skill: 'リロード強化 Lv2 / 復活 Lv1 / 狩人の第六感 Lv1', source: '桜火竜リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }, { name: '雌火竜の翼膜Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }, { name: '雌火竜の翼膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅳ', required: 4 }, { name: '雌火竜の翼膜Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '雌火竜の翼膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '雌火竜の翼膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅵ', required: 4 }, { name: '雌火竜の翼膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathheart-coil', name: 'リオハートコイルⅣ', type: '防具・腰', skill: 'リロード強化 Lv2 / 体力強化 Lv1 / 洞察 Lv1', source: '桜火竜リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }, { name: '雌火竜の棘Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }, { name: '雌火竜の棘Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }, { name: '雌火竜の棘Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }, { name: '雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }, { name: '雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }, { name: '雌火竜の棘Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rathheart-greaves', name: 'リオハートグリーヴⅣ', type: '防具・脚', skill: '本気 Lv1 / 練気をまといし刃 Lv2 / 復活 Lv1', source: '桜火竜リオレイア（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  // --- ルガ・エアルダ装備（素材名は gamewith.jp の正式名。防具名はアプリの表記） ---
  { id: 'catalog-ruger-helm', name: 'エアルダの誓約Ⅳ', type: '防具・頭', skill: '—', source: 'ルガ・エアルダ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '光稜龍の冠角', required: 3 }, { name: '光稜龍の冠棘', required: 3 }, { name: '光稜龍の稜石鱗', required: 3 }, { name: '天光蘊融石', required: 3 }], upgrades: [] },
  { id: 'catalog-ruger-mail', name: 'エアルダの守護Ⅳ', type: '防具・胴', skill: '—', source: 'ルガ・エアルダ（巣穴の狩猟）', materials: [{ name: '光稜龍の剛晶玉', required: 3 }, { name: '狩魂玉Ⅳ', required: 2 }, { name: '天光のたてがみ', required: 3 }, { name: '光稜龍の輝翼爪', required: 3 }, { name: '光稜龍の重光殻', required: 3 }, { name: '天光蘊融石', required: 3 }], upgrades: [] },
  { id: 'catalog-ruger-arm', name: 'エアルダの裁きⅣ', type: '防具・腕', skill: '—', source: 'ルガ・エアルダ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '光稜龍の輝剛爪', required: 3 }, { name: '光稜龍の重光殻', required: 3 }, { name: '光稜龍の稜石鱗', required: 3 }, { name: '天光蘊融石', required: 3 }], upgrades: [] },
  { id: 'catalog-ruger-coil', name: 'エアルダの誠実Ⅳ', type: '防具・腰', skill: '—', source: 'ルガ・エアルダ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '光稜龍の輝翼爪', required: 3 }, { name: '光稜龍の重光殻', required: 3 }, { name: '光稜龍の稜石鱗', required: 3 }, { name: '天光蘊融石', required: 3 }], upgrades: [] },
  { id: 'catalog-ruger-greaves', name: 'エアルダの信念Ⅳ', type: '防具・脚', skill: '変形強化 Lv2 / 逆境 Lv1 / 徹底追撃 Lv1', source: 'ルガ・エアルダ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '光稜龍の鋭尾棘', required: 3 }, { name: '光稜龍の輝剛爪', required: 3 }, { name: '光稜龍の重光殻', required: 3 }, { name: '光稜龍の稜石鱗', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '140', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '光稜龍の鋭尾棘', required: 2 }, { name: '光稜龍の輝剛爪', required: 2 }, { name: '光稜龍の重光殻', required: 2 }, { name: '光稜龍の稜石鱗', required: 2 }] },
    { label: 'R11（強化）', defense: '154', materials: [{ name: '狩魂玉Ⅳ', required: 4 }, { name: '光稜龍の鋭尾棘', required: 2 }, { name: '光稜龍の輝剛爪', required: 2 }, { name: '光稜龍の重光殻', required: 2 }, { name: '光稜龍の稜石鱗', required: 2 }] },
    { label: 'R12（強化）', defense: '168', materials: [{ name: '狩魂玉Ⅳ', required: 4 }, { name: '光稜龍の鋭尾棘', required: 2 }, { name: '光稜龍の輝剛爪', required: 2 }, { name: '光稜龍の重光殻', required: 2 }, { name: '光稜龍の稜石鱗', required: 2 }] },
    { label: 'R13（強化）', defense: '182', materials: [{ name: '狩魂玉Ⅳ', required: 4 }, { name: '光稜龍の鋭尾棘', required: 2 }, { name: '光稜龍の輝剛爪', required: 2 }, { name: '光稜龍の重光殻', required: 2 }, { name: '光稜龍の稜石鱗', required: 2 }] },
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅳ', required: 4 }, { name: '光稜龍の鋭尾棘', required: 2 }, { name: '光稜龍の輝剛爪', required: 2 }, { name: '光稜龍の重光殻', required: 2 }, { name: '光稜龍の稜石鱗', required: 2 }] },
  ] },
  // --- チェーン装備の不足部位 ---
  { id: 'catalog-chainmail-headgear', name: 'チェーンヘッドⅠ', type: '防具・頭', skill: '氷属性攻撃強化 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-chainmail-vest', name: 'チェーンベストⅠ', type: '防具・胴', skill: '水耐性 Lv1', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  // --- インゴット装備の不足部位 ---
  { id: 'catalog-ingot-helm', name: 'インゴットヘルムⅡ', type: '防具・頭', skill: '威嚇 Lv2', source: '鉱骸群生地・物資管理所', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ] },
  { id: 'catalog-ingot-vambrace', name: 'インゴットアームⅡ', type: '防具・腕', skill: '—', source: '鉱骸群生地・物資管理所', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '大地の結晶', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ] },
  { id: 'catalog-ingot-coil', name: 'インゴットコイルⅡ', type: '防具・腰', skill: '風圧耐性 Lv1', source: '鉱骸群生地・物資管理所', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  { id: 'catalog-ingot-greaves', name: 'インゴットグリーヴⅡ', type: '防具・脚', skill: '防護 Lv1 / 雷属性ダメージUP Lv1（R9〜Lv2） / 怖いもの無し Lv1（R7〜）', source: '鉱骸群生地・物資管理所', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }] },
  ] },
  // --- ドスジャグラス装備の不足部位 ---
  { id: 'catalog-jagras-helm', name: 'ジャグラスヘルムⅠ', type: '防具・頭', skill: '気絶耐性 Lv1', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜のたてがみⅠ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜のたてがみⅠ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜のたてがみⅠ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜のたてがみⅠ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗Ⅱ', required: 2 }, { name: '賊竜のたてがみⅡ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗Ⅱ', required: 2 }, { name: '賊竜のたてがみⅡ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗Ⅲ', required: 3 }, { name: '賊竜のたてがみⅢ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗Ⅲ', required: 3 }, { name: '賊竜のたてがみⅢ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗Ⅳ', required: 3 }, { name: '賊竜のたてがみⅣ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗Ⅳ', required: 3 }, { name: '賊竜のたてがみⅣ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗Ⅴ', required: 4 }, { name: '賊竜のたてがみⅤ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗Ⅴ', required: 4 }, { name: '賊竜のたてがみⅤ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗Ⅵ', required: 4 }, { name: '賊竜のたてがみⅥ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗Ⅵ', required: 4 }, { name: '賊竜のたてがみⅥ', required: 4 }] },
  ] },
  { id: 'catalog-jagras-mail', name: 'ジャグラスメイルⅠ', type: '防具・胴', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の鱗Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗Ⅱ', required: 2 }, { name: '賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の鱗Ⅱ', required: 2 }, { name: '賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗Ⅲ', required: 3 }, { name: '賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の鱗Ⅲ', required: 3 }, { name: '賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗Ⅳ', required: 3 }, { name: '賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の鱗Ⅳ', required: 3 }, { name: '賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗Ⅴ', required: 4 }, { name: '賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の鱗Ⅴ', required: 4 }, { name: '賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗Ⅵ', required: 4 }, { name: '賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の鱗Ⅵ', required: 4 }, { name: '賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-jagras-greaves', name: 'ジャグラスグリーヴⅠ', type: '防具・脚', skill: '—', source: 'ドスジャグラス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '賊竜の皮Ⅵ', required: 4 }] },
  ] },
  // --- ドスギルオス装備の不足部位 ---
  { id: 'catalog-girros-mask', name: 'ギルオスヘルムⅠ', type: '防具・頭', skill: '麻痺耐性 Lv1 / 会心撃【属性】 Lv2', source: 'ドスギルオス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }, { name: '痺賊竜の頭巾殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }, { name: '痺賊竜の頭巾殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }, { name: '痺賊竜の頭巾殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }, { name: '痺賊竜の頭巾殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }, { name: '痺賊竜の頭巾殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }, { name: '痺賊竜の頭巾殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }, { name: '痺賊竜の頭巾殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-girros-mail', name: 'ギルオスメイルⅠ', type: '防具・胴', skill: '雷属性ダメージUP Lv1 / 体力強化 Lv1 / 環境の活用 Lv1', source: 'ドスギルオス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の皮Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の皮Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の皮Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の皮Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の皮Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の皮Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-girros-vambrace', name: 'ギルオスアームⅠ', type: '防具・腕', skill: '威嚇 Lv1 / 雷属性ダメージUP Lv2 / ポテンシャル解放 Lv1', source: 'ドスギルオス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-girros-greaves', name: 'ギルオスグリーヴⅠ', type: '防具・脚', skill: '体力強化 Lv1 / 麻痺耐性 Lv1 / 会心撃【属性】 Lv1', source: 'ドスギルオス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の鱗Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の鱗Ⅱ', required: 2 }, { name: '痺賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の鱗Ⅲ', required: 3 }, { name: '痺賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の鱗Ⅳ', required: 3 }, { name: '痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の鱗Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の鱗Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }] },
  ] },
  // --- ジュラトドス装備の不足部位 ---
  { id: 'catalog-jyura-mail', name: 'ジュラメイルⅠ', type: '防具・胴', skill: '水属性攻撃強化 Lv1', source: 'ジュラトドス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-jyura-vambrace', name: 'ジュラアームⅠ', type: '防具・腕', skill: '—', source: 'ジュラトドス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-jyura-coil', name: 'ジュラコイルⅠ', type: '防具・腰', skill: '—', source: 'ジュラトドス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
  ] },
  // --- ボルボロス装備の不足部位 ---
  { id: 'catalog-barroth-vambrace', name: 'ボロスアームⅠ', type: '防具・腕', skill: '気絶耐性 Lv1', source: 'ボルボロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }, { name: 'ボルボロスの爪Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }, { name: 'ボルボロスの爪Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }, { name: 'ボルボロスの爪Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }, { name: 'ボルボロスの爪Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }, { name: 'ボルボロスの爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }, { name: 'ボルボロスの爪Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }, { name: 'ボルボロスの爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }, { name: 'ボルボロスの爪Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }, { name: 'ボルボロスの爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }, { name: 'ボルボロスの爪Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }, { name: 'ボルボロスの爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }, { name: 'ボルボロスの爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }, { name: 'ボルボロスの爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-barroth-coil', name: 'ボロスコイルⅠ', type: '防具・腰', skill: '—', source: 'ボルボロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの尻尾Ⅰ', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの尻尾Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの甲殻Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの尻尾Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }, { name: 'ボルボロスの尻尾Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの甲殻Ⅱ', required: 2 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }, { name: 'ボルボロスの尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }, { name: 'ボルボロスの尻尾Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの甲殻Ⅲ', required: 3 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }, { name: 'ボルボロスの尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }, { name: 'ボルボロスの尻尾Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの甲殻Ⅳ', required: 3 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }, { name: 'ボルボロスの尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }, { name: 'ボルボロスの尻尾Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの甲殻Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }, { name: 'ボルボロスの尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }, { name: 'ボルボロスの尻尾Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの甲殻Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }, { name: 'ボルボロスの尻尾Ⅵ', required: 4 }] },
  ] },
  // --- クルルヤック装備の不足部位 ---
  { id: 'catalog-kulu-vambrace', name: 'クルルアームⅠ', type: '防具・腕', skill: '—', source: 'クルルヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの羽Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの羽Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの羽Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの鱗Ⅰ', required: 1 }, { name: 'クルルヤックの羽Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの鱗Ⅱ', required: 2 }, { name: 'クルルヤックの羽Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの鱗Ⅱ', required: 2 }, { name: 'クルルヤックの羽Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの鱗Ⅲ', required: 3 }, { name: 'クルルヤックの羽Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの鱗Ⅲ', required: 3 }, { name: 'クルルヤックの羽Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの鱗Ⅳ', required: 3 }, { name: 'クルルヤックの羽Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの鱗Ⅳ', required: 3 }, { name: 'クルルヤックの羽Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの鱗Ⅴ', required: 4 }, { name: 'クルルヤックの羽Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの鱗Ⅴ', required: 4 }, { name: 'クルルヤックの羽Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの鱗Ⅵ', required: 4 }, { name: 'クルルヤックの羽Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの鱗Ⅵ', required: 4 }, { name: 'クルルヤックの羽Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-kulu-coil', name: 'クルルコイルⅠ', type: '防具・腰', skill: '火耐性 Lv1', source: 'クルルヤック（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'クルルヤックの皮Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'クルルヤックの皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'クルルヤックの皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'クルルヤックの皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'クルルヤックの皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'クルルヤックの皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-riohart-helm', name: '融光種リオハートヘルムⅤ', type: '防具・頭', skill: '不屈の意志 Lv1 / 会心撃【属性】 Lv2 / 高圧ガード Lv1', source: '融光種桜火竜リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅴ', required: 4 }, { name: '融光種桜火竜の堅殻Ⅴ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '182', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅴ', required: 4 }, { name: '融光種桜火竜の堅殻Ⅴ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅵ', required: 4 }, { name: '融光種桜火竜の堅殻Ⅵ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-riohart-mail', name: '融光種リオハートメイルⅤ', type: '防具・胴', skill: '不屈の意志 Lv2 / 高圧ガード Lv1 / 会心撃【属性】 Lv1', source: '融光種桜火竜リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '182', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-riohart-arms', name: '融光種リオハートアームⅤ', type: '防具・腕', skill: '洞察 Lv2 / 不屈の意志 Lv1 / 高圧ガード Lv1', source: '融光種桜火竜リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '182', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種桜火竜の上鱗Ⅵ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-reus-arms', name: '融光種レウスアームⅤ', type: '防具・腕', skill: '火属性ダメージUP Lv3 / 制圧回復 Lv1', source: '融光種リオレウス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の翼膜Ⅴ', required: 4 }, { name: '融光種火竜の逆鱗Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の翼膜Ⅴ', required: 4 }, { name: '融光種火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の翼膜Ⅴ', required: 4 }, { name: '融光種火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の翼膜Ⅵ', required: 4 }, { name: '融光種火竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-reus-greaves', name: '融光種レウスグリーヴⅤ', type: '防具・脚', skill: '逆境 Lv1 / 火属性ダメージUP Lv2 / 会心撃【属性】 Lv1', source: '融光種リオレウス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-giena-helm', name: '融光種ギエナヘルムⅤ', type: '防具・頭', skill: '氷属性ダメージUP Lv3 / 加護 Lv1', source: '融光種レイギエナ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-tzitzi-greaves', name: '融光種ツィツィグリーヴⅣ', type: '防具・脚', skill: '睡眠耐性 Lv1 / 水属性ダメージUP Lv3', source: '融光種ツィツィヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の鱗Ⅳ', required: 3 }, { name: '融光種眩鳥の皮Ⅳ', required: 3 }], upgrades: [
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の鱗Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jyura-arms', name: '融光種ジュラアームⅡ', type: '防具・腕', skill: '水属性ダメージUP Lv1（R8〜Lv2） / 体力回復 Lv1 / 狩人の第六感 Lv1（R10のみ）', source: '融光種ジュラトドス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-girros-coil', name: '融光種ギルオスコイルⅢ', type: '防具・腰', skill: '雷属性ダメージUP Lv1（R9〜Lv2） / 怖いもの無し Lv1 / 体力回復 Lv1', source: '融光種ドスギルオス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の牙Ⅲ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅲ', required: 3 }, { name: '融光種痺賊竜の尻尾Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の牙Ⅲ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅲ', required: 3 }, { name: '融光種痺賊竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の牙Ⅳ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅳ', required: 3 }, { name: '融光種痺賊竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の牙Ⅳ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅳ', required: 3 }, { name: '融光種痺賊竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅴ', required: 4 }, { name: '融光種痺賊竜の牙Ⅴ', required: 4 }, { name: '融光種痺賊竜の頭巾殻Ⅴ', required: 4 }, { name: '融光種痺賊竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の牙Ⅵ', required: 4 }, { name: '融光種痺賊竜の頭巾殻Ⅵ', required: 4 }, { name: '融光種痺賊竜の尻尾Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の牙Ⅵ', required: 4 }, { name: '融光種痺賊竜の頭巾殻Ⅵ', required: 4 }, { name: '融光種痺賊竜の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-dianero-helm', name: 'ディアネロヘルムⅥ', type: '防具・頭', skill: '龍属性ダメージUP Lv2 / 怖いもの無し Lv1 / ガードテクニック Lv1', source: '黒ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '上質な黒巻き角Ⅵ', required: 4 }, { name: '角竜の骨髄Ⅵ', required: 4 }], upgrades: [
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '上質な黒巻き角Ⅵ', required: 4 }, { name: '角竜の骨髄Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-dianero-mail', name: 'ディアネロメイルⅥ', type: '防具・胴', skill: '変形強化 Lv2 / 怖いもの無し Lv1 / ガードテクニック Lv1', source: '黒ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '黒角竜の堅甲Ⅵ', required: 4 }], upgrades: [
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '黒角竜の堅甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-dianero-arms', name: 'ディアネロアームⅥ', type: '防具・腕', skill: '気絶耐性 Lv2 / 振動耐性 Lv1', source: '黒ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }], upgrades: [
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-dianero-coil', name: 'ディアネロコイルⅥ', type: '防具・腰', skill: '龍属性ダメージUP Lv3 / 気絶耐性 Lv1', source: '黒ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }, { name: '角竜の尾甲Ⅵ', required: 4 }], upgrades: [
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }, { name: '角竜の尾甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-dianero-greaves', name: 'ディアネログリーヴⅥ', type: '防具・脚', skill: '気力変換 Lv3 / ガードテクニック Lv1', source: '黒ディアブロス（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }], upgrades: [
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-talos-helm', name: 'タロスヘルムⅠ', type: '防具・頭', skill: '龍耐性強化 Lv1 / 剥ぎ取り鉄人 Lv1（R6〜）', source: 'カンタロス（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'カンタロスの甲殻', required: 1 }, { name: 'カンタロスの羽', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: 'カンタロスの羽', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: 'カンタロスの羽', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
  ] },
  { id: 'catalog-talos-mail', name: 'タロスメイルⅠ', type: '防具・胴', skill: '弁当好き Lv1 / 弱点追撃 Lv1（R6〜） / 節約術 Lv1（R8〜）', source: 'カンタロス（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'カンタロスの羽', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-talos-arms', name: 'タロスアームⅠ', type: '防具・腕', skill: '龍属性ダメージUP Lv1（R8〜Lv2） / 体力強化 Lv1（R10のみ） / 会心撃【属性】 Lv1', source: 'カンタロス（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'カンタロスの甲殻', required: 1 }, { name: 'カンタロスの羽', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: 'カンタロスの羽', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: 'カンタロスの羽', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: 'カンタロスの羽', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: 'カンタロスの羽', required: 4 }] },
  ] },
  { id: 'catalog-talos-coil', name: 'タロスコイルⅠ', type: '防具・腰', skill: '龍属性ダメージUP Lv1 / 弱点追撃 Lv1（R6〜） / 節約術 Lv1（R8〜）', source: 'カンタロス（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'カンタロスの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
  ] },
  { id: 'catalog-talos-greaves', name: 'タロスグリーヴⅠ', type: '防具・脚', skill: '龍耐性強化 Lv1 / 体力強化 Lv1（R6〜）', source: 'カンタロス（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'カンタロスの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'カンタロスの頭', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'カンタロスの頭', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'カンタロスの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'カンタロスの頭', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'カンタロスの頭', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'カンタロスの頭', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'カンタロスの頭', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'カンタロスの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'カンタロスの頭', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'カンタロスの頭', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'カンタロスの頭', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'カンタロスの頭', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'カンタロスの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'カンタロスの頭', required: 4 }] },
  ] },
  { id: 'catalog-rad-girros-helm', name: '融光種ギルオスヘルムⅢ', type: '防具・頭', skill: '連撃強化 Lv1（R9〜Lv2） / 融光感知 Lv1 / 麻痺耐性 Lv1', source: '融光種ドスギルオス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の牙Ⅲ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の牙Ⅲ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の牙Ⅳ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の牙Ⅳ', required: 3 }, { name: '融光種痺賊竜の頭巾殻Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅴ', required: 4 }, { name: '融光種痺賊竜の牙Ⅴ', required: 4 }, { name: '融光種痺賊竜の頭巾殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の牙Ⅵ', required: 4 }, { name: '融光種痺賊竜の頭巾殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の牙Ⅵ', required: 4 }, { name: '融光種痺賊竜の頭巾殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-girros-arms', name: '融光種ギルオスアームⅢ', type: '防具・腕', skill: '連撃強化 Lv2（R10〜Lv3） / のけぞり軽減 Lv1', source: '融光種ドスギルオス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅴ', required: 4 }, { name: '融光種痺賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kulu-greaves', name: '融光種クルルグリーヴⅡ', type: '防具・脚', skill: '連撃強化 Lv1（R9〜Lv2） / 火耐性強化 Lv1 / 弱点攻撃 Lv1（R9〜）', source: '融光種クルルヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種掻鳥の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-barroth-greaves', name: '融光種ボロスグリーヴⅡ', type: '防具・脚', skill: '貫突 Lv2 / ガードテクニック Lv1（R8〜） / 弱点追撃 Lv1（R10〜）', source: '融光種ボルボロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の背甲Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の背甲Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 3 }, { name: '融光種土砂竜の背甲Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の背甲Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の背甲Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 3 }, { name: '融光種土砂竜の背甲Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 4 }, { name: '融光種土砂竜の背甲Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の背甲Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の背甲Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅵ', required: 4 }, { name: '融光種土砂竜の背甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-paolumu-coil', name: '融光種ウルムーコイルⅣ', type: '防具・腰', skill: '滞空 Lv3 / アイテム専門家 Lv1', source: '融光種パオウルムー（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-paolumu-greaves', name: '融光種ウルムーグリーヴⅣ', type: '防具・脚', skill: '滞空 Lv2 / 融光感知 Lv1 / 加護 Lv1', source: '融光種パオウルムー（調査の旅）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の鱗Ⅳ', required: 3 }, { name: '融光種ゴム質の甲殻Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の鱗Ⅳ', required: 3 }, { name: '融光種ゴム質の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の鱗Ⅳ', required: 4 }, { name: '融光種ゴム質の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の鱗Ⅴ', required: 4 }, { name: '融光種ゴム質の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の鱗Ⅴ', required: 4 }, { name: '融光種ゴム質の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の鱗Ⅵ', required: 4 }, { name: '融光種ゴム質の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-pukei-mail', name: '融光種プケプケメイルⅠ', type: '防具・胴', skill: '弓スキル強化 Lv1（R5〜Lv2） / 制圧回復 Lv1（R5〜） / 狩人の第六感 Lv1（R7〜）', source: '融光種プケプケ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅰ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅱ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅱ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅲ', required: 3 }, { name: '融光種毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅲ', required: 3 }, { name: '融光種毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅳ', required: 3 }, { name: '融光種毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅳ', required: 3 }, { name: '融光種毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅴ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅴ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅵ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅵ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-pukei-greaves', name: '融光種プケプケグリーヴⅠ', type: '防具・脚', skill: '弓スキル強化 Lv1（R5〜Lv2） / 環境の活用 Lv1（R5〜） / 無垢 Lv1（R7〜）', source: '融光種プケプケ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kadachi-arms', name: '融光種カガチアームⅢ', type: '防具・腕', skill: '弓スキル強化 Lv1（R10〜Lv2） / 雷耐性強化 Lv1 / ポテンシャル解放 Lv1', source: '融光種トビカガチ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }, { name: '融光種飛雷竜の爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }, { name: '融光種飛雷竜の爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }, { name: '融光種飛雷竜の爪Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }, { name: '融光種飛雷竜の爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }, { name: '融光種飛雷竜の爪Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }, { name: '融光種飛雷竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }, { name: '融光種飛雷竜の爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }, { name: '融光種飛雷竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-anja-helm', name: '融光種ジャナフヘルムⅡ', type: '防具・頭', skill: '抜刀一閃 Lv1 / 早食い術 Lv1 / 逆境 Lv1（R8〜）', source: '融光種アンジャナフ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 2 }, { name: '融光種蛮顎竜の鼻骨Ⅱ', required: 2 }, { name: '融光種蛮顎竜の逆鱗Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 2 }, { name: '融光種蛮顎竜の鼻骨Ⅱ', required: 2 }, { name: '融光種蛮顎竜の逆鱗Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅱ', required: 3 }, { name: '融光種蛮顎竜の逆鱗Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅲ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅲ', required: 3 }, { name: '融光種蛮顎竜の逆鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅲ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅲ', required: 3 }, { name: '融光種蛮顎竜の逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅳ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅳ', required: 3 }, { name: '融光種蛮顎竜の逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅳ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅳ', required: 4 }, { name: '融光種蛮顎竜の逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅴ', required: 4 }, { name: '融光種蛮顎竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅴ', required: 4 }, { name: '融光種蛮顎竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅵ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅵ', required: 4 }, { name: '融光種蛮顎竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-anja-mail', name: '融光種ジャナフメイルⅡ', type: '防具・胴', skill: '火耐性強化 Lv1 / 体力ループ Lv1（R8〜Lv2）', source: '融光種アンジャナフ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 2 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 2 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅲ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅲ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅳ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅳ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅴ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅴ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅵ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-anja-arms', name: '融光種ジャナフアームⅡ', type: '防具・腕', skill: '破砕 Lv1（R8〜Lv2） / 火耐性強化 Lv1 / 破壊王 Lv1（R10〜）', source: '融光種アンジャナフ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅵ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-anja-coil', name: '融光種ジャナフコイルⅡ', type: '防具・腰', skill: '溜め強化 Lv1 / 破壊王 Lv1 / 早食い術 Lv1（R8〜）', source: '融光種アンジャナフ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 2 }, { name: '融光種蛮顎竜の鼻骨Ⅱ', required: 2 }, { name: '融光種蛮顎竜の尻尾Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 2 }, { name: '融光種蛮顎竜の鼻骨Ⅱ', required: 2 }, { name: '融光種蛮顎竜の尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅱ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅱ', required: 3 }, { name: '融光種蛮顎竜の尻尾Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅲ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅲ', required: 3 }, { name: '融光種蛮顎竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅲ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅲ', required: 3 }, { name: '融光種蛮顎竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 3 }, { name: '融光種蛮顎竜の牙Ⅳ', required: 3 }, { name: '融光種蛮顎竜の鼻骨Ⅳ', required: 3 }, { name: '融光種蛮顎竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅳ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅳ', required: 4 }, { name: '融光種蛮顎竜の尻尾Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅴ', required: 4 }, { name: '融光種蛮顎竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅴ', required: 4 }, { name: '融光種蛮顎竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅵ', required: 4 }, { name: '融光種蛮顎竜の牙Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鼻骨Ⅵ', required: 4 }, { name: '融光種蛮顎竜の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-anja-greaves', name: '融光種ジャナフグリーヴⅡ', type: '防具・脚', skill: '溜め強化 Lv1（R8〜Lv2） / 火耐性強化 Lv1 / 狩人の第六感 Lv1（R10〜）', source: '融光種アンジャナフ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 2 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅱ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅲ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 3 }, { name: '融光種蛮顎竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅳ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅴ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種蛮顎竜の鱗Ⅵ', required: 4 }, { name: '融光種蛮顎竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jagras-helm', name: '融光種ジャグラスヘルムⅠ', type: '防具・頭', skill: 'チャージ準備 Lv1 / 破壊王 Lv1（R5〜） / 洞察 Lv1（R8〜）', source: '融光種ドスジャグラス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種賊竜の鱗Ⅰ', required: 1 }, { name: '融光種賊竜のたてがみⅠ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜のたてがみⅡ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜のたてがみⅡ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜のたてがみⅢ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜のたてがみⅢ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜のたてがみⅣ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜のたてがみⅣ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜のたてがみⅤ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜のたてがみⅤ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜のたてがみⅥ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜のたてがみⅥ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jagras-mail', name: '融光種ジャグラスメイルⅠ', type: '防具・胴', skill: 'チャージ準備 Lv1（R7〜Lv2） / 気絶耐性 Lv1（R5〜） / ポテンシャル解放 Lv1（R9〜）', source: '融光種ドスジャグラス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種賊竜の鱗Ⅰ', required: 1 }, { name: '融光種賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jagras-arms', name: '融光種ジャグラスアームⅠ', type: '防具・腕', skill: '洞察 Lv1（R7〜Lv2） / 弁当好き Lv1（R5〜）', source: '融光種ドスジャグラス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種賊竜の鱗Ⅰ', required: 1 }, { name: '融光種賊竜の爪Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜の爪Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜の爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜の爪Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜の爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜の爪Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜の爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜の爪Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜の爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jagras-coil', name: '融光種ジャグラスコイルⅠ', type: '防具・腰', skill: '弁当好き Lv1（R7〜Lv2） / 節約術 Lv1（R5〜） / ポテンシャル解放 Lv1（R9〜）', source: '融光種ドスジャグラス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jagras-greaves', name: '融光種ジャグラスグリーヴⅠ', type: '防具・脚', skill: '破壊王 Lv1 / 気絶耐性 Lv1（R5〜） / 節約術 Lv1（R7〜）', source: '融光種ドスジャグラス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-garon-helm', name: '融光種ガロンヘルムⅣ', type: '防具・頭', skill: 'チャージ準備 Lv3 / みなぎるエナジー Lv1', source: '融光種オドガロン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 3 }, { name: '融光種惨爪竜の牙Ⅳ', required: 3 }, { name: '融光種惨爪竜の逆鱗Ⅳ', required: 3 }], upgrades: [
    { label: 'R11（強化）', defense: '152', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 4 }, { name: '融光種惨爪竜の牙Ⅳ', required: 4 }, { name: '融光種惨爪竜の逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の牙Ⅴ', required: 4 }, { name: '融光種惨爪竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の牙Ⅴ', required: 4 }, { name: '融光種惨爪竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅵ', required: 4 }, { name: '融光種惨爪竜の牙Ⅵ', required: 4 }, { name: '融光種惨爪竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-garon-mail', name: '融光種ガロンメイルⅣ', type: '防具・胴', skill: '連撃強化 Lv3 / みなぎるエナジー Lv1', source: '融光種オドガロン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 3 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 3 }], upgrades: [
    { label: 'R11（強化）', defense: '152', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-garon-arms', name: '融光種ガロンアームⅣ', type: '防具・腕', skill: '鬼人の修羅 Lv2 / 体力ループ Lv1 / 本気 Lv1', source: '融光種オドガロン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 3 }, { name: '融光種惨爪竜の爪Ⅳ', required: 3 }], upgrades: [
    { label: 'R11（強化）', defense: '152', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 4 }, { name: '融光種惨爪竜の爪Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅵ', required: 4 }, { name: '融光種惨爪竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-garon-coil', name: '融光種ガロンコイルⅣ', type: '防具・腰', skill: '鬼人の修羅 Lv2 / 体力ループ Lv1 / 徹底追撃 Lv1', source: '融光種オドガロン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 3 }, { name: '融光種惨爪竜の尻尾Ⅳ', required: 3 }], upgrades: [
    { label: 'R11（強化）', defense: '152', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 4 }, { name: '融光種惨爪竜の尻尾Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }, { name: '融光種惨爪竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }, { name: '融光種惨爪竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅵ', required: 4 }, { name: '融光種惨爪竜の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-garon-greaves', name: '融光種ガロングリーヴⅣ', type: '防具・脚', skill: 'みなぎるエナジー Lv1 / 体力強化 Lv2', source: '融光種オドガロン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 3 }], upgrades: [
    { label: 'R11（強化）', defense: '152', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-diablos-helm', name: '融光種ディアブロヘルムⅤ', type: '防具・頭', skill: '振動耐性 Lv1 / 貫突 Lv2 / 闘志 Lv1', source: '融光種ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種ねじれた角Ⅴ', required: 4 }, { name: '融光種角竜の骨髄Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種ねじれた角Ⅴ', required: 4 }, { name: '融光種角竜の骨髄Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種ねじれた角Ⅴ', required: 4 }, { name: '融光種角竜の骨髄Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種ねじれた角Ⅵ', required: 4 }, { name: '融光種角竜の骨髄Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-diablos-mail', name: '融光種ディアブロメイルⅤ', type: '防具・胴', skill: '防護 Lv1 / 弁当好き Lv3', source: '融光種ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の背甲Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の背甲Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の背甲Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の背甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-diablos-arms', name: '融光種ディアブロアームⅤ', type: '防具・腕', skill: '貫突 Lv2 / 闘志 Lv1 / 防護 Lv1', source: '融光種ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-diablos-coil', name: '融光種ディアブロコイルⅤ', type: '防具・腰', skill: '抜刀一閃 Lv3 / 振動耐性 Lv1', source: '融光種ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }, { name: '融光種角竜の尾甲Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }, { name: '融光種角竜の尾甲Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }, { name: '融光種角竜の尾甲Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }, { name: '融光種角竜の尾甲Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-diablos-greaves', name: '融光種ディアブログリーヴⅤ', type: '防具・脚', skill: '振動耐性 Lv1 / 防護 Lv2', source: '融光種ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-rathian-helm', name: '融光種レイアヘルムⅠ', type: '防具・頭', skill: '復活 Lv1 / 抜刀一閃 Lv1（R6〜、R8〜Lv2、R10〜Lv3）', source: '融光種リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-rathian-mail', name: '融光種レイアメイルⅠ', type: '防具・胴', skill: '融光感知 Lv1 / 練気をまといし刃 Lv1（R6〜、R10〜Lv2） / 復活 Lv1（R8〜）', source: '融光種リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅱ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅱ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅳ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅳ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-rathian-arms', name: '融光種レイアアームⅠ', type: '防具・腕', skill: '滞空 Lv1 / 体力強化 Lv1（R6〜） / 毒耐性 Lv1（R8〜）', source: '融光種リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の翼膜Ⅰ', required: 1 }, { name: '融光種雌火竜の逆鱗Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の翼膜Ⅰ', required: 1 }, { name: '融光種雌火竜の逆鱗Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 2 }, { name: '融光種雌火竜の翼膜Ⅰ', required: 2 }, { name: '融光種雌火竜の逆鱗Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅱ', required: 2 }, { name: '融光種雌火竜の翼膜Ⅱ', required: 2 }, { name: '融光種雌火竜の逆鱗Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅱ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅱ', required: 3 }, { name: '融光種雌火竜の逆鱗Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅲ', required: 3 }, { name: '融光種雌火竜の逆鱗Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅲ', required: 3 }, { name: '融光種雌火竜の逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅳ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅳ', required: 3 }, { name: '融光種雌火竜の逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅳ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅳ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅴ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅴ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅵ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅵ', required: 4 }, { name: '融光種雌火竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-rathian-coil', name: '融光種レイアコイルⅠ', type: '防具・腰', skill: '融光感知 Lv1 / 体力強化 Lv1（R6〜） / 植物専門家 Lv1（R8〜）', source: '融光種リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の翼膜Ⅰ', required: 1 }, { name: '融光種雌火竜の棘Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の翼膜Ⅰ', required: 1 }, { name: '融光種雌火竜の棘Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 2 }, { name: '融光種雌火竜の翼膜Ⅰ', required: 2 }, { name: '融光種雌火竜の棘Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅱ', required: 2 }, { name: '融光種雌火竜の翼膜Ⅱ', required: 2 }, { name: '融光種雌火竜の棘Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅱ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅱ', required: 3 }, { name: '融光種雌火竜の棘Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅲ', required: 3 }, { name: '融光種雌火竜の棘Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅲ', required: 3 }, { name: '融光種雌火竜の棘Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅳ', required: 3 }, { name: '融光種雌火竜の翼膜Ⅳ', required: 3 }, { name: '融光種雌火竜の棘Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅳ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅳ', required: 4 }, { name: '融光種雌火竜の棘Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅴ', required: 4 }, { name: '融光種雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅴ', required: 4 }, { name: '融光種雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅵ', required: 4 }, { name: '融光種雌火竜の翼膜Ⅵ', required: 4 }, { name: '融光種雌火竜の棘Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-rathian-greaves', name: '融光種レイアグリーヴⅠ', type: '防具・脚', skill: '抜刀一閃 Lv1（R10〜Lv2） / 狩人の第六感 Lv1（R6〜） / 植物専門家 Lv1（R8〜）', source: '融光種リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R4（強化）', defense: '49', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }] },
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-baan-helm', name: '融光種バルキンヘルムⅤ', type: '防具・頭', skill: '振動耐性 Lv1 / 窮地の冷静 Lv2', source: '融光種ラドバルキン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-baan-mail', name: '融光種バルキンメイルⅤ', type: '防具・胴', skill: '不動の構え Lv3 / 振動耐性 Lv1', source: '融光種ラドバルキン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅵ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-baan-arms', name: '融光種バルキンアームⅤ', type: '防具・腕', skill: '威圧 Lv2 / 振動耐性 Lv1 / 逆恨み Lv1', source: '融光種ラドバルキン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-baan-coil', name: '融光種バルキンコイルⅤ', type: '防具・腰', skill: '威圧 Lv2 / 破壊王 Lv1 / 睡眠耐性 Lv1', source: '融光種ラドバルキン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }, { name: '融光種竜骨塊Ⅴ', required: 4 }, { name: '融光種骨鎚竜の骨髄Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }, { name: '融光種竜骨塊Ⅴ', required: 4 }, { name: '融光種骨鎚竜の骨髄Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅵ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅵ', required: 4 }, { name: '融光種竜骨塊Ⅵ', required: 4 }, { name: '融光種骨鎚竜の骨髄Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-baan-greaves', name: '融光種バルキングリーヴⅤ', type: '防具・脚', skill: '不動の構え Lv2 / 逆恨み Lv1 / 睡眠耐性 Lv1', source: '融光種ラドバルキン（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }, { name: '融光種竜骨塊Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }, { name: '融光種竜骨塊Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の鱗Ⅵ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅵ', required: 4 }, { name: '融光種竜骨塊Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-dianero-helm', name: '融光種ディアネロヘルムⅥ', type: '防具・頭', skill: '鉄壁ガード Lv1 / 振動耐性 Lv2', source: '融光種黒ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種黒角竜の堅殻Ⅵ', required: 4 }, { name: '融光種黒角竜の上ねじれた角Ⅵ', required: 4 }, { name: '融光種角竜の骨髄Ⅵ', required: 4 }], upgrades: [] },
  { id: 'catalog-rad-dianero-mail', name: '融光種ディアネロメイルⅥ', type: '防具・胴', skill: '洞察 Lv2 / 融光怪力 Lv1 / 制圧回復 Lv1', source: '融光種黒ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種黒角竜の堅殻Ⅵ', required: 4 }, { name: '融光種黒角竜の堅甲Ⅵ', required: 4 }], upgrades: [] },
  { id: 'catalog-rad-dianero-arms', name: '融光種ディアネロアームⅥ', type: '防具・腕', skill: '防御反撃 Lv3 / 振動耐性 Lv1', source: '融光種黒ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }], upgrades: [] },
  { id: 'catalog-rad-dianero-coil', name: '融光種ディアネロコイルⅥ', type: '防具・腰', skill: '融光怪力 Lv2 / 制圧回復 Lv1 / 洞察 Lv1', source: '融光種黒ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }, { name: '融光種角竜の尾甲Ⅵ', required: 4 }], upgrades: [] },
  { id: 'catalog-rad-dianero-greaves', name: '融光種ディアネログリーヴⅥ', type: '防具・脚', skill: '洞察 Lv2 / 融光怪力 Lv1 / 制圧回復 Lv1', source: '融光種黒ディアブロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種黒角竜の堅殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }], upgrades: [] },
  { id: 'catalog-rad-reus-helm', name: '融光種レウスヘルムⅤ', type: '防具・頭', skill: '威嚇 Lv2 / 制圧回復 Lv1', source: '融光種リオレウス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-reus-mail', name: '融光種レウスメイルⅤ', type: '防具・胴', skill: '破砕 Lv2 / 会心撃【属性】 Lv1 / 制圧回復 Lv1', source: '融光種リオレウス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-reus-coil', name: '融光種レウスコイルⅤ', type: '防具・腰', skill: '溜め強化 Lv3 / 威嚇 Lv1', source: '融光種リオレウス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の翼膜Ⅴ', required: 4 }, { name: '融光種火竜の尻尾Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の翼膜Ⅴ', required: 4 }, { name: '融光種火竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の翼膜Ⅴ', required: 4 }, { name: '融光種火竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の翼膜Ⅵ', required: 4 }, { name: '融光種火竜の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-giena-mail', name: '融光種ギエナメイルⅤ', type: '防具・胴', skill: '溜め強射 Lv3 / 氷耐性強化 Lv1', source: '融光種レイギエナ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-giena-arms', name: '融光種ギエナアームⅤ', type: '防具・腕', skill: '氷属性ダメージUP Lv1 / 氷耐性強化 Lv1 / 風圧耐性 Lv1', source: '融光種レイギエナ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の翼膜Ⅴ', required: 4 }, { name: '融光種風漂竜の逆鱗Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の翼膜Ⅴ', required: 4 }, { name: '融光種風漂竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の翼膜Ⅴ', required: 4 }, { name: '融光種風漂竜の逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }, { name: '融光種風漂竜の翼膜Ⅵ', required: 4 }, { name: '融光種風漂竜の逆鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-giena-coil', name: '融光種ギエナコイルⅤ', type: '防具・腰', skill: '加護 Lv2 / 氷耐性強化 Lv1', source: '融光種レイギエナ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-giena-greaves', name: '融光種ギエナグリーヴⅤ', type: '防具・脚', skill: '加護 Lv1 / 溜め強射 Lv2 / 洞察 Lv1', source: '融光種レイギエナ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の尾膜Ⅴ', required: 4 }], upgrades: [
    { label: 'R12（強化）', defense: '166', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の尾膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '180', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の尾膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '194', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の鱗Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }, { name: '融光種風漂竜の尾膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-tzitzi-helm', name: '融光種ツィツィヘルムⅣ', type: '防具・頭', skill: '水属性ダメージUP Lv1 / 体力回復 Lv1 / アイテム専門家 Lv1', source: '融光種ツィツィヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の鱗Ⅳ', required: 3 }, { name: '融光種眩鳥の爪Ⅳ', required: 3 }, { name: '融光種眩鳥の発光膜Ⅳ', required: 3 }], upgrades: [
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の鱗Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }, { name: '融光種眩鳥の発光膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }, { name: '融光種眩鳥の発光膜Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }, { name: '融光種眩鳥の発光膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-tzitzi-mail', name: '融光種ツィツィメイルⅣ', type: '防具・胴', skill: 'アイテム専門家 Lv2 / 一撃貫通 Lv1', source: '融光種ツィツィヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の皮Ⅳ', required: 3 }, { name: '融光種眩鳥の爪Ⅳ', required: 3 }], upgrades: [
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-tzitzi-arms', name: '融光種ツィツィアームⅣ', type: '防具・腕', skill: '体力回復 Lv1 / 睡眠耐性 Lv2', source: '融光種ツィツィヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の鱗Ⅳ', required: 3 }, { name: '融光種眩鳥の皮Ⅳ', required: 3 }], upgrades: [
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の鱗Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-tzitzi-coil', name: '融光種ツィツィコイルⅣ', type: '防具・腰', skill: '体力回復 Lv1 / 一撃貫通 Lv3', source: '融光種ツィツィヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の鱗Ⅳ', required: 3 }, { name: '融光種眩鳥の爪Ⅳ', required: 3 }, { name: '融光種眩鳥の発光膜Ⅳ', required: 3 }], upgrades: [
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の鱗Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }, { name: '融光種眩鳥の発光膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }, { name: '融光種眩鳥の発光膜Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の鱗Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }, { name: '融光種眩鳥の発光膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jyura-helm', name: '融光種ジュラヘルムⅡ', type: '防具・頭', skill: 'のけぞり軽減 Lv1（R8〜Lv2） / 水耐性強化 Lv1', source: '融光種ジュラトドス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の牙Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の牙Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の牙Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の牙Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の牙Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の牙Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の牙Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jyura-mail', name: '融光種ジュラメイルⅡ', type: '防具・胴', skill: '一撃貫通 Lv1（R8〜Lv2） / 体力回復 Lv1 / 融光感知 Lv1（R10〜）', source: '融光種ジュラトドス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jyura-coil', name: '融光種ジュラコイルⅡ', type: '防具・腰', skill: '一撃貫通 Lv1 / 狩人の第六感 Lv1 / 水耐性強化 Lv1（R8〜）', source: '融光種ジュラトドス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-jyura-greaves', name: '融光種ジュラグリーヴⅡ', type: '防具・脚', skill: '水属性ダメージUP Lv1 / 融光感知 Lv1 / 体力回復 Lv1（R8〜）', source: '融光種ジュラトドス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜のヒレⅡ', required: 2 }], upgrades: [
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜のヒレⅡ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜のヒレⅢ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜のヒレⅢ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜のヒレⅣ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜のヒレⅣ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜のヒレⅤ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜のヒレⅤ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜のヒレⅥ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kadachi-helm', name: '融光種カガチヘルムⅢ', type: '防具・頭', skill: '回避強化 Lv1（R10〜Lv2） / 闘志 Lv1 / 雷耐性強化 Lv1', source: '融光種トビカガチ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の電極針Ⅲ', required: 3 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の電極針Ⅲ', required: 3 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の電極針Ⅲ', required: 3 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の電極針Ⅳ', required: 3 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の電極針Ⅳ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の電極針Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の電極針Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の電極針Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kadachi-mail', name: '融光種カガチメイルⅢ', type: '防具・胴', skill: '威嚇 Lv2 / 逆境 Lv1', source: '融光種トビカガチ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kadachi-coil', name: '融光種カガチコイルⅢ', type: '防具・腰', skill: '雷耐性強化 Lv1 / 弓スキル強化 Lv2 / ポテンシャル解放 Lv1（R10〜）', source: '融光種トビカガチ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kadachi-greaves', name: '融光種カガチグリーヴⅢ', type: '防具・脚', skill: '回避強化 Lv2（R10〜Lv3） / 威嚇 Lv1', source: '融光種トビカガチ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅳ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の鱗Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-riohart-coil', name: '融光種リオハートコイルⅤ', type: '防具・腰', skill: '体力回復量UP Lv1 / 毒耐性 Lv2', source: '融光種桜火竜リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }, { name: '融光種雌火竜の棘Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '182', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }, { name: '融光種雌火竜の棘Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }, { name: '融光種雌火竜の棘Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-riohart-greaves', name: '融光種リオハートグリーヴⅤ', type: '防具・脚', skill: '体力回復量UP Lv1 / 砲弾装填数UP Lv3', source: '融光種桜火竜リオレイア（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13（強化）', defense: '182', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '196', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-girros-mail', name: '融光種ギルオスメイルⅢ', type: '防具・胴', skill: '雷属性ダメージUP Lv2（R9〜Lv3） / 麻痺耐性 Lv1', source: '融光種ドスギルオス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の皮Ⅲ', required: 3 }, { name: '融光種痺賊竜の牙Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の皮Ⅲ', required: 3 }, { name: '融光種痺賊竜の牙Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の皮Ⅳ', required: 3 }, { name: '融光種痺賊竜の牙Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の皮Ⅳ', required: 3 }, { name: '融光種痺賊竜の牙Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種痺賊竜の皮Ⅴ', required: 4 }, { name: '融光種痺賊竜の牙Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の皮Ⅵ', required: 4 }, { name: '融光種痺賊竜の牙Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の皮Ⅵ', required: 4 }, { name: '融光種痺賊竜の牙Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-girros-greaves', name: '融光種ギルオスグリーヴⅢ', type: '防具・脚', skill: '体力回復 Lv2 / のけぞり軽減 Lv1', source: '融光種ドスギルオス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R8（強化）', defense: '110', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅲ', required: 3 }, { name: '融光種痺賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種痺賊竜の鱗Ⅳ', required: 3 }, { name: '融光種痺賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅴ', required: 4 }, { name: '融光種痺賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種痺賊竜の鱗Ⅵ', required: 4 }, { name: '融光種痺賊竜の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kulu-helm', name: '融光種クルルヘルムⅡ', type: '防具・頭', skill: '鬼人の修羅 Lv2 / アイテム専門家 Lv1（R7〜） / 弱点攻撃 Lv1（R9〜）', source: '融光種クルルヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の鱗Ⅱ', required: 2 }, { name: '融光種掻鳥のクチバシⅡ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の鱗Ⅱ', required: 2 }, { name: '融光種掻鳥のクチバシⅡ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の鱗Ⅲ', required: 3 }, { name: '融光種掻鳥のクチバシⅢ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の鱗Ⅲ', required: 3 }, { name: '融光種掻鳥のクチバシⅢ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の鱗Ⅳ', required: 3 }, { name: '融光種掻鳥のクチバシⅣ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の鱗Ⅳ', required: 3 }, { name: '融光種掻鳥のクチバシⅣ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種掻鳥の鱗Ⅴ', required: 4 }, { name: '融光種掻鳥のクチバシⅤ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の鱗Ⅵ', required: 4 }, { name: '融光種掻鳥のクチバシⅥ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の鱗Ⅵ', required: 4 }, { name: '融光種掻鳥のクチバシⅥ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kulu-mail', name: '融光種クルルメイルⅡ', type: '防具・胴', skill: '連撃強化 Lv1 / 洞察 Lv1 / 高圧ガード Lv1（R7〜）', source: '融光種クルルヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の鱗Ⅱ', required: 2 }, { name: '融光種掻鳥の皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の鱗Ⅱ', required: 2 }, { name: '融光種掻鳥の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の鱗Ⅲ', required: 3 }, { name: '融光種掻鳥の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の鱗Ⅲ', required: 3 }, { name: '融光種掻鳥の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の鱗Ⅳ', required: 3 }, { name: '融光種掻鳥の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の鱗Ⅳ', required: 3 }, { name: '融光種掻鳥の皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種掻鳥の鱗Ⅴ', required: 4 }, { name: '融光種掻鳥の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の鱗Ⅵ', required: 4 }, { name: '融光種掻鳥の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の鱗Ⅵ', required: 4 }, { name: '融光種掻鳥の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kulu-arms', name: '融光種クルルアームⅡ', type: '防具・腕', skill: 'アイテム専門家 Lv1（R7〜Lv2） / 火耐性強化 Lv1', source: '融光種クルルヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の鱗Ⅱ', required: 2 }, { name: '融光種掻鳥の飾り羽Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の鱗Ⅱ', required: 2 }, { name: '融光種掻鳥の飾り羽Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の鱗Ⅲ', required: 3 }, { name: '融光種掻鳥の飾り羽Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の鱗Ⅲ', required: 3 }, { name: '融光種掻鳥の飾り羽Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の鱗Ⅳ', required: 3 }, { name: '融光種掻鳥の飾り羽Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の鱗Ⅳ', required: 3 }, { name: '融光種掻鳥の飾り羽Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種掻鳥の鱗Ⅴ', required: 4 }, { name: '融光種掻鳥の飾り羽Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の鱗Ⅵ', required: 4 }, { name: '融光種掻鳥の飾り羽Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の鱗Ⅵ', required: 4 }, { name: '融光種掻鳥の飾り羽Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-kulu-coil', name: '融光種クルルコイルⅡ', type: '防具・腰', skill: '回避強化 Lv1（R7〜Lv2） / 高圧ガード Lv1 / 洞察 Lv1（R9〜）', source: '融光種クルルヤック（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の皮Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種掻鳥の皮Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の皮Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種掻鳥の皮Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の皮Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種掻鳥の皮Ⅳ', required: 3 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種掻鳥の皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の皮Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種掻鳥の皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-barroth-helm', name: '融光種ボロスヘルムⅡ', type: '防具・頭', skill: 'リロード強化 Lv1（R8〜Lv2） / ガードテクニック Lv1 / 融光感知 Lv1（R10〜）', source: '融光種ボルボロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 2 }, { name: '融光種土砂竜の爪Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 2 }, { name: '融光種土砂竜の爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 3 }, { name: '融光種土砂竜の爪Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅲ', required: 3 }, { name: '融光種土砂竜の爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅲ', required: 3 }, { name: '融光種土砂竜の爪Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅳ', required: 3 }, { name: '融光種土砂竜の爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅳ', required: 4 }, { name: '融光種土砂竜の爪Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅴ', required: 4 }, { name: '融光種土砂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅴ', required: 4 }, { name: '融光種土砂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅵ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅵ', required: 4 }, { name: '融光種土砂竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-barroth-mail', name: '融光種ボロスメイルⅡ', type: '防具・胴', skill: 'ガードテクニック Lv2 / 気絶耐性 Lv1（R8〜）', source: '融光種ボルボロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の背甲Ⅱ', required: 2 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の背甲Ⅱ', required: 2 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の背甲Ⅱ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の背甲Ⅲ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の背甲Ⅲ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の背甲Ⅳ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の背甲Ⅳ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の背甲Ⅴ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の背甲Ⅴ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の背甲Ⅵ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-barroth-arms', name: '融光種ボロスアームⅡ', type: '防具・腕', skill: '剛勢 Lv1（R8〜Lv2） / 気絶耐性 Lv1 / 闘志 Lv1（R10〜）', source: '融光種ボルボロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 2 }, { name: '融光種土砂竜の爪Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 2 }, { name: '融光種土砂竜の爪Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅱ', required: 3 }, { name: '融光種土砂竜の爪Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅲ', required: 3 }, { name: '融光種土砂竜の爪Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅲ', required: 3 }, { name: '融光種土砂竜の爪Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 3 }, { name: '融光種土砂竜の頭殻Ⅳ', required: 3 }, { name: '融光種土砂竜の爪Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅳ', required: 4 }, { name: '融光種土砂竜の爪Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅴ', required: 4 }, { name: '融光種土砂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅴ', required: 4 }, { name: '融光種土砂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅵ', required: 4 }, { name: '融光種土砂竜の頭殻Ⅵ', required: 4 }, { name: '融光種土砂竜の爪Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-barroth-coil', name: '融光種ボロスコイルⅡ', type: '防具・腰', skill: 'リロード強化 Lv1 / 闘志 Lv1 / 防護 Lv1（R8〜）', source: '融光種ボルボロス（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の背甲Ⅱ', required: 2 }, { name: '融光種土砂竜の尻尾Ⅱ', required: 2 }], upgrades: [
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 2 }, { name: '融光種土砂竜の背甲Ⅱ', required: 2 }, { name: '融光種土砂竜の尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅱ', required: 3 }, { name: '融光種土砂竜の背甲Ⅱ', required: 3 }, { name: '融光種土砂竜の尻尾Ⅱ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の背甲Ⅲ', required: 3 }, { name: '融光種土砂竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅲ', required: 3 }, { name: '融光種土砂竜の背甲Ⅲ', required: 3 }, { name: '融光種土砂竜の尻尾Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 3 }, { name: '融光種土砂竜の背甲Ⅳ', required: 3 }, { name: '融光種土砂竜の尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅳ', required: 4 }, { name: '融光種土砂竜の背甲Ⅳ', required: 4 }, { name: '融光種土砂竜の尻尾Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の背甲Ⅴ', required: 4 }, { name: '融光種土砂竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅴ', required: 4 }, { name: '融光種土砂竜の背甲Ⅴ', required: 4 }, { name: '融光種土砂竜の尻尾Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種土砂竜の甲殻Ⅵ', required: 4 }, { name: '融光種土砂竜の背甲Ⅵ', required: 4 }, { name: '融光種土砂竜の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-paolumu-helm', name: '融光種ウルムーヘルムⅣ', type: '防具・頭', skill: '溜め強射 Lv1 / アイテム専門家 Lv1 / 加護 Lv1', source: '融光種パオウルムー（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-paolumu-mail', name: '融光種ウルムーメイルⅣ', type: '防具・胴', skill: '高圧ガード Lv2 / アイテム専門家 Lv1', source: '融光種パオウルムー（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の鱗Ⅳ', required: 3 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の鱗Ⅳ', required: 3 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の鱗Ⅳ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の鱗Ⅴ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の鱗Ⅴ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の鱗Ⅵ', required: 4 }, { name: '融光種浮空竜の毛皮Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-paolumu-arms', name: '融光種ウルムーアームⅣ', type: '防具・腕', skill: '溜め強射 Lv2 / 弾導強化 Lv1 / 採集名人 Lv1', source: '融光種パオウルムー（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の翼膜Ⅳ', required: 3 }, { name: '融光種浮空竜の鱗Ⅳ', required: 3 }], upgrades: [
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種浮空竜の翼膜Ⅳ', required: 3 }, { name: '融光種浮空竜の鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の翼膜Ⅳ', required: 4 }, { name: '融光種浮空竜の鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種浮空竜の翼膜Ⅴ', required: 4 }, { name: '融光種浮空竜の鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の翼膜Ⅴ', required: 4 }, { name: '融光種浮空竜の鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種浮空竜の翼膜Ⅵ', required: 4 }, { name: '融光種浮空竜の鱗Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-pukei-helm', name: '融光種プケプケヘルムⅠ', type: '防具・頭', skill: '溜め強射 Lv1（R7〜Lv2） / 環境の活用 Lv1（R5〜） / 無垢 Lv1（R9〜）', source: '融光種プケプケ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅰ', required: 1 }, { name: '融光種毒妖鳥の喉袋Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅱ', required: 2 }, { name: '融光種毒妖鳥の喉袋Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅱ', required: 2 }, { name: '融光種毒妖鳥の喉袋Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅲ', required: 3 }, { name: '融光種毒妖鳥の喉袋Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅲ', required: 3 }, { name: '融光種毒妖鳥の喉袋Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅳ', required: 3 }, { name: '融光種毒妖鳥の喉袋Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅳ', required: 3 }, { name: '融光種毒妖鳥の喉袋Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅴ', required: 4 }, { name: '融光種毒妖鳥の喉袋Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅴ', required: 4 }, { name: '融光種毒妖鳥の喉袋Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅵ', required: 4 }, { name: '融光種毒妖鳥の喉袋Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅵ', required: 4 }, { name: '融光種毒妖鳥の喉袋Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-pukei-arms', name: '融光種プケプケアームⅠ', type: '防具・腕', skill: '狩人の第六感 Lv1 / アイテム専門家 Lv1（R5〜） / 制圧回復 Lv1（R7〜）', source: '融光種プケプケ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅰ', required: 1 }, { name: '融光種毒妖鳥の羽根Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅱ', required: 2 }, { name: '融光種毒妖鳥の羽根Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の鱗Ⅱ', required: 2 }, { name: '融光種毒妖鳥の羽根Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅲ', required: 3 }, { name: '融光種毒妖鳥の羽根Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅲ', required: 3 }, { name: '融光種毒妖鳥の羽根Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅳ', required: 3 }, { name: '融光種毒妖鳥の羽根Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の鱗Ⅳ', required: 3 }, { name: '融光種毒妖鳥の羽根Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅴ', required: 4 }, { name: '融光種毒妖鳥の羽根Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅴ', required: 4 }, { name: '融光種毒妖鳥の羽根Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅵ', required: 4 }, { name: '融光種毒妖鳥の羽根Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の鱗Ⅵ', required: 4 }, { name: '融光種毒妖鳥の羽根Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-rad-pukei-coil', name: '融光種プケプケコイルⅠ', type: '防具・腰', skill: '狩人の第六感 Lv1 / 気力変換 Lv1（R5〜） / アイテム専門家 Lv1（R7〜）', source: '融光種プケプケ（調査の旅で解放）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅰ', required: 1 }, { name: '融光種毒妖鳥の尻尾Ⅰ', required: 1 }], upgrades: [
    { label: 'R5（強化）', defense: '68', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅱ', required: 2 }, { name: '融光種毒妖鳥の尻尾Ⅱ', required: 2 }] },
    { label: 'R6（強化）', defense: '75', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種毒妖鳥の甲殻Ⅱ', required: 2 }, { name: '融光種毒妖鳥の尻尾Ⅱ', required: 2 }] },
    { label: 'R7（強化）', defense: '95', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅲ', required: 3 }, { name: '融光種毒妖鳥の尻尾Ⅲ', required: 3 }] },
    { label: 'R8（強化）', defense: '109', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅲ', required: 3 }, { name: '融光種毒妖鳥の尻尾Ⅲ', required: 3 }] },
    { label: 'R9（強化）', defense: '122', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅳ', required: 3 }, { name: '融光種毒妖鳥の尻尾Ⅳ', required: 3 }] },
    { label: 'R10（強化）', defense: '136', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種毒妖鳥の甲殻Ⅳ', required: 3 }, { name: '融光種毒妖鳥の尻尾Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '149', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅴ', required: 4 }, { name: '融光種毒妖鳥の尻尾Ⅴ', required: 4 }] },
    { label: 'R12（強化）', defense: '163', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅴ', required: 4 }, { name: '融光種毒妖鳥の尻尾Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '177', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅵ', required: 4 }, { name: '融光種毒妖鳥の尻尾Ⅵ', required: 4 }] },
    { label: 'R14（強化）', defense: '190', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種毒妖鳥の甲殻Ⅵ', required: 4 }, { name: '融光種毒妖鳥の尻尾Ⅵ', required: 4 }] },
  ] },
  { id: 'catalog-langosta-helm', name: 'ランゴヘルムⅠ', type: '防具・頭', skill: '麻痺耐性 Lv1 / 風圧耐性 Lv1（R5〜）', source: 'ランゴスタ（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: 'ランゴスタの羽', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: 'ランゴスタの羽', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: 'ランゴスタの羽', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: 'ランゴスタの羽', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: 'ランゴスタの羽', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
  ] },
  { id: 'catalog-langosta-mail', name: 'ランゴメイルⅠ', type: '防具・胴', skill: '会心撃【属性】 Lv1 / 体力強化 Lv1（R5〜）', source: 'ランゴスタ（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの羽', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの羽', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの羽', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの羽', required: 2 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの羽', required: 3 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの羽', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-langosta-arm', name: 'ランゴアームⅠ', type: '防具・腕', skill: '麻痺耐性 Lv1 / 回避強化 Lv1（R5〜、R9〜Lv2） / 洞察 Lv1（R7〜）', source: 'ランゴスタ（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: 'ランゴスタの羽', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: 'ランゴスタの羽', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: 'ランゴスタの羽', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: 'ランゴスタの羽', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: 'ランゴスタの羽', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: 'ランゴスタの羽', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: 'ランゴスタの羽', required: 4 }] },
  ] },
  { id: 'catalog-langosta-coil', name: 'ランゴコイルⅠ', type: '防具・腰', skill: '会心撃【属性】 Lv1 / 麻痺耐性 Lv1（R5〜） / ハニーハンター Lv1（R7〜）', source: 'ランゴスタ（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
  ] },
  { id: 'catalog-langosta-greaves', name: 'ランゴグリーヴⅠ', type: '防具・脚', skill: '回避強化 Lv1 / 体力強化 Lv1（R5〜） / 風圧耐性 Lv1（R7〜）', source: 'ランゴスタ（小型モンスター）', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }], upgrades: [
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ランゴスタの甲殻', required: 1 }, { name: '鉄鉱石', required: 1 }, { name: 'モンスターの体液', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ランゴスタの甲殻', required: 2 }, { name: '鉄鉱石', required: 2 }, { name: 'モンスターの体液', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ランゴスタの甲殻', required: 3 }, { name: '鉄鉱石', required: 3 }, { name: 'モンスターの体液', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'ランゴスタの甲殻', required: 4 }, { name: '鉄鉱石', required: 4 }, { name: 'モンスターの体液', required: 4 }] },
  ] },
  { id: 'catalog-leather-head', name: 'レザーヘッドⅠ', type: '防具・頭', skill: 'アイテム専門家 Lv1 / 復活 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-leather-vest', name: 'レザーベストⅠ', type: '防具・胴', skill: '会心撃【属性】 Lv1（R7〜Lv2） / アイテム専門家 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-leather-gloves', name: 'レザーグラブⅠ', type: '防具・腕', skill: '一撃貫通 Lv1 / 火耐性強化 Lv1（R5〜） / 防御力DOWN耐性 Lv1（R7〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-leather-belt', name: 'レザーベルトⅠ', type: '防具・腰', skill: '火耐性強化 Lv1 / 壁登りの達人 Lv1（R5〜）', source: '—', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-leather-pants', name: 'レザーパンツⅠ', type: '防具・脚', skill: '防御力DOWN耐性 Lv1 / 一撃貫通 Lv1（R5〜、R9〜Lv2） / 弾導強化 Lv1（R7〜）', source: '採取', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2（強化）', defense: '27', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3（強化）', defense: '40', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4（強化）', defense: '48', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5（強化）', defense: '67', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6（強化）', defense: '74', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7（強化）', defense: '94', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8（強化）', defense: '108', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9（強化）', defense: '121', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10（強化）', defense: '134', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11（強化）', defense: '148', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12（強化）', defense: '161', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13（強化）', defense: '175', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14（強化）', defense: '188', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ] },
  { id: 'catalog-giena-arm', name: 'ギエナアームⅢ', type: '防具・腕', skill: '氷属性ダメージUP Lv1（R10〜Lv2） / 弱点攻撃 Lv1 / 加護 Lv1', source: 'レイギエナ（巣穴の狩猟）', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'レイギエナの逆鱗Ⅲ', required: 3 }, { name: 'レイギエナの翼膜Ⅲ', required: 3 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R9（強化）', defense: '123', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }, { name: 'レイギエナの翼膜Ⅲ', required: 3 }, { name: 'レイギエナの逆鱗Ⅲ', required: 3 }] },
    { label: 'R10（強化）', defense: '137', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの鱗Ⅳ', required: 3 }, { name: 'レイギエナの爪Ⅳ', required: 3 }, { name: 'レイギエナの翼膜Ⅳ', required: 3 }, { name: 'レイギエナの逆鱗Ⅳ', required: 3 }] },
    { label: 'R11（強化）', defense: '151', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅳ', required: 4 }, { name: 'レイギエナの爪Ⅳ', required: 4 }, { name: 'レイギエナの翼膜Ⅳ', required: 4 }, { name: 'レイギエナの逆鱗Ⅳ', required: 4 }] },
    { label: 'R12（強化）', defense: '165', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }, { name: 'レイギエナの翼膜Ⅴ', required: 4 }, { name: 'レイギエナの逆鱗Ⅴ', required: 4 }] },
    { label: 'R13（強化）', defense: '178', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }, { name: 'レイギエナの翼膜Ⅴ', required: 4 }, { name: 'レイギエナの逆鱗Ⅴ', required: 4 }] },
    { label: 'R14（強化）', defense: '192', materials: [{ name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの鱗Ⅵ', required: 4 }, { name: 'レイギエナの爪Ⅵ', required: 4 }, { name: 'レイギエナの翼膜Ⅵ', required: 4 }, { name: 'レイギエナの逆鱗Ⅵ', required: 4 }] },
  ] },
]

type CatalogMaterialInfo = { id: string; name: string; category: '狩魂玉' | 'モンスター素材' | '採取素材'; source: string }

// 素材図鑑のデータ。出典: BlueStacks の生産ガイドとゲームウィズのプケプケ装備ページ。
// 入手場所は公開ガイドで確認したものだけを載せている。2026-11-28 確認。
const catalogMaterials: CatalogMaterialInfo[] = [
  { id: 'catalog-mat-jade1', name: '狩魂玉Ⅰ', category: '狩魂玉', source: '巣穴の狩猟 難易度Ⅰ、遠征試練、調査ポイント交換、フィールド狩猟' },
  { id: 'catalog-mat-jade2', name: '狩魂玉Ⅱ', category: '狩魂玉', source: '巣穴の狩猟 難易度Ⅱ、遠征試練、調査ポイント交換、フィールド狩猟' },
  { id: 'catalog-mat-jade3', name: '狩魂玉Ⅲ', category: '狩魂玉', source: '巣穴の狩猟 難易度Ⅲ、遠征試練、調査ポイント交換、フィールド狩猟' },
  { id: 'catalog-mat-jade4', name: '狩魂玉Ⅳ', category: '狩魂玉', source: '巣穴の狩猟 難易度Ⅳ、遠征試練、調査ポイント交換、フィールド狩猟' },
  { id: 'catalog-mat-pukei-scale', name: '毒妖鳥の鱗Ⅰ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）' },
  { id: 'catalog-mat-pukei-shell', name: '毒妖鳥の甲殻Ⅰ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-pukei-quill', name: '毒妖鳥の羽根Ⅰ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：翼' },
  { id: 'catalog-mat-pukei-sac', name: '毒妖鳥の喉袋Ⅰ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-pukei-tail', name: '毒妖鳥の尻尾Ⅰ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：尻尾' },
  { id: 'catalog-mat-jagras-scale', name: '賊竜の鱗', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-jagras-hide', name: '賊竜の皮', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-jagras-claw', name: '賊竜の爪', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）・部位破壊：前脚' },
  { id: 'catalog-mat-jagras-mane', name: '賊竜のたてがみ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-malachite', name: 'マカライト鉱石', category: '採取素材', source: '鉱骸群生地、巨木の原野、物資管理所' },
  { id: 'catalog-mat-crystal', name: '大地の結晶', category: '採取素材', source: '鉱骸群生地、物資管理所' },
  { id: 'catalog-mat-iron', name: '鉄鉱石', category: '採取素材', source: '鉱骸群生地' },
  { id: 'catalog-mat-draglite', name: 'ドラグライト鉱石', category: '採取素材', source: '鉱骸群生地' },
  { id: 'catalog-mat-light', name: 'ライトクリスタル', category: '採取素材', source: '鉱骸群生地' },
  { id: 'catalog-mat-bone-s', name: '竜骨【小】', category: '採取素材', source: '鉱骸群生地' },
  { id: 'catalog-mat-bone-big', name: '太古の大骨', category: '採取素材', source: '鉱骸群生地' },
  { id: 'catalog-mat-bone-hard', name: '強固な岩骨', category: '採取素材', source: '鉱骸群生地' },
  { id: 'catalog-mat-hardwood', name: '硬木', category: '採取素材', source: '樹木群生地' },
  { id: 'catalog-mat-ironwood', name: '鉄木', category: '採取素材', source: '樹木群生地' },
  { id: 'catalog-mat-anja-scale', name: 'アンジャナフの鱗Ⅰ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-fang', name: 'アンジャナフの牙Ⅰ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-nosebone', name: 'アンジャナフの鼻骨Ⅰ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-plate', name: 'アンジャナフの逆鱗Ⅰ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-pelt', name: 'アンジャナフの毛皮Ⅰ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-tail', name: 'アンジャナフの尻尾Ⅰ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-scale', name: 'クルルヤックの鱗Ⅰ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-beak', name: 'クルルヤックの嘴Ⅰ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-hide', name: 'クルルヤックの皮Ⅰ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-jagras-scale1', name: '賊竜の鱗Ⅰ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-jagras-claw1', name: '賊竜の爪Ⅰ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-jagras-hide1', name: '賊竜の皮Ⅰ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-shell', name: 'ボルボロスの甲殻Ⅰ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-scalp', name: 'ボルボロスの頭殻Ⅰ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-claw', name: 'ボルボロスの爪Ⅰ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-ridge', name: 'ボルボロスの背甲Ⅰ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyura-scale', name: 'ジュラトドスの鱗Ⅰ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyura-fang', name: 'ジュラトドスの牙Ⅰ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyura-fin', name: 'ジュラトドスのヒレⅠ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-girros-scale', name: '痺賊竜の鱗Ⅰ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-girros-fang', name: '痺賊竜の牙Ⅰ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-girros-hood', name: '痺賊竜の頭巾殻Ⅰ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-girros-tail', name: '痺賊竜の尻尾Ⅰ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
    // --- 2026-11-28 追加：狩魂玉Ⅴ・ⅥとⅡ〜Ⅳ・新モンスター素材（102件） ---
  { id: 'catalog-mat-hunters-jade-5', name: '狩魂玉Ⅴ', category: '狩魂玉', source: '巣穴の狩猟 難易度Ⅴ、遠征試練、調査ポイント交換、フィールド狩猟' },
  { id: 'catalog-mat-hunters-jade-6', name: '狩魂玉Ⅵ', category: '狩魂玉', source: '巣穴の狩猟 難易度Ⅵ、遠征試練、調査ポイント交換、フィールド狩猟' },
  { id: 'catalog-mat-radiant-crystal', name: '輝光の結晶', category: 'モンスター素材', source: 'ルガ・エアルダ' },
  { id: 'catalog-mat-sharp-claw', name: '鋭い爪', category: 'モンスター素材', source: 'ジャグラス・シャムオス（剥ぎ取り）・調査ポイント交換' },
  { id: 'catalog-mat-monster-fluid', name: 'モンスターの体液', category: 'モンスター素材', source: '小型モンスター' },
  { id: 'catalog-mat-vespoid-shell', name: '大羽虫の甲殻', category: 'モンスター素材', source: '小型モンスター' },
  { id: 'catalog-mat-vespoid-wing', name: '大羽虫の羽', category: 'モンスター素材', source: '小型モンスター' },
  { id: 'catalog-mat-hornetaur-shell', name: 'オオスズメバチの甲殻', category: 'モンスター素材', source: '小型モンスター' },
  { id: 'catalog-mat-hornetaur-wing', name: 'オオスズメバチの羽', category: 'モンスター素材', source: '小型モンスター' },
  { id: 'catalog-mat-hornetaur-head', name: 'オオスズメバチの頭', category: 'モンスター素材', source: '小型モンスター' },
  { id: 'catalog-mat-girros-hide-1', name: '痺賊竜の皮Ⅰ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-jagras-mane-1', name: '賊竜のたてがみⅠ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyura-shell-1', name: 'ジュラトドスの甲殻Ⅰ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-feather-1', name: 'クルルヤックの羽Ⅰ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-tail-1', name: 'ボルボロスの尻尾Ⅰ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-pelt-2', name: 'アンジャナフの毛皮Ⅱ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anja-fang-2', name: 'アンジャナフの牙Ⅱ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-ridge-2', name: 'ボルボロスの背甲Ⅱ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-scalp-2', name: 'ボルボロスの頭殻Ⅱ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-girros-hide-2', name: '痺賊竜の皮Ⅱ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-girros-fang-2', name: '痺賊竜の牙Ⅱ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-scale-2', name: 'トビカガチの鱗Ⅱ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-pelt-2', name: 'トビカガチの毛皮Ⅱ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-membrane-2', name: 'トビカガチの膜Ⅱ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-claw-2', name: 'トビカガチの爪Ⅱ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-electrode-2', name: 'トビカガチの電極Ⅱ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-shell-3', name: '角竜の甲殻Ⅲ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-ridge-3', name: '角竜の背甲Ⅲ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-fang-3', name: '角竜の牙Ⅲ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-tail-shell-3', name: '角竜の尾甲Ⅲ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-twisted-horn-3', name: 'ねじれた角Ⅲ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-marrow-3', name: '角竜の骨髄Ⅲ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-scale-3', name: '浮空竜の鱗Ⅲ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-pelt-3', name: '浮空竜の毛皮Ⅲ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-membrane-3', name: '浮空竜の翼膜Ⅲ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-rubber-shell-3', name: 'ゴム質の甲殻Ⅲ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-scale-3', name: '火竜の鱗Ⅲ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-shell-3', name: '火竜の甲殻Ⅲ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-membrane-3', name: '火竜の翼膜Ⅲ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-plate-3', name: '火竜の逆鱗Ⅲ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-tail-3', name: '火竜の尻尾Ⅲ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-scale-3', name: '雌火竜の鱗Ⅲ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-shell-3', name: '雌火竜の甲殻Ⅲ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-membrane-3', name: '雌火竜の翼膜Ⅲ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-plate-3', name: '雌火竜の逆鱗Ⅲ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-spike-3', name: '雌火竜の棘Ⅲ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-scale-3', name: 'レイギエナの鱗Ⅲ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-hide-3', name: 'レイギエナの皮Ⅲ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-claw-3', name: 'レイギエナの爪Ⅲ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-plate-3', name: 'レイギエナの逆鱗Ⅲ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-membrane-3', name: 'レイギエナの翼膜Ⅲ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-tail-membrane-3', name: 'レイギエナの尾膜Ⅲ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-scale-3', name: 'オドガロンの鱗Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-fang-3', name: 'オドガロンの牙Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-plate-3', name: 'オドガロンの逆鱗Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-sinew-3', name: 'オドガロンの腱Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-claw-3', name: 'オドガロンの爪Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-tail-3', name: 'オドガロンの尻尾Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-scale-3', name: 'ラドバルキンの鱗Ⅲ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-shell-3', name: 'ラドバルキンの甲殻Ⅲ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-oil-shell-3', name: 'ラドバルキンの油殻Ⅲ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-marrow-3', name: 'ラドバルキンの骨髄Ⅲ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-dragonbone-chunk-3', name: '竜骨塊Ⅲ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-scale-3', name: 'ツィツィヤックの鱗Ⅲ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-hide-3', name: 'ツィツィヤックの皮Ⅲ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-claw-3', name: 'ツィツィヤックの爪Ⅲ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-hide-5', name: 'ツィツィヤックの皮Ⅴ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-hide-6', name: 'ツィツィヤックの皮Ⅵ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-claw-5', name: 'ツィツィヤックの爪Ⅴ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-claw-6', name: 'ツィツィヤックの爪Ⅵ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },

  { id: 'catalog-mat-tzitzi-flash-membrane-3', name: '眩鳥の発光膜Ⅲ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-pink-rathian-scale-4', name: '桜火竜の上鱗Ⅳ', category: 'モンスター素材', source: '桜火竜リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-pink-rathian-carapace-4', name: '桜火竜の堅殻Ⅳ', category: 'モンスター素材', source: '桜火竜リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-wing-membrane-4', name: '雌火竜の翼膜Ⅳ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-plate-4', name: '雌火竜の逆鱗Ⅳ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-crown-horn', name: '光稜龍の冠角', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-crown-spike', name: '光稜龍の冠棘', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-rainbow-scale', name: '光稜龍の稜石鱗', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-skyglow-stone', name: '天光蘊融石', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-crystal-orb', name: '光稜龍の剛晶玉', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-skyglow-mane', name: '天光のたてがみ', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-radiant-wingclaw', name: '光稜龍の輝翼爪', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-rainbow-shell', name: '光稜龍の重光殻', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-radiant-claw', name: '光稜龍の輝剛爪', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-ruger-tail-blade', name: '光稜龍の鋭尾棘', category: 'モンスター素材', source: 'ルガ・エアルダ（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-shell', name: '黒ディアブロスの甲殻', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-ridge', name: '黒ディアブロスの背甲', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-fang', name: '黒ディアブロスの牙', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-tail-shell', name: '黒ディアブロスの尾甲', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-twisted-horn', name: 'ねじれた角', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-great-horn', name: '大角', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-dragon-gem', name: '竜玉', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-plate', name: '黒ディアブロスの逆鱗', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-scale', name: 'ネルギガンテの鱗', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-shell', name: 'ネルギガンテの甲殻', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-carapace', name: 'ネルギガンテの堅殻', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-horn', name: 'ネルギガンテの角', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-regen-scale', name: 'ネルギガンテの再生の鱗', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-tail', name: 'ネルギガンテの尻尾', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-nergigante-gem', name: 'ネルギガンテの宝玉', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  { id: 'catalog-mat-elder-dragon-bone', name: '古龍の骨', category: 'モンスター素材', source: 'ネルギガンテ（巣穴の狩猟）' },
  // --- リオレウス・リオレイアⅡ素材（防具レシピから確認。Ⅲ素材と同じ入手先） ---
  { id: 'catalog-mat-rathalos-scale-2', name: '火竜の鱗Ⅱ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-shell-2', name: '火竜の甲殻Ⅱ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-wing-2', name: '火竜の翼膜Ⅱ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-plate-2', name: '火竜の逆鱗Ⅱ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-tail-2', name: '火竜の尻尾Ⅱ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-scale-2', name: '雌火竜の鱗Ⅱ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-shell-2', name: '雌火竜の甲殻Ⅱ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-wing-2', name: '雌火竜の翼膜Ⅱ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-plate-2', name: '雌火竜の逆鱗Ⅱ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-spike-2', name: '雌火竜の棘Ⅱ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  // --- 桜火竜リオレイア防具で使うリオレイアⅣ素材（リオハート防具レシピから確認） ---
  { id: 'catalog-mat-rathian-shell-4', name: '雌火竜の甲殻Ⅳ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-spike-4', name: '雌火竜の棘Ⅳ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-fang-3', name: 'アンジャナフの牙Ⅲ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-nosebone-2', name: 'アンジャナフの鼻骨Ⅱ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-nosebone-3', name: 'アンジャナフの鼻骨Ⅲ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-pelt-3', name: 'アンジャナフの毛皮Ⅲ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-plate-2', name: 'アンジャナフの逆鱗Ⅱ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-plate-3', name: 'アンジャナフの逆鱗Ⅲ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-scale-2', name: 'アンジャナフの鱗Ⅱ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-scale-3', name: 'アンジャナフの鱗Ⅲ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-tail-2', name: 'アンジャナフの尻尾Ⅱ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-tail-3', name: 'アンジャナフの尻尾Ⅲ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-claw-2', name: 'ボルボロスの爪Ⅱ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-claw-3', name: 'ボルボロスの爪Ⅲ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-claw-4', name: 'ボルボロスの爪Ⅳ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-ridge-3', name: 'ボルボロスの背甲Ⅲ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-ridge-4', name: 'ボルボロスの背甲Ⅳ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-scalp-3', name: 'ボルボロスの頭殻Ⅲ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-scalp-4', name: 'ボルボロスの頭殻Ⅳ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-shell-2', name: 'ボルボロスの甲殻Ⅱ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-shell-3', name: 'ボルボロスの甲殻Ⅲ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-shell-4', name: 'ボルボロスの甲殻Ⅳ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-tail-2', name: 'ボルボロスの尻尾Ⅱ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-tail-3', name: 'ボルボロスの尻尾Ⅲ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-tail-4', name: 'ボルボロスの尻尾Ⅳ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-fang-3', name: '痺賊竜の牙Ⅲ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-fang-4', name: '痺賊竜の牙Ⅳ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hide-3', name: '痺賊竜の皮Ⅲ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hide-4', name: '痺賊竜の皮Ⅳ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hood-2', name: '痺賊竜の頭巾殻Ⅱ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hood-3', name: '痺賊竜の頭巾殻Ⅲ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hood-4', name: '痺賊竜の頭巾殻Ⅳ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-scale-2', name: '痺賊竜の鱗Ⅱ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-scale-3', name: '痺賊竜の鱗Ⅲ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-scale-4', name: '痺賊竜の鱗Ⅳ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-tail-2', name: '痺賊竜の尻尾Ⅱ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-tail-3', name: '痺賊竜の尻尾Ⅲ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-tail-4', name: '痺賊竜の尻尾Ⅳ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-claw-2', name: '賊竜の爪Ⅱ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-claw-3', name: '賊竜の爪Ⅲ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-claw-4', name: '賊竜の爪Ⅳ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-hide-2', name: '賊竜の皮Ⅱ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-hide-3', name: '賊竜の皮Ⅲ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-hide-4', name: '賊竜の皮Ⅳ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-mane-2', name: '賊竜のたてがみⅡ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-mane-3', name: '賊竜のたてがみⅢ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-mane-4', name: '賊竜のたてがみⅣ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-scale-2', name: '賊竜の鱗Ⅱ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-scale-3', name: '賊竜の鱗Ⅲ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-scale-4', name: '賊竜の鱗Ⅳ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fang-2', name: 'ジュラトドスの牙Ⅱ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fang-3', name: 'ジュラトドスの牙Ⅲ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fang-4', name: 'ジュラトドスの牙Ⅳ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fin-2', name: 'ジュラトドスのヒレⅡ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fin-3', name: 'ジュラトドスのヒレⅢ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fin-4', name: 'ジュラトドスのヒレⅣ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-scale-2', name: 'ジュラトドスの鱗Ⅱ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-scale-3', name: 'ジュラトドスの鱗Ⅲ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-scale-4', name: 'ジュラトドスの鱗Ⅳ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-shell-2', name: 'ジュラトドスの甲殻Ⅱ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-shell-3', name: 'ジュラトドスの甲殻Ⅲ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-shell-4', name: 'ジュラトドスの甲殻Ⅳ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-beak-2', name: 'クルルヤックの嘴Ⅱ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-beak-3', name: 'クルルヤックの嘴Ⅲ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-beak-4', name: 'クルルヤックの嘴Ⅳ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-hide-2', name: 'クルルヤックの皮Ⅱ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-hide-3', name: 'クルルヤックの皮Ⅲ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-hide-4', name: 'クルルヤックの皮Ⅳ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-plume-2', name: 'クルルヤックの羽Ⅱ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-plume-3', name: 'クルルヤックの羽Ⅲ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-plume-4', name: 'クルルヤックの羽Ⅳ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-scale-2', name: 'クルルヤックの鱗Ⅱ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-scale-3', name: 'クルルヤックの鱗Ⅲ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-scale-4', name: 'クルルヤックの鱗Ⅳ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-pukei-pukei-quill-2', name: '毒妖鳥の羽根Ⅱ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：翼' },
  { id: 'catalog-mat-pukei-pukei-quill-3', name: '毒妖鳥の羽根Ⅲ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：翼' },
  { id: 'catalog-mat-pukei-pukei-quill-4', name: '毒妖鳥の羽根Ⅳ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：翼' },
  { id: 'catalog-mat-pukei-pukei-sac-2', name: '毒妖鳥の喉袋Ⅱ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-pukei-pukei-sac-3', name: '毒妖鳥の喉袋Ⅲ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-pukei-pukei-sac-4', name: '毒妖鳥の喉袋Ⅳ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-pukei-pukei-scale-2', name: '毒妖鳥の鱗Ⅱ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）' },
  { id: 'catalog-mat-pukei-pukei-scale-3', name: '毒妖鳥の鱗Ⅲ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）' },
  { id: 'catalog-mat-pukei-pukei-scale-4', name: '毒妖鳥の鱗Ⅳ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）' },
  { id: 'catalog-mat-pukei-pukei-shell-2', name: '毒妖鳥の甲殻Ⅱ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-pukei-pukei-shell-3', name: '毒妖鳥の甲殻Ⅲ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-pukei-pukei-shell-4', name: '毒妖鳥の甲殻Ⅳ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-pukei-pukei-tail-2', name: '毒妖鳥の尻尾Ⅱ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：尻尾' },
  { id: 'catalog-mat-pukei-pukei-tail-3', name: '毒妖鳥の尻尾Ⅲ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：尻尾' },
  { id: 'catalog-mat-pukei-pukei-tail-4', name: '毒妖鳥の尻尾Ⅳ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：尻尾' },
  { id: 'catalog-mat-tobi-kadachi-claw-3', name: 'トビカガチの爪Ⅲ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-electrode-3', name: 'トビカガチの電極Ⅲ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-membrane-3', name: 'トビカガチの膜Ⅲ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-pelt-3', name: 'トビカガチの毛皮Ⅲ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-scale-3', name: 'トビカガチの鱗Ⅲ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-ya-ku-claw-4', name: 'ツィツィヤックの爪Ⅳ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-ya-ku-hide-4', name: 'ツィツィヤックの皮Ⅳ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-ya-ku-photophore-4', name: '眩鳥の発光膜Ⅳ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-ya-ku-scale-4', name: 'ツィツィヤックの鱗Ⅳ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },

  { id: 'catalog-mat-radiant-jyura-scale-2', name: '融光種泥魚竜の鱗Ⅱ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-shell-2', name: '融光種泥魚竜の甲殻Ⅱ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-scale-3', name: '融光種泥魚竜の鱗Ⅲ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-shell-3', name: '融光種泥魚竜の甲殻Ⅲ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-scale-4', name: '融光種泥魚竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-shell-4', name: '融光種泥魚竜の甲殻Ⅳ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-scale-5', name: '融光種泥魚竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-shell-5', name: '融光種泥魚竜の甲殻Ⅴ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-scale-6', name: '融光種泥魚竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-shell-6', name: '融光種泥魚竜の甲殻Ⅵ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-pelt-3', name: '融光種飛雷竜の毛皮Ⅲ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-membrane-3', name: '融光種飛雷竜の皮膜Ⅲ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-pelt-4', name: '融光種飛雷竜の毛皮Ⅳ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-membrane-4', name: '融光種飛雷竜の皮膜Ⅳ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-legiana-hide-4', name: 'レイギエナの皮Ⅳ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-claw-4', name: 'レイギエナの爪Ⅳ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-radiant-tobi-pelt-5', name: '融光種飛雷竜の毛皮Ⅴ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-membrane-5', name: '融光種飛雷竜の皮膜Ⅴ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-legiana-hide-5', name: 'レイギエナの皮Ⅴ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-claw-5', name: 'レイギエナの爪Ⅴ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-radiant-tobi-pelt-6', name: '融光種飛雷竜の毛皮Ⅵ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-membrane-6', name: '融光種飛雷竜の皮膜Ⅵ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-legiana-hide-6', name: 'レイギエナの皮Ⅵ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-claw-6', name: 'レイギエナの爪Ⅵ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-radiant-pink-rathian-scale-5', name: '融光種桜火竜の上鱗Ⅴ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pink-rathian-carapace-5', name: '融光種桜火竜の堅殻Ⅴ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-plate-5', name: '融光種雌火竜の逆鱗Ⅴ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-shell-5', name: '融光種雌火竜の甲殻Ⅴ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-wing-membrane-5', name: '融光種雌火竜の翼膜Ⅴ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-scale-5', name: '融光種火竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-wing-membrane-5', name: '融光種火竜の翼膜Ⅴ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-plate-5', name: '融光種火竜の逆鱗Ⅴ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-shell-5', name: '融光種火竜の甲殻Ⅴ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-scale-5', name: '融光種風漂竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-hide-5', name: '融光種風漂竜の皮Ⅴ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pink-rathian-scale-6', name: '融光種桜火竜の上鱗Ⅵ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pink-rathian-carapace-6', name: '融光種桜火竜の堅殻Ⅵ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-plate-6', name: '融光種雌火竜の逆鱗Ⅵ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-shell-6', name: '融光種雌火竜の甲殻Ⅵ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-wing-membrane-6', name: '融光種雌火竜の翼膜Ⅵ', category: 'モンスター素材', source: '融光種桜火竜リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-scale-6', name: '融光種火竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-wing-membrane-6', name: '融光種火竜の翼膜Ⅵ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-plate-6', name: '融光種火竜の逆鱗Ⅵ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-shell-6', name: '融光種火竜の甲殻Ⅵ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-scale-6', name: '融光種風漂竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-hide-6', name: '融光種風漂竜の皮Ⅵ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-scale-4', name: '融光種眩鳥の鱗Ⅳ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-hide-4', name: '融光種眩鳥の皮Ⅳ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-scale-5', name: '融光種眩鳥の鱗Ⅴ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-hide-5', name: '融光種眩鳥の皮Ⅴ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-scale-6', name: '融光種眩鳥の鱗Ⅵ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-hide-6', name: '融光種眩鳥の皮Ⅵ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-scale-3', name: '融光種痺賊竜の鱗Ⅲ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-fang-3', name: '融光種痺賊竜の牙Ⅲ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hood-3', name: '融光種痺賊竜の頭巾殻Ⅲ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-tail-3', name: '融光種痺賊竜の尻尾Ⅲ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-scale-4', name: '融光種痺賊竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-fang-4', name: '融光種痺賊竜の牙Ⅳ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hood-4', name: '融光種痺賊竜の頭巾殻Ⅳ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-tail-4', name: '融光種痺賊竜の尻尾Ⅳ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-scale-5', name: '融光種痺賊竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-fang-5', name: '融光種痺賊竜の牙Ⅴ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hood-5', name: '融光種痺賊竜の頭巾殻Ⅴ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-tail-5', name: '融光種痺賊竜の尻尾Ⅴ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-scale-6', name: '融光種痺賊竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-fang-6', name: '融光種痺賊竜の牙Ⅵ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hood-6', name: '融光種痺賊竜の頭巾殻Ⅵ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-tail-6', name: '融光種痺賊竜の尻尾Ⅵ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-black-diablos-carapace-6', name: '黒角竜の堅殻Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-horn-6', name: '上質な黒巻き角Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-marrow-6', name: '角竜の骨髄Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-fang-6', name: '角竜の牙Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-tail-shell-6', name: '角竜の尾甲Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-scale-4', name: '火竜の鱗Ⅳ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-scale-5', name: '火竜の鱗Ⅴ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-scale-6', name: '火竜の鱗Ⅵ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-shell-4', name: '火竜の甲殻Ⅳ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-shell-5', name: '火竜の甲殻Ⅴ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-shell-6', name: '火竜の甲殻Ⅵ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-scale-3', name: '惨爪竜の鱗Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-scale-4', name: '惨爪竜の鱗Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-scale-5', name: '惨爪竜の鱗Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-scale-6', name: '惨爪竜の鱗Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-hard-sinew-3', name: '惨爪竜の硬筋Ⅲ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-hard-sinew-4', name: '惨爪竜の硬筋Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-hard-sinew-5', name: '惨爪竜の硬筋Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-sanzoryu-hard-sinew-6', name: '惨爪竜の硬筋Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-shell-4', name: '角竜の甲殻Ⅳ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-shell-5', name: '角竜の甲殻Ⅴ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-shell-6', name: '角竜の甲殻Ⅵ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-fang-4', name: '角竜の牙Ⅳ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-fang-5', name: '角竜の牙Ⅴ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-radiant-legiana-claw-5', name: '融光種風漂竜の爪Ⅴ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-claw-6', name: '融光種風漂竜の爪Ⅵ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-kantaros-shell', name: 'カンタロスの甲殻', category: 'モンスター素材', source: 'カンタロス（小型モンスター）' },
  { id: 'catalog-mat-kantaros-wing', name: 'カンタロスの羽', category: 'モンスター素材', source: 'カンタロス（小型モンスター）' },
  { id: 'catalog-mat-kantaros-head', name: 'カンタロスの頭', category: 'モンスター素材', source: 'カンタロス（小型モンスター）' },
  { id: 'catalog-mat-radiant-girros-hide-3', name: '融光種痺賊竜の皮Ⅲ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hide-4', name: '融光種痺賊竜の皮Ⅳ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hide-5', name: '融光種痺賊竜の皮Ⅴ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-girros-hide-6', name: '融光種痺賊竜の皮Ⅵ', category: 'モンスター素材', source: '融光種ドスギルオス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-hide-2', name: '融光種掻鳥の皮Ⅱ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-hide-3', name: '融光種掻鳥の皮Ⅲ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-hide-4', name: '融光種掻鳥の皮Ⅳ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-hide-5', name: '融光種掻鳥の皮Ⅴ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-hide-6', name: '融光種掻鳥の皮Ⅵ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-shell-2', name: '融光種土砂竜の甲殻Ⅱ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-shell-3', name: '融光種土砂竜の甲殻Ⅲ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-shell-4', name: '融光種土砂竜の甲殻Ⅳ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-shell-5', name: '融光種土砂竜の甲殻Ⅴ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-shell-6', name: '融光種土砂竜の甲殻Ⅵ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-ridge-2', name: '融光種土砂竜の背甲Ⅱ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-ridge-3', name: '融光種土砂竜の背甲Ⅲ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-ridge-4', name: '融光種土砂竜の背甲Ⅳ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-ridge-5', name: '融光種土砂竜の背甲Ⅴ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-ridge-6', name: '融光種土砂竜の背甲Ⅵ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-pelt-4', name: '融光種浮空竜の毛皮Ⅳ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-pelt-5', name: '融光種浮空竜の毛皮Ⅴ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-pelt-6', name: '融光種浮空竜の毛皮Ⅵ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-scale-4', name: '融光種浮空竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-scale-5', name: '融光種浮空竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-scale-6', name: '融光種浮空竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-shell-4', name: '融光種ゴム質の甲殻Ⅳ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-shell-5', name: '融光種ゴム質の甲殻Ⅴ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-shell-6', name: '融光種ゴム質の甲殻Ⅵ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-scale-1', name: '融光種毒妖鳥の鱗Ⅰ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-scale-2', name: '融光種毒妖鳥の鱗Ⅱ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-scale-3', name: '融光種毒妖鳥の鱗Ⅲ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-scale-4', name: '融光種毒妖鳥の鱗Ⅳ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-scale-5', name: '融光種毒妖鳥の鱗Ⅴ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-scale-6', name: '融光種毒妖鳥の鱗Ⅵ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-shell-1', name: '融光種毒妖鳥の甲殻Ⅰ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-shell-2', name: '融光種毒妖鳥の甲殻Ⅱ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-shell-3', name: '融光種毒妖鳥の甲殻Ⅲ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-shell-4', name: '融光種毒妖鳥の甲殻Ⅳ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-shell-5', name: '融光種毒妖鳥の甲殻Ⅴ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-shell-6', name: '融光種毒妖鳥の甲殻Ⅵ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-scale-3', name: '融光種飛雷竜の鱗Ⅲ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-scale-4', name: '融光種飛雷竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-scale-5', name: '融光種飛雷竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-scale-6', name: '融光種飛雷竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-claw-3', name: '融光種飛雷竜の爪Ⅲ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-claw-4', name: '融光種飛雷竜の爪Ⅳ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-claw-5', name: '融光種飛雷竜の爪Ⅴ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-claw-6', name: '融光種飛雷竜の爪Ⅵ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-anjanath-pelt-4', name: 'アンジャナフの毛皮Ⅳ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-pelt-5', name: 'アンジャナフの毛皮Ⅴ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-pelt-6', name: 'アンジャナフの毛皮Ⅵ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-fang-4', name: 'アンジャナフの牙Ⅳ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-fang-5', name: 'アンジャナフの牙Ⅴ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-fang-6', name: 'アンジャナフの牙Ⅵ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-ridge-5', name: 'ボルボロスの背甲Ⅴ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-ridge-6', name: 'ボルボロスの背甲Ⅵ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-scalp-5', name: 'ボルボロスの頭殻Ⅴ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-scalp-6', name: 'ボルボロスの頭殻Ⅵ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hide-5', name: '痺賊竜の皮Ⅴ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hide-6', name: '痺賊竜の皮Ⅵ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-fang-5', name: '痺賊竜の牙Ⅴ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-fang-6', name: '痺賊竜の牙Ⅵ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-radiant-anjanath-scale-2', name: '融光種蛮顎竜の鱗Ⅱ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-scale-3', name: '融光種蛮顎竜の鱗Ⅲ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-scale-4', name: '融光種蛮顎竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-scale-5', name: '融光種蛮顎竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-scale-6', name: '融光種蛮顎竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-fang-2', name: '融光種蛮顎竜の牙Ⅱ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-fang-3', name: '融光種蛮顎竜の牙Ⅲ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-fang-4', name: '融光種蛮顎竜の牙Ⅳ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-fang-5', name: '融光種蛮顎竜の牙Ⅴ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-fang-6', name: '融光種蛮顎竜の牙Ⅵ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-nosebone-2', name: '融光種蛮顎竜の鼻骨Ⅱ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-nosebone-3', name: '融光種蛮顎竜の鼻骨Ⅲ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-nosebone-4', name: '融光種蛮顎竜の鼻骨Ⅳ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-nosebone-5', name: '融光種蛮顎竜の鼻骨Ⅴ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-nosebone-6', name: '融光種蛮顎竜の鼻骨Ⅵ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-plate-2', name: '融光種蛮顎竜の逆鱗Ⅱ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-plate-3', name: '融光種蛮顎竜の逆鱗Ⅲ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-plate-4', name: '融光種蛮顎竜の逆鱗Ⅳ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-plate-5', name: '融光種蛮顎竜の逆鱗Ⅴ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-plate-6', name: '融光種蛮顎竜の逆鱗Ⅵ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-pelt-2', name: '融光種蛮顎竜の毛皮Ⅱ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-pelt-3', name: '融光種蛮顎竜の毛皮Ⅲ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-pelt-4', name: '融光種蛮顎竜の毛皮Ⅳ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-pelt-5', name: '融光種蛮顎竜の毛皮Ⅴ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-pelt-6', name: '融光種蛮顎竜の毛皮Ⅵ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-tail-2', name: '融光種蛮顎竜の尻尾Ⅱ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-tail-3', name: '融光種蛮顎竜の尻尾Ⅲ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-tail-4', name: '融光種蛮顎竜の尻尾Ⅳ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-tail-5', name: '融光種蛮顎竜の尻尾Ⅴ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-anjanath-tail-6', name: '融光種蛮顎竜の尻尾Ⅵ', category: 'モンスター素材', source: '融光種アンジャナフ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-scale-1', name: '融光種賊竜の鱗Ⅰ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-scale-2', name: '融光種賊竜の鱗Ⅱ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-scale-3', name: '融光種賊竜の鱗Ⅲ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-scale-4', name: '融光種賊竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-scale-5', name: '融光種賊竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-scale-6', name: '融光種賊竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-mane-1', name: '融光種賊竜のたてがみⅠ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-mane-2', name: '融光種賊竜のたてがみⅡ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-mane-3', name: '融光種賊竜のたてがみⅢ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-mane-4', name: '融光種賊竜のたてがみⅣ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-mane-5', name: '融光種賊竜のたてがみⅤ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-mane-6', name: '融光種賊竜のたてがみⅥ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-hide-1', name: '融光種賊竜の皮Ⅰ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-hide-2', name: '融光種賊竜の皮Ⅱ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-hide-3', name: '融光種賊竜の皮Ⅲ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-hide-4', name: '融光種賊竜の皮Ⅳ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-hide-5', name: '融光種賊竜の皮Ⅴ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-hide-6', name: '融光種賊竜の皮Ⅵ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-claw-1', name: '融光種賊竜の爪Ⅰ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-claw-2', name: '融光種賊竜の爪Ⅱ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-claw-3', name: '融光種賊竜の爪Ⅲ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-claw-4', name: '融光種賊竜の爪Ⅳ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-claw-5', name: '融光種賊竜の爪Ⅴ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jagras-claw-6', name: '融光種賊竜の爪Ⅵ', category: 'モンスター素材', source: '融光種ドスジャグラス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-scale-4', name: '融光種惨爪竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-scale-5', name: '融光種惨爪竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-scale-6', name: '融光種惨爪竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-fang-4', name: '融光種惨爪竜の牙Ⅳ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-fang-5', name: '融光種惨爪竜の牙Ⅴ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-fang-6', name: '融光種惨爪竜の牙Ⅵ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-plate-4', name: '融光種惨爪竜の逆鱗Ⅳ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-plate-5', name: '融光種惨爪竜の逆鱗Ⅴ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-plate-6', name: '融光種惨爪竜の逆鱗Ⅵ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-hard-sinew-4', name: '融光種惨爪竜の硬筋Ⅳ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-hard-sinew-5', name: '融光種惨爪竜の硬筋Ⅴ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-hard-sinew-6', name: '融光種惨爪竜の硬筋Ⅵ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-claw-4', name: '融光種惨爪竜の爪Ⅳ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-claw-5', name: '融光種惨爪竜の爪Ⅴ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-claw-6', name: '融光種惨爪竜の爪Ⅵ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-tail-4', name: '融光種惨爪竜の尻尾Ⅳ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-tail-5', name: '融光種惨爪竜の尻尾Ⅴ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-odogaron-tail-6', name: '融光種惨爪竜の尻尾Ⅵ', category: 'モンスター素材', source: '融光種オドガロン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-shell-5', name: '融光種角竜の甲殻Ⅴ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-shell-6', name: '融光種角竜の甲殻Ⅵ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-ridge-5', name: '融光種角竜の背甲Ⅴ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-ridge-6', name: '融光種角竜の背甲Ⅵ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-fang-5', name: '融光種角竜の牙Ⅴ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-fang-6', name: '融光種角竜の牙Ⅵ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-tail-shell-5', name: '融光種角竜の尾甲Ⅴ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-tail-shell-6', name: '融光種角竜の尾甲Ⅵ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-marrow-5', name: '融光種角竜の骨髄Ⅴ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-marrow-6', name: '融光種角竜の骨髄Ⅵ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-twisted-horn-5', name: '融光種ねじれた角Ⅴ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-diablos-twisted-horn-6', name: '融光種ねじれた角Ⅵ', category: 'モンスター素材', source: '融光種ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-shell-1', name: '融光種雌火竜の甲殻Ⅰ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-shell-2', name: '融光種雌火竜の甲殻Ⅱ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-shell-3', name: '融光種雌火竜の甲殻Ⅲ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-shell-4', name: '融光種雌火竜の甲殻Ⅳ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-scale-1', name: '融光種雌火竜の鱗Ⅰ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-scale-2', name: '融光種雌火竜の鱗Ⅱ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-scale-3', name: '融光種雌火竜の鱗Ⅲ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-scale-4', name: '融光種雌火竜の鱗Ⅳ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-scale-5', name: '融光種雌火竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-scale-6', name: '融光種雌火竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-wing-membrane-1', name: '融光種雌火竜の翼膜Ⅰ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-wing-membrane-2', name: '融光種雌火竜の翼膜Ⅱ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-wing-membrane-3', name: '融光種雌火竜の翼膜Ⅲ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-wing-membrane-4', name: '融光種雌火竜の翼膜Ⅳ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-plate-1', name: '融光種雌火竜の逆鱗Ⅰ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-plate-2', name: '融光種雌火竜の逆鱗Ⅱ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-plate-3', name: '融光種雌火竜の逆鱗Ⅲ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-plate-4', name: '融光種雌火竜の逆鱗Ⅳ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-spike-1', name: '融光種雌火竜の棘Ⅰ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-spike-2', name: '融光種雌火竜の棘Ⅱ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-spike-3', name: '融光種雌火竜の棘Ⅲ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-spike-4', name: '融光種雌火竜の棘Ⅳ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-spike-5', name: '融光種雌火竜の棘Ⅴ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathian-spike-6', name: '融光種雌火竜の棘Ⅵ', category: 'モンスター素材', source: '融光種リオレイア（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-scale-5', name: '融光種骨鎚竜の鱗Ⅴ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-scale-6', name: '融光種骨鎚竜の鱗Ⅵ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-shell-5', name: '融光種骨鎚竜の甲殻Ⅴ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-shell-6', name: '融光種骨鎚竜の甲殻Ⅵ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-oil-shell-5', name: '融光種骨鎚竜の黒油殻Ⅴ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-oil-shell-6', name: '融光種骨鎚竜の黒油殻Ⅵ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-marrow-5', name: '融光種骨鎚竜の骨髄Ⅴ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-marrow-6', name: '融光種骨鎚竜の骨髄Ⅵ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-dragonbone-chunk-5', name: '融光種竜骨塊Ⅴ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-radobaan-dragonbone-chunk-6', name: '融光種竜骨塊Ⅵ', category: 'モンスター素材', source: '融光種ラドバルキン（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-black-diablos-carapace-6', name: '融光種黒角竜の堅殻Ⅵ', category: 'モンスター素材', source: '融光種黒ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-black-diablos-upper-twisted-horn-6', name: '融光種黒角竜の上ねじれた角Ⅵ', category: 'モンスター素材', source: '融光種黒ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-black-diablos-hard-shell-6', name: '融光種黒角竜の堅甲Ⅵ', category: 'モンスター素材', source: '融光種黒ディアブロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-tail-5', name: '融光種火竜の尻尾Ⅴ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-rathalos-tail-6', name: '融光種火竜の尻尾Ⅵ', category: 'モンスター素材', source: '融光種リオレウス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-wing-membrane-5', name: '融光種風漂竜の翼膜Ⅴ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-wing-membrane-6', name: '融光種風漂竜の翼膜Ⅵ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-plate-5', name: '融光種風漂竜の逆鱗Ⅴ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-plate-6', name: '融光種風漂竜の逆鱗Ⅵ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-tail-membrane-5', name: '融光種風漂竜の尾膜Ⅴ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-legiana-tail-membrane-6', name: '融光種風漂竜の尾膜Ⅵ', category: 'モンスター素材', source: '融光種レイギエナ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-claw-4', name: '融光種眩鳥の爪Ⅳ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-claw-5', name: '融光種眩鳥の爪Ⅴ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-claw-6', name: '融光種眩鳥の爪Ⅵ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-flash-membrane-4', name: '融光種眩鳥の発光膜Ⅳ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-flash-membrane-5', name: '融光種眩鳥の発光膜Ⅴ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tzitzi-flash-membrane-6', name: '融光種眩鳥の発光膜Ⅵ', category: 'モンスター素材', source: '融光種ツィツィヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fang-2', name: '融光種泥魚竜の牙Ⅱ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fang-3', name: '融光種泥魚竜の牙Ⅲ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fang-4', name: '融光種泥魚竜の牙Ⅳ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fang-5', name: '融光種泥魚竜の牙Ⅴ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fang-6', name: '融光種泥魚竜の牙Ⅵ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fin-2', name: '融光種泥魚竜のヒレⅡ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fin-3', name: '融光種泥魚竜のヒレⅢ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fin-4', name: '融光種泥魚竜のヒレⅣ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fin-5', name: '融光種泥魚竜のヒレⅤ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-jyura-fin-6', name: '融光種泥魚竜のヒレⅥ', category: 'モンスター素材', source: '融光種ジュラトドス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-electrode-needle-3', name: '融光種飛雷竜の電極針Ⅲ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-electrode-needle-4', name: '融光種飛雷竜の電極針Ⅳ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-electrode-needle-5', name: '融光種飛雷竜の電極針Ⅴ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-tobi-electrode-needle-6', name: '融光種飛雷竜の電極針Ⅵ', category: 'モンスター素材', source: '融光種トビカガチ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-scale-2', name: '融光種掻鳥の鱗Ⅱ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-scale-3', name: '融光種掻鳥の鱗Ⅲ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-scale-4', name: '融光種掻鳥の鱗Ⅳ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-scale-5', name: '融光種掻鳥の鱗Ⅴ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-scale-6', name: '融光種掻鳥の鱗Ⅵ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-beak-2', name: '融光種掻鳥のクチバシⅡ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-beak-3', name: '融光種掻鳥のクチバシⅢ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-beak-4', name: '融光種掻鳥のクチバシⅣ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-beak-5', name: '融光種掻鳥のクチバシⅤ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-beak-6', name: '融光種掻鳥のクチバシⅥ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-plume-2', name: '融光種掻鳥の飾り羽Ⅱ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-plume-3', name: '融光種掻鳥の飾り羽Ⅲ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-plume-4', name: '融光種掻鳥の飾り羽Ⅳ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-plume-5', name: '融光種掻鳥の飾り羽Ⅴ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-kulu-plume-6', name: '融光種掻鳥の飾り羽Ⅵ', category: 'モンスター素材', source: '融光種クルルヤック（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-head-shell-2', name: '融光種土砂竜の頭殻Ⅱ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-head-shell-3', name: '融光種土砂竜の頭殻Ⅲ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-head-shell-4', name: '融光種土砂竜の頭殻Ⅳ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-head-shell-5', name: '融光種土砂竜の頭殻Ⅴ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-head-shell-6', name: '融光種土砂竜の頭殻Ⅵ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-claw-2', name: '融光種土砂竜の爪Ⅱ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-claw-3', name: '融光種土砂竜の爪Ⅲ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-claw-4', name: '融光種土砂竜の爪Ⅳ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-claw-5', name: '融光種土砂竜の爪Ⅴ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-claw-6', name: '融光種土砂竜の爪Ⅵ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-tail-2', name: '融光種土砂竜の尻尾Ⅱ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-tail-3', name: '融光種土砂竜の尻尾Ⅲ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-tail-4', name: '融光種土砂竜の尻尾Ⅳ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-tail-5', name: '融光種土砂竜の尻尾Ⅴ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-barroth-tail-6', name: '融光種土砂竜の尻尾Ⅵ', category: 'モンスター素材', source: '融光種ボルボロス（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-wing-membrane-4', name: '融光種浮空竜の翼膜Ⅳ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-wing-membrane-5', name: '融光種浮空竜の翼膜Ⅴ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-paolumu-wing-membrane-6', name: '融光種浮空竜の翼膜Ⅵ', category: 'モンスター素材', source: '融光種パオウルムー（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-sac-1', name: '融光種毒妖鳥の喉袋Ⅰ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-sac-2', name: '融光種毒妖鳥の喉袋Ⅱ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-sac-3', name: '融光種毒妖鳥の喉袋Ⅲ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-sac-4', name: '融光種毒妖鳥の喉袋Ⅳ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-sac-5', name: '融光種毒妖鳥の喉袋Ⅴ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-sac-6', name: '融光種毒妖鳥の喉袋Ⅵ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-quill-1', name: '融光種毒妖鳥の羽根Ⅰ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-quill-2', name: '融光種毒妖鳥の羽根Ⅱ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-quill-3', name: '融光種毒妖鳥の羽根Ⅲ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-quill-4', name: '融光種毒妖鳥の羽根Ⅳ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-quill-5', name: '融光種毒妖鳥の羽根Ⅴ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-quill-6', name: '融光種毒妖鳥の羽根Ⅵ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-tail-1', name: '融光種毒妖鳥の尻尾Ⅰ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-tail-2', name: '融光種毒妖鳥の尻尾Ⅱ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-tail-3', name: '融光種毒妖鳥の尻尾Ⅲ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-tail-4', name: '融光種毒妖鳥の尻尾Ⅳ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-tail-5', name: '融光種毒妖鳥の尻尾Ⅴ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },
  { id: 'catalog-mat-radiant-pukei-tail-6', name: '融光種毒妖鳥の尻尾Ⅵ', category: 'モンスター素材', source: '融光種プケプケ（調査の旅で解放）' },  { id: 'catalog-mat-pink-rathian-scale-5', name: '桜火竜の上鱗Ⅴ', category: 'モンスター素材', source: '桜火竜リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-pink-rathian-scale-6', name: '桜火竜の上鱗Ⅵ', category: 'モンスター素材', source: '桜火竜リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-pink-rathian-carapace-5', name: '桜火竜の堅殻Ⅴ', category: 'モンスター素材', source: '桜火竜リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-pink-rathian-carapace-6', name: '桜火竜の堅殻Ⅵ', category: 'モンスター素材', source: '桜火竜リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-plate-5', name: '雌火竜の逆鱗Ⅴ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-plate-6', name: '雌火竜の逆鱗Ⅵ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-shell-5', name: '雌火竜の甲殻Ⅴ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-shell-6', name: '雌火竜の甲殻Ⅵ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-spike-5', name: '雌火竜の棘Ⅴ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-spike-6', name: '雌火竜の棘Ⅵ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-wing-membrane-5', name: '雌火竜の翼膜Ⅴ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-wing-membrane-6', name: '雌火竜の翼膜Ⅵ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-scale-5', name: 'ジュラトドスの鱗Ⅴ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-scale-6', name: 'ジュラトドスの鱗Ⅵ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-shell-5', name: 'ジュラトドスの甲殻Ⅴ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-shell-6', name: 'ジュラトドスの甲殻Ⅵ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },

  { id: 'catalog-mat-langosta-shell', name: 'ランゴスタの甲殻', category: 'モンスター素材', source: 'ランゴスタ（小型モンスター）' },
  { id: 'catalog-mat-langosta-wing', name: 'ランゴスタの羽', category: 'モンスター素材', source: 'ランゴスタ（小型モンスター）' },
  { id: 'catalog-mat-legiana-scale-4', name: 'レイギエナの鱗Ⅳ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-plate-4', name: 'レイギエナの逆鱗Ⅳ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-membrane-4', name: 'レイギエナの翼膜Ⅳ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-scale-5', name: 'レイギエナの鱗Ⅴ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-plate-5', name: 'レイギエナの逆鱗Ⅴ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-membrane-5', name: 'レイギエナの翼膜Ⅴ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-scale-6', name: 'レイギエナの鱗Ⅵ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-plate-6', name: 'レイギエナの逆鱗Ⅵ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-membrane-6', name: 'レイギエナの翼膜Ⅵ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  // push204: 素材図鑑に不足していた高ティア素材144種を追加（「竜骨」は未確認のため除外）
  { id: 'catalog-mat-odogaron-tail-4', name: 'オドガロンの尻尾Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-tail-5', name: 'オドガロンの尻尾Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-tail-6', name: 'オドガロンの尻尾Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-claw-4', name: 'オドガロンの爪Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-claw-5', name: 'オドガロンの爪Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-claw-6', name: 'オドガロンの爪Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-fang-4', name: 'オドガロンの牙Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-fang-5', name: 'オドガロンの牙Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-fang-6', name: 'オドガロンの牙Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-sinew-4', name: 'オドガロンの腱Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-sinew-5', name: 'オドガロンの腱Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-sinew-6', name: 'オドガロンの腱Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-plate-4', name: 'オドガロンの逆鱗Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-plate-5', name: 'オドガロンの逆鱗Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-plate-6', name: 'オドガロンの逆鱗Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-scale-4', name: 'オドガロンの鱗Ⅳ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-scale-5', name: 'オドガロンの鱗Ⅴ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },
  { id: 'catalog-mat-odogaron-scale-6', name: 'オドガロンの鱗Ⅵ', category: 'モンスター素材', source: 'オドガロン（巣穴の狩猟）' },

  { id: 'catalog-mat-tobi-kadachi-pelt-4', name: 'トビカガチの毛皮Ⅳ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-pelt-5', name: 'トビカガチの毛皮Ⅴ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-pelt-6', name: 'トビカガチの毛皮Ⅵ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-claw-4', name: 'トビカガチの爪Ⅳ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-claw-5', name: 'トビカガチの爪Ⅴ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-claw-6', name: 'トビカガチの爪Ⅵ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-membrane-4', name: 'トビカガチの膜Ⅳ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-membrane-5', name: 'トビカガチの膜Ⅴ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-membrane-6', name: 'トビカガチの膜Ⅵ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-electrode-4', name: 'トビカガチの電極Ⅳ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-electrode-5', name: 'トビカガチの電極Ⅴ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-electrode-6', name: 'トビカガチの電極Ⅵ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-scale-4', name: 'トビカガチの鱗Ⅳ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-scale-5', name: 'トビカガチの鱗Ⅴ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },
  { id: 'catalog-mat-tobi-kadachi-scale-6', name: 'トビカガチの鱗Ⅵ', category: 'モンスター素材', source: 'トビカガチ（巣穴の狩猟）' },

  { id: 'catalog-mat-radobaan-oil-shell-4', name: 'ラドバルキンの油殻Ⅳ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-oil-shell-5', name: 'ラドバルキンの油殻Ⅴ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-oil-shell-6', name: 'ラドバルキンの油殻Ⅵ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-shell-4', name: 'ラドバルキンの甲殻Ⅳ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-shell-5', name: 'ラドバルキンの甲殻Ⅴ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-shell-6', name: 'ラドバルキンの甲殻Ⅵ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-marrow-4', name: 'ラドバルキンの骨髄Ⅳ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-marrow-5', name: 'ラドバルキンの骨髄Ⅴ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-marrow-6', name: 'ラドバルキンの骨髄Ⅵ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-scale-4', name: 'ラドバルキンの鱗Ⅳ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-scale-5', name: 'ラドバルキンの鱗Ⅴ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-radobaan-scale-6', name: 'ラドバルキンの鱗Ⅵ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-dragonbone-chunk-4', name: '竜骨塊Ⅳ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-dragonbone-chunk-5', name: '竜骨塊Ⅴ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },
  { id: 'catalog-mat-dragonbone-chunk-6', name: '竜骨塊Ⅵ', category: 'モンスター素材', source: 'ラドバルキン（巣穴の狩猟）' },

  { id: 'catalog-mat-anjanath-tail-4', name: 'アンジャナフの尻尾Ⅳ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-tail-5', name: 'アンジャナフの尻尾Ⅴ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-tail-6', name: 'アンジャナフの尻尾Ⅵ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-plate-4', name: 'アンジャナフの逆鱗Ⅳ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-plate-5', name: 'アンジャナフの逆鱗Ⅴ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-plate-6', name: 'アンジャナフの逆鱗Ⅵ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-scale-4', name: 'アンジャナフの鱗Ⅳ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-scale-5', name: 'アンジャナフの鱗Ⅴ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-scale-6', name: 'アンジャナフの鱗Ⅵ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-nosebone-4', name: 'アンジャナフの鼻骨Ⅳ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-nosebone-5', name: 'アンジャナフの鼻骨Ⅴ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },
  { id: 'catalog-mat-anjanath-nosebone-6', name: 'アンジャナフの鼻骨Ⅵ', category: 'モンスター素材', source: 'アンジャナフ（巣穴の狩猟）' },

  { id: 'catalog-mat-rubber-shell-4', name: 'ゴム質の甲殻Ⅳ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-rubber-shell-5', name: 'ゴム質の甲殻Ⅴ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-rubber-shell-6', name: 'ゴム質の甲殻Ⅵ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-pelt-4', name: '浮空竜の毛皮Ⅳ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-pelt-5', name: '浮空竜の毛皮Ⅴ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-pelt-6', name: '浮空竜の毛皮Ⅵ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-membrane-4', name: '浮空竜の翼膜Ⅳ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-membrane-5', name: '浮空竜の翼膜Ⅴ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-membrane-6', name: '浮空竜の翼膜Ⅵ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-scale-4', name: '浮空竜の鱗Ⅳ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-scale-5', name: '浮空竜の鱗Ⅴ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },
  { id: 'catalog-mat-floating-scale-6', name: '浮空竜の鱗Ⅵ', category: 'モンスター素材', source: 'パオウルムー（巣穴の狩猟）' },

  { id: 'catalog-mat-rathalos-tail-4', name: '火竜の尻尾Ⅳ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-tail-5', name: '火竜の尻尾Ⅴ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-tail-6', name: '火竜の尻尾Ⅵ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-membrane-4', name: '火竜の翼膜Ⅳ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-membrane-5', name: '火竜の翼膜Ⅴ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-membrane-6', name: '火竜の翼膜Ⅵ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-plate-4', name: '火竜の逆鱗Ⅳ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-plate-5', name: '火竜の逆鱗Ⅴ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },
  { id: 'catalog-mat-rathalos-plate-6', name: '火竜の逆鱗Ⅵ', category: 'モンスター素材', source: 'リオレウス（巣穴の狩猟）' },

  { id: 'catalog-mat-kulu-ya-ku-beak-5', name: 'クルルヤックの嘴Ⅴ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-beak-6', name: 'クルルヤックの嘴Ⅵ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-hide-5', name: 'クルルヤックの皮Ⅴ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-hide-6', name: 'クルルヤックの皮Ⅵ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-plume-5', name: 'クルルヤックの羽Ⅴ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-plume-6', name: 'クルルヤックの羽Ⅵ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-scale-5', name: 'クルルヤックの鱗Ⅴ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-kulu-ya-ku-scale-6', name: 'クルルヤックの鱗Ⅵ', category: 'モンスター素材', source: 'クルルヤック（巣穴の狩猟）' },

  { id: 'catalog-mat-barroth-tail-5', name: 'ボルボロスの尻尾Ⅴ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-tail-6', name: 'ボルボロスの尻尾Ⅵ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-claw-5', name: 'ボルボロスの爪Ⅴ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-claw-6', name: 'ボルボロスの爪Ⅵ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-shell-5', name: 'ボルボロスの甲殻Ⅴ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },
  { id: 'catalog-mat-barroth-shell-6', name: 'ボルボロスの甲殻Ⅵ', category: 'モンスター素材', source: 'ボルボロス（巣穴の狩猟）' },

  { id: 'catalog-mat-great-girros-tail-5', name: '痺賊竜の尻尾Ⅴ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-tail-6', name: '痺賊竜の尻尾Ⅵ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hood-5', name: '痺賊竜の頭巾殻Ⅴ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-hood-6', name: '痺賊竜の頭巾殻Ⅵ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-scale-5', name: '痺賊竜の鱗Ⅴ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-girros-scale-6', name: '痺賊竜の鱗Ⅵ', category: 'モンスター素材', source: 'ドスギルオス（巣穴の狩猟）' },

  { id: 'catalog-mat-jyuratodus-fin-5', name: 'ジュラトドスのヒレⅤ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fin-6', name: 'ジュラトドスのヒレⅥ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fang-5', name: 'ジュラトドスの牙Ⅴ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },
  { id: 'catalog-mat-jyuratodus-fang-6', name: 'ジュラトドスの牙Ⅵ', category: 'モンスター素材', source: 'ジュラトドス（巣穴の狩猟）' },

  { id: 'catalog-mat-tzitzi-scale-5', name: 'ツィツィヤックの鱗Ⅴ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-scale-6', name: 'ツィツィヤックの鱗Ⅵ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-flash-membrane-5', name: '眩鳥の発光膜Ⅴ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },
  { id: 'catalog-mat-tzitzi-flash-membrane-6', name: '眩鳥の発光膜Ⅵ', category: 'モンスター素材', source: 'ツィツィヤック（巣穴の狩猟）' },

  { id: 'catalog-mat-legiana-tail-membrane-4', name: 'レイギエナの尾膜Ⅳ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-tail-membrane-5', name: 'レイギエナの尾膜Ⅴ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },
  { id: 'catalog-mat-legiana-tail-membrane-6', name: 'レイギエナの尾膜Ⅵ', category: 'モンスター素材', source: 'レイギエナ（巣穴の狩猟）' },

  { id: 'catalog-mat-diablos-ridge-4', name: '角竜の背甲Ⅳ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-ridge-5', name: '角竜の背甲Ⅴ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-ridge-6', name: '角竜の背甲Ⅵ', category: 'モンスター素材', source: 'ディアブロス（巣穴の狩猟）' },

  { id: 'catalog-mat-diablos-twisted-horn-4', name: 'ねじれた角Ⅳ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-twisted-horn-5', name: 'ねじれた角Ⅴ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-twisted-horn-6', name: 'ねじれた角Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-tail-shell-4', name: '角竜の尾甲Ⅳ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-tail-shell-5', name: '角竜の尾甲Ⅴ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-marrow-4', name: '角竜の骨髄Ⅳ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-diablos-marrow-5', name: '角竜の骨髄Ⅴ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },
  { id: 'catalog-mat-black-diablos-hard-shell-6', name: '黒角竜の堅甲Ⅵ', category: 'モンスター素材', source: '黒ディアブロス（巣穴の狩猟）' },

  { id: 'catalog-mat-rathian-scale-4', name: '雌火竜の鱗Ⅳ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-scale-5', name: '雌火竜の鱗Ⅴ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },
  { id: 'catalog-mat-rathian-scale-6', name: '雌火竜の鱗Ⅵ', category: 'モンスター素材', source: 'リオレイア（巣穴の狩猟）' },

  { id: 'catalog-mat-pukei-pukei-sac-5', name: '毒妖鳥の喉袋Ⅴ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-pukei-pukei-sac-6', name: '毒妖鳥の喉袋Ⅵ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：頭' },
  { id: 'catalog-mat-pukei-pukei-tail-5', name: '毒妖鳥の尻尾Ⅴ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：尻尾' },
  { id: 'catalog-mat-pukei-pukei-tail-6', name: '毒妖鳥の尻尾Ⅵ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：尻尾' },
  { id: 'catalog-mat-pukei-pukei-shell-5', name: '毒妖鳥の甲殻Ⅴ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-pukei-pukei-shell-6', name: '毒妖鳥の甲殻Ⅵ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：胴' },
  { id: 'catalog-mat-pukei-pukei-quill-5', name: '毒妖鳥の羽根Ⅴ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：翼' },
  { id: 'catalog-mat-pukei-pukei-quill-6', name: '毒妖鳥の羽根Ⅵ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）・部位破壊：翼' },
  { id: 'catalog-mat-pukei-pukei-scale-5', name: '毒妖鳥の鱗Ⅴ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）' },
  { id: 'catalog-mat-pukei-pukei-scale-6', name: '毒妖鳥の鱗Ⅵ', category: 'モンスター素材', source: 'プケプケ（巣穴の狩猟）' },

  { id: 'catalog-mat-great-jagras-mane-5', name: '賊竜のたてがみⅤ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-mane-6', name: '賊竜のたてがみⅥ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-claw-5', name: '賊竜の爪Ⅴ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-claw-6', name: '賊竜の爪Ⅵ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-hide-5', name: '賊竜の皮Ⅴ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-hide-6', name: '賊竜の皮Ⅵ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-scale-5', name: '賊竜の鱗Ⅴ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
  { id: 'catalog-mat-great-jagras-scale-6', name: '賊竜の鱗Ⅵ', category: 'モンスター素材', source: 'ドスジャグラス（巣穴の狩猟）' },
]

type CatalogMonster = { id: string; name: string; species: string; weakness: string; field: string; radiant: boolean; materials: string[]; radiantMaterials?: string[]; note: string; image: string; radiantImage?: string; keyArt?: string; radiantKeyArt?: string }

// モンスター図鑑のデータ。出典: BlueStacks のモンスターガイド、
// 推し活手帳のモンスター図鑑、mhoutlandersbuild のモンスターリスト。
// 種族・弱点・フィールド・素材は公開ガイドで確認したものだけを載せている。2026-11-28 確認。
const catalogMonsters: CatalogMonster[] = [
  { id: 'catalog-mon-pukei', name: 'プケプケ', species: '鳥竜種', weakness: '雷', field: '—', radiant: true, materials: ['毒妖鳥の鱗Ⅰ', '毒妖鳥の甲殻Ⅰ', '毒妖鳥の羽根Ⅰ', '毒妖鳥の喉袋Ⅰ', '毒妖鳥の尻尾Ⅰ'], radiantMaterials: ['融光種毒妖鳥の鱗Ⅰ', '融光種毒妖鳥の甲殻Ⅰ', '融光種毒妖鳥の羽根Ⅰ', '融光種毒妖鳥の喉袋Ⅰ', '融光種毒妖鳥の尻尾Ⅰ'], note: '第1章で討伐。討伐後は巣穴の狩猟で再戦できる', image: '/images/wiki/mho-images/MHOutlanders-Pukei-Pukei_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Pukei-Pukei_Key_Art_001.webp' },
  { id: 'catalog-mon-jagras', name: 'ドスジャグラス', species: '牙竜種', weakness: '火', field: '—', radiant: true, materials: ['賊竜の鱗', '賊竜の皮', '賊竜の爪', '賊竜のたてがみ'], radiantMaterials: ['融光種賊竜の鱗Ⅰ', '融光種賊竜の皮Ⅰ', '融光種賊竜の爪Ⅰ', '融光種賊竜のたてがみⅠ'], note: '部位破壊：頭→たてがみ、胴→皮、前脚→爪', image: '/images/wiki/mho-images/MHOutlanders-Great_Jagras_Icon.png', radiantImage: '/images/wiki/mho-images/MHOutlanders-Radiant_Great_Jagras_Icon.png' },
  { id: 'catalog-mon-anjanath', name: 'アンジャナフ', species: '獣竜種', weakness: '水', field: '巨木の原野・熱砂の平原・瑰麗岩礁', radiant: true, materials: ['アンジャナフの鱗Ⅰ', 'アンジャナフの牙Ⅰ', 'アンジャナフの鼻骨Ⅰ', 'アンジャナフの逆鱗Ⅰ', 'アンジャナフの毛皮Ⅰ', 'アンジャナフの尻尾Ⅰ'], radiantMaterials: ['融光種蛮顎竜の鱗Ⅱ', '融光種蛮顎竜の毛皮Ⅱ', '融光種蛮顎竜の鼻骨Ⅱ', '融光種蛮顎竜の牙Ⅱ', '融光種蛮顎竜の尻尾Ⅱ', '融光種蛮顎竜の逆鱗Ⅱ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Anjanath_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Anjanath_Key_Art_001.webp' },
  { id: 'catalog-mon-odogaron', name: 'オドガロン', species: '牙竜種', weakness: '氷', field: '朽ち果ての淵・瑰麗岩礁', radiant: true, materials: ['オドガロンの鱗Ⅲ', 'オドガロンの腱Ⅲ', 'オドガロンの爪Ⅲ', 'オドガロンの牙Ⅲ', 'オドガロンの尻尾Ⅲ', 'オドガロンの逆鱗Ⅲ'], radiantMaterials: ['融光種惨爪竜の鱗Ⅳ', '融光種惨爪竜の爪Ⅳ', '融光種惨爪竜の硬筋Ⅳ', '融光種惨爪竜の牙Ⅳ', '融光種惨爪竜の逆鱗Ⅳ', '融光種惨爪竜の尻尾Ⅳ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Odogaron_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Odogaron_Key_Art_001.webp' },
  { id: 'catalog-mon-kushala', name: 'クシャルダオラ', species: '古龍種', weakness: '雷', field: '—', radiant: false, materials: [], note: '古龍種', image: '/images/wiki/mho-images/MHOutlanders-Kushala_Daora_Icon.png' },
  { id: 'catalog-mon-kulu', name: 'クルルヤック', species: '鳥竜種', weakness: '水', field: '巨木の原野・熱砂の平原', radiant: true, materials: ['クルルヤックの鱗Ⅰ', 'クルルヤックの嘴Ⅰ', 'クルルヤックの皮Ⅰ', 'クルルヤックの羽Ⅰ'], radiantMaterials: ['融光種掻鳥の鱗Ⅱ', '融光種掻鳥の皮Ⅱ', '融光種掻鳥のクチバシⅡ', '融光種掻鳥の飾り羽Ⅱ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Kulu-Ya-Ku_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Kulu-Ya-Ku_Key_Art_001.webp' },
  { id: 'catalog-mon-jyuratodus', name: 'ジュラトドス', species: '魚竜種', weakness: '雷', field: '熱砂の平原', radiant: true, materials: ['ジュラトドスの鱗Ⅰ', 'ジュラトドスの牙Ⅰ', 'ジュラトドスのヒレⅠ', 'ジュラトドスの甲殻Ⅰ'], radiantMaterials: ['融光種泥魚竜の鱗Ⅱ', '融光種泥魚竜の甲殻Ⅱ', '融光種泥魚竜のヒレⅡ', '融光種泥魚竜の牙Ⅱ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Jyuratodus_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Jyuratodus_Barroth_Key_Art_001.webp' },
  { id: 'catalog-mon-diablos', name: 'ディアブロス', species: '飛竜種', weakness: '氷', field: '—', radiant: true, materials: ['角竜の甲殻Ⅲ', '角竜の背甲Ⅲ', '角竜の牙Ⅲ', '角竜の骨髄Ⅲ', '角竜の尾甲Ⅲ', 'ねじれた角Ⅲ'], radiantMaterials: ['融光種角竜の甲殻Ⅴ', '融光種角竜の背甲Ⅴ', '融光種角竜の牙Ⅴ', '融光種角竜の骨髄Ⅴ', '融光種角竜の尾甲Ⅴ', '融光種ねじれた角Ⅴ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Diablos_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Diablos_Key_Art_001.webp', radiantKeyArt: '/images/wiki/mho-images/MHOutlanders-Radiant_Diablos_Key_Art_001.webp' },
  { id: 'catalog-mon-tobi', name: 'トビカガチ', species: '牙竜種', weakness: '水', field: '—', radiant: true, materials: ['トビカガチの鱗Ⅱ', 'トビカガチの毛皮Ⅱ', 'トビカガチの膜Ⅱ', 'トビカガチの爪Ⅱ', 'トビカガチの電極Ⅱ'], radiantMaterials: ['融光種飛雷竜の鱗Ⅲ', '融光種飛雷竜の毛皮Ⅲ', '融光種飛雷竜の皮膜Ⅲ', '融光種飛雷竜の爪Ⅲ', '融光種飛雷竜の電極針Ⅲ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Tobi-Kadachi_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Tobi-Kadachi_Key_Art_001.webp' },
  { id: 'catalog-mon-paolumu', name: 'パオウルムー', species: '飛竜種', weakness: '火', field: '—', radiant: true, materials: ['浮空竜の鱗Ⅲ', '浮空竜の毛皮Ⅲ', '浮空竜の翼膜Ⅲ', 'ゴム質の甲殻Ⅲ'], radiantMaterials: ['融光種浮空竜の鱗Ⅳ', '融光種浮空竜の毛皮Ⅳ', '融光種浮空竜の翼膜Ⅳ', '融光種ゴム質の甲殻Ⅳ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Paolumu_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Paolumu_Key_Art_001.webp' },
  { id: 'catalog-mon-rathalos', name: 'リオレウス', species: '飛竜種', weakness: '龍', field: '—', radiant: true, materials: ['火竜の鱗Ⅲ', '火竜の甲殻Ⅲ', '火竜の翼膜Ⅲ', '火竜の逆鱗Ⅲ', '火竜の尻尾Ⅲ'], radiantMaterials: ['融光種火竜の鱗Ⅴ', '融光種火竜の甲殻Ⅴ', '融光種火竜の翼膜Ⅴ', '融光種火竜の尻尾Ⅴ', '融光種火竜の逆鱗Ⅴ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Rathalos_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Rathalos_Key_Art_001.webp', radiantKeyArt: '/images/wiki/mho-images/MHOutlanders-Radiant_Rathalos_Key_Art_001.webp' },
  { id: 'catalog-mon-rathian', name: 'リオレイア', species: '飛竜種', weakness: '龍', field: '—', radiant: true, materials: ['雌火竜の鱗Ⅲ', '雌火竜の甲殻Ⅲ', '雌火竜の翼膜Ⅲ', '雌火竜の逆鱗Ⅲ', '雌火竜の棘Ⅲ'], radiantMaterials: ['融光種雌火竜の鱗Ⅰ', '融光種雌火竜の甲殻Ⅰ', '融光種雌火竜の翼膜Ⅰ', '融光種雌火竜の棘Ⅰ', '融光種雌火竜の逆鱗Ⅰ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Rathian_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Rathian_Key_Art_001.webp' },
  { id: 'catalog-mon-legiana', name: 'レイギエナ', species: '飛竜種', weakness: '雷', field: '瑰麗岩礁', radiant: true, materials: ['レイギエナの鱗Ⅲ', 'レイギエナの皮Ⅲ', 'レイギエナの爪Ⅲ', 'レイギエナの翼膜Ⅲ', 'レイギエナの尾膜Ⅲ', 'レイギエナの逆鱗Ⅲ'], radiantMaterials: ['融光種風漂竜の鱗Ⅴ', '融光種風漂竜の皮Ⅴ', '融光種風漂竜の爪Ⅴ', '融光種風漂竜の翼膜Ⅴ', '融光種風漂竜の尾膜Ⅴ', '融光種風漂竜の逆鱗Ⅴ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Legiana_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Legiana_Key_Art_001.webp' },
  { id: 'catalog-mon-ruger', name: 'ルガ・エアルダ', species: '古龍種', weakness: '火・氷', field: '—', radiant: false, materials: ['光稜龍の重光殻', '光稜龍の稜石鱗', '光稜龍の鋭尾棘', '光稜龍の冠角', '天光のたてがみ', '光稜龍の輝剛爪', '光稜龍の冠棘', '光稜龍の輝翼爪', '天光蘊融石', '光稜龍の剛晶玉'], note: '本作初のオリジナル古龍。看板モンスター', image: '/images/wiki/mho-images/MHOutlanders-Ruger_Aidal_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Ruger_Aidal_Key_Art_002.webp' },
  { id: 'catalog-mon-barroth', name: 'ボルボロス', species: '獣竜種', weakness: '火', field: '熱砂の平原', radiant: true, materials: ['ボルボロスの甲殻Ⅰ', 'ボルボロスの頭殻Ⅰ', 'ボルボロスの爪Ⅰ', 'ボルボロスの背甲Ⅰ', 'ボルボロスの尻尾Ⅰ'], radiantMaterials: ['融光種土砂竜の甲殻Ⅱ', '融光種土砂竜の背甲Ⅱ', '融光種土砂竜の爪Ⅱ', '融光種土砂竜の頭殻Ⅱ', '融光種土砂竜の尻尾Ⅱ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Barroth_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Barroth_Key_Art_001.webp' },
  { id: 'catalog-mon-radobaan', name: 'ラドバルキン', species: '獣竜種', weakness: '龍', field: '—', radiant: true, materials: ['ラドバルキンの鱗Ⅲ', 'ラドバルキンの甲殻Ⅲ', 'ラドバルキンの油殻Ⅲ', 'ラドバルキンの骨髄Ⅲ', '竜骨塊Ⅲ'], radiantMaterials: ['融光種竜骨塊Ⅴ', '融光種骨鎚竜の鱗Ⅴ', '融光種骨鎚竜の甲殻Ⅴ', '融光種骨鎚竜の黒油殻Ⅴ', '融光種骨鎚竜の骨髄Ⅴ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Radobaan_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Radobaan_Key_Art_001.webp' },
  { id: 'catalog-mon-girros', name: 'ドスギルオス', species: '牙竜種', weakness: '水', field: '巨木の原野・朽ち果ての淵', radiant: true, materials: ['痺賊竜の鱗Ⅰ', '痺賊竜の牙Ⅰ', '痺賊竜の頭巾殻Ⅰ', '痺賊竜の尻尾Ⅰ'], radiantMaterials: ['融光種痺賊竜の鱗Ⅲ', '融光種痺賊竜の牙Ⅲ', '融光種痺賊竜の皮Ⅲ', '融光種痺賊竜の尻尾Ⅲ', '融光種痺賊竜の頭巾殻Ⅲ'], note: '部位破壊：頭→頭巾殻、前脚→皮、尻尾→尻尾', image: '/images/wiki/mho-images/MHOutlanders-Great_Girros_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Great_Girros_Key_Art_001.webp' },
  { id: 'catalog-mon-blackdiablos', name: '黒ディアブロス', species: '飛竜種', weakness: '氷', field: '熱砂の平原', radiant: true, materials: ['黒ディアブロスの甲殻', '黒ディアブロスの背甲', '黒ディアブロスの牙', '黒ディアブロスの尾甲', 'ねじれた角', '大角', '竜玉', '黒ディアブロスの逆鱗'], radiantMaterials: ['融光種黒角竜の堅殻Ⅵ', '融光種黒角竜の堅甲Ⅵ', '融光種黒角竜の上ねじれた角Ⅵ', '融光種角竜の骨髄Ⅵ', '融光種角竜の牙Ⅵ', '融光種角竜の尾甲Ⅵ'], note: '', image: '/images/wiki/mho-images/MHOutlanders-Black_Diablos_Icon.png', radiantImage: '/images/wiki/mho-images/MHOutlanders-Radiant_Black_Diablos_Icon.png' },
  { id: 'catalog-mon-tzitzi', name: 'ツィツィヤック', species: '鳥竜種', weakness: '雷', field: '瑰麗岩礁', radiant: true, materials: ['ツィツィヤックの鱗Ⅲ', 'ツィツィヤックの皮Ⅲ', 'ツィツィヤックの爪Ⅲ', '眩鳥の発光膜Ⅲ', 'ツィツィヤックの尻尾', 'ツィツィヤックの逆鱗', '閃光袋'], radiantMaterials: ['融光種眩鳥の鱗Ⅳ', '融光種眩鳥の発光膜Ⅳ', '融光種眩鳥の皮Ⅳ', '融光種眩鳥の爪Ⅳ'], note: '弱点部位は発光器官', image: '/images/wiki/mho-images/MHOutlanders-Tzitzi-Ya-Ku_Icon.png', radiantImage: '/images/wiki/mho-images/MHOutlanders-Radiant_Tzitzi-Ya-Ku_Icon.png' },
  { id: 'catalog-mon-pinkrathian', name: '桜火竜リオレイア', species: '飛竜種', weakness: '龍', field: '熱砂の平原・朽ち果ての淵・瑰麗岩礁', radiant: true, materials: ['桜火竜の上鱗Ⅳ', '桜火竜の堅殻Ⅳ', '雌火竜の翼膜Ⅳ', '雌火竜の棘Ⅳ', '雌火竜の逆鱗Ⅳ', '雌火竜の甲殻Ⅳ'], radiantMaterials: ['融光種桜火竜の上鱗Ⅴ', '融光種桜火竜の堅殻Ⅴ', '融光種雌火竜の甲殻Ⅴ', '融光種雌火竜の翼膜Ⅴ', '融光種雌火竜の棘Ⅴ', '融光種雌火竜の逆鱗Ⅴ'], note: 'リオレイア亜種', image: '/images/wiki/mho-images/MHOutlanders-Pink_Rathian_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Pink_Rathian_Key_Art_001.webp' },
  { id: 'catalog-mon-nergigante', name: 'ネルギガンテ', species: '古龍種', weakness: '雷', field: '—', radiant: false, materials: ['ネルギガンテの鱗', 'ネルギガンテの甲殻', 'ネルギガンテの堅殻', 'ネルギガンテの角', 'ネルギガンテの再生の鱗', 'ネルギガンテの尻尾', 'ネルギガンテの宝玉', '古龍の骨'], note: '2026/12/04（金）正午から解禁予定。イベント「ネルギガンテ襲来」は12/04〜12/17', image: '/images/wiki/mho-images/MHOutlanders-Nergigante_Icon.png', keyArt: '/images/wiki/mho-images/MHOutlanders-Nergigante_Key_Art_001.webp' },
]

type CatalogWeaponUpgrade = { label: string; attack: string; element: string; crit: string; materials: CatalogMaterial[] }
type CatalogWeapon = { id: string; name: string; weaponType: string; feature: string; attack: number; element: string; crit: string; rarity: number; materials: CatalogMaterial[]; upgrades: CatalogWeaponUpgrade[]; upgradeNote: string }

// 武器図鑑のデータ。出典: gamewith.ai の武器生産ガイドと序盤装備ガイド、mobgame.jp の武器種解説。
// 武器種は8種。最初に作る武器の攻撃力と生産素材は公開ガイドで確認したものだけを載せている。
// 強化データは gamewith.ai の武器強化ガイドで確認したもの。攻撃力・属性が未確認の段階は '—'。
// 武器名の日本語表記は英語版データベースの情報をもとにしたもので、正式名称と異なる場合がある。2026-11-28 確認。
const catalogWeapons: CatalogWeapon[] = [
  { id: 'catalog-wpn-greatsword', name: 'ギルドクリムゾンクレスト大剣（火）Ⅰ', weaponType: '大剣', feature: '大きな一撃・溜め攻撃を狙う', attack: 24, element: '火 17', crit: '0%', rarity: 1, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2〜R4・Ⅰ（強化）', attack: '—', element: '—', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R5〜R6・Ⅱ（強化）', attack: '—', element: '—', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7〜R8・Ⅲ（強化）', attack: '—', element: '—', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9〜R10・Ⅳ（強化）', attack: '—', element: '—', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '591', element: '—', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '697', element: '—', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '812', element: '—', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '936', element: '火 468', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-longsword', name: 'ボーンショテルⅠ', weaponType: '太刀', feature: '気刃ゲージを溜めて放つ大技。間合いと手数で攻める', attack: 101, element: '—', crit: '0%', rarity: 3, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R4・Ⅰ（強化）', attack: '144', element: '睡眠 72', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5・Ⅰ（強化）', attack: '200', element: '睡眠 100', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },

    { label: 'R6・Ⅱ（強化）', attack: '268', element: '睡眠 134', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '349', element: '睡眠 175', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '442', element: '睡眠 221', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '547', element: '睡眠 274', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '665', element: '睡眠 333', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '795', element: '睡眠 398', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '937', element: '睡眠 469', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '1092', element: '睡眠 546', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1260', element: '睡眠 630', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },  ], upgradeNote: 'R6からはハードボーンショテルに、R8からはボーンリーパーに改名します。' },
  { id: 'catalog-wpn-dualblades', name: 'ブレイズハチェットⅠ', weaponType: '双剣', feature: '鬼人化による高速連撃。近距離で手数を重ねる', attack: 79, element: '火 40', crit: '-4.7%', rarity: 3, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R4・Ⅰ（強化）', attack: '113', element: '火 57', crit: '-4.5%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }] },
    { label: 'R5・Ⅰ（強化）', attack: '157', element: '火 79', crit: '-4.3%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 2 }, { name: 'アンジャナフの牙Ⅰ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '211', element: '火 105', crit: '-4.2%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅱ', required: 2 }, { name: 'アンジャナフの牙Ⅱ', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '火 137', crit: '-4.0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅱ', required: 3 }, { name: 'アンジャナフの牙Ⅱ', required: 3 }] },

    { label: 'R8・Ⅲ（強化）', attack: '347', element: '火 173', crit: '-3.9%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '430', element: '火 215', crit: '-3.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '522', element: '火 261', crit: '-3.6%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅳ', required: 3 }, { name: 'アンジャナフの牙Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '火 312', crit: '-3.5%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅳ', required: 4 }, { name: 'アンジャナフの牙Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '736', element: '火 368', crit: '-3.3%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '858', element: '火 429', crit: '-3.1%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '989', element: '火 495', crit: '-3.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅵ', required: 4 }, { name: 'アンジャナフの牙Ⅵ', required: 4 }] },  ], upgradeNote: 'R8からはジャナフサイクロンに改名します。' },
  { id: 'catalog-wpn-hammer', name: 'ドラグロフレームⅠ', weaponType: 'ハンマー', feature: '頭部を狙う打撃・溜め攻撃。気絶を狙う', attack: 70, element: '—', crit: '-4.8%', rarity: 2, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3・Ⅰ（強化）', attack: '101', element: '麻痺 51', crit: '-4.7%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }] },
    { label: 'R4・Ⅰ（強化）', attack: '145', element: '麻痺 73', crit: '-4.5%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ボルボロスの背甲Ⅰ', required: 1 }, { name: 'ボルボロスの頭殻Ⅰ', required: 1 }] },
    { label: 'R5・Ⅱ（強化）', attack: '200', element: '麻痺 100', crit: '-4.3%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '269', element: '麻痺 135', crit: '-4.2%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ボルボロスの背甲Ⅱ', required: 2 }, { name: 'ボルボロスの頭殻Ⅱ', required: 2 }] },

    { label: 'R7・Ⅲ（強化）', attack: '349', element: '麻痺 175', crit: '-4.0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '442', element: '麻痺 221', crit: '-3.9%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ボルボロスの背甲Ⅲ', required: 3 }, { name: 'ボルボロスの頭殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅳ（強化）', attack: '548', element: '麻痺 274', crit: '-3.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '666', element: '麻痺 333', crit: '-3.6%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ボルボロスの背甲Ⅳ', required: 3 }, { name: 'ボルボロスの頭殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '796', element: '麻痺 398', crit: '-3.5%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '939', element: '麻痺 470', crit: '-3.3%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'ボルボロスの背甲Ⅴ', required: 4 }, { name: 'ボルボロスの頭殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '1094', element: '麻痺 547', crit: '-3.1%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1262', element: '麻痺 631', crit: '-3.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'ボルボロスの背甲Ⅵ', required: 4 }, { name: 'ボルボロスの頭殻Ⅵ', required: 4 }] },  ], upgradeNote: 'R7からはボルボブレイカーに改名します。' },
  { id: 'catalog-wpn-lance', name: 'アイアンランスⅠ', weaponType: 'ランス', feature: '高いガード性能で攻撃を受けながら反撃', attack: 52, element: '—', crit: '0%', rarity: 1, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }], upgrades: [
    { label: 'R2・Ⅰ（強化）', attack: '69', element: '麻痺 35', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R3・Ⅰ（強化）', attack: '99', element: '麻痺 50', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },
    { label: 'R4・Ⅰ（強化）', attack: '141', element: '麻痺 71', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '鉄鉱石', required: 1 }] },

    { label: 'R5・Ⅱ（強化）', attack: '196', element: '麻痺 98', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '263', element: '麻痺 132', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '鉄鉱石', required: 2 }] },
    { label: 'R7・Ⅲ（強化）', attack: '341', element: '麻痺 171', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '432', element: '麻痺 216', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R9・Ⅳ（強化）', attack: '536', element: '麻痺 268', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '651', element: '麻痺 326', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '鉄鉱石', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '778', element: '麻痺 389', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '918', element: '麻痺 459', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '1069', element: '麻痺 535', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1233', element: '麻痺 617', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '鉄鉱石', required: 4 }] },  ], upgradeNote: 'R5からはスティールランスに、R7からはクロムランツェに改名します。' },
  { id: 'catalog-wpn-chargeblade', name: 'ギルオスアームズ', weaponType: 'チャージアックス', feature: '剣と斧を使い分ける変形ギミック', attack: 67, element: '麻痺 34', crit: '2.4%', rarity: 2, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R3・Ⅰ（強化）', attack: '96', element: '麻痺 48', crit: '2.7%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }] },
    { label: 'R4・Ⅰ（強化）', attack: '138', element: '麻痺 69', crit: '3.0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '痺賊竜の皮Ⅰ', required: 1 }, { name: '痺賊竜の牙Ⅰ', required: 1 }] },
    { label: 'R5・Ⅱ（強化）', attack: '191', element: '麻痺 96', crit: '3.3%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の皮Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '256', element: '麻痺 128', crit: '3.6%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '痺賊竜の皮Ⅱ', required: 2 }, { name: '痺賊竜の牙Ⅱ', required: 2 }] },

    { label: 'R7・Ⅲ（強化）', attack: '333', element: '麻痺 167', crit: '3.9%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の皮Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '422', element: '麻痺 211', crit: '4.2%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '痺賊竜の皮Ⅲ', required: 3 }, { name: '痺賊竜の牙Ⅲ', required: 3 }] },
    { label: 'R9・Ⅳ（強化）', attack: '523', element: '麻痺 262', crit: '4.5%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の皮Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '635', element: '麻痺 318', crit: '4.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '痺賊竜の皮Ⅳ', required: 3 }, { name: '痺賊竜の牙Ⅳ', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '759', element: '麻痺 380', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '895', element: '麻痺 448', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '痺賊竜の皮Ⅴ', required: 4 }, { name: '痺賊竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '1043', element: '麻痺 522', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1203', element: '麻痺 602', crit: '6.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '痺賊竜の皮Ⅵ', required: 4 }, { name: '痺賊竜の牙Ⅵ', required: 4 }] },  ], upgradeNote: 'R7からはギルオスナージャに改名します。' },
  { id: 'catalog-wpn-heavybowgun', name: 'ボーンシューターⅠ', weaponType: 'ヘビィボウガン', feature: '特殊弾を用いた高火力の遠距離射撃。主人公の最強装備に使う。', attack: 78, element: '火 39', crit: '0%', rarity: 3, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }], upgrades: [
    { label: 'R4・Ⅰ（強化）', attack: '111', element: '火 55', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }] },
    { label: 'R5・Ⅰ（強化）', attack: '154', element: '火 77', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },

    { label: 'R6・Ⅱ（強化）', attack: '206', element: '火 103', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '268', element: '火 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '火 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '420', element: '火 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '火 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '610', element: '火 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '火 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '839', element: '火 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '火 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }] },  ], upgradeNote: 'R6からはヘビィシューターに、R8からはパワーシューターに改名します。' },
  { id: 'catalog-wpn-bow', name: 'ブレイズボウⅠ', weaponType: '弓', feature: '溜め射撃と回避を組み合わせた機動力重視の遠距離', attack: 79, element: '火 40', crit: '-4.7%', rarity: 3, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R4・Ⅰ（強化）', attack: '113', element: '火 57', crit: '-4.5%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }] },
    { label: 'R5・Ⅰ（強化）', attack: '157', element: '火 79', crit: '-4.3%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 2 }, { name: 'アンジャナフの牙Ⅰ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '211', element: '火 105', crit: '-4.2%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅱ', required: 2 }, { name: 'アンジャナフの牙Ⅱ', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '火 137', crit: '-4.0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅱ', required: 3 }, { name: 'アンジャナフの牙Ⅱ', required: 3 }] },

    { label: 'R8・Ⅲ（強化）', attack: '347', element: '火 173', crit: '-3.9%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '430', element: '火 215', crit: '-3.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '522', element: '火 261', crit: '-3.6%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅳ', required: 3 }, { name: 'アンジャナフの牙Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '火 312', crit: '-3.5%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅳ', required: 4 }, { name: 'アンジャナフの牙Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '736', element: '火 368', crit: '-3.3%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '858', element: '火 429', crit: '-3.1%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '989', element: '火 495', crit: '-3.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅵ', required: 4 }, { name: 'アンジャナフの牙Ⅵ', required: 4 }] },  ], upgradeNote: 'R8からはジャナフアルカウスに改名します。' },
  { id: 'catalog-wpn-radiant-aqua-assault', name: '融光種アクアアサルトⅡ', weaponType: 'ヘビィボウガン', feature: '水属性のヘビィボウガン。主人公の最強装備（水属性）に使う。', attack: 210, element: '水 105', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '水 137', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '346', element: '水 173', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '水 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '水 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '水 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '水 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '水 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '水 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種ウォーターキャノンに改名します。' },
  { id: 'catalog-wpn-radiant-kagachi-boar', name: '融光種カガチノシシⅢ', weaponType: 'ヘビィボウガン', feature: '雷属性のヘビィボウガン。主人公の最強装備（雷属性）はイルミナルアサルトを使う。', attack: 251, element: '雷 126', crit: '5.2%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '318', element: '雷 159', crit: '5.6%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '394', element: '雷 197', crit: '6.0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '479', element: '雷 240', crit: '6.4%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '573', element: '雷 286', crit: '6.8%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '676', element: '雷 338', crit: '7.2%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '787', element: '雷 394', crit: '7.6%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '908', element: '雷 454', crit: '8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-rosettes', name: 'ロゼッテスⅢ', weaponType: 'ヘビィボウガン', feature: '氷属性のヘビィボウガン。主人公の最強装備（氷属性）はカーディアーカを使う。通常種レイギエナの武器。', attack: 346, element: '氷 173', crit: '0%', rarity: 8, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'レイギエナの皮Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '氷 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの皮Ⅲ', required: 3 }, { name: 'レイギエナの爪Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '氷 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'レイギエナの皮Ⅳ', required: 3 }, { name: 'レイギエナの爪Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '氷 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅳ', required: 4 }, { name: 'レイギエナの爪Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '氷 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '氷 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの皮Ⅴ', required: 4 }, { name: 'レイギエナの爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '氷 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'レイギエナの皮Ⅵ', required: 4 }, { name: 'レイギエナの爪Ⅵ', required: 4 }] },
  ], upgradeNote: 'R10からはロゼッテス改に改名します。' },
  { id: 'catalog-wpn-ryukotsu-cannon', name: '龍骨砲Ⅰ', weaponType: 'ヘビィボウガン', feature: '龍属性のヘビィボウガン。主人公の最強装備（龍属性）は黒鋼の砲筒を使う。', attack: 111, element: '龍 55', crit: '0%', rarity: 4, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '太古の大骨', required: 1 }], upgrades: [
    { label: 'R5・Ⅰ（強化）', attack: '154', element: '龍 77', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }, { name: '太古の大骨', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '206', element: '龍 103', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }, { name: '太古の大骨', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '268', element: '龍 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '龍 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '420', element: '龍 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '龍 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '610', element: '龍 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '龍 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '839', element: '龍 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '龍 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-ryukotsu-greatsword', name: '龍骨大剣Ⅰ', weaponType: '大剣', feature: '龍属性の大剣。エンショウの最強装備は融光種塊剣ラドバルクを使う。', attack: 111, element: '龍 55', crit: '0%', rarity: 4, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '竜骨【小】', required: 1 }, { name: '太古の大骨', required: 1 }], upgrades: [
    { label: 'R5・Ⅰ（強化）', attack: '154', element: '龍 77', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }, { name: '太古の大骨', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '206', element: '龍 103', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '竜骨【小】', required: 2 }, { name: '太古の大骨', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '268', element: '龍 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '龍 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '420', element: '龍 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '龍 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '竜骨【小】', required: 3 }, { name: '太古の大骨', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '610', element: '龍 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '龍 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '839', element: '龍 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '龍 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '竜骨【小】', required: 4 }, { name: '太古の大骨', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-lightning-punish', name: '融光種ライトニングパニッシュⅢ', weaponType: '大剣', feature: '雷属性の大剣。ブリックスの最強装備に使う。', attack: 282, element: '雷 141', crit: '0%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '雷 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '雷 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '雷 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '雷 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '雷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '雷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '雷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-hiryu-katana', name: '飛竜刀【紅葉】Ⅱ', weaponType: '太刀', feature: '火属性の太刀。ミドリ・リュウノスケの最強装備では融光種飛竜刀を使う。', attack: 201, element: '火 100', crit: '3.6%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '火竜の鱗Ⅱ', required: 2 }, { name: '火竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '261', element: '火 131', crit: '3.9%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の鱗Ⅱ', required: 3 }, { name: '火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '331', element: '火 165', crit: '4.2%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '火竜の鱗Ⅲ', required: 3 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '410', element: '火 205', crit: '4.5%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅲ', required: 3 }, { name: '火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '498', element: '火 249', crit: '4.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '火竜の鱗Ⅳ', required: 3 }, { name: '火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '595', element: '火 298', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅳ', required: 4 }, { name: '火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '702', element: '火 351', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '818', element: '火 409', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅴ', required: 4 }, { name: '火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '944', element: '火 472', crit: '6.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '火竜の鱗Ⅵ', required: 4 }, { name: '火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは飛竜刀【朱】に改名します。' },
  { id: 'catalog-wpn-black-steel-dualblades', name: '黒鋼の双剣Ⅱ', weaponType: '双剣', feature: '龍属性の双剣。クレスの最強装備は融光種血吸いの鎖鎌を使う。', attack: 206, element: '龍 103', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '268', element: '龍 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '龍 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '420', element: '龍 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '龍 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '610', element: '龍 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '龍 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '839', element: '龍 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '龍 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-blood-kusarigama', name: '血吸いの鎖鎌Ⅲ', weaponType: '双剣', feature: '火属性の双剣。ラヤの最強装備に使う。R7は無属性で、R8から火属性がつく。', attack: 261, element: '—', crit: '3.9%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '惨爪竜の鱗Ⅲ', required: 3 }, { name: '惨爪竜の硬筋Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '331', element: '火 165', crit: '4.2%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '惨爪竜の鱗Ⅲ', required: 3 }, { name: '惨爪竜の硬筋Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '410', element: '火 205', crit: '4.5%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '惨爪竜の鱗Ⅲ', required: 3 }, { name: '惨爪竜の硬筋Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '498', element: '火 249', crit: '4.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '惨爪竜の鱗Ⅳ', required: 3 }, { name: '惨爪竜の硬筋Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '595', element: '火 298', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '惨爪竜の鱗Ⅳ', required: 4 }, { name: '惨爪竜の硬筋Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '702', element: '火 351', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '惨爪竜の鱗Ⅴ', required: 4 }, { name: '惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '818', element: '火 409', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '惨爪竜の鱗Ⅴ', required: 4 }, { name: '惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '944', element: '火 472', crit: '6.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '惨爪竜の鱗Ⅵ', required: 4 }, { name: '惨爪竜の硬筋Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-black-steel-lance', name: '黒鋼の槍Ⅱ', weaponType: 'ランス', feature: '龍属性のランス。アケニアの最強装備に使う。', attack: 210, element: '龍 105', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '龍 137', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '346', element: '龍 173', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '龍 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '龍 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '龍 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '龍 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '龍 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '龍 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-aqua-horn', name: '融光種アクアホーンⅡ', weaponType: 'ランス', feature: '水属性のランス。フォリオの最強装備に使う。', attack: 217, element: '水 109', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '282', element: '水 141', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '水 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '水 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '水 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '水 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '水 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '水 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '水 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種ウォータースパイクに改名します。' },
  { id: 'catalog-wpn-bros-head', name: 'ブロスヘッドⅢ', weaponType: 'ハンマー', feature: '氷属性のハンマー。ロードの最強装備に使う。R7は無属性で、R8から氷属性がつく。', attack: 286, element: '—', crit: '-8.1%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: '角竜の牙Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '362', element: '氷 181', crit: '-7.8%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: '角竜の牙Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '448', element: '氷 224', crit: '-7.5%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅲ', required: 3 }, { name: '角竜の牙Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '545', element: '氷 272', crit: '-7.2%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '角竜の甲殻Ⅳ', required: 3 }, { name: '角竜の牙Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '652', element: '氷 326', crit: '-6.9%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅳ', required: 4 }, { name: '角竜の牙Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '768', element: '氷 384', crit: '-6.6%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '895', element: '氷 448', crit: '-6.3%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅴ', required: 4 }, { name: '角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1032', element: '氷 516', crit: '-6.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '角竜の甲殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-hirai-bow', name: '融光種飛雷弓イテカガチⅢ', weaponType: '弓', feature: '雷属性の弓。ルカの最強装備に使う。', attack: 276, element: '雷 138', crit: '1.9%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '350', element: '雷 175', crit: '2.1%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '433', element: '雷 217', crit: '2.2%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '526', element: '雷 263', crit: '2.4%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '629', element: '雷 315', crit: '2.5%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '雷 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '雷 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '雷 498', crit: '3.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-fernlike', name: '融光種ファーンライクⅤ', weaponType: '弓', feature: '氷属性の弓。スティリアの最強装備に使う。R11から直接生産できる。', attack: 624, element: '氷 312', crit: '0%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '氷 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '氷 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '氷 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-aqua-arrow', name: '融光種アクアアローⅡ', weaponType: '弓', feature: '水属性の弓。マドレの最強装備に使う。', attack: 210, element: '水 105', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '水 137', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '346', element: '水 173', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '水 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '水 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '水 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '水 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '水 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '水 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種ウォーターシュートに改名します。' },
  { id: 'catalog-wpn-hates-undying-flame', name: '憎しみの炎Ⅲ', weaponType: 'チャージアックス', feature: '剣と斧を使い分ける変形ギミック', attack: 261, element: '—', crit: '3.9%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '惨爪竜の鱗Ⅲ', required: 3 }, { name: '惨爪竜の硬筋Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '331', element: '火 165', crit: '4.2%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '惨爪竜の鱗Ⅲ', required: 3 }, { name: '惨爪竜の硬筋Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '410', element: '火 205', crit: '4.5%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '惨爪竜の鱗Ⅲ', required: 3 }, { name: '惨爪竜の硬筋Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '498', element: '火 249', crit: '4.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '惨爪竜の鱗Ⅳ', required: 3 }, { name: '惨爪竜の硬筋Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '595', element: '火 298', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '惨爪竜の鱗Ⅳ', required: 4 }, { name: '惨爪竜の硬筋Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '702', element: '火 351', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '惨爪竜の鱗Ⅴ', required: 4 }, { name: '惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '818', element: '火 409', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '惨爪竜の鱗Ⅴ', required: 4 }, { name: '惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '944', element: '火 472', crit: '6.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '惨爪竜の鱗Ⅵ', required: 4 }, { name: '惨爪竜の硬筋Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8から火属性が解放されます。' },
  { id: 'catalog-wpn-radiant-wyvern-blade-leaf', name: '融光種飛竜刀Ⅰ', weaponType: '太刀', feature: '毒属性の太刀。', attack: 98, element: '毒 49', crit: '3.6%', rarity: 3, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R4・Ⅰ（強化）', attack: '140', element: '毒 70', crit: '4.0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 1 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 1 }] },
    { label: 'R5・Ⅰ（強化）', attack: '195', element: '毒 98', crit: '4.4%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅰ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅰ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '261', element: '毒 131', crit: '4.8%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種雌火竜の鱗Ⅱ', required: 2 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '339', element: '毒 170', crit: '5.2%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅱ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '430', element: '毒 215', crit: '5.6%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '532', element: '毒 266', crit: '6.0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅲ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '647', element: '毒 324', crit: '6.4%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種雌火竜の鱗Ⅳ', required: 3 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '774', element: '毒 387', crit: '6.8%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅳ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '912', element: '毒 456', crit: '7.2%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '1063', element: '毒 532', crit: '7.6%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅴ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1226', element: '毒 613', crit: '8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種雌火竜の鱗Ⅵ', required: 4 }, { name: '融光種雌火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種飛竜刀に改名します。' },
  { id: 'catalog-wpn-aqua-hammer', name: 'アクアハンマーⅠ', weaponType: 'ハンマー', feature: '水属性のハンマー。', attack: 54, element: '水 27', crit: '0%', rarity: 2, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }], upgrades: [
    { label: 'R3・Ⅰ（強化）', attack: '78', element: '水 39', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R4・Ⅰ（強化）', attack: '111', element: '水 55', crit: '0%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'ジュラトドスの鱗Ⅰ', required: 1 }, { name: 'ジュラトドスの甲殻Ⅰ', required: 1 }] },
    { label: 'R5・Ⅱ（強化）', attack: '154', element: '水 77', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '206', element: '水 103', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'ジュラトドスの鱗Ⅱ', required: 2 }, { name: 'ジュラトドスの甲殻Ⅱ', required: 2 }] },
    { label: 'R7・Ⅲ（強化）', attack: '268', element: '水 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '水 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ジュラトドスの鱗Ⅲ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅳ（強化）', attack: '420', element: '水 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '水 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ジュラトドスの鱗Ⅳ', required: 3 }, { name: 'ジュラトドスの甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '610', element: '水 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '水 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'ジュラトドスの鱗Ⅴ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '839', element: '水 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '水 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'ジュラトドスの鱗Ⅵ', required: 4 }, { name: 'ジュラトドスの甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R7からはウォーターバッシュに改名します。' },
  { id: 'catalog-wpn-radiant-radobaan-slab', name: '融光種塊剣ラドバルクⅤ', weaponType: '大剣', feature: '龍属性の大剣。エンショウの最強装備に使う。', attack: 759, element: '龍 379', crit: '0%', rarity: 12, materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '龍 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '龍 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅵ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-wyvern-blade-blood', name: '融光種飛竜刀Ⅴ', weaponType: '太刀', feature: '火属性の太刀。ミドリ・リュウノスケの最強装備に使う。', attack: 629, element: '火 315', crit: '2.5%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '火 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '火 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '火 498', crit: '3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-red-wing', name: '融光種レッドウィングⅤ', weaponType: '大剣', feature: '火属性の大剣。フィーヤの最強装備に使う。', attack: 629, element: '火 315', crit: '2.5%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '火 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '火 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '火 498', crit: '3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-blood-kusarigama', name: '融光種血吸いの鎖鎌Ⅳ', weaponType: '双剣', feature: '龍属性の双剣。クレスの最強装備に使う。龍属性はR11から解放。', attack: 498, element: '—', crit: '4.8%', rarity: 10, materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 3 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 3 }], upgrades: [
    { label: 'R11・Ⅳ（強化）', attack: '595', element: '龍 298', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '702', element: '龍 351', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '818', element: '龍 409', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '944', element: '龍 472', crit: '6.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-jagras-assault', name: '融光種ジャグラスアサルトⅠ', weaponType: 'ヘビィボウガン', feature: '水属性のヘビィボウガン。ペペの最強装備に使う。', attack: 111, element: '水 55', crit: '0%', rarity: 4, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: '融光種賊竜の鱗Ⅰ', required: 1 }, { name: '融光種賊竜の皮Ⅰ', required: 1 }], upgrades: [
    { label: 'R5・Ⅱ（強化）', attack: '154', element: '水 77', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '206', element: '水 103', crit: '0%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種賊竜の鱗Ⅱ', required: 2 }, { name: '融光種賊竜の皮Ⅱ', required: 2 }] },
    { label: 'R7・Ⅲ（強化）', attack: '268', element: '水 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '水 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種賊竜の鱗Ⅲ', required: 3 }, { name: '融光種賊竜の皮Ⅲ', required: 3 }] },
    { label: 'R9・Ⅳ（強化）', attack: '420', element: '水 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '水 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種賊竜の鱗Ⅳ', required: 3 }, { name: '融光種賊竜の皮Ⅳ', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '610', element: '水 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '水 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種賊竜の鱗Ⅴ', required: 4 }, { name: '融光種賊竜の皮Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '839', element: '水 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '水 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種賊竜の鱗Ⅵ', required: 4 }, { name: '融光種賊竜の皮Ⅵ', required: 4 }] },
  ], upgradeNote: 'R7からは融光種ジャグラスキャノンに改名します。' },
  { id: 'catalog-wpn-radiant-stealer', name: '融光種スティーラーⅤ', weaponType: '太刀', feature: '氷属性の太刀。主人公の最強装備に使う。', attack: 643, element: '氷 322', crit: '0%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '氷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '氷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '氷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-red-tail', name: '融光種レッドテイルⅤ', weaponType: 'ランス', feature: '火属性のランス。主人公の最強装備に使う。', attack: 629, element: '火 315', crit: '2.5%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '火 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '火 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '火 498', crit: '3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-rathslinger', name: '融光種火竜の強弓Ⅴ', weaponType: '弓', feature: '火属性の弓。主人公の最強装備に使う。', attack: 629, element: '火 315', crit: '2.5%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '火 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '火 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '火 498', crit: '3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-blaze-hammer', name: 'ブレイズハンマーⅠ', weaponType: 'ハンマー', feature: '火属性のハンマー。主人公の最強装備に使う。R8からはジャナフストライクに改名する。', attack: 79, element: '火 40', crit: '-4.7%', rarity: 3, materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }], upgrades: [
    { label: 'R4・Ⅰ（強化）', attack: '113', element: '火 57', crit: '-4.5%', materials: [{ name: '狩魂玉Ⅰ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 1 }, { name: 'アンジャナフの牙Ⅰ', required: 1 }] },
    { label: 'R5・Ⅰ（強化）', attack: '157', element: '火 79', crit: '-4.3%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅰ', required: 2 }, { name: 'アンジャナフの牙Ⅰ', required: 2 }] },
    { label: 'R6・Ⅱ（強化）', attack: '211', element: '火 105', crit: '-4.2%', materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'アンジャナフの毛皮Ⅱ', required: 2 }, { name: 'アンジャナフの牙Ⅱ', required: 2 }] },
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '火 137', crit: '-4%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅱ', required: 3 }, { name: 'アンジャナフの牙Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '347', element: '火 173', crit: '-3.9%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '430', element: '火 215', crit: '-3.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅲ', required: 3 }, { name: 'アンジャナフの牙Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '522', element: '火 261', crit: '-3.6%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'アンジャナフの毛皮Ⅳ', required: 3 }, { name: 'アンジャナフの牙Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '火 312', crit: '-3.5%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅳ', required: 4 }, { name: 'アンジャナフの牙Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '736', element: '火 368', crit: '-3.3%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '858', element: '火 429', crit: '-3.1%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅴ', required: 4 }, { name: 'アンジャナフの牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '989', element: '火 495', crit: '-3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'アンジャナフの毛皮Ⅵ', required: 4 }, { name: 'アンジャナフの牙Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からはジャナフストライクに改名します。' },
  { id: 'catalog-wpn-luminous-assault', name: 'イルミナルアサルトⅢ', weaponType: 'ヘビィボウガン', feature: '雷属性のヘビィボウガン。主人公の最強装備（雷属性特化）に使う。', attack: 346, element: '雷 173', crit: '0%', rarity: 8, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'ツィツィヤックの皮Ⅲ', required: 3 }, { name: 'ツィツィヤックの爪Ⅲ', required: 3 }], upgrades: [
    { label: 'R9・Ⅳ（強化）', attack: '429', element: '雷 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '雷 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'ツィツィヤックの皮Ⅳ', required: 3 }, { name: 'ツィツィヤックの爪Ⅳ', required: 3 }] },
    { label: 'R11・Ⅴ（強化）', attack: '624', element: '雷 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '雷 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'ツィツィヤックの皮Ⅴ', required: 4 }, { name: 'ツィツィヤックの爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '857', element: '雷 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '雷 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'ツィツィヤックの皮Ⅵ', required: 4 }, { name: 'ツィツィヤックの爪Ⅵ', required: 4 }] },
  ], upgradeNote: 'R9からはアルマデステリオに改名します。' },
  { id: 'catalog-wpn-blacksteel-cannon', name: '黒鋼の砲筒Ⅱ', weaponType: 'ヘビィボウガン', feature: '龍属性のヘビィボウガン。最強装備で使う武器。', attack: 206, element: '龍 103', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '268', element: '龍 134', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '339', element: '龍 170', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '420', element: '龍 210', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '510', element: '龍 255', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '610', element: '龍 305', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '720', element: '龍 360', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '839', element: '龍 419', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '967', element: '龍 484', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-cardia-arca', name: 'カーディアーカⅥ', weaponType: 'ヘビィボウガン', feature: '氷属性のヘビィボウガン。主人公の最強装備（氷属性特化）に使う。', attack: 935, element: '氷 468', crit: '-8.4%', rarity: 13, materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }], upgrades: [
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '氷 539', crit: '-8%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-aqua-slasher', name: '融光種アクアスラッシャーⅡ', weaponType: '大剣', feature: '水属性の大剣。最強装備で使う武器。', attack: 217, element: '水 109', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '282', element: '水 141', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '水 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '水 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '水 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '水 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '水 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '水 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '水 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種ウォーターゴーレムに改名します。' },
  { id: 'catalog-wpn-radiant-frost-blaze', name: '融光種フロストブレイズⅤ', weaponType: '大剣', feature: '氷属性の大剣。最強装備で使う武器。', attack: 643, element: '氷 322', crit: '0%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '氷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '氷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '氷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-dazzling-blade', name: '融光種眩惑刀【閃】Ⅳ', weaponType: '太刀', feature: '雷属性の太刀。最強装備で使う武器。R10は無属性で、R11から雷属性がつく。', attack: 538, element: '—', crit: '0%', rarity: 10, materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の皮Ⅳ', required: 3 }, { name: '融光種眩鳥の爪Ⅳ', required: 3 }], upgrades: [
    { label: 'R11・Ⅴ（強化）', attack: '643', element: '雷 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '雷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '884', element: '雷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '雷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-dipterus', name: '融光種シュラムショテルⅡ', weaponType: '太刀', feature: '水属性の太刀。最強装備で使う武器。R8からは融光種ディプテルスに改名する。', attack: 217, element: '水 109', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '282', element: '水 141', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '水 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '水 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '水 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '水 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '水 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '水 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '水 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種ディプテルスに改名します。' },
  { id: 'catalog-wpn-black-steel-longsword', name: '黒鋼の太刀Ⅱ', weaponType: '太刀', feature: '龍属性の太刀。最強装備で使う武器。', attack: 217, element: '龍 109', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: 'マカライト鉱石', required: 2 }, { name: '大地の結晶', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '282', element: '龍 141', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '龍 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '龍 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '龍 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: 'マカライト鉱石', required: 3 }, { name: '大地の結晶', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '龍 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '龍 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '龍 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '龍 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: 'マカライト鉱石', required: 4 }, { name: '大地の結晶', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-duel-desterio', name: '融光種デュエルデステリオⅣ', weaponType: '双剣', feature: '雷属性の双剣。最強装備で使う武器。R10は無属性で、R11から雷属性がつく。', attack: 538, element: '—', crit: '0%', rarity: 10, materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種眩鳥の皮Ⅳ', required: 3 }, { name: '融光種眩鳥の爪Ⅳ', required: 3 }], upgrades: [
    { label: 'R11・Ⅴ（強化）', attack: '643', element: '雷 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '雷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種眩鳥の皮Ⅴ', required: 4 }, { name: '融光種眩鳥の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅵ（強化）', attack: '884', element: '雷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '雷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種眩鳥の皮Ⅵ', required: 4 }, { name: '融光種眩鳥の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-shuram-hatchet', name: '融光種マッドバンガーⅡ', weaponType: '双剣', feature: '水属性の双剣。最強装備で使う武器。R8からは融光種シュラムハチェットに改名する。', attack: 210, element: '水 105', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '水 137', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '346', element: '水 173', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '水 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '水 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '水 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '水 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '水 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '水 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種シュラムハチェットに改名します。' },
  { id: 'catalog-wpn-radiant-freeze-chain', name: '融光種フリーズチェーンⅤ', weaponType: '双剣', feature: '氷属性の双剣。最強装備で使う武器。', attack: 624, element: '氷 312', crit: '0%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '氷 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '氷 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '氷 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-lightning-pile', name: '融光種ライトニングパイルⅢ', weaponType: 'ランス', feature: '雷属性のランス。最強装備で使う武器。', attack: 282, element: '雷 141', crit: '0%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '雷 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '雷 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '雷 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '雷 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '雷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '雷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '雷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-giena-halberd', name: '融光種ギエナハルバⅤ', weaponType: 'ランス', feature: '氷属性のランス。最強装備で使う武器。', attack: 643, element: '氷 322', crit: '0%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '氷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '氷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '氷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-lightning-bash', name: '融光種ライトニングバッシュⅢ', weaponType: 'ハンマー', feature: '雷属性のハンマー。最強装備で使う武器。', attack: 282, element: '雷 141', crit: '0%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '357', element: '雷 179', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '443', element: '雷 221', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '538', element: '雷 269', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '643', element: '雷 322', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '759', element: '雷 379', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '884', element: '雷 442', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1019', element: '雷 510', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-aqua-hammer', name: '融光種アクアハンマーⅡ', weaponType: 'ハンマー', feature: '水属性のハンマー。最強装備で使う武器。R8で融光種ウォーターバッシュⅢに改名する。', attack: 210, element: '水 105', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '水 137', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '346', element: '水 173', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '水 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '水 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '水 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '水 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '水 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '水 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からは融光種ウォーターバッシュに改名します。' },
  { id: 'catalog-wpn-radiant-radobaan-strike', name: '融光種バルキンストライクⅤ', weaponType: 'ハンマー', feature: '龍属性のハンマー。最強装備で使う武器。', attack: 735, element: '龍 368', crit: '0%', rarity: 12, materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '龍 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅴ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '龍 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種骨鎚竜の甲殻Ⅵ', required: 4 }, { name: '融光種骨鎚竜の黒油殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-roses-arrow', name: 'ローゼスアローⅣ', weaponType: '弓', feature: '龍属性の弓。最強装備で使う武器。R9は無属性で、R10から龍属性になる。', attack: 410, element: '—', crit: '4.5%', rarity: 9, materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }], upgrades: [
    { label: 'R10・Ⅳ（強化）', attack: '498', element: '龍 249', crit: '4.8%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '桜火竜の上鱗Ⅳ', required: 3 }, { name: '雌火竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '595', element: '龍 298', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅳ', required: 4 }, { name: '雌火竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '702', element: '龍 351', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '818', element: '龍 409', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅴ', required: 4 }, { name: '雌火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '944', element: '龍 472', crit: '6%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '桜火竜の上鱗Ⅵ', required: 4 }, { name: '雌火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-accelion', name: '融光種炎斧アクセリオンⅤ', weaponType: 'チャージアックス', feature: '火属性のチャージアックス。最強装備で使う武器。', attack: 629, element: '火 315', crit: '2.5%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '火 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '火 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅴ', required: 4 }, { name: '融光種火竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '火 498', crit: '3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種火竜の鱗Ⅵ', required: 4 }, { name: '融光種火竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-kagachino-kaina', name: '融光種カガチノカイナⅢ', weaponType: 'チャージアックス', feature: '雷属性のチャージアックス。最強装備で使う武器。', attack: 276, element: '雷 138', crit: '1.9%', rarity: 7, materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }], upgrades: [
    { label: 'R8・Ⅲ（強化）', attack: '350', element: '雷 175', crit: '2.1%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '433', element: '雷 217', crit: '2.2%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅲ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '526', element: '雷 263', crit: '2.4%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 3 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '629', element: '雷 315', crit: '2.5%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅳ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '742', element: '雷 371', crit: '2.7%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '865', element: '雷 432', crit: '2.9%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅴ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '997', element: '雷 498', crit: '3%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種飛雷竜の毛皮Ⅵ', required: 4 }, { name: '融光種飛雷竜の皮膜Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-mudflow-shieldaxe', name: '融光種泥流の盾斧Ⅱ', weaponType: 'チャージアックス', feature: '水属性のチャージアックス。主人公の最強装備（水属性特化）に使う。R8からディープシュラムに改名する。', attack: 210, element: '水 105', crit: '0%', rarity: 6, materials: [{ name: '狩魂玉Ⅱ', required: 1 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 2 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 2 }], upgrades: [
    { label: 'R7・Ⅱ（強化）', attack: '274', element: '水 137', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅱ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅱ', required: 3 }] },
    { label: 'R8・Ⅲ（強化）', attack: '346', element: '水 173', crit: '0%', materials: [{ name: '狩魂玉Ⅲ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R9・Ⅲ（強化）', attack: '429', element: '水 215', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅲ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅲ', required: 3 }] },
    { label: 'R10・Ⅳ（強化）', attack: '521', element: '水 261', crit: '0%', materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 3 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 3 }] },
    { label: 'R11・Ⅳ（強化）', attack: '624', element: '水 312', crit: '0%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅳ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '水 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '水 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅴ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '水 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種泥魚竜の鱗Ⅵ', required: 4 }, { name: '融光種泥魚竜の甲殻Ⅵ', required: 4 }] },
  ], upgradeNote: 'R8からはディープシュラムに改名します。' },
  { id: 'catalog-wpn-radiant-gigafrost', name: '融光種ギガフロストⅤ', weaponType: 'チャージアックス', feature: '氷属性のチャージアックス。最強装備で使う武器。', attack: 624, element: '氷 312', crit: '0%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '735', element: '氷 368', crit: '0%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '857', element: '氷 428', crit: '0%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅴ', required: 4 }, { name: '融光種風漂竜の爪Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '988', element: '氷 494', crit: '0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種風漂竜の皮Ⅵ', required: 4 }, { name: '融光種風漂竜の爪Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-radiant-undying-flame', name: '融光種憎しみの炎Ⅳ', weaponType: 'チャージアックス', feature: '龍属性のチャージアックス。主人公の最強装備（龍属性特化）に使う。R10は無属性で、R11から龍属性になる。', attack: 498, element: '—', crit: '4.8%', rarity: 10, materials: [{ name: '狩魂玉Ⅳ', required: 2 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 3 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 3 }], upgrades: [
    { label: 'R11・Ⅳ（強化）', attack: '595', element: '龍 298', crit: '5.1%', materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅳ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅳ', required: 4 }] },
    { label: 'R12・Ⅴ（強化）', attack: '702', element: '龍 351', crit: '5.4%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '818', element: '龍 409', crit: '5.7%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅴ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '944', element: '龍 472', crit: '6%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種惨爪竜の鱗Ⅵ', required: 4 }, { name: '融光種惨爪竜の硬筋Ⅵ', required: 4 }] },
  ], upgradeNote: 'R11から龍属性になります。' },
  { id: 'catalog-wpn-tyrant-bros', name: 'タイラントブロスⅥ', weaponType: 'チャージアックス', feature: '無属性のチャージアックス。黒ディアブロスの武器。R13は無属性で、R14から氷属性がつく。', attack: 935, element: '—', crit: '-8.4%', rarity: 13, materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }], upgrades: [
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '氷 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-cera-coilbender', name: '角王弓ゲイルホーンⅥ', weaponType: '弓', feature: '無属性の弓。黒ディアブロスの武器。R13は無属性で、R14から氷属性がつく。', attack: 935, element: '—', crit: '-8.4%', rarity: 13, materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }], upgrades: [
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '氷 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '黒角竜の堅殻Ⅵ', required: 4 }, { name: '角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-rad-bros-wall', name: '融光種ブロスウォールⅤ', weaponType: 'チャージアックス', feature: '無属性のチャージアックス。融光種ディアブロスの武器。R11は無属性で、R12から水属性がつく。', attack: 681, element: '—', crit: '-9.2%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '803', element: '水 401', crit: '-8.8%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '935', element: '水 468', crit: '-8.4%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '水 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-rad-bros-head', name: '融光種ブロスヘッドⅤ', weaponType: 'ハンマー', feature: '無属性のハンマー。融光種ディアブロスの武器。R11は無属性で、R12から水属性がつく。', attack: 681, element: '—', crit: '-9.2%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '803', element: '水 401', crit: '-8.8%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '935', element: '水 468', crit: '-8.4%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '水 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-rad-bros-hatchet', name: '融光種ブロスハチェットⅤ', weaponType: '双剣', feature: '無属性の双剣。融光種ディアブロスの武器。R11は無属性で、R12から水属性がつく。', attack: 681, element: '—', crit: '-9.2%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '803', element: '水 401', crit: '-8.8%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '935', element: '水 468', crit: '-8.4%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '水 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-rad-bros-bow', name: '融光種ブロスホーンボウⅤ', weaponType: '弓', feature: '無属性の弓。融光種ディアブロスの武器。R11は無属性で、R12から水属性がつく。', attack: 681, element: '—', crit: '-9.2%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '803', element: '水 401', crit: '-8.8%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '935', element: '水 468', crit: '-8.4%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '水 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
  { id: 'catalog-wpn-rad-diablos-shooter', name: '融光種デュエルスタッブⅤ', weaponType: 'ヘビィボウガン', feature: '水属性のヘビィボウガン。融光種ディアブロスの武器。', attack: 681, element: '水 340', crit: '-9.2%', rarity: 11, materials: [{ name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }], upgrades: [
    { label: 'R12・Ⅴ（強化）', attack: '803', element: '水 401', crit: '-8.8%', materials: [{ name: '輝光の結晶', required: 12 }, { name: '狩魂玉Ⅴ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R13・Ⅴ（強化）', attack: '935', element: '水 468', crit: '-8.4%', materials: [{ name: '輝光の結晶', required: 15 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅴ', required: 4 }, { name: '融光種角竜の牙Ⅴ', required: 4 }] },
    { label: 'R14・Ⅵ（強化）', attack: '1078', element: '水 539', crit: '-8.0%', materials: [{ name: '輝光の結晶', required: 20 }, { name: '狩魂玉Ⅵ', required: 4 }, { name: '融光種角竜の甲殻Ⅵ', required: 4 }, { name: '融光種角竜の牙Ⅵ', required: 4 }] },
  ], upgradeNote: '' },
]

type CatalogBestSet = { id: string; name: string; character: string; attribute: string; setSkill: string; note: string; build?: string; target: 'normal' | 'radiant' | 'general'; pieces: { kind: 'weapon' | 'armor'; catalogId: string }[] }
type AutoBackupSnapshot = { version: 1; savedAt: string; equipment: Equipment[]; materials: Material[]; sets: EquipmentSet[]; huntCounts: Record<string, number>; pinnedEquipmentIds: string[]; bestSetChecks: Record<string, boolean>; party: PartyCollection; equipmentMemos?: Record<string, string>; activityLog?: ActivityLogEntry[] }
type RecentView = { kind: 'equipment' | 'weapon'; id: string }

// キャラクターのポートレート画像 (Monster Hunter Wiki の Profile Icon)。
// 出典: https://monsterhunterwiki.org/wiki/MHOutlanders/Image_Gallery#Characters
// 主人公だけ男女2枚 (001=男性, 002=女性)。他のキャラクターは各1枚。
const characterImages: Record<string, string[]> = {
  '主人公': ['/images/wiki/mho-images/MHOutlanders-Fated_Adventurer_Profile_Icon_001.webp', '/images/wiki/mho-images/MHOutlanders-Fated_Adventurer_Profile_Icon_002.webp'],
  'エンショウ': ['/images/wiki/mho-images/MHOutlanders-Pyro_Profile_Icon_001.webp'],
  'ブリックス': ['/images/wiki/mho-images/MHOutlanders-Luxheart_Profile_Icon_001.webp'],
  'ミドリ': ['/images/wiki/mho-images/MHOutlanders-Midori_Profile_Icon_001.webp'],
  'リュウノスケ': ['/images/wiki/mho-images/MHOutlanders-Ryunosuke_Profile_Icon_001.webp'],
  'クレス': ['/images/wiki/mho-images/MHOutlanders-Keres_Profile_Icon_001.webp'],
  'ラヤ': ['/images/wiki/mho-images/MHOutlanders-Raya_Profile_Icon_001.webp'],
  'アケニア': ['/images/wiki/mho-images/MHOutlanders-Arkaya_Profile_Icon_001.webp'],
  'フォリオ': ['/images/wiki/mho-images/MHOutlanders-Ouyang_Varen_Profile_Icon_001.webp'],
  'ロード': ['/images/wiki/mho-images/MHOutlanders-Rhodes_Profile_Icon_001.webp'],
  'ペペ': ['/images/wiki/mho-images/MHOutlanders-Pepper_Profile_Icon_001.webp'],
  'ルカ': ['/images/wiki/mho-images/MHOutlanders-Luka_Profile_Icon_001.webp'],
  'スティリア': ['/images/wiki/mho-images/MHOutlanders-Stylia_Profile_Icon_001.webp'],
  'マドレ': ['/images/wiki/mho-images/MHOutlanders-Madelyn_Profile_Icon_001.webp'],
  'フィーヤ': ['/images/wiki/mho-images/MHOutlanders-Freya_Profile_Icon_001.webp'],
  'ヘイズ': ['/images/wiki/mho-images/MHOutlanders-Haze_Profile_Icon_001.webp'],
}

// キャラクターの全体画像 (Monster Hunter Wiki の Render)。
// 出典: https://monsterhunterwiki.org/wiki/MHOutlanders/Image_Gallery の Renders。
// 主人公だけ男女2枚 (Render 001=男性, Render 002=女性)。他のキャラクターは各1枚。
// スキン版の Render は使わない。切れた画像は onError で非表示になる。
const characterFullBodyImages: Record<string, string[]> = {
  '主人公': ['/images/wiki/mho-images/MHOutlanders-Fated_Adventurer_Render_001.webp', '/images/wiki/mho-images/MHOutlanders-Fated_Adventurer_Render_002.webp'],
  'エンショウ': ['/images/wiki/mho-images/MHOutlanders-Pyro_Render_001.webp'],
  'ブリックス': ['/images/wiki/mho-images/MHOutlanders-Luxheart_Render_001.webp'],
  'ミドリ': ['/images/wiki/mho-images/MHOutlanders-Midori_Render_001.webp'],
  'リュウノスケ': ['/images/wiki/mho-images/MHOutlanders-Ryunosuke_Render_001.webp'],
  'クレス': ['/images/wiki/mho-images/MHOutlanders-Keres_Render_001.webp'],
  'ラヤ': ['/images/wiki/mho-images/MHOutlanders-Raya_Render_001.webp'],
  'アケニア': ['/images/wiki/mho-images/MHOutlanders-Arkaya_Render_001.webp'],
  'フォリオ': ['/images/wiki/mho-images/MHOutlanders-Ouyang_Varen_Render_001.webp'],
  'ロード': ['/images/wiki/mho-images/MHOutlanders-Rhodes_Render_001.webp'],
  'ペペ': ['/images/wiki/mho-images/MHOutlanders-Pepper_Render_001.webp'],
  'ルカ': ['/images/wiki/mho-images/MHOutlanders-Luka_Render_001.webp'],
  'スティリア': ['/images/wiki/mho-images/MHOutlanders-Stylia_Render_001.webp'],
  'マドレ': ['/images/wiki/mho-images/MHOutlanders-Madelyn_Render_001.webp'],
  'フィーヤ': ['/images/wiki/mho-images/MHOutlanders-Freya_Render_001.webp'],
  'ヘイズ': ['/images/wiki/mho-images/MHOutlanders-Haze_Render_001.webp'],
}

// キャラのページの背景にするモンスターのキーアート（出典: Monster Hunter Wiki「MHOutlanders/Image Gallery」＞ Marketing ＞ Key Art。2026-12-02に全22件 HTTP 200 を確認済み。key-art-data.md 参照）。
// 各キャラのコアモンスター（characterEsou の core の最初に書かれているもの）に対応。融光種のコアは通常種のキーアートで代用（融光種のキーアートがあるのは融光種ディアブロスと融光種リオレウスだけ）。
// 主人公のコアはクシャルダオラでキーアートがないため、同じ欄に書かれている「火属性ならルガ・エアルダ」の絵を使う。ブリックスのコアはツィツィヤックでキーアートがないため、ここには載せず全体画像（Render）の背景のままにする。
const characterKeyArt: Record<string, string> = {
  '主人公': '/images/wiki/mho-images/MHOutlanders-Ruger_Aidal_Key_Art_002.webp',
  'エンショウ': '/images/wiki/mho-images/MHOutlanders-Anjanath_Key_Art_001.webp',
  'ミドリ': '/images/wiki/mho-images/MHOutlanders-Ruger_Aidal_Key_Art_002.webp',
  'リュウノスケ': '/images/wiki/mho-images/MHOutlanders-Anjanath_Key_Art_001.webp',
  'クレス': '/images/wiki/mho-images/MHOutlanders-Pink_Rathian_Key_Art_001.webp',
  'ラヤ': '/images/wiki/mho-images/MHOutlanders-Rathalos_Key_Art_001.webp',
  'アケニア': '/images/wiki/mho-images/MHOutlanders-Jyuratodus_Barroth_Key_Art_001.webp',
  'フォリオ': '/images/wiki/mho-images/MHOutlanders-Barroth_Key_Art_001.webp',
  'ロード': '/images/wiki/mho-images/MHOutlanders-Legiana_Key_Art_001.webp',
  'ペペ': '/images/wiki/mho-images/MHOutlanders-Paolumu_Key_Art_001.webp',
  'ルカ': '/images/wiki/mho-images/MHOutlanders-Tobi-Kadachi_Key_Art_001.webp',
  'スティリア': '/images/wiki/mho-images/MHOutlanders-Legiana_Key_Art_001.webp',
  'マドレ': '/images/wiki/mho-images/MHOutlanders-Anjanath_Key_Art_001.webp',
  'フィーヤ': '/images/wiki/mho-images/MHOutlanders-Radiant_Rathalos_Key_Art_001.webp',
  'ヘイズ': '/images/wiki/mho-images/MHOutlanders-Anjanath_Key_Art_001.webp',
}

// キャラクター情報。確認できたものだけを載せる（出典: new-characters-data.md・haze-data.md）。
// 武器種は載っていないキャラクターでも、最強装備セットの attribute から取れる。
const characterInfo: Record<string, { weaponType?: string; element?: string; rarity?: string; role?: string }> = {
  'フィーヤ': { weaponType: '大剣', element: '火', rarity: 'SSR', role: 'Disruptor' },
  'スティリア': { weaponType: '弓', element: '氷', rarity: 'SSR', role: '支援' },
  'ヘイズ': { weaponType: '双剣', element: '雷', rarity: 'SSR', role: '支援' },
}

// おすすめ絵装と心得（gamebird の各キャラクターの「おすすめ絵装」記事、2026-11-30時点。ブリックス・リュウノスケ・ラヤは game8 出典、2026-12-01時点。フォリオ・マドレは game8 出典、2026-12-02時点）。
// 記事がないキャラクターは載せない。データは esou-data.md の内容だけを使うこと。
type CharacterEsou = { core: string; sets: string; tips: string[]; source: string; sourceLabel?: string }
const characterEsou: Record<string, CharacterEsou> = {
  '主人公': { core: 'クシャルダオラ（火属性ならルガ・エアルダ）', sets: '武器と同じ属性4セット＋鋼龍の嵐威2セット（火：灼炎／水：水御／雷：湧雷／氷：氷霜／龍：破竜）', tips: ['武器を持ち替えたら4セットも同じ属性にそろえる。', '破壊済みの部位を攻め続けると効果を活かしやすい。', '会心率90%が目安。'], source: 'https://tori-game.com/shujinkouesou/' },
  'エンショウ': { core: '融光種アンジャナフ（破壊済み部位を狙うならクシャルダオラ、溜めにくい相手にはディアブロス亜種、控えの奥義目的なら融光種リオレイア亜種・共鳴4セット）', sets: '破竜4セット＋猛力2セット（別案：破竜4セット＋鋼龍の嵐威2セット）', tips: ['奥義でモンスターを制圧した後に溜め斬りで追撃する。', '相手の隙に大剣の一撃を入れる。', '龍属性ダメージ＋112.5%が目安。'], source: 'https://tori-game.com/enshouesou/' },
  'ブリックス': { core: 'ツィツィヤック', sets: '導き4セット＋湧雷2セット（百戦錬磨の師範Ⅰに到達後は湧雷2セットを追加）', tips: ['開幕から使える奥義でめまいを付与し、メンバーの与ダメージを上げる。', 'スキル2→通常のコンボで熱エネルギーを溜め、6まで溜めてスキル3を発動する。', 'おすすめ心得は「目移り必至」と「華麗に登場」。サポート系の効果を優先する。'], source: 'https://game8.jp/mhoutlanders/808772', sourceLabel: 'game8' },
  'ミドリ': { core: 'ルガ・エアルダ（破壊済み部位を狙うならクシャルダオラ、代用：融光種リオレイア）', sets: '灼炎4セット＋武技2セット（共鳴2セットも可。別案：灼炎4セット＋鋼龍の嵐威2セット）', tips: ['肉質の柔らかい部位を狙い、灼炎4セットを維持する。', '会心率90%が目安。', '通常種の周回には抜刀一閃型も候補。'], source: 'https://tori-game.com/midoriesou/' },
  'リュウノスケ': { core: 'アンジャナフ', sets: '恩恵4セット＋灼炎2セット（百戦錬磨の師範Ⅰに到達後は灼炎2セットを追加）', tips: ['スキル1の気刃連斬りⅢから「爆食」状態に移行し、練気ゲージを最大まで溜める。', '変化したスキル1〜3を命中させて3種類のエネルギーを揃え、「大満腹」状態にする。', 'おすすめ心得は「やる気満々」と「お裾分け」。アタッカー運用なら「痛飲斬潮」を優先する。'], source: 'https://game8.jp/mhoutlanders/808773', sourceLabel: 'game8' },
  'クレス': { core: 'リオレイア亜種（自分で攻めるなら融光種オドガロン）', sets: '武技4セット＋共鳴2セット／破竜2セット', tips: ['奥義はモンスターのダウン中など味方が集中できる場面で使う。', '鬼人化中に連撃を重ねる。', '会心率75%が目安。'], source: 'https://tori-game.com/kuresuesou/' },
  'ラヤ': { core: 'リオレウス（連撃ダメージ重視なら融光種クルルヤック）', sets: '導き4セット＋灼炎2セット（百戦錬磨の師範Ⅰに到達後は灼炎2セットを追加）', tips: ['攻撃を当てて鬼人ゲージを溜め、スキル1で鬼人化状態になる。', '鬼人化中に「旋舞昇天」から弱点部位に「旋舞破空」を当てて連撃ダメージを稼ぐ。', 'おすすめ心得は「ウィンドストライド」。「スピリットフェザー」「ストライクダンス」も相性が良い。'], source: 'https://game8.jp/mhoutlanders/784193', sourceLabel: 'game8' },
  'アケニア': { core: '支援型＝融光種ジュラトドス／メイン型＝ディアブロス亜種', sets: '支援型＝守護4セット＋破竜2セット／メイン型＝破竜4セット＋守護2セット', tips: ['支援型は奥義チャージ効率を先に整え、味方が攻めたい場面で奥義を使う。', 'メイン型はスキル3の貫突の後、長押しの百裂突きで闘志をため、闘志3つで貫岩フィニッシュを狙う。', 'ジャストガードの反撃でも闘志がたまる。'], source: 'https://tori-game.com/akeniaesou/' },
  'フォリオ': { core: '融光種ボルボロス', sets: '水御4セット＋共鳴2セット', tips: ['通常攻撃の3段目や共闘技で鋭度を溜め、スキル1のガードやスキル2の回避でも鋭度を高める。', '溜めた鋭度をすべて消費してスプリットバックを発動する。', 'おすすめ心得は「無敵の進撃」。鋭度1スタックにつき水属性スキルダメージが上がる。'], source: 'https://game8.jp/mhoutlanders/784194', sourceLabel: 'game8' },
  'ロード': { core: 'レイギエナ（溜めを多用するなら融光種ラドバルキン、破壊済みの頭を狙うならクシャルダオラ・S0限定）', sets: '氷霜4セット＋猛力2セット（別案：氷霜4セット＋鋼龍の嵐威2セット。特典解放前は氷霜4セットのみ）', tips: ['氷霜4セットの効果が続く間にスチームスマッシュを当てる。', 'ローラー溜めで位置を調整しながら頭を狙う。', '氷属性ダメージ＋112.5%が目安。'], source: 'https://tori-game.com/rodoesou/' },
  'ペペ': { core: '融光種パオウルムー（破壊済み部位を狙うならクシャルダオラ、代用：ボルボロス）', sets: '水御4セット＋導き2セット（別案：水御4セット＋鋼龍の嵐威2セット）', tips: ['スキル2で飛び上がり、空中で通常射撃を当ててからスキル3につなげる。', '奥義後の隙に射撃を重ねる。', '水属性ダメージ100%が目安。'], source: 'https://tori-game.com/pepeesou/' },
  'ルカ': { core: '融光種トビカガチ（S0で破壊済み部位を狙うならクシャルダオラ）', sets: '湧雷4セット＋武技2セット（共鳴2セットも可。別案：湧雷4セット＋鋼龍の嵐威2セット）', tips: ['通常射撃でも貫通で湧雷を重ねられる。', '射撃を当てるたびに雷属性ダメージが5%上乗せされ、最大5回。', '雷鳴中の会心率の上げすぎに注意。', '汎用には溜め強射型も候補。'], source: 'https://tori-game.com/lukaesou/' },
  'スティリア': { core: 'レイギエナ（1凸ならクシャルダオラ、支援目的ならアンジャナフ）', sets: '氷霜4セット＋恩恵2セット（特典解放前は氷霜4セットのみ）', tips: ['氷弓で攻撃を続けて氷霜を維持する。', '1凸なら拡散矢が使える。', '奥義で味方を強化する。', '銘刻70以降は氷属性ダメージ100%が目安。'], source: 'https://tori-game.com/sutiriaesou/' },
  'マドレ': { core: 'アンジャナフ（火力重視ならボルボロス）', sets: '水御4セット＋恩恵2セット（サポート型は恩恵4セット）', tips: ['通常攻撃やジャスト回避で活性ビンを装填し、スキルで胞子を付着させて胞子レベルを上げる。', '胞子レベルが溜まったらスキル1長押しで胞子を爆発させ、奥義で味方全体を回復・強化する。', 'おすすめ心得は「善玉散布」。胞子付着時に奥義の攻撃力アップ効果が2倍になる。'], source: 'https://game8.jp/mhoutlanders/784190', sourceLabel: 'game8' },
  'フィーヤ': { core: '融光種リオレウス（溜めにくい相手にはリオレイア、奥義で味方を支えるならリオレウス）', sets: '灼炎4セット＋導き2セット（特典解放前は灼炎4セットのみ）', tips: ['弱点部位に攻撃を当ててから溜め斬りで追撃する。', '溜めスキルで火属性ダメージが15秒間10%上がる。', '隙の少ない相手にはリオレイアで抜刀攻撃、奥義は味方が合わせられる場面で使う。', '火属性ダメージ120%（銘刻70）が目安。'], source: 'https://tori-game.com/fiiyaesou/' },
  'ヘイズ': { core: '支援型＝アンジャナフ／メイン型＝トビカガチ（通常種。別候補：融光種ドスギルオス）', sets: '支援型＝恩恵4セット＋武技2セット／メイン型＝湧雷4セット＋武技2セット', tips: ['サブ運用では味方の大技に奥義を合わせる。', 'メイン運用では奥義の後に赤牙連斬りを続け、狩印の爆発による12ヒットを狙う。'], source: 'https://tori-game.com/heizuesou/' },
}

// パーティ用の絵装の選択肢。記事で確認できたものだけ（esou-data.md・characterEsou の内容）。
// 「おすすめ絵装」が基本で、記事に「別案」や型別の選択肢があるキャラはそれも入れる。推測で絵装は作らない。
type PartyEsouChoice = { id: string; label: string; sets: string; core: string }
const partyEsouChoices: Record<string, PartyEsouChoice[]> = {
  '主人公': [{ id: 'main', label: 'おすすめ絵装', sets: '武器と同じ属性4セット＋鋼龍の嵐威2セット（火：灼炎／水：水御／雷：湧雷／氷：氷霜／龍：破竜）', core: 'クシャルダオラ（火属性ならルガ・エアルダ）' }],
  'エンショウ': [
    { id: 'main', label: 'おすすめ絵装', sets: '破竜4セット＋猛力2セット', core: '融光種アンジャナフ（破壊済み部位を狙うならクシャルダオラ、溜めにくい相手にはディアブロス亜種、控えの奥義目的なら融光種リオレイア亜種・共鳴4セット）' },
    { id: 'alt', label: '別案', sets: '破竜4セット＋鋼龍の嵐威2セット', core: '融光種アンジャナフ（破壊済み部位を狙うならクシャルダオラ、溜めにくい相手にはディアブロス亜種、控えの奥義目的なら融光種リオレイア亜種・共鳴4セット）' },
  ],
  'ブリックス': [{ id: 'main', label: 'おすすめ絵装', sets: '導き4セット＋湧雷2セット（百戦錬磨の師範Ⅰに到達後は湧雷2セットを追加）', core: 'ツィツィヤック' }],
  'ミドリ': [
    { id: 'main', label: 'おすすめ絵装', sets: '灼炎4セット＋武技2セット', core: 'ルガ・エアルダ（破壊済み部位を狙うならクシャルダオラ、代用：融光種リオレイア）' },
    { id: 'resonance', label: '共鳴2セット', sets: '灼炎4セット＋共鳴2セット', core: 'ルガ・エアルダ（破壊済み部位を狙うならクシャルダオラ、代用：融光種リオレイア）' },
    { id: 'alt', label: '別案', sets: '灼炎4セット＋鋼龍の嵐威2セット', core: 'ルガ・エアルダ（破壊済み部位を狙うならクシャルダオラ、代用：融光種リオレイア）' },
  ],
  'リュウノスケ': [{ id: 'main', label: 'おすすめ絵装', sets: '恩恵4セット＋灼炎2セット（百戦錬磨の師範Ⅰに到達後は灼炎2セットを追加）', core: 'アンジャナフ' }],
  'クレス': [
    { id: 'main', label: 'おすすめ絵装', sets: '武技4セット＋共鳴2セット', core: 'リオレイア亜種（自分で攻めるなら融光種オドガロン）' },
    { id: 'alt', label: '別案', sets: '武技4セット＋破竜2セット', core: 'リオレイア亜種（自分で攻めるなら融光種オドガロン）' },
  ],
  'ラヤ': [{ id: 'main', label: 'おすすめ絵装', sets: '導き4セット＋灼炎2セット（百戦錬磨の師範Ⅰに到達後は灼炎2セットを追加）', core: 'リオレウス（連撃ダメージ重視なら融光種クルルヤック）' }],
  'アケニア': [
    { id: 'support', label: '支援型', sets: '守護4セット＋破竜2セット', core: '融光種ジュラトドス' },
    { id: 'main-type', label: 'メイン型', sets: '破竜4セット＋守護2セット', core: 'ディアブロス亜種' },
  ],
  'フォリオ': [{ id: 'main', label: 'おすすめ絵装', sets: '水御4セット＋共鳴2セット', core: '融光種ボルボロス' }],
  'ロード': [
    { id: 'main', label: 'おすすめ絵装', sets: '氷霜4セット＋猛力2セット', core: 'レイギエナ（溜めを多用するなら融光種ラドバルキン、破壊済みの頭を狙うならクシャルダオラ・S0限定）' },
    { id: 'alt', label: '別案', sets: '氷霜4セット＋鋼龍の嵐威2セット', core: 'レイギエナ（溜めを多用するなら融光種ラドバルキン、破壊済みの頭を狙うならクシャルダオラ・S0限定）' },
  ],
  'ペペ': [
    { id: 'main', label: 'おすすめ絵装', sets: '水御4セット＋導き2セット', core: '融光種パオウルムー（破壊済み部位を狙うならクシャルダオラ、代用：ボルボロス）' },
    { id: 'alt', label: '別案', sets: '水御4セット＋鋼龍の嵐威2セット', core: '融光種パオウルムー（破壊済み部位を狙うならクシャルダオラ、代用：ボルボロス）' },
  ],
  'ルカ': [
    { id: 'main', label: 'おすすめ絵装', sets: '湧雷4セット＋武技2セット', core: '融光種トビカガチ（S0で破壊済み部位を狙うならクシャルダオラ）' },
    { id: 'resonance', label: '共鳴2セット', sets: '湧雷4セット＋共鳴2セット', core: '融光種トビカガチ（S0で破壊済み部位を狙うならクシャルダオラ）' },
    { id: 'alt', label: '別案', sets: '湧雷4セット＋鋼龍の嵐威2セット', core: '融光種トビカガチ（S0で破壊済み部位を狙うならクシャルダオラ）' },
  ],
  'スティリア': [{ id: 'main', label: 'おすすめ絵装', sets: '氷霜4セット＋恩恵2セット（特典解放前は氷霜4セットのみ）', core: 'レイギエナ（1凸ならクシャルダオラ、支援目的ならアンジャナフ）' }],
  'マドレ': [
    { id: 'main', label: 'おすすめ絵装', sets: '水御4セット＋恩恵2セット', core: 'アンジャナフ（火力重視ならボルボロス）' },
    { id: 'support', label: 'サポート型', sets: '恩恵4セット', core: 'アンジャナフ（火力重視ならボルボロス）' },
  ],
  'フィーヤ': [{ id: 'main', label: 'おすすめ絵装', sets: '灼炎4セット＋導き2セット（特典解放前は灼炎4セットのみ）', core: '融光種リオレウス（溜めにくい相手にはリオレイア、奥義で味方を支えるならリオレウス）' }],
  'ヘイズ': [
    { id: 'support', label: '支援型', sets: '恩恵4セット＋武技2セット', core: 'アンジャナフ' },
    { id: 'main-type', label: 'メイン型', sets: '湧雷4セット＋武技2セット', core: 'トビカガチ（通常種。別候補：融光種ドスギルオス）' },
  ],
}

// 冒険者のタイプ（極撃・巧作・支援）の英語名→日本語名。
// gamewithのBest Teams記事（Assaultは大ダメージ、Disruptorは制圧・デバフ、Supportはバフ・回復）と
// game8の連携技の表（極撃は制圧してダメージ、巧作は回避して弱体化、支援は奥義チャージ）で照合した。
const partyTypeLabel: Record<string, string> = { Assault: '極撃', Disruptor: '巧作', Support: '支援' }

// そのキャラクターのタイプ（極撃・巧作・支援）。主人公は3タイプすべてに対応する。
// characterInfoのroleがあるキャラはそれを使い、ないキャラは表示しない（推測で入れない）。
const partyCharacterType = (character: string): string => {
  if (character === '主人公') return '極撃・巧作・支援'
  const role = characterInfo[character]?.role
  return role ? (partyTypeLabel[role] ?? '') : ''
}

// gamewithのおすすめ編成（Best Teams and Team Comps、2026-12-02時点。game8「最強パーティと編成のコツ」でも照合）。
// 英語名→日本語名は武器種・属性で照合した：Ouyang Varen=フォリオ（ランス・水）、Luxheart=ブリックス（大剣・雷）、Pyro=エンショウ（大剣・龍）、Rhodes=ロード（ハンマー・氷）、Fated Adventurer=主人公。
type PartyTeamMember = { character: string; role: string; note?: string }
type PartyTeam = { name: string; note: string; main: PartyTeamMember; subs: PartyTeamMember[]; swaps: { character: string; replaces: string; note: string }[] }
const partyRecommendedTeams: PartyTeam[] = [
  { name: 'ミドリ軸チーム', note: '回避とバーストで気刃ゲージをため、バフを重ねて大ダメージを出す汎用チーム。', main: { character: 'ミドリ', role: 'メイン' }, subs: [{ character: 'フィーヤ', role: 'デバフ' }, { character: 'リュウノスケ', role: 'バフ' }, { character: 'スティリア', role: 'バフ' }], swaps: [{ character: 'アケニア', replaces: 'スティリア', note: '会心バフとシールドをくれる' }, { character: 'クレス', replaces: 'フィーヤ', note: '制圧とデバフを担当。アケニアと相性がいい' }, { character: 'ラヤ', replaces: 'フィーヤ', note: '制圧と属性共鳴を担当' }] },
  { name: 'ペペ軸チーム', note: '水属性を強化するチーム。低レア中心で作りやすい。', main: { character: 'ペペ', role: 'メイン' }, subs: [{ character: 'フォリオ', role: '属性共鳴' }, { character: 'スティリア', role: 'バフ' }, { character: 'マドレ', role: 'サポート' }], swaps: [{ character: 'アケニア', replaces: 'フォリオ', note: '会心バフとシールドをくれる' }, { character: 'クレス', replaces: 'スティリア', note: '制圧とデバフを担当。アケニアと相性がいい' }, { character: 'ヘイズ', replaces: 'スティリア', note: '会心を上げるバフ役。モチーフのBuddyと相性がいい' }] },
  { name: 'ルカ軸チーム', note: '雷属性特化の遠距離チーム。制圧してから必殺技で畳み掛ける。', main: { character: 'ルカ', role: 'メイン' }, subs: [{ character: 'ブリックス', role: 'デバフ' }, { character: 'フィーヤ', role: 'デバフ' }, { character: 'スティリア', role: 'バフ' }], swaps: [{ character: 'アケニア', replaces: 'スティリア', note: '会心バフとシールドをくれる' }, { character: 'クレス', replaces: 'フィーヤ', note: '制圧とデバフを担当。アケニアと相性がいい' }, { character: 'ヘイズ', replaces: 'スティリア', note: '会心を上げるバフ役。モチーフのBuddyと相性がいい' }, { character: 'マドレ', replaces: 'スティリア', note: '回復できる支援枠' }] },
  { name: 'アケニア軸チーム', note: '龍属性のタフなチーム。龍バフを重ね、シールドと制圧で安全に戦う。', main: { character: 'アケニア', role: 'メイン' }, subs: [{ character: 'クレス', role: 'デバフとバフ' }, { character: 'フィーヤ', role: 'デバフ' }, { character: 'スティリア', role: 'バフ' }], swaps: [{ character: 'エンショウ', replaces: 'クレス／フィーヤ', note: 'クレスがいないときの属性共鳴枠' }, { character: '主人公', replaces: 'クレス／フィーヤ', note: '大剣。巧作タイプの主人公をヘビィボウガンで代用することもできる。メンバー不足の穴埋めにもなる' }, { character: 'ブリックス', replaces: 'フィーヤ／スティリア', note: 'ひるませたモンスターへのダメージが上がる' }] },
]
type PartyElementTeam = { element: string; lead: PartyTeamMember; members: PartyTeamMember[]; note: string }
const partyElementTeams: PartyElementTeam[] = [
  { element: '火', lead: { character: 'ミドリ', role: 'リーダー' }, members: [{ character: 'リュウノスケ', role: 'メンバー' }, { character: 'フィーヤ', role: 'メンバー' }, { character: 'スティリア', role: 'メンバー' }], note: '回避で気刃ゲージをため、スキル3や奥義の前にリュウノスケとスティリアの奥義でバフする。' },
  { element: '水', lead: { character: 'ペペ', role: 'リーダー' }, members: [{ character: 'フォリオ', role: 'メンバー' }, { character: 'マドレ', role: 'メンバー' }, { character: 'スティリア', role: 'メンバー' }], note: '回避やガードでフォーカスをため、スキル2で空中から攻撃する。' },
  { element: '雷', lead: { character: 'ルカ', role: 'リーダー' }, members: [{ character: 'ブリックス', role: 'メンバー' }, { character: 'フィーヤ', role: 'メンバー' }, { character: 'スティリア', role: 'メンバー' }], note: 'スキル1・2で電光瓶をため、制圧してからスキル3の必殺技を使う。必殺技の前にスティリアの奥義を使う。' },
  { element: '氷', lead: { character: '主人公', role: 'リーダー', note: 'ヘビィボウガン' }, members: [{ character: 'フィーヤ', role: 'メンバー' }, { character: 'ロード', role: 'メンバー' }, { character: 'スティリア', role: 'メンバー' }], note: '氷の主人公とフィーヤで制圧を長く維持する。ロードに麻痺武器を持たせるとさらに制圧しやすい。' },
  { element: '龍', lead: { character: 'クレス', role: 'リーダー' }, members: [{ character: 'アケニア', role: 'メンバー' }, { character: 'フィーヤ', role: 'メンバー' }, { character: 'スティリア', role: 'メンバー' }], note: '龍バフを重ね、シールドと制圧で安全に戦う。アケニアをメインにしてもよい。' },
]

// Buddy（オトモ）。gamewithのBest Teams記事とBuddy Tier List、game8の最強オトモランキングに書いてあるものだけを載せる。
// タイプはgame8の最強オトモランキングの表示（極撃／巧作／支援）で確認できたものだけ入れる。Ario・Tidal Sound・Sand Echo は記事にタイプの明記がないので空にする。
type PartyBuddy = { name: string; nameJa?: string; typeJa: string; effect: string }

function partyBuddyDisplayName(buddy: PartyBuddy): string {
  return buddy.nameJa ?? buddy.name
}
const partyBuddies: PartyBuddy[] = [
  { name: 'Barim', typeJa: '巧作', effect: '奥義チャージ速度アップ。巧作タイプの冒険者に合う。' },
  { name: 'Ravinge', typeJa: '支援', effect: '奥義チャージ速度アップ。支援タイプの冒険者に合う。' },
  { name: 'Aryo', nameJa: 'ジェルタ', typeJa: '巧作', effect: '抜刀攻撃で発動し、火属性ダメージアップ。フィーヤに合う。' },
  { name: 'Elwin', nameJa: 'イスターヴ', typeJa: '支援', effect: '弓の最高チャージ攻撃で発動し、氷属性ダメージアップ。スティリアに合う。' },
  { name: 'Kojiro', nameJa: 'コジロー', typeJa: '極撃', effect: '裂破ダメージで火属性+30%・10秒、全員の与ダメージ+2%。ミドリに合う。' },
  { name: 'Devu', nameJa: 'ネーガル', typeJa: '巧作', effect: '連撃ダメージで龍属性ダメージアップ。奥義でモンスターの被ダメージ+15%。クレスに合う。' },
  { name: 'Nailu', nameJa: 'ナイール', typeJa: '支援', effect: 'シールド付与で龍属性+30%。奥義で全員の会心率アップ。アケニアに合う。' },
  { name: 'Pheasant', nameJa: 'スクーガ', typeJa: '支援', effect: 'ヘイズのモチーフ。回復とバフを配り、奥義で全員の攻撃に麻痺を付与。' },
  { name: 'Daisho', nameJa: 'タイショウ', typeJa: '極撃', effect: 'かわす・剛猛で龍属性+21%・10秒。エンショウに合う。' },
  { name: 'Pipa', nameJa: 'シュミル', typeJa: '極撃', effect: '貫通ダメージで雷属性+25%。ルカに合う。' },
  { name: 'Hoppy', nameJa: 'デルシャン', typeJa: '巧作', effect: '滞空時に水属性+28%、全員+3.5%。ペペに合う。' },
  { name: 'Nako', typeJa: '巧作', effect: 'SR。奥義で麻痺、制圧中のモンスターへのダメージアップ。' },
  { name: 'Ro', nameJa: 'クローラ', typeJa: '極撃', effect: '溜めダメージで氷属性+15%・10秒。ロードに合う。' },
  { name: 'Ario', typeJa: '', effect: '汎用性の高い回復オトモ。ほぼすべてのコンテンツで使える。' },
  { name: 'Tidal Sound', typeJa: '', effect: 'ダメージ軽減と状態異常の解除。高難度で役立つ。' },
  { name: 'Sand Echo', typeJa: '', effect: 'モンスターの行動を妨害し、毒を付与。双剣・弓などのスタミナを使う武器に合う。' },
  { name: 'Icarus', nameJa: 'リックス', typeJa: '極撃', effect: '全員の属性ダメージ+1.80%。奥義はネコ式爪乱舞。' },
  { name: 'Banako', nameJa: 'キートン', typeJa: '極撃', effect: '全員の会心率+0.60%。奥義はネコ式爪乱舞。' },
  { name: 'Viper', nameJa: 'ケイピー', typeJa: '支援', effect: '全員の与ダメージ+0.60%。奥義はメドリーの鼓舞の歌。回復ミツムシで体力30回復。' },
  { name: 'Tidal Claw', nameJa: 'サニャン', typeJa: '極撃', effect: '全員の部位破壊効率+2.00%。奥義はネコ式旋風爪。' },
  { name: 'Golden Bell', nameJa: 'クージャ', typeJa: '支援', effect: '全員のスタミナ回復速度+1.80%。奥義はメドリーの鼓舞の歌。' },
  { name: 'Bladey', nameJa: 'トウキチ', typeJa: '支援', effect: '全員の与ダメージ+0.60%。奥義はメドリーの癒しの歌。回復ミツムシで体力30回復。' },
  { name: 'Horn', nameJa: 'プロディ', typeJa: '支援', effect: '全員の与ダメージ+0.60%。奥義で状態異常解除と被ダメージ-8%・10秒。' },
  { name: 'Lido', nameJa: 'ホーホウ', typeJa: '支援', effect: '全員の与ダメージ+0.60%。奥義はメドリーの癒しの歌。共鳴サポートで毎秒体力3回復。' },
  { name: 'Falee Hendsom', nameJa: 'ハン・サム', typeJa: '巧作', effect: '制圧状態のモンスターへの部位破壊効率+4.00%。奥義はルタコンのロケット計画。' },
  { name: 'Blademaster', nameJa: 'トラノスケ', typeJa: '支援', effect: '全員の与ダメージ+1.00%。奥義はメドリーの癒しの歌で回復。' },
  { name: 'Mith', nameJa: 'ミース', typeJa: '支援', effect: '全員の与ダメージ+0.60%。奥義はメドリーの鼓舞の歌。激励の粉塵で攻撃+3%。' },
  { name: 'Fortie', nameJa: 'トーチィ', typeJa: '極撃', effect: '全員の与ダメージ+1.00%。奥義はネコ式爪乱舞。水属性を強化。' },
  { name: 'Boomie', nameJa: 'アムアム', typeJa: '巧作', effect: '全員の与ダメージ+0.60%。奥義の拘束砲台で麻痺を付与。' },
  { name: 'Sand Velvet', nameJa: 'フェギー', typeJa: '極撃', effect: '全員の属性会心ダメージ+1.20%。奥義はネコ式地質探査術。' },
  { name: 'Zira', nameJa: 'カッチ', typeJa: '極撃', effect: '全員の与ダメージ+0.60%。奥義はネコ式爪乱舞。雷属性を強化。' },
  { name: 'Aloo', nameJa: 'ボロン', typeJa: '極撃', effect: '全員の与ダメージ+0.60%。奥義はネコ式旋風爪。水属性を強化。' },
  { name: 'Shadow', nameJa: 'レアン', typeJa: '極撃', effect: '全員の与ダメージ+0.60%。奥義はネコ式旋風爪。会心率を強化。' },
  { name: 'Reefcore', nameJa: 'オサール', typeJa: '巧作', effect: '制圧時に全員のスタミナ5回復。奥義はルタコンの連撃砲で制圧時間を延長。' },
  { name: 'Pupo', nameJa: 'ルル', typeJa: '巧作', effect: '全員の与ダメージ+0.60%。奥義はルタコンの連撃砲。拘束網と毒ガス地雷で妨害。' },
  { name: 'Mac', nameJa: 'マク', typeJa: '巧作', effect: '全員の与ダメージ+0.60%。奥義はルタコンのロケット計画。砲台と毒ガス地雷で妨害。' },
  { name: 'Wolfe', nameJa: 'トッカ', typeJa: '巧作', effect: '全員の与ダメージ+0.60%。奥義はルタコンのロケット計画。拘束網と反衝陣壁で妨害。' },
  { name: 'Aku', nameJa: 'ルータン', typeJa: '巧作', effect: '全員の与ダメージ+0.60%。奥義はルタコンの連撃砲。砲台と毒ガス地雷で妨害。' },
  { name: 'Ron', nameJa: 'ロン', typeJa: '極撃', effect: '全員の与ダメージ+0.60%。奥義はネコ式地質探査術。氷属性を強化。' },
  { name: 'Alon', nameJa: 'ナイーブ', typeJa: '極撃', effect: '全員の与ダメージ+0.60%。奥義はネコ式地質探査術。龍属性を強化。' },
]

// そのキャラクターの最強装備セットで使われている武器種の一覧。
function characterSetWeaponTypes(character: string): string[] {
  return [...new Set(catalogBestSets.filter((set) => set.character === character).map((set) => set.attribute))]
}

const catalogBestSets: CatalogBestSet[] = [
  { id: 'best-set-fire', target: 'radiant', name: '主人公の最強装備（ヘビィボウガン・火属性特化）', character: '主人公', build: 'ヘビィボウガン・火属性特化', attribute: 'ヘビィボウガン', setSkill: '桜火竜の暴走', note: 'gamewithのヘビィボウガン最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-heavybowgun' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-water', target: 'radiant', name: '主人公の最強装備（ヘビィボウガン・水属性特化）', character: '主人公', build: 'ヘビィボウガン・水属性特化', attribute: 'ヘビィボウガン', setSkill: '桜火竜の暴走', note: 'gamewithのヘビィボウガン最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-assault' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-thunder', target: 'radiant', name: '主人公の最強装備（ヘビィボウガン・雷属性特化）', character: '主人公', attribute: 'ヘビィボウガン', setSkill: '荒野マスタリー', note: 'gamewithのヘビィボウガン最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: 'ヘビィボウガン・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-luminous-assault' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-adventurer-mail' }, { kind: 'armor', catalogId: 'catalog-girros-vambrace' }, { kind: 'armor', catalogId: 'catalog-adventurer-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-ice', target: 'radiant', name: '主人公の最強装備（ヘビィボウガン・氷属性特化）', character: '主人公', attribute: 'ヘビィボウガン', setSkill: '荒野マスタリー', note: 'gamewithのヘビィボウガン最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: 'ヘビィボウガン・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-cardia-arca' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-adventurer-mail' }, { kind: 'armor', catalogId: 'catalog-giena-arm' }, { kind: 'armor', catalogId: 'catalog-adventurer-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-dragon', target: 'radiant', name: '主人公の最強装備（ヘビィボウガン・龍属性特化）', character: '主人公', attribute: 'ヘビィボウガン', setSkill: '桜火竜の暴走', note: 'gamewithのヘビィボウガン最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: 'ヘビィボウガン・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blacksteel-cannon' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-enshou', target: 'normal', name: 'エンショウの最強装備', character: 'エンショウ', build: '溜め強化/不屈', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-radobaan-slab' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-burikkusu', target: 'normal', name: 'ブリックスの最強装備', character: 'ブリックス', build: 'ジャスガ/破砕', attribute: '大剣', setSkill: '浮空竜の気迫', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-lightning-punish' }, { kind: 'armor', catalogId: 'catalog-alloy-helm' }, { kind: 'armor', catalogId: 'catalog-lumu-mail' }, { kind: 'armor', catalogId: 'catalog-rad-anja-arms' }, { kind: 'armor', catalogId: 'catalog-rathalos-coil' }, { kind: 'armor', catalogId: 'catalog-lumu-greaves' }] },
  { id: 'best-set-midori', target: 'normal', name: 'ミドリの最強装備', character: 'ミドリ', build: '回避強化/不屈', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-wyvern-blade-blood' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-langosta-arm' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kadachi-greaves' }] },
  { id: 'best-set-ryuunosuke', target: 'normal', name: 'リュウノスケの最強装備', character: 'リュウノスケ', build: '弁当好き/不屈', attribute: '太刀', setSkill: '桜火竜の暴走 / 角竜の踏み締め', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-wyvern-blade-blood' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-diablos-arm' }, { kind: 'armor', catalogId: 'catalog-rad-jagras-coil' }, { kind: 'armor', catalogId: 'catalog-diablos-greaves' }] },
  { id: 'best-set-kuresu', target: 'normal', name: 'クレスの最強装備', character: 'クレス', build: '連撃/不屈', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-greaves' }] },
  { id: 'best-set-raya', target: 'normal', name: 'ラヤの最強装備', character: 'ラヤ', build: '連撃/不屈', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-greaves' }] },
  { id: 'best-set-akenya', target: 'normal', name: 'アケニアの最強装備', character: 'アケニア', build: '溜め/不屈', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-black-steel-lance' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-forio', target: 'normal', name: 'フォリオの最強装備', character: 'フォリオ', build: '回避/不屈', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-horn' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-langosta-arm' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kadachi-greaves' }] },
  { id: 'best-set-rodo', target: 'normal', name: 'ロードの最強装備', character: 'ロード', build: '溜め/不屈', attribute: 'ハンマー', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-bros-head' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-pepe', target: 'normal', name: 'ペペの最強装備', character: 'ペペ', build: '連撃/不屈', attribute: 'ヘビィボウガン', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-jagras-assault' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-greaves' }] },
  { id: 'best-set-ruka', target: 'normal', name: 'ルカの最強装備', character: 'ルカ', build: '一撃貫通/不屈', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-hirai-bow' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-tzitzi-arm' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-leather-pants' }] },
  { id: 'best-set-sutiria', target: 'normal', name: 'スティリアの最強装備', character: 'スティリア', build: 'サポ特化/連撃', attribute: '弓', setSkill: '惨爪竜の激動', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-fernlike' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-rad-garon-mail' }, { kind: 'armor', catalogId: 'catalog-giena-arm' }, { kind: 'armor', catalogId: 'catalog-chainmail-belt' }, { kind: 'armor', catalogId: 'catalog-rad-garon-greaves' }] },
  { id: 'best-set-madore', target: 'normal', name: 'マドレの最強装備', character: 'マドレ', build: '溜め強射/不屈', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-arrow' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-paolumu-arms' }, { kind: 'armor', catalogId: 'catalog-pukei-coil' }, { kind: 'armor', catalogId: 'catalog-rad-giena-greaves' }] },
  { id: 'best-set-fiiya', target: 'normal', name: 'フィーヤの最強装備', character: 'フィーヤ', build: '溜め強化/不屈', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの「最強装備」（2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-red-wing' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-protagonist-chargeblade', target: 'radiant', name: '主人公の最強装備（チャージアックス・龍属性特化）', character: '主人公', attribute: 'チャージアックス', setSkill: '桜火竜の暴走', note: 'gamewithのチャージアックス最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: 'チャージアックス・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-undying-flame' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-heavybowgun', target: 'normal', name: '主人公の最強装備（ヘビィボウガン・リロード/不屈）', character: '主人公', attribute: 'ヘビィボウガン', setSkill: '桜火竜の暴走', note: 'gamewithのヘビィボウガン最強装備ページの「対通常種用の装備構成」（リロード/不屈、2026-11-30時点）をもとにしています。', build: 'ヘビィボウガン・リロード/不屈', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-heavybowgun' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rathheart-arm' }, { kind: 'armor', catalogId: 'catalog-rathheart-coil' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-greaves' }] },
  { id: 'best-set-protagonist-greatsword', target: 'normal', name: '主人公の最強装備（大剣・溜め強化/不屈）', character: '主人公', build: '大剣・溜め強化/不屈', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの大剣最強装備ページの「対通常種用の装備構成」（溜め強化/不屈、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-red-wing' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-protagonist-longsword', target: 'normal', name: '主人公の最強装備（太刀・抜刀/不屈）', character: '主人公', build: '太刀・抜刀/不屈', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの太刀最強装備ページの「対通常種用の装備構成」（抜刀/不屈、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-stealer' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rathian-arm' }, { kind: 'armor', catalogId: 'catalog-rad-diablos-coil' }, { kind: 'armor', catalogId: 'catalog-rad-rathian-greaves' }] },
  { id: 'best-set-protagonist-dualblades', target: 'normal', name: '主人公の最強装備（双剣・連撃/不屈）', character: '主人公', build: '双剣・連撃/不屈', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの双剣最強装備ページの「対通常種用の装備構成」（連撃/不屈、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-greaves' }] },
  { id: 'best-set-protagonist-lance', target: 'normal', name: '主人公の最強装備（ランス・溜め強化/不屈）', character: '主人公', build: 'ランス・溜め強化/不屈', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithのランス最強装備ページの「対通常種用の装備構成」（溜め強化/不屈、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-red-tail' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-protagonist-bow', target: 'normal', name: '主人公の最強装備（弓・溜め強射/不屈）', character: '主人公', build: '弓・溜め強射/不屈', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの弓最強装備ページの「対通常種用の装備構成」（溜め強射/不屈、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-rathslinger' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-paolumu-arms' }, { kind: 'armor', catalogId: 'catalog-pukei-coil' }, { kind: 'armor', catalogId: 'catalog-rad-giena-greaves' }] },
  { id: 'best-set-protagonist-hammer', target: 'normal', name: '主人公の最強装備（ハンマー・溜め強化/不屈）', character: '主人公', build: 'ハンマー・溜め強化/不屈', attribute: 'ハンマー', setSkill: '桜火竜の暴走', note: 'gamewithのハンマー最強装備ページの「対通常種用の装備構成」（溜め強化/不屈、2026-11-30時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blaze-hammer' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-rad-anja-greaves' }] },
  { id: 'best-set-enshou-anti-normal', target: 'radiant', name: 'エンショウの最強装備（龍属性特化）', character: 'エンショウ', build: '龍属性特化', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの大剣最強装備ページの「対融光種用の属性特化構成」（龍属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-radobaan-slab' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-burikkusu-anti-normal', target: 'radiant', name: 'ブリックスの最強装備（雷属性特化/サポ）', character: 'ブリックス', build: '雷属性特化/サポ', attribute: '大剣', setSkill: '浮空竜の気迫', note: 'gamewithの大剣最強装備ページの「対融光種用の属性特化構成」（雷属性特化/サポ、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-lightning-punish' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-lumu-mail' }, { kind: 'armor', catalogId: 'catalog-girros-vambrace' }, { kind: 'armor', catalogId: 'catalog-rad-girros-coil' }, { kind: 'armor', catalogId: 'catalog-lumu-greaves' }] },
  { id: 'best-set-midori-anti-normal', target: 'radiant', name: 'ミドリの最強装備（火属性特化）', character: 'ミドリ', build: '火属性特化', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの太刀最強装備ページの「対融光種用の属性特化構成」（火属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-wyvern-blade-blood' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-ryuunosuke-anti-normal', target: 'radiant', name: 'リュウノスケの最強装備（火属性特化/サポ）', character: 'リュウノスケ', build: '火属性特化/サポ', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの太刀最強装備ページの「対融光種用の属性特化構成」（火属性特化/サポ（対融光種）、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-wyvern-blade-blood' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-kuresu-anti-normal', target: 'radiant', name: 'クレスの最強装備（龍属性特化）', character: 'クレス', build: '龍属性特化', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの双剣最強装備ページの「対融光種用の属性特化構成」（龍属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-raya-anti-normal', target: 'radiant', name: 'ラヤの最強装備（火属性特化）', character: 'ラヤ', build: '火属性特化', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの双剣最強装備ページの「対融光種用の属性特化構成」（火属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-akenya-anti-normal', target: 'radiant', name: 'アケニアの最強装備（龍属性特化/サポ）', character: 'アケニア', build: '龍属性特化/サポ', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithのランス最強装備ページの「対融光種用の属性特化構成」（龍属性特化/サポ、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-black-steel-lance' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-forio-anti-normal', target: 'radiant', name: 'フォリオの最強装備（水属性特化）', character: 'フォリオ', build: '水属性特化', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithのランス最強装備ページの「対融光種用の属性特化構成」（水属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-horn' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-rodo-anti-normal', target: 'radiant', name: 'ロードの最強装備（氷属性特化）', character: 'ロード', build: '氷属性特化', attribute: 'ハンマー', setSkill: '鉱脈の静寂', note: 'gamewithのハンマー最強装備ページの「対融光種用の属性特化構成」（氷属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-bros-head' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-highmetal-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-pepe-anti-normal', target: 'radiant', name: 'ペペの最強装備（水属性特化）', character: 'ペペ', build: '水属性特化', attribute: 'ヘビィボウガン', setSkill: '桜火竜の暴走', note: 'gamewithのヘビィボウガン最強装備ページの「対融光種用の属性特化構成」（水属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-jagras-assault' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-ruka-anti-normal', target: 'radiant', name: 'ルカの最強装備（雷属性特化）', character: 'ルカ', build: '雷属性特化', attribute: '弓', setSkill: '', note: 'gamewithの弓最強装備ページの「対融光種用の属性特化構成」（雷属性特化、2026-11-29時点）をもとにしています。セットスキルはありません。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-hirai-bow' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-girros-mail' }, { kind: 'armor', catalogId: 'catalog-tzitzi-arm' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-sutiria-anti-normal', target: 'radiant', name: 'スティリアの最強装備（氷属性特化）', character: 'スティリア', build: '氷属性特化', attribute: '弓', setSkill: '風漂竜の加護', note: 'gamewithの弓最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-fernlike' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-rad-giena-mail' }, { kind: 'armor', catalogId: 'catalog-giena-arm' }, { kind: 'armor', catalogId: 'catalog-pukei-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-madore-anti-normal', target: 'radiant', name: 'マドレの最強装備（水属性特化）', character: 'マドレ', build: '水属性特化', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの弓最強装備ページの「対融光種用の属性特化構成」（水属性特化、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-arrow' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-fiiya-anti-normal', target: 'radiant', name: 'フィーヤの最強装備（火属性特化/サポ）', character: 'フィーヤ', build: '火属性特化/サポ', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの大剣最強装備ページの「対融光種用の火属性特化構成」（火属性特化/サポ、2026-11-29時点）をもとにしています。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-red-wing' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-sutiria-support', target: 'normal', name: 'スティリアの最強装備（溜め強射/不屈）', character: 'スティリア', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの弓最強装備ページの「対通常種用の装備構成」（溜め強射/不屈、2026-11-29時点）をもとにしています。', build: '溜め強射/不屈', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-fernlike' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-paolumu-arms' }, { kind: 'armor', catalogId: 'catalog-pukei-coil' }, { kind: 'armor', catalogId: 'catalog-rad-giena-greaves' }] },
  { id: 'best-set-protagonist-greatsword-dragon', target: 'radiant', name: '主人公の最強装備（大剣・龍属性特化）', character: '主人公', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの大剣最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: '大剣・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-radobaan-slab' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-longsword-anti-normal', target: 'radiant', name: '主人公の最強装備（太刀・火属性特化）', character: '主人公', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの太刀最強装備ページの「対融光種用の火属性特化装備構成」（火属性特化、2026-11-30時点）をもとにしています。', build: '太刀・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-wyvern-blade-blood' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-dualblades-dragon', target: 'radiant', name: '主人公の最強装備（双剣・龍属性特化）', character: '主人公', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの双剣最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: '双剣・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-lance-dragon', target: 'radiant', name: '主人公の最強装備（ランス・龍属性特化）', character: '主人公', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithのランス最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: 'ランス・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-black-steel-lance' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-bow-thunder', target: 'radiant', name: '主人公の最強装備（弓・雷属性特化）', character: '主人公', attribute: '弓', setSkill: '', note: 'gamewithの弓最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: '弓・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-hirai-bow' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-giena-mail' }, { kind: 'armor', catalogId: 'catalog-girros-vambrace' }, { kind: 'armor', catalogId: 'catalog-pukei-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-bow-ice', target: 'radiant', name: '主人公の最強装備（弓・氷属性特化）', character: '主人公', attribute: '弓', setSkill: '風漂竜の加護', note: 'gamewithの弓最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: '弓・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-fernlike' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-rad-giena-mail' }, { kind: 'armor', catalogId: 'catalog-giena-arm' }, { kind: 'armor', catalogId: 'catalog-pukei-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-protagonist-bow-water', target: 'radiant', name: '主人公の最強装備（弓・水属性特化）', character: '主人公', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの弓最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', build: '弓・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-arrow' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-hammer-ice', target: 'radiant', name: '主人公の最強装備（ハンマー・氷属性特化）', character: '主人公', attribute: 'ハンマー', setSkill: '鉱脈の静寂', note: 'gamewithのハンマー最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: 'ハンマー・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-bros-head' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-highmetal-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-protagonist-greatsword-fire', target: 'radiant', name: '主人公の最強装備（大剣・火属性特化）', character: '主人公', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの大剣最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', build: '大剣・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-red-wing' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-greatsword-thunder', target: 'radiant', name: '主人公の最強装備（大剣・雷属性特化）', character: '主人公', attribute: '大剣', setSkill: '', note: 'gamewithの大剣最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: '大剣・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-lightning-punish' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-girros-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-greatsword-water', target: 'radiant', name: '主人公の最強装備（大剣・水属性特化）', character: '主人公', attribute: '大剣', setSkill: '桜火竜の暴走', note: 'gamewithの大剣最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', build: '大剣・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-slasher' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-greatsword-ice', target: 'radiant', name: '主人公の最強装備（大剣・氷属性特化）', character: '主人公', attribute: '大剣', setSkill: '鉱脈の静寂', note: 'gamewithの大剣最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: '大剣・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-frost-blaze' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-highmetal-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-protagonist-longsword-thunder', target: 'radiant', name: '主人公の最強装備（太刀・雷属性特化）', character: '主人公', attribute: '太刀', setSkill: '', note: 'gamewithの太刀最強装備ページの「対融光種用の雷属性特化装備構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: '太刀・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-dazzling-blade' }, { kind: 'armor', catalogId: 'catalog-rad-rathian-helm' }, { kind: 'armor', catalogId: 'catalog-rad-girros-mail' }, { kind: 'armor', catalogId: 'catalog-girros-vambrace' }, { kind: 'armor', catalogId: 'catalog-rad-diablos-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-longsword-water', target: 'radiant', name: '主人公の最強装備（太刀・水属性特化）', character: '主人公', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの太刀最強装備ページの「対融光種用の水属性特化装備構成」（水属性特化、2026-11-30時点）をもとにしています。', build: '太刀・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-dipterus' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-longsword-ice', target: 'radiant', name: '主人公の最強装備（太刀・氷属性特化）', character: '主人公', attribute: '太刀', setSkill: '鉱脈の静寂', note: 'gamewithの太刀最強装備ページの「対融光種用の氷属性特化装備構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: '太刀・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-stealer' }, { kind: 'armor', catalogId: 'catalog-rad-rathian-helm' }, { kind: 'armor', catalogId: 'catalog-highmetal-mail' }, { kind: 'armor', catalogId: 'catalog-giena-arm' }, { kind: 'armor', catalogId: 'catalog-rad-diablos-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-protagonist-longsword-dragon', target: 'radiant', name: '主人公の最強装備（太刀・龍属性特化）', character: '主人公', attribute: '太刀', setSkill: '桜火竜の暴走', note: 'gamewithの太刀最強装備ページの「対融光種用の龍属性特化装備構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: '太刀・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-black-steel-longsword' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-dualblades-fire', target: 'radiant', name: '主人公の最強装備（双剣・火属性特化）', character: '主人公', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの双剣最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', build: '双剣・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blood-kusarigama' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-dualblades-thunder', target: 'radiant', name: '主人公の最強装備（双剣・雷属性特化）', character: '主人公', attribute: '双剣', setSkill: 'ドスギルオスの統率', note: 'gamewithの双剣最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: '双剣・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-duel-desterio' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-garon-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-rad-girros-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-dualblades-water', target: 'radiant', name: '主人公の最強装備（双剣・水属性特化）', character: '主人公', attribute: '双剣', setSkill: '桜火竜の暴走', note: 'gamewithの双剣最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', build: '双剣・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-shuram-hatchet' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-dualblades-ice', target: 'radiant', name: '主人公の最強装備（双剣・氷属性特化）', character: '主人公', attribute: '双剣', setSkill: '', note: 'gamewithの双剣最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: '双剣・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-freeze-chain' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-rad-garon-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-chainmail-belt' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-protagonist-lance-fire', target: 'radiant', name: '主人公の最強装備（ランス・火属性特化）', character: '主人公', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithのランス最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', build: 'ランス・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-red-tail' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-lance-thunder', target: 'radiant', name: '主人公の最強装備（ランス・雷属性特化）', character: '主人公', attribute: 'ランス', setSkill: '', note: 'gamewithのランス最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: 'ランス・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-lightning-pile' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-girros-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-lance-water', target: 'radiant', name: '主人公の最強装備（ランス・水属性特化）', character: '主人公', attribute: 'ランス', setSkill: '桜火竜の暴走', note: 'gamewithのランス最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', build: 'ランス・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-horn' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-lance-ice', target: 'radiant', name: '主人公の最強装備（ランス・氷属性特化）', character: '主人公', attribute: 'ランス', setSkill: '鉱脈の静寂', note: 'gamewithのランス最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: 'ランス・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-giena-halberd' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-highmetal-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-protagonist-hammer-fire', target: 'radiant', name: '主人公の最強装備（ハンマー・火属性特化）', character: '主人公', attribute: 'ハンマー', setSkill: '桜火竜の暴走', note: 'gamewithのハンマー最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', build: 'ハンマー・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-blaze-hammer' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-hammer-thunder', target: 'radiant', name: '主人公の最強装備（ハンマー・雷属性特化）', character: '主人公', attribute: 'ハンマー', setSkill: '', note: 'gamewithのハンマー最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: 'ハンマー・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-lightning-bash' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-girros-mail' }, { kind: 'armor', catalogId: 'catalog-radobaan-arm' }, { kind: 'armor', catalogId: 'catalog-rad-reus-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-hammer-water', target: 'radiant', name: '主人公の最強装備（ハンマー・水属性特化）', character: '主人公', attribute: 'ハンマー', setSkill: '桜火竜の暴走', note: 'gamewithのハンマー最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', build: 'ハンマー・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-aqua-hammer' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-hammer-dragon', target: 'radiant', name: '主人公の最強装備（ハンマー・龍属性特化）', character: '主人公', attribute: 'ハンマー', setSkill: '桜火竜の暴走', note: 'gamewithのハンマー最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: 'ハンマー・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-radobaan-strike' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-bow-fire', target: 'radiant', name: '主人公の最強装備（弓・火属性特化）', character: '主人公', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの弓最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', build: '弓・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-rathslinger' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-bow-dragon', target: 'radiant', name: '主人公の最強装備（弓・龍属性特化）', character: '主人公', attribute: '弓', setSkill: '桜火竜の暴走', note: 'gamewithの弓最強装備ページの「対融光種用の龍属性特化構成」（龍属性特化、2026-11-30時点）をもとにしています。', build: '弓・龍属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-roses-arrow' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-talos-arms' }, { kind: 'armor', catalogId: 'catalog-dianero-coil' }, { kind: 'armor', catalogId: 'catalog-bone-greaves' }] },
  { id: 'best-set-protagonist-chargeblade-anti-normal', target: 'normal', name: '主人公の最強装備（チャージアックス・連撃強化/不屈）', character: '主人公', attribute: 'チャージアックス', setSkill: '桜火竜の暴走', note: 'gamewithのチャージアックス最強装備ページの「対通常種用の装備構成」（連撃強化/不屈、2026-11-30時点）をもとにしています。', build: 'チャージアックス・連撃強化/不屈', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-accelion' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-rad-kulu-greaves' }] },
  { id: 'best-set-protagonist-chargeblade-fire', target: 'radiant', name: '主人公の最強装備（チャージアックス・火属性特化）', character: '主人公', attribute: 'チャージアックス', setSkill: '桜火竜の暴走', note: 'gamewithのチャージアックス最強装備ページの「対融光種用の火属性特化構成」（火属性特化、2026-11-30時点）をもとにしています。', build: 'チャージアックス・火属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-accelion' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-reus-arms' }, { kind: 'armor', catalogId: 'catalog-anja-coil' }, { kind: 'armor', catalogId: 'catalog-rad-reus-greaves' }] },
  { id: 'best-set-protagonist-chargeblade-thunder', target: 'radiant', name: '主人公の最強装備（チャージアックス・雷属性特化）', character: '主人公', attribute: 'チャージアックス', setSkill: 'ドスギルオスの統率', note: 'gamewithのチャージアックス最強装備ページの「対融光種用の雷属性特化構成」（雷属性特化、2026-11-30時点）をもとにしています。', build: 'チャージアックス・雷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-kagachino-kaina' }, { kind: 'armor', catalogId: 'catalog-kadachi-helm' }, { kind: 'armor', catalogId: 'catalog-rad-garon-mail' }, { kind: 'armor', catalogId: 'catalog-rad-girros-arms' }, { kind: 'armor', catalogId: 'catalog-rad-girros-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
  { id: 'best-set-protagonist-chargeblade-water', target: 'radiant', name: '主人公の最強装備（チャージアックス・水属性特化）', character: '主人公', attribute: 'チャージアックス', setSkill: '桜火竜の暴走', note: 'gamewithのチャージアックス最強装備ページの「対融光種用の水属性特化構成」（水属性特化、2026-11-30時点）をもとにしています。', build: 'チャージアックス・水属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-mudflow-shieldaxe' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-helm' }, { kind: 'armor', catalogId: 'catalog-rad-riohart-mail' }, { kind: 'armor', catalogId: 'catalog-rad-jyura-arms' }, { kind: 'armor', catalogId: 'catalog-tzitzi-coil' }, { kind: 'armor', catalogId: 'catalog-rad-tzitzi-greaves' }] },
  { id: 'best-set-protagonist-chargeblade-ice', target: 'radiant', name: '主人公の最強装備（チャージアックス・氷属性特化）', character: '主人公', attribute: 'チャージアックス', setSkill: '', note: 'gamewithのチャージアックス最強装備ページの「対融光種用の氷属性特化構成」（氷属性特化、2026-11-30時点）をもとにしています。', build: 'チャージアックス・氷属性特化', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-gigafrost' }, { kind: 'armor', catalogId: 'catalog-rad-giena-helm' }, { kind: 'armor', catalogId: 'catalog-rad-garon-mail' }, { kind: 'armor', catalogId: 'catalog-giena-arm' }, { kind: 'armor', catalogId: 'catalog-kulu-coil' }, { kind: 'armor', catalogId: 'catalog-highmetal-greaves' }] },
  { id: 'best-set-haze-thunder', target: 'radiant', name: 'ヘイズの最強装備（雷属性特化）', character: 'ヘイズ', build: '雷属性特化', attribute: '双剣', setSkill: 'ドスギルオスの統率 / 惨爪竜の激動', note: 'game8.coのヘイズ最強装備ページの「Elemental Damage Up Builds」（雷属性特化、2026-11-30時点）をもとにしています。武器の日本語名はgamewith.jpで確認しました。', pieces: [{ kind: 'weapon', catalogId: 'catalog-wpn-radiant-duel-desterio' }, { kind: 'armor', catalogId: 'catalog-rad-girros-helm' }, { kind: 'armor', catalogId: 'catalog-rad-girros-mail' }, { kind: 'armor', catalogId: 'catalog-rad-garon-arms' }, { kind: 'armor', catalogId: 'catalog-rad-garon-coil' }, { kind: 'armor', catalogId: 'catalog-ingot-greaves' }] },
]

function readStorage<T>(key: string, fallback: T) {
  try {
    const saved = window.localStorage.getItem(key)
    return saved ? (JSON.parse(saved) as T) : fallback
  } catch { return fallback }
}

// ネルギガンテ解禁イベント（2026-12-04 12:00 〜 2026-12-17 23:59、日本時間）
const nergiganteEventStart = new Date('2026-12-04T12:00:00+09:00')
const nergiganteEventEnd = new Date('2026-12-17T23:59:59+09:00')
const season0End = new Date('2026-12-25T23:59:59+09:00')

function jstDateNumber(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date)
  const valueOf = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return Date.UTC(valueOf('year'), valueOf('month') - 1, valueOf('day'))
}

type NergiganteEventStatus =
  | { state: 'before'; daysLeft: number; hoursLeft: number }
  | { state: 'during' }
  | { state: 'ended' }

function getNergiganteEventStatus(now: Date): NergiganteEventStatus {
  if (now > nergiganteEventEnd) return { state: 'ended' }
  if (now >= nergiganteEventStart) return { state: 'during' }
  const daysLeft = Math.round((jstDateNumber(nergiganteEventStart) - jstDateNumber(now)) / 86400000)
  const hoursLeft = Math.ceil((nergiganteEventStart.getTime() - now.getTime()) / 3600000)
  return { state: 'before', daysLeft, hoursLeft }
}

type Page = 'home' | 'equipment' | 'materials' | 'equipment-sets' | 'catalog' | 'skill-catalog' | 'skill-simulator' | 'material-catalog' | 'monster-catalog' | 'weapon-catalog' | 'best-equipment' | 'party' | 'character'
const pageNames: Record<Page, string> = { home: 'ホーム', equipment: '装備一覧', materials: '素材管理', 'equipment-sets': '装備セット', catalog: '装備図鑑', 'skill-catalog': 'スキル図鑑', 'skill-simulator': 'スキルシミュレーター', 'material-catalog': '素材図鑑', 'monster-catalog': 'モンスター図鑑', 'weapon-catalog': '武器図鑑', 'best-equipment': '最強装備', party: 'パーティ編成', character: 'キャラクター' }
const pageOrder: Page[] = ['home', 'equipment', 'materials', 'equipment-sets', 'catalog', 'skill-catalog', 'skill-simulator', 'material-catalog', 'monster-catalog', 'weapon-catalog', 'best-equipment', 'party']
const navItems: { page: Page; icon: string; label: string }[] = [
  { page: 'home', icon: '⌂', label: 'ホーム' },
  { page: 'equipment', icon: '⚔', label: '装備一覧' },
  { page: 'equipment', icon: '☆', label: 'ウィッシュリスト' },
  { page: 'materials', icon: '◈', label: '素材管理' },
  { page: 'catalog', icon: '📖', label: '装備図鑑' },
  { page: 'skill-catalog', icon: '✦', label: 'スキル図鑑' },
  { page: 'skill-simulator', icon: '⚗', label: 'スキルシミュレーター' },
  { page: 'material-catalog', icon: '◈', label: '素材図鑑' },
  { page: 'monster-catalog', icon: '🐉', label: 'モンスター図鑑' },
  { page: 'weapon-catalog', icon: '🗡', label: '武器図鑑' },
  { page: 'best-equipment', icon: '★', label: '最強装備' },
  { page: 'party', icon: '👥', label: 'パーティ編成' },
  { page: 'equipment-sets', icon: '▤', label: '装備セット' },
]

// ハッシュ '#character/<キャラクター名>' からキャラクター名を取り出す。
// 存在しないキャラクター名なら '' を返す。
function characterFromHash(hash: string): string {
  if (!hash.startsWith('character/')) return ''
  const name = decodeURIComponent(hash.slice('character/'.length))
  return name in characterImages ? name : ''
}

// 必要数＝その装備のウィッシュリストへの追加元である最強装備セットの
// キャラクターの人数（重複なし）。1つの防具・武器は1人のキャラ分しか
// 使えない。セット経由で追加されていない装備（図鑑から直接追加など）は
// 1個。同じキャラの複数ビルドは bestSetCharacters の重複除去で1人と数える。
// 図鑑全体で使うキャラの人数ではない（主人公のセットだけ追加した場合、
// 融光種リオハートヘルムⅤでも必要数は1個）。
const equipmentNeededCount = (item: Equipment): number => neededCountOf(item)

// 旧データの移行：人数分作成の対応前に保存されたデータは、素材を1個分しか
// 登録しておらず、作成済みの装備も個数の記録がない。必要数×1個分の素材に
// なるよう不足分を追加し、作成済みは1個分として数える。
// copiesRegistered が既に必要数と等しい装備は何もしないため、どの端末で
// 何回呼んでも同じ結果になる。手入力の進捗（作成ボタンを使わず100%にした
// もの）は、作成前の進捗が残っているものだけ進捗を戻す。
// 重複装備の整理（2026-12-05）：削除したカタログIDを残す方のIDへ移行する。
// 'catalog-legiana-vambrace' は 'catalog-giena-arm' と、'catalog-pukei-helm' は
// 'catalog-pukei-hood' と同一装備。'catalog-pukei-hood' の表示名も
// 「プケプケヘルムⅠ」に直す（カタログの改名を保存済みデータにも反映する）。
const duplicateEquipmentIdMigrations: Record<string, { toId: string; toName: string }> = {
  'catalog-legiana-vambrace': { toId: 'catalog-giena-arm', toName: 'ギエナアームⅢ' },
  'catalog-pukei-helm': { toId: 'catalog-pukei-hood', toName: 'プケプケヘルムⅠ' },
  'catalog-pukei-hood': { toId: 'catalog-pukei-hood', toName: 'プケプケヘルムⅠ' },
}

function migrateCopyCounts(storedEquipment: Equipment[], storedMaterials: Material[]): { equipment: Equipment[]; materials: Material[] } {
  let nextMaterials = [...storedMaterials]
  // 素材名の改名（2026-12-02）：「ボルボロスの頭皮」→「ボルボロスの頭殻」。
  // gamewith.jp・game8.jp・gamerch の3出典が頭殻で一致し、融光種側も頭殻のため。
  // 保存済みの素材名も読み込み時に改名する（すでに頭殻のものがあれば合算する）。
  {
    const renamed = new Map<string, Material>()
    nextMaterials.forEach((material) => {
      const name = material.name.startsWith('ボルボロスの頭皮') ? material.name.replace('ボルボロスの頭皮', 'ボルボロスの頭殻') : material.name
      const existing = renamed.get(name)
      if (existing) renamed.set(name, { ...existing, owned: existing.owned + material.owned, required: existing.required + material.required })
      else renamed.set(name, { ...material, name })
    })
    nextMaterials = [...renamed.values()]
  }
  const addRequired = (materialName: string, amount: number) => {
    if (amount <= 0) return
    const index = nextMaterials.findIndex((material) => material.name === materialName)
    if (index >= 0) nextMaterials[index] = { ...nextMaterials[index], required: nextMaterials[index].required + amount }
    else nextMaterials.push({ id: crypto.randomUUID(), name: materialName, owned: 0, required: amount })
  }
  const nextEquipment = storedEquipment.map((item) => {
    const needed = equipmentNeededCount(item)
    const registered = copiesRegisteredOf(item)
    const crafted = craftedCountOf(item)
    const requirements = item.requirements ?? []
    let next = item
    if (registered < needed) {
      const extra = needed - registered
      const catalog = catalogEquipment.find((entry) => entry.name === item.name) ?? catalogWeapons.find((entry) => entry.name === item.name)
      if (catalog) {
        catalog.materials.forEach((catalogMaterial) => addRequired(catalogMaterial.name, catalogMaterial.required * extra))
        const upgradeTotals = new Map<string, number>()
        catalog.upgrades.forEach((upgrade) => upgrade.materials.forEach((catalogMaterial) => upgradeTotals.set(catalogMaterial.name, (upgradeTotals.get(catalogMaterial.name) ?? 0) + catalogMaterial.required)))
        upgradeTotals.forEach((total, materialName) => addRequired(materialName, total * extra))
      } else {
        requirements.forEach((requirement) => {
          const material = storedMaterials.find((material) => material.id === requirement.materialId)
          if (material) addRequired(material.name, requirement.required * extra)
        })
      }
      next = { ...next, copiesRegistered: needed }
    }
    if (item.craftedCount === undefined || item.copiesRegistered === undefined) {
      next = { ...next, craftedCount: crafted, copiesRegistered: next.copiesRegistered ?? registered }
    }
    if (item.upgradedTo === undefined) {
      next = { ...next, upgradedTo: 0 }
    }
    if (item.craftedCharacters !== undefined) {
      // 作成済みの誰の分の記録を正規化する（重複・文字列以外を除き、作成済み個数を超えない）。
      // 項目がない古いデータはそのまま（全個数が未記録扱い）。推測でキャラを割り当てない。
      const cleaned = [...new Set((Array.isArray(item.craftedCharacters) ? item.craftedCharacters : []).filter((character): character is string => typeof character === 'string'))].slice(0, crafted)
      next = { ...next, craftedCharacters: cleaned }
    }
    if (item.preCraftProgress !== undefined && crafted < needed) {
      const expected = Math.round((crafted / needed) * 100)
      if (next.progress !== expected) next = { ...next, progress: expected }
    }
    return next
  })
  return { equipment: nextEquipment, materials: nextMaterials }
}

// 保存された装備を読み込む（requirements がない古いデータはサンプルのもので補う）。
function readStoredEquipment(): Equipment[] {
  return readStorage<Equipment[]>('mho-equipment', sampleEquipment).map((item) => ({ ...item, requirements: item.requirements ?? sampleEquipment.find((sample) => sample.id === item.id)?.requirements ?? [] }))
}

// モンスター図鑑の画像。読み込み中は金のきらめき（シマー）と「読み込み中…」を表示する。
// アイコンは透過PNGのため、読み込み完了後はプレースホルダーを消す（残すと透けて見える）。
// 取得に失敗したときは今まで通り何も表示しない（文字だけ表示）。
function MonsterCatalogImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading')
  if (status === 'failed') return null
  return (
    <span className={status === 'loading' ? 'monster-image-wrap monster-image-loading' : 'monster-image-wrap'}>
      {status === 'loading' && <span className="monster-image-loading-text">読み込み中…</span>}
      <img className={className} src={src} alt={alt} loading="lazy" onLoad={() => setStatus('loaded')} onError={() => setStatus('failed')} />
    </span>
  )
}

function App() {
  const [page, setPage] = useState<Page>(() => {
    const hash = window.location.hash.replace('#', '')
    if (hash.startsWith('character/')) return characterFromHash(hash) === '' ? 'home' : 'character'
    return (pageOrder as string[]).includes(hash) ? (hash as Page) : 'home'
  })
  const [characterPage, setCharacterPage] = useState(() => characterFromHash(window.location.hash.replace('#', '')))
  const [bestSetCharacter, setBestSetCharacter] = useState(() => characterFromHash(window.location.hash.replace('#', '')) || 'すべて')
  const [bestSetBuild, setBestSetBuild] = useState('すべて')
  const [bestSetWeaponTypeFilter, setBestSetWeaponTypeFilter] = useState('大剣')
  const [bestSetSort, setBestSetSort] = useState<'none' | 'easiest'>('none')
  const [bestSetOnlyNotCrafted, setBestSetOnlyNotCrafted] = useState(false)
  function goToPage(next: Page) {
    setPage(next)
    window.history.pushState(null, '', `#${next}`)
    window.scrollTo(0, 0)
  }
  function goToCharacter(character: string, weaponType?: string) {
    setCharacterPage(character)
    setBestSetCharacter(character)
    setBestSetBuild('すべて')
    if (weaponType) { setBestSetWeaponTypeFilter(weaponType) }
    setPage('character')
    window.history.pushState(null, '', `#character/${encodeURIComponent(character)}`)
    window.scrollTo(0, 0)
  }
  // ウィッシュリストのキャラアイコンを押したとき：キャラ別の欄に切り替えてそのキャラの欄へ移動する。
  // キャラクターページには行かない（そのキャラの分の作成済みかどうかが分かるようにするため）。
  function goToEquipmentCharacter(character: string) {
    setEquipmentViewMode('by-character')
    setExpandedEquipmentCharacters((prev) => prev.includes(character) ? prev : [...prev, character])
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.getElementById(`equipment-character-${character}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    })
  }
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '')
      if (hash.startsWith('character/')) {
        const character = characterFromHash(hash)
        if (character === '') { setPage('home'); return }
        setCharacterPage(character)
        setBestSetCharacter(character)
        setBestSetBuild('すべて')
        setPage('character')
        return
      }
      if ((pageOrder as string[]).includes(hash)) setPage(hash as Page)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])
  const [equipment, setEquipment] = useState<Equipment[]>(() => migrateCopyCounts(migrateEquipmentIds(readStoredEquipment(), duplicateEquipmentIdMigrations), readStorage('mho-materials', sampleMaterials)).equipment)
  const [materials, setMaterials] = useState<Material[]>(() => migrateCopyCounts(migrateEquipmentIds(readStoredEquipment(), duplicateEquipmentIdMigrations), readStorage('mho-materials', sampleMaterials)).materials)
  const [equipmentSets, setEquipmentSets] = useState<EquipmentSet[]>(() => migrateEquipmentSetIds(readStorage<EquipmentSet[]>('mho-equipment-sets', []), duplicateEquipmentIdMigrations))
  const [huntCounts, setHuntCounts] = useState<Record<string, number>>(() => readStorage<Record<string, number>>('mho-hunt-counts', {}))
  const [pinnedEquipmentIds, setPinnedEquipmentIds] = useState<string[]>(() => [...new Set(readStorage<string[]>('mho-pinned-equipment', []).map((id) => migrateEquipmentId(id, duplicateEquipmentIdMigrations)))])
  // セットIDからそのセットのキャラを引く（最強装備チェックの移行用）。
  const bestSetCharacterById = (setId: string): string | undefined => catalogBestSets.find((set) => set.id === setId)?.character
  const [bestSetChecks, setBestSetChecks] = useState<Record<string, boolean>>(() => migrateBestSetChecks(readStorage<Record<string, boolean>>('mho-best-set-checks', {}), bestSetCharacterById))
  const [partyCollection, setPartyCollection] = useState<PartyCollection>(() => migratePartyCollection(readStorage('mho-party', null)))
  // 装備のメモ（装備IDがキー）。カタログの装備データには書き込まず、別で保存する。
  const [equipmentMemos, setEquipmentMemos] = useState<Record<string, string>>(() => {
    const stored = normalizeEquipmentMemos(readStorage<Record<string, string>>('mho-equipment-memos', {}))
    const migrated: Record<string, string> = {}
    for (const [id, memo] of Object.entries(stored)) migrated[migrateEquipmentId(id, duplicateEquipmentIdMigrations)] = memo
    return normalizeEquipmentMemos(migrated)
  })
  // 作成・討伐の履歴（最新20件まで）。装備の作成とモンスターの討伐を記録する。
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(() => normalizeActivityLog(readStorage<ActivityLogEntry[]>('mho-activity-log', [])))
  const [compareWishlistIds, setCompareWishlistIds] = useState<string[]>([])
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null)
  const [memoDraft, setMemoDraft] = useState('')
  const activePartyIndex = partyCollection.activeIndex >= 0 && partyCollection.activeIndex < partyCollection.parties.length ? partyCollection.activeIndex : 0
  const party = partyCollection.parties[activePartyIndex]?.state ?? emptyPartyState()
  const setParty = (next: PartyState) => {
    setPartyCollection((prev) => ({ ...prev, parties: prev.parties.map((entry, index) => index === activePartyIndex ? { ...entry, state: next } : entry) }))
  }
  const [pendingPartyCopy, setPendingPartyCopy] = useState<{ name: string; characters: string[] } | null>(null)
  const [pendingPartyDeleteIndex, setPendingPartyDeleteIndex] = useState<number | null>(null)
  const [showAutoBackupDialog, setShowAutoBackupDialog] = useState(false)
  const [restoreSnapshot, setRestoreSnapshot] = useState<AutoBackupSnapshot | null>(null)
  const [recentlyViewed, setRecentlyViewed] = useState<RecentView[]>(() => readStorage<RecentView[]>('mho-recently-viewed', []))
  const [compareBestSetIds, setCompareBestSetIds] = useState<string[]>([])
  const [showSetForm, setShowSetForm] = useState(false)
  const [newSetName, setNewSetName] = useState('')
  const [newSetSelected, setNewSetSelected] = useState<string[]>([])
  const [showEquipmentForm, setShowEquipmentForm] = useState(false)
  const [showMaterialForm, setShowMaterialForm] = useState(false)
  const [equipmentQuery, setEquipmentQuery] = useState('')
  const [materialQuery, setMaterialQuery] = useState('')
  const [equipmentFilter, setEquipmentFilter] = useState<'all' | 'in-progress' | 'complete' | 'craftable' | 'pinned'>('in-progress')
  const [equipmentViewMode, setEquipmentViewMode] = useState<'all' | 'by-character'>('by-character')
  const [selectedCharacterForMaterials, setSelectedCharacterForMaterials] = useState<string | null>(null)
  // キャラ別の欄の開閉状態。開いている欄のキー（キャラ名、「その他」は 'other'）だけを持つ。初期値は空＝すべて閉じた状態。
  const [expandedEquipmentCharacters, setExpandedEquipmentCharacters] = useState<string[]>([])
  const [equipmentKindFilter, setEquipmentKindFilter] = useState<'all' | 'weapon' | 'armor'>('all')
  const [materialFilter, setMaterialFilter] = useState<'all' | 'missing' | 'complete'>('all')
  const [backupMessage, setBackupMessage] = useState('')
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [syncMessage, setSyncMessage] = useState('')
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null)
  const [showAuthDialog, setShowAuthDialog] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [authSignupSent, setAuthSignupSent] = useState(false)
  const [authResetSent, setAuthResetSent] = useState(false)
  const [showPasswordResetDialog, setShowPasswordResetDialog] = useState(() => window.location.hash.includes('type=recovery'))
  const [authCooldownUntil, setAuthCooldownUntil] = useState(0)
  const [authCooldownNow, setAuthCooldownNow] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [showHuntDialog, setShowHuntDialog] = useState<{ monsterId: string; monsterName: string; materials: string[] } | null>(null)
  const [showZeroRequiredDialog, setShowZeroRequiredDialog] = useState(false)
  const [showDeleteSetDialog, setShowDeleteSetDialog] = useState<{ setId: string; setName: string; memberCount: number } | null>(null)
  const autoSaveReadyRef = useRef(false)
  const [cloudConnected, setCloudConnected] = useState(false)
  const authUserEmailRef = useRef<string | null>(null)
  const firstAutoSaveRunRef = useRef(true)
  const [creatingEquipment, setCreatingEquipment] = useState<string | null>(null)
  const [showConfirmDialog, setShowConfirmDialog] = useState<{equipmentId: string, equipmentName: string, character?: string} | null>(null)
  const [cancellingEquipment, setCancellingEquipment] = useState<string | null>(null)
  const [showCancelConfirmDialog, setShowCancelConfirmDialog] = useState<{equipmentId: string, equipmentName: string, character?: string} | null>(null)
  const [upgradingEquipment, setUpgradingEquipment] = useState<string | null>(null)
  const [showUpgradeDialog, setShowUpgradeDialog] = useState<{equipmentId: string, equipmentName: string} | null>(null)
  const [cancellingUpgradeEquipment, setCancellingUpgradeEquipment] = useState<string | null>(null)
  const [showCancelUpgradeDialog, setShowCancelUpgradeDialog] = useState<{equipmentId: string, equipmentName: string} | null>(null)
  const [editingEquipment, setEditingEquipment] = useState<{ id: string; name: string; type: string } | null>(null)
  const [editingMaterial, setEditingMaterial] = useState<{ id: string; name: string; required: number } | null>(null)
  const [ownedDraft, setOwnedDraft] = useState<Record<string, string>>({})
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogSkillQuery, setCatalogSkillQuery] = useState('')
  const [skillCatalogQuery, setSkillCatalogQuery] = useState('')
  const [simulatorSelection, setSimulatorSelection] = useState<Record<'頭' | '胴' | '腕' | '腰' | '脚', string>>({ 頭: '', 胴: '', 腕: '', 腰: '', 脚: '' })
  const [globalSearchQuery, setGlobalSearchQuery] = useState('')
  const [catalogOnlyNotAdded, setCatalogOnlyNotAdded] = useState(false)
  const [catalogSort, setCatalogSort] = useState<'none' | 'nameAsc' | 'defenseDesc' | 'defenseAsc'>('none')
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [compareWeaponIds, setCompareWeaponIds] = useState<string[]>([])
  const [catalogFilter, setCatalogFilter] = useState<'all' | '頭' | '胴' | '腕' | '腰' | '脚'>('頭')
  const [materialCatalogQuery, setMaterialCatalogQuery] = useState('')
  const [materialCatalogFilter, setMaterialCatalogFilter] = useState<'all' | '狩魂玉' | 'モンスター素材' | '採取素材'>('all')
  const [materialCatalogSort, setMaterialCatalogSort] = useState<'none' | 'nameAsc'>('none')
  const [materialCatalogOnlyNotRegistered, setMaterialCatalogOnlyNotRegistered] = useState(false)
  const [monsterCatalogQuery, setMonsterCatalogQuery] = useState('')
  const [monsterCatalogFilter, setMonsterCatalogFilter] = useState<'all' | '鳥竜種' | '牙竜種' | '獣竜種' | '飛竜種' | '魚竜種' | '古龍種'>('all')
  const [monsterWeaknessFilter, setMonsterWeaknessFilter] = useState<'all' | '火' | '水' | '雷' | '氷' | '龍'>('all')
  const [weaponCatalogQuery, setWeaponCatalogQuery] = useState('')
  const [weaponCatalogFilter, setWeaponCatalogFilter] = useState<'all' | '大剣' | '太刀' | '双剣' | 'ハンマー' | 'ランス' | 'チャージアックス' | 'ヘビィボウガン' | '弓'>('all')
  const [weaponCatalogAttribute, setWeaponCatalogAttribute] = useState<'all' | WeaponAttribute>('all')
  // ブラウザ通知の許可状態。Notification が使えない環境（非対応・非セキュア）では 'unsupported'。
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(() => (typeof window !== 'undefined' && 'Notification' in window && window.isSecureContext ? Notification.permission : 'unsupported'))
  const [weaponCatalogOnlyNotAdded, setWeaponCatalogOnlyNotAdded] = useState(false)
  const [weaponCatalogOnlyCraftable, setWeaponCatalogOnlyCraftable] = useState(false)
  const [weaponCatalogSort, setWeaponCatalogSort] = useState<'none' | 'attack' | 'attackAsc' | 'maxAttack' | 'maxAttackAsc' | 'crit'>('none')
  const [equipmentSort, setEquipmentSort] = useState<'none' | 'progressAsc' | 'progressDesc' | 'easiest'>('none')
  const [materialSort, setMaterialSort] = useState<'none' | 'missing' | 'required'>('none')
  const [monsterSort, setMonsterSort] = useState<'none' | 'huntsDesc' | 'huntsAsc'>('none')
  const [monsterOnlyHasEquipment, setMonsterOnlyHasEquipment] = useState(false)
  const [weaponCatalogOnlyCritChanges, setWeaponCatalogOnlyCritChanges] = useState(false)
  const backupInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { window.localStorage.setItem('mho-equipment', JSON.stringify(equipment)) }, [equipment])
  useEffect(() => { window.localStorage.setItem('mho-materials', JSON.stringify(materials)) }, [materials])
  useEffect(() => { window.localStorage.setItem('mho-equipment-sets', JSON.stringify(equipmentSets)) }, [equipmentSets])
  useEffect(() => { window.localStorage.setItem('mho-hunt-counts', JSON.stringify(huntCounts)) }, [huntCounts])
  useEffect(() => { window.localStorage.setItem('mho-pinned-equipment', JSON.stringify(pinnedEquipmentIds)) }, [pinnedEquipmentIds])
  useEffect(() => { window.localStorage.setItem('mho-best-set-checks', JSON.stringify(bestSetChecks)) }, [bestSetChecks])
  useEffect(() => { window.localStorage.setItem('mho-party', JSON.stringify(partyCollection)) }, [partyCollection])
  useEffect(() => { window.localStorage.setItem('mho-equipment-memos', JSON.stringify(equipmentMemos)) }, [equipmentMemos])
  useEffect(() => { window.localStorage.setItem('mho-activity-log', JSON.stringify(activityLog)) }, [activityLog])
  useEffect(() => { window.localStorage.setItem('mho-recently-viewed', JSON.stringify(recentlyViewed)) }, [recentlyViewed])
  useEffect(() => {
    const snapshot: AutoBackupSnapshot = { version: 1, savedAt: new Date().toISOString(), equipment, materials, sets: equipmentSets, huntCounts, pinnedEquipmentIds, bestSetChecks, party: partyCollection, equipmentMemos, activityLog }
    window.localStorage.setItem('mho-auto-backup', JSON.stringify(snapshot))
  }, [equipment, materials, equipmentSets, huntCounts, pinnedEquipmentIds, bestSetChecks, partyCollection, equipmentMemos, activityLog])
  useEffect(() => {
    if (!isSupabaseConfigured()) return
    getCurrentUser().then((user) => setAuthUserEmail(user?.email ?? null)).catch(() => setAuthUserEmail(null))
    return onAuthStateChange((user, event) => {
      setAuthUserEmail(user?.email ?? null)
      if (event === 'PASSWORD_RECOVERY') {
        setAuthError('')
        setShowPasswordResetDialog(true)
      }
    })
  }, [])
  useEffect(() => { authUserEmailRef.current = authUserEmail }, [authUserEmail])
  useEffect(() => {
    if (authCooldownUntil === 0) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      setAuthCooldownNow(now)
      if (authCooldownUntil - now <= 0) setAuthCooldownUntil(0)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [authCooldownUntil])
  useEffect(() => {
    if (firstAutoSaveRunRef.current) { firstAutoSaveRunRef.current = false; return }
    if (!authUserEmailRef.current || !autoSaveReadyRef.current) return
    const timer = window.setTimeout(() => {
      pushToSupabase({ equipment, materials, sets: equipmentSets, huntCounts, pinnedEquipmentIds, bestSetChecks, party: partyCollection, equipmentMemos, activityLog }).then(() => setSyncMessage('クラウドに自動保存しました。')).catch(() => setSyncMessage('自動保存に失敗しました。「☁ 保存」を押してください。'))
    }, 2000)
    return () => window.clearTimeout(timer)
  }, [equipment, materials, equipmentSets, huntCounts, pinnedEquipmentIds, bestSetChecks, partyCollection, equipmentMemos, activityLog])

  // 人数分作成の表示・判定用ヘルパー。必要数は追加した最強装備セットのキャラの人数。
  const isEquipmentComplete = (item: Equipment): boolean => craftedCountOf(item) >= equipmentNeededCount(item)
  const remainingCopiesOf = (item: Equipment): number => Math.max(equipmentNeededCount(item) - craftedCountOf(item), 0)
  // 必要数が1個の装備は今まで通り何も表示しない。
  const copiesLabelOf = (item: Equipment): string => {
    const needed = equipmentNeededCount(item)
    if (needed <= 1) return ''
    const unrecorded = unrecordedCraftedCountOf(item)
    return ` ・ 必要数 ${needed}個 ・ 作成済み ${craftedCountOf(item)}/${needed}個${unrecorded > 0 ? `（うち未記録 ${unrecorded}個）` : ''}`
  }
  const wishStatusLabel = (wish: Equipment | undefined): string => {
    if (!wish) return ' 未追加'
    const needed = equipmentNeededCount(wish)
    if (needed > 1) return ` 作成済み ${craftedCountOf(wish)}/${needed}個`
    return wish.progress === 100 ? ' 作成済み' : ` ${wish.progress}%`
  }

  const completedCount = equipment.filter((item) => item.progress === 100).length
  const collectionRate = materials.length ? Math.round(materials.reduce((total, item) => total + Math.min(item.owned / item.required, 1), 0) / materials.length * 100) : 0
  const totalOwnedMaterials = materials.reduce((sum, item) => sum + item.owned, 0)
  const totalRequiredMaterials = materials.reduce((sum, item) => sum + item.required, 0)
  const craftableEquipment = equipment.filter((item) => canCraftEquipment(item.id)).length
  const todayGoal = (() => {
    const incomplete = equipment.filter((item) => item.progress < 100)
    if (incomplete.length > 0) return incomplete.reduce((best, item) => (item.progress > best.progress ? item : best), incomplete[0])
    return equipment.find((item) => canCraftEquipment(item.id)) ?? null
  })()
  const totalMissingMaterials = materials.reduce((sum, item) => sum + Math.max(item.required - item.owned, 0), 0)
  const totalMissingKinds = materials.filter((item) => item.owned < item.required).length
  const totalHuntCount = Object.values(huntCounts).reduce((sum, count) => sum + count, 0)
  const isWeaponEquipment = (item: Equipment) => item.type.startsWith('武器') || (['大剣', '太刀', '双剣', 'ハンマー', 'ランス', 'チャージアックス', 'ヘビィボウガン', '弓'] as readonly string[]).includes(item.type) || catalogWeapons.some((entry) => entry.name === item.name)
  const missingMaterialCount = (item: Equipment) => { const remaining = remainingCopiesOf(item); return item.requirements.reduce((sum, requirement) => sum + Math.max(requirement.required * remaining - (getMaterial(requirement.materialId)?.owned ?? 0), 0), 0) }
  const baseVisibleEquipment = equipment.filter((item) => {
    const query = equipmentQuery.toLowerCase().trim()
    if (`${item.name} ${item.type}`.toLowerCase().includes(query)) return true
    if (bestSetCharactersOf(item).join(' ').toLowerCase().includes(query)) return true
    const catalogItem = catalogEquipment.find((entry) => entry.name === item.name)
    return catalogItem !== undefined && catalogItem.skill.toLowerCase().includes(query)
  }).filter((item) => equipmentFilter === 'all' || (equipmentFilter === 'pinned' ? pinnedEquipmentIds.includes(item.id) : equipmentFilter === 'craftable' ? canCraftEquipment(item.id) : equipmentFilter === 'complete' ? item.progress === 100 : item.progress < 100)).filter((item) => equipmentKindFilter === 'all' || (equipmentKindFilter === 'weapon' ? isWeaponEquipment(item) : !isWeaponEquipment(item))).sort((a, b) => equipmentSort === 'progressAsc' ? a.progress - b.progress : equipmentSort === 'progressDesc' ? b.progress - a.progress : equipmentSort === 'easiest' ? (missingMaterialCount(a) - missingMaterialCount(b)) || (b.progress - a.progress) : 0)
  // キャラ絞り込み：選ばれたキャラの装備だけにする。検索・タイプ・ステータスの絞り込みと組み合わせで効く。
  const visibleEquipment = baseVisibleEquipment.filter((item) => selectedCharacterForMaterials === null || bestSetCharactersOf(item).includes(selectedCharacterForMaterials))
  // アイコン列に出すキャラ：キャラ絞り込み前の装備を使うキャラ（絞り込み中も全アイコンを残し、切り替えられるようにする）。
  const iconRowCharacters = Object.keys(characterImages).filter((character) => baseVisibleEquipment.some((item) => bestSetCharactersOf(item).includes(character)))
  // キャラ別の欄：表示中の装備を使うキャラごとにまとめる。キャラの順番は characterImages の並び。
  // 装備があるキャラだけを出し、装備がないキャラの欄は出さない。キャラがない装備は最後の「その他」の欄にまとめる。
  const equipmentCharacterSections = (() => {
    const characters = Object.keys(characterImages).filter((character) => visibleEquipment.some((item) => bestSetCharactersOf(item).includes(character)))
    const sections = characters.map((character) => ({ character, items: visibleEquipment.filter((item) => bestSetCharactersOf(item).includes(character)) }))
    const others = visibleEquipment.filter((item) => bestSetCharactersOf(item).length === 0)
    if (others.length > 0) sections.push({ character: '', items: others })
    return sections
  })()
  const visibleMaterials = materials.filter((item) => item.name.toLowerCase().includes(materialQuery.toLowerCase().trim())).filter((item) => materialFilter === 'all' || (materialFilter === 'complete' ? item.owned >= item.required : item.owned < item.required)).sort((a, b) => materialSort === 'missing' ? Math.max(b.required - b.owned, 0) - Math.max(a.required - a.owned, 0) : materialSort === 'required' ? b.required - a.required : 0)
  const zeroRequiredMaterials = materials.filter((item) => item.required === 0)
  const skillCatalogEntries = (() => {
    const bySkill = new Map<string, { name: string; type: string; skill: string }[]>()
    catalogEquipment.forEach((item) => {
      if (item.skill === '—') return
      item.skill.split(' / ').forEach((part) => {
        const lvIndex = part.indexOf(' Lv')
        if (lvIndex < 0) return
        const skillName = part.slice(0, lvIndex).trim()
        if (skillName === '') return
        const list = bySkill.get(skillName) ?? []
        list.push({ name: item.name, type: item.type, skill: part })
        bySkill.set(skillName, list)
      })
    })
    return [...bySkill.entries()].map(([skillName, items]) => ({ skillName, items })).sort((a, b) => a.skillName.localeCompare(b.skillName, 'ja'))
  })()
  const visibleSkillCatalog = skillCatalogEntries.filter((entry) => entry.skillName.toLowerCase().includes(skillCatalogQuery.toLowerCase().trim()))
  // スキルシミュレーター: 部位ごとの装備一覧と、選んだ装備の合計スキル。
  // スキルの集計はスキル図鑑と同じく skill 文字列を ' / ' で分割し、' Lv' より前をスキル名、
  // 'Lv' のあとの数字をレベルとして、同じスキル名のレベルを合計する。
  const simulatorParts = (['頭', '胴', '腕', '腰', '脚'] as const).map((part) => ({ part, items: catalogEquipment.filter((item) => item.type.endsWith(part)) }))
  const simulatorSelectedItems = (['頭', '胴', '腕', '腰', '脚'] as const).map((part) => ({ part, item: catalogEquipment.find((entry) => entry.id === simulatorSelection[part]) ?? null }))
  const simulatorTotalSkills = (() => {
    const totals = new Map<string, number>()
    simulatorSelectedItems.forEach(({ item }) => {
      if (!item || item.skill === '—') return
      item.skill.split(' / ').forEach((skillPart) => {
        const lvIndex = skillPart.indexOf(' Lv')
        if (lvIndex < 0) return
        const skillName = skillPart.slice(0, lvIndex).trim()
        const level = parseInt(skillPart.slice(lvIndex + 3), 10)
        if (skillName === '' || !Number.isFinite(level)) return
        totals.set(skillName, (totals.get(skillName) ?? 0) + level)
      })
    })
    return [...totals.entries()].map(([skillName, level]) => ({ skillName, level })).sort((a, b) => a.skillName.localeCompare(b.skillName, 'ja'))
  })()
  // スキルシミュレーター: 選んだ部位の最高防御力の合計。武器は含めない。
  // 部位が5つ未満のときは、選んだ部位分だけの合計になる。
  const simulatorDefenseValues = simulatorSelectedItems.map(({ item }) => {
    if (!item || item.upgrades.length === 0) return null
    const value = parseInt(item.upgrades[item.upgrades.length - 1].defense, 10)
    return Number.isFinite(value) ? value : null
  }).filter((value): value is number => value !== null)
  const simulatorTotalDefense = totalDefenseOf(simulatorDefenseValues)
  // スキルシミュレーター: 合計スキルに近い最強装備（上位3件）。
  // セットのスキルは防具5部位の生産時スキル文字列から、シミュレーターと同じ集計で数える。
  // 共通するスキルの重なり（シミュレーターとセットの小さい方のレベル）の合計が多い順。
  const simulatorClosestBestSets = (() => {
    if (simulatorTotalSkills.length === 0) return []
    const parseSkillLevels = (skillText: string) => {
      const totals = new Map<string, number>()
      if (skillText === '—') return totals
      skillText.split(' / ').forEach((skillPart) => {
        const lvIndex = skillPart.indexOf(' Lv')
        if (lvIndex < 0) return
        const skillName = skillPart.slice(0, lvIndex).trim()
        const level = parseInt(skillPart.slice(lvIndex + 3), 10)
        if (skillName === '' || !Number.isFinite(level)) return
        totals.set(skillName, (totals.get(skillName) ?? 0) + level)
      })
      return totals
    }
    return catalogBestSets.map((set) => {
      const setLevels = new Map<string, number>()
      set.pieces.forEach((piece) => {
        if (piece.kind !== 'armor') return
        const catalog = catalogEquipment.find((entry) => entry.id === piece.catalogId)
        if (!catalog) return
        parseSkillLevels(catalog.skill).forEach((level, skillName) => {
          setLevels.set(skillName, (setLevels.get(skillName) ?? 0) + level)
        })
      })
      let score = 0
      const matched: { skillName: string; level: number }[] = []
      simulatorTotalSkills.forEach(({ skillName, level }) => {
        const setLevel = setLevels.get(skillName)
        if (setLevel === undefined) return
        score += Math.min(level, setLevel)
        matched.push({ skillName, level: setLevel })
      })
      return { set, score, matched }
    }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score || a.set.name.localeCompare(b.set.name, 'ja')).slice(0, 3)
  })()
  // 全体検索: 装備・武器・素材・モンスター・スキルをまとめて検索する。空のときは結果なし。
  const globalSearchTerm = globalSearchQuery.toLowerCase().trim()
  const globalSearchResults = globalSearchTerm === '' ? null : {
    equipment: catalogEquipment.filter((item) => item.name.toLowerCase().includes(globalSearchTerm)),
    weapons: catalogWeapons.filter((item) => item.name.toLowerCase().includes(globalSearchTerm)),
    materials: catalogMaterials.filter((item) => item.name.toLowerCase().includes(globalSearchTerm)),
    monsters: catalogMonsters.filter((item) => item.name.toLowerCase().includes(globalSearchTerm)),
    skills: skillCatalogEntries.filter((entry) => entry.skillName.toLowerCase().includes(globalSearchTerm)),
  }
  const globalSearchTotal = globalSearchResults ? globalSearchResults.equipment.length + globalSearchResults.weapons.length + globalSearchResults.materials.length + globalSearchResults.monsters.length + globalSearchResults.skills.length : 0
  const visibleCatalog = catalogEquipment.filter((item) => `${item.name} ${item.type} ${item.source}`.toLowerCase().includes(catalogQuery.toLowerCase().trim())).filter((item) => item.skill.toLowerCase().includes(catalogSkillQuery.toLowerCase().trim())).filter((item) => catalogSkillQuery.trim() !== '' || catalogFilter === 'all' || item.type.endsWith(catalogFilter)).filter((item) => !catalogOnlyNotAdded || !equipment.some((equip) => equip.name === item.name)).sort((a, b) => {
    if (catalogSort === 'nameAsc') return a.name.localeCompare(b.name, 'ja')
    if (catalogSort === 'defenseDesc' || catalogSort === 'defenseAsc') {
      const aDefense = maxEquipmentDefense(a)
      const bDefense = maxEquipmentDefense(b)
      if (aDefense === null && bDefense === null) return 0
      if (aDefense === null) return 1
      if (bDefense === null) return -1
      return catalogSort === 'defenseDesc' ? bDefense - aDefense : aDefense - bDefense
    }
    return 0
  })
  const catalogPartCounts = [{ part: 'all' as const, count: catalogEquipment.filter((item) => !catalogOnlyNotAdded || !equipment.some((equip) => equip.name === item.name)).length }, ...(['頭', '胴', '腕', '腰', '脚'] as const).map((part) => ({ part, count: catalogEquipment.filter((item) => item.type.endsWith(part)).filter((item) => !catalogOnlyNotAdded || !equipment.some((equip) => equip.name === item.name)).length }))]
  const catalogNotAddedCount = catalogEquipment.filter((item) => !equipment.some((equip) => equip.name === item.name)).length
  const weaponTypeCounts = (['大剣', '太刀', '双剣', 'ハンマー', 'ランス', 'チャージアックス', 'ヘビィボウガン', '弓'] as const).map((type) => ({ type, count: catalogWeapons.filter((item) => item.weaponType === type).length }))
  const weaponAttributeCounts = (['火', '水', '雷', '氷', '龍', '無属性'] as const).map((attribute) => ({ attribute, count: catalogWeapons.filter((item) => weaponAttributeOf(item.element) === attribute).length }))
  const weaponCatalogNotAddedCount = catalogWeapons.filter((item) => !equipment.some((equip) => equip.name === item.name)).length
  const weaponCatalogCritChangesCount = catalogWeapons.filter((item) => item.upgrades.length > 0 && item.crit !== item.upgrades[item.upgrades.length - 1].crit).length
  const materialCategoryCounts = (['狩魂玉', 'モンスター素材', '採取素材'] as const).map((category) => ({ category, count: catalogMaterials.filter((item) => item.category === category).length }))
  const materialCatalogNotRegisteredCount = catalogMaterials.filter((item) => !materials.some((material) => material.name === item.name)).length
  const visibleMaterialCatalog = catalogMaterials.filter((item) => `${item.name} ${item.category} ${item.source}`.toLowerCase().includes(materialCatalogQuery.toLowerCase().trim())).filter((item) => materialCatalogFilter === 'all' || item.category === materialCatalogFilter).filter((item) => !materialCatalogOnlyNotRegistered || !materials.some((material) => material.name === item.name)).sort((a, b) => materialCatalogSort === 'nameAsc' ? a.name.localeCompare(b.name, 'ja') : 0)
  const monsterCatalogFiltered = catalogMonsters.filter((item) => monsterCatalogFilter === 'all' || item.species === monsterCatalogFilter).filter((item) => monsterWeaknessFilter === 'all' || item.weakness.includes(monsterWeaknessFilter)).filter((item) => !monsterOnlyHasEquipment || monsterHasEquipment(item.name))
  const monsterCatalogQueryText = monsterCatalogQuery.toLowerCase().trim()
  const monsterMatchesQuery = (item: CatalogMonster, isRadiant: boolean) => monsterCatalogQueryText === '' || `${isRadiant ? `融光種${item.name} ` : ''}${item.name} ${item.species} ${item.field}`.toLowerCase().includes(monsterCatalogQueryText)
  const monsterSortFn = (a: CatalogMonster, b: CatalogMonster) => monsterSort === 'huntsDesc' ? (huntCounts[b.id] ?? 0) - (huntCounts[a.id] ?? 0) : monsterSort === 'huntsAsc' ? (huntCounts[a.id] ?? 0) - (huntCounts[b.id] ?? 0) : 0
  const visibleNormalMonsters = monsterCatalogFiltered.filter((item) => monsterMatchesQuery(item, false)).map((item) => ({ ...item, displayName: item.name, image: item.image })).sort(monsterSortFn)
  const visibleRadiantMonsters = monsterCatalogFiltered.filter((item) => item.radiant && monsterMatchesQuery(item, true)).map((item) => ({ ...item, displayName: `融光種${item.name}`, image: item.radiantImage ?? item.image })).sort(monsterSortFn)
  const visibleMonsterCatalogCount = visibleNormalMonsters.length + visibleRadiantMonsters.length
  const renderMonsterCatalogRow = (item: CatalogMonster & { displayName: string }, isRadiant: boolean) => {
    const dropNames = monsterDropNames(item, isRadiant)
    return (
    <article className="catalog-row" key={isRadiant ? `${item.id}-radiant` : item.id}>
      {item.image !== '' && (
        <MonsterCatalogImage key={item.image} className={isRadiant ? 'monster-image radiant' : 'monster-image'} src={item.image} alt={item.name} />
      )}
      <div className="catalog-info">
        <button type="button" className="link-button" onClick={() => { setCatalogSkillQuery(''); setCatalogQuery(item.name); setCatalogFilter('all'); goToPage('catalog') }}><strong>{item.displayName}</strong></button>
        <small>{item.species} ・ 弱点属性: {item.weakness}{monsterHasEquipment(item.name) ? ' ・ 装備あり' : ''}</small>
        <small>主なフィールド: {item.field}</small>
        {dropNames.length > 0 && <small>落とす素材（{dropNames.length}種）: {dropNames.map((dropName, index) => { const stock = dropStock(dropName); return (<span key={dropName}>{index > 0 ? '、' : ''}<button type="button" className="link-button" onClick={() => jumpToMaterial(dropName)}>{dropName}{stock.found ? `（所持 ${stock.owned} / 必要 ${stock.required}${stock.required > stock.owned ? `・不足 ${stock.required - stock.owned}個` : ''}）` : ''}</button></span>) })}</small>}
        {(() => { const craftable = monsterCraftableEquipment(item, dropNames); return craftable.length > 0 ? (<small>この素材で作れる装備（{craftable.length}件）: {craftable.map((name, index) => (<span key={name}>{index > 0 ? '、' : ''}<button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(name)}>{name}</button></span>))}</small>) : null })()}
        {item.note !== '' && <small>{item.note}</small>}
        {(() => { const summary = monsterMissingSummary(item, dropNames); const hunts = huntCounts[item.id] ?? 0; if (hunts === 0 && summary.missingKinds === 0) return null; return (<small>討伐回数: {hunts}回{summary.missingKinds > 0 ? ` ・ 不足素材 ${summary.missingKinds}種類（あと${summary.missingTotal}個）・あと約${summary.maxMissing}回が目安` : ' ・ 不足素材なし'}</small>) })()}
      </div>
      {dropNames.length > 0 && (
        <button
          type="button"
          className="catalog-add-button"
          onClick={() => requestHunt(item.id, isRadiant)}
        >
          討伐して素材を入手（{dropNames.length}種）
        </button>
      )}
    </article>
    )
  }
  const monsterHasEquipmentCount = catalogMonsters.filter((item) => monsterHasEquipment(item.name)).length
  // ホームの「次に狩るべきモンスター」。通常種と融光種は狩る相手も落とす素材も
  // 別物のため、1体につき通常種の行と融光種の行を分けて出す（合算しない）。
  const nextHuntMonsters = catalogMonsters.flatMap((monster) => {
    const forms = [{ isRadiant: false, dropNames: monster.materials }]
    if (monster.radiantMaterials) forms.push({ isRadiant: true, dropNames: monster.radiantMaterials })
    return forms.map(({ isRadiant, dropNames }) => {
      const matched = new Map<string, Material>()
      dropNames.forEach((dropName) => {
        materials.forEach((material) => {
          if (material.name.startsWith(dropName)) matched.set(material.id, material)
        })
      })
      let missingTotal = 0
      let missingKinds = 0
      const topMaterials: string[] = []
      const missingCounts: number[] = []
      matched.forEach((material) => {
        const missing = Math.max(material.required - material.owned, 0)
        if (missing > 0) {
          missingTotal += missing
          missingKinds += 1
          missingCounts.push(missing)
          if (topMaterials.length < 3) topMaterials.push(`${material.name} あと${missing}個`)
        }
      })
      return { monster, isRadiant, missingTotal, missingKinds, topMaterials, huntsNeeded: estimateHuntsNeeded(missingCounts) }
    })
  }).filter((entry) => entry.missingTotal > 0).sort((a, b) => b.missingTotal - a.missingTotal).slice(0, 5)
  // モンスターの落とす素材のリスト。通常種の欄は materials、融光種の欄は
  // radiantMaterials（未設定の場合は materials）を使う。
  function monsterDropNames(monster: CatalogMonster, isRadiant: boolean): string[] {
    return isRadiant ? (monster.radiantMaterials ?? monster.materials) : monster.materials
  }

  // モンスターが落とす素材のうち、まだ不足している素材の種類数と合計個数。
  // ホームの「次に狩るべきモンスター」と同じく、素材名の接頭辞（ティア違いを含む）で照合する。
  const monsterMissingSummary = (monster: CatalogMonster, dropNames: string[] = monster.materials) => {
    const matched = new Map<string, Material>()
    dropNames.forEach((dropName) => {
      materials.forEach((material) => {
        if (material.name.startsWith(dropName)) matched.set(material.id, material)
      })
    })
    let missingKinds = 0
    let missingTotal = 0
    const missingCounts: number[] = []
    matched.forEach((material) => {
      const missing = Math.max(material.required - material.owned, 0)
      if (missing > 0) {
        missingKinds += 1
        missingTotal += missing
        missingCounts.push(missing)
      }
    })
    return { missingKinds, missingTotal, maxMissing: estimateHuntsNeeded(missingCounts) }
  }
  const fullyAddedBestSets = catalogBestSets.filter((set) => {
    const pieceNames = set.pieces.map((piece) => piece.kind === 'weapon' ? catalogWeapons.find((entry) => entry.id === piece.catalogId)?.name : catalogEquipment.find((entry) => entry.id === piece.catalogId)?.name).filter((name): name is string => Boolean(name))
    return pieceNames.length > 0 && pieceNames.every((name) => equipment.some((equip) => equip.name === name))
  }).length
  const catalogCompletion: { label: string; page: Page; done: number; total: number }[] = [
    { label: '装備図鑑', page: 'catalog', done: catalogEquipment.filter((item) => equipment.some((equip) => equip.name === item.name)).length, total: catalogEquipment.length },
    { label: '武器図鑑', page: 'weapon-catalog', done: catalogWeapons.filter((item) => equipment.some((equip) => equip.name === item.name)).length, total: catalogWeapons.length },
    { label: '素材図鑑', page: 'material-catalog', done: catalogMaterials.filter((item) => materials.some((material) => material.name === item.name)).length, total: catalogMaterials.length },
    { label: '最強装備', page: 'best-equipment', done: fullyAddedBestSets, total: catalogBestSets.length },
  ]
  const pinnedEquipment = pinnedEquipmentIds.map((id) => equipment.find((item) => item.id === id)).filter((item): item is Equipment => Boolean(item))
  const bestSetProgressAll = catalogBestSets.map((set) => {
    const pieceNames = set.pieces.map((piece) => piece.kind === 'weapon' ? catalogWeapons.find((entry) => entry.id === piece.catalogId)?.name : catalogEquipment.find((entry) => entry.id === piece.catalogId)?.name).filter((name): name is string => Boolean(name))
    const done = pieceNames.filter((name) => equipment.some((equip) => equip.name === name)).length
    const crafted = pieceNames.filter((name) => equipment.some((equip) => equip.name === name && isEquipmentComplete(equip))).length
    return { set, done, total: pieceNames.length, crafted }
  }).filter((entry) => entry.done > 0).sort((a, b) => b.done / b.total - a.done / a.total)
  const bestSetProgress = bestSetProgressAll.slice(0, 5)
  const nergiganteStatus = getNergiganteEventStatus(new Date())
  // イベント・シーズンの期限。残り3日以内（当日含む）を「まもなく終了」とする。
  const urgentEventDeadlines = [{ name: 'イベント「ネルギガンテ襲来」', end: nergiganteEventEnd }, { name: 'シーズン0', end: season0End }].map((entry) => ({ ...entry, daysLeft: daysUntil(entry.end, new Date()) })).filter((entry) => entry.daysLeft >= 0 && entry.daysLeft <= 3)
  const hasUrgentEventDeadline = urgentEventDeadlines.length > 0
  // 期限が近いとき、許可済みならブラウザ通知を1日1回だけ出す。
  // 記録は localStorage（タブを開き直しても残る）に置く。sessionStorage だとタブを閉じるたびに消えて同日に何度も出てしまう。
  // ページを開いただけでは許可ダイアログは出さない（ボタンで許可したあとだけ）。
  useEffect(() => {
    if (notificationPermission !== 'granted' || !hasUrgentEventDeadline) return
    try {
      const today = new Date().toDateString()
      if (window.localStorage.getItem('mho-event-deadline-notified') === today) return
      const body = urgentEventDeadlines.map((entry) => (entry.daysLeft === 0 ? `${entry.name}は本日まで` : `${entry.name}まであと${entry.daysLeft}日`)).join('、')
      new Notification('まもなく終了するイベントがあります', { body })
      window.localStorage.setItem('mho-event-deadline-notified', today)
    } catch { /* 通知が出せなくてもホームの表示は変わらない */ }
  }, [notificationPermission, hasUrgentEventDeadline, urgentEventDeadlines])
  // 武器の生産素材がすべて所持数で足りているかどうか（強化素材は対象にしない）。
  const isWeaponCraftable = (weapon: CatalogWeapon) => weapon.materials.length > 0 && weapon.materials.every((material) => (materials.find((item) => item.name === material.name)?.owned ?? 0) >= material.required)
  const weaponCatalogCraftableCount = catalogWeapons.filter((item) => isWeaponCraftable(item)).length
  const visibleWeaponCatalog = catalogWeapons.filter((item) => `${item.name} ${item.weaponType} ${item.feature}`.toLowerCase().includes(weaponCatalogQuery.toLowerCase().trim())).filter((item) => weaponCatalogFilter === 'all' || item.weaponType === weaponCatalogFilter).filter((item) => weaponCatalogAttribute === 'all' || weaponAttributeOf(item.element) === weaponCatalogAttribute).filter((item) => !weaponCatalogOnlyNotAdded || !equipment.some((equip) => equip.name === item.name)).filter((item) => !weaponCatalogOnlyCraftable || isWeaponCraftable(item)).filter((item) => !weaponCatalogOnlyCritChanges || (item.upgrades.length > 0 && item.crit !== item.upgrades[item.upgrades.length - 1].crit)).sort((a, b) => weaponCatalogSort === 'attack' ? b.attack - a.attack : weaponCatalogSort === 'attackAsc' ? a.attack - b.attack : weaponCatalogSort === 'maxAttack' ? maxWeaponAttack(b) - maxWeaponAttack(a) : weaponCatalogSort === 'maxAttackAsc' ? maxWeaponAttack(a) - maxWeaponAttack(b) : weaponCatalogSort === 'crit' ? Number(b.crit.replace('%', '')) - Number(a.crit.replace('%', '')) : 0)
  const bestSetBuildOrder = ['おすすめ', '対通常種', '連撃/不屈', '溜め強化/不屈', 'ジャスガ/破砕', '回避強化/不屈', '弁当好き/不屈', '溜め/不屈', '回避/不屈', '一撃貫通/不屈', 'サポ特化/連撃', '溜め強射/不屈', 'サポート', '火属性特化', '雷属性特化', '水属性特化', '氷属性特化', '龍属性特化', '雷属性特化/サポ', '火属性特化/サポ', '龍属性特化/サポ', '大剣・溜め強化/不屈', '太刀・抜刀/不屈', '双剣・連撃/不屈', 'ランス・溜め強化/不屈', 'ハンマー・溜め強化/不屈', '弓・溜め強射/不屈', 'ヘビィボウガン・リロード/不屈', 'チャージアックス・連撃強化/不屈', '大剣・火属性特化', '大剣・雷属性特化', '大剣・水属性特化', '大剣・氷属性特化', '大剣・龍属性特化', '太刀・火属性特化', '太刀・雷属性特化', '太刀・水属性特化', '太刀・氷属性特化', '太刀・龍属性特化', '双剣・火属性特化', '双剣・雷属性特化', '双剣・水属性特化', '双剣・氷属性特化', '双剣・龍属性特化', 'ランス・火属性特化', 'ランス・雷属性特化', 'ランス・水属性特化', 'ランス・氷属性特化', 'ランス・龍属性特化', 'ハンマー・火属性特化', 'ハンマー・雷属性特化', 'ハンマー・水属性特化', 'ハンマー・氷属性特化', 'ハンマー・龍属性特化', '弓・火属性特化', '弓・雷属性特化', '弓・水属性特化', '弓・氷属性特化', '弓・龍属性特化', 'ヘビィボウガン・火属性特化', 'ヘビィボウガン・雷属性特化', 'ヘビィボウガン・水属性特化', 'ヘビィボウガン・氷属性特化', 'ヘビィボウガン・龍属性特化', 'チャージアックス・火属性特化', 'チャージアックス・雷属性特化', 'チャージアックス・水属性特化', 'チャージアックス・氷属性特化', 'チャージアックス・龍属性特化']
  const bestSetWeaponType = (set: CatalogBestSet) => {
    const weaponPiece = set.pieces.find((piece) => piece.kind === 'weapon')
    const catalog = catalogWeapons.find((item) => item.id === weaponPiece?.catalogId)
    return catalog?.weaponType ?? ''
  }
  // 主人公の武器種の一覧（武器図鑑の並び順）。
  const protagonistWeaponTypes = [...new Set(catalogBestSets.filter((set) => set.character === '主人公').map((set) => bestSetWeaponType(set)).filter((weaponType) => weaponType !== ''))].sort((a, b) => ['大剣', '太刀', '双剣', 'ハンマー', 'ランス', 'チャージアックス', 'ヘビィボウガン', '弓'].indexOf(a) - ['大剣', '太刀', '双剣', 'ハンマー', 'ランス', 'チャージアックス', 'ヘビィボウガン', '弓'].indexOf(b))
  // 主人公のときだけ武器種で絞り込む（「すべて」なら絞り込まない）。
  const weaponFilteredSets = catalogBestSets.filter((set) => (bestSetCharacter === 'すべて' || set.character === bestSetCharacter) && (bestSetCharacter !== '主人公' || bestSetWeaponTypeFilter === 'すべて' || bestSetWeaponType(set) === bestSetWeaponTypeFilter))
  const bestSetBuilds = bestSetCharacter === 'すべて' ? [] : [...new Set(weaponFilteredSets.map((set) => set.build ?? 'おすすめ'))].sort((a, b) => bestSetBuildOrder.indexOf(a) - bestSetBuildOrder.indexOf(b))
  const bestSetBuildCount = (build: string) => weaponFilteredSets.filter((set) => (set.build ?? 'おすすめ') === build).length
  // 最強装備の部位ごとの作成状況。renderBestSet の表示と同じ判定（追加済みかつ作成済み個数が 必要数以上）を使う。
  const bestSetPieces = (set: CatalogBestSet) => set.pieces.map((piece) => {
    if (piece.kind === 'weapon') {
      const catalog = catalogWeapons.find((item) => item.id === piece.catalogId)
      const wish = catalog ? equipment.find((equip) => equip.name === catalog.name) : undefined
      return { key: piece.catalogId, part: `武器・${catalog?.weaponType ?? ''}`, name: catalog?.name ?? piece.catalogId, skill: catalog ? '攻撃 ' + catalog.attack + (catalog.element !== '—' ? '・' + catalog.element : '') : '—', added: wish !== undefined, progress: wish?.progress, crafted: wish ? craftedCountOf(wish) : 0, needed: wish ? equipmentNeededCount(wish) : 1 }
    }
    const catalog = catalogEquipment.find((item) => item.id === piece.catalogId)
    const wish = catalog ? equipment.find((item) => item.name === catalog.name) : undefined
    return { key: piece.catalogId, part: catalog?.type ?? '', name: catalog?.name ?? piece.catalogId, skill: catalog?.skill ?? '—', added: wish !== undefined, progress: wish?.progress, crafted: wish ? craftedCountOf(wish) : 0, needed: wish ? equipmentNeededCount(wish) : 1 }
  })
  // ビルドの対象（対通常種 / 対融光種 / 汎用）の表示文言。汎用は gamewith の
  // おすすめ最強装備（表A）のうち、対通常種用・対融光種用のどちらでもない1セット用。
  const bestSetTargetLabel: Record<CatalogBestSet['target'], string> = { normal: '対通常種', radiant: '対融光種', general: '汎用' }
  // 装備を使う最強装備セットの対象をまとめて返す（対通常種→対融光種→汎用の順、重複なし）。
  // どのセットにも使われていない装備は空配列。装備そのものの通常種/融光種ではなく、
  // その装備を使う「ビルドの対象」で判定する（融光種の装備が対通常種のセットに入ることもある）。
  const bestSetTargetsOfEquipment = (item: Equipment): CatalogBestSet['target'][] => {
    const catalogItem = catalogEquipment.find((entry) => entry.name === item.name) ?? catalogWeapons.find((entry) => entry.name === item.name)
    if (!catalogItem) return []
    const found = [...new Set(catalogBestSets.filter((set) => set.pieces.some((piece) => piece.catalogId === catalogItem.id)).map((set) => set.target))]
    return (['normal', 'radiant', 'general'] as const).filter((target) => found.includes(target))
  }
  // その武器を使う最強装備セットの一覧を返す（武器図鑑の各行で表示する用）。
  // 使うセットがない武器は空配列。表示だけで、データの追加・変更はしない。
  const bestSetsOfWeapon = (item: CatalogWeapon): CatalogBestSet[] => catalogBestSets.filter((set) => set.pieces.some((piece) => piece.kind === 'weapon' && piece.catalogId === item.id))
  // セットが全部位作成済みかどうか。1つでも未作成の部位があれば false。
  const isBestSetCrafted = (set: CatalogBestSet): boolean => {
    const pieces = bestSetPieces(set)
    return pieces.length > 0 && pieces.every((piece) => piece.added && piece.crafted >= piece.needed)
  }
  const bestSetMissingTotal = (set: CatalogBestSet) => bestSetMissingMaterials(set).reduce((sum, entry) => sum + entry.missing, 0)
  const visibleBestSets = weaponFilteredSets.filter((set) => (bestSetBuild === 'すべて' || (set.build ?? 'おすすめ') === bestSetBuild)).sort((a, b) => bestSetSort === 'easiest' ? (bestSetMissingTotal(a) - bestSetMissingTotal(b)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) : 0)
  const bestSetNotCraftedCount = weaponFilteredSets.filter((set) => !isBestSetCrafted(set)).length
  const displayedBestSets = bestSetOnlyNotCrafted ? visibleBestSets.filter((set) => !isBestSetCrafted(set)) : visibleBestSets
  const bestSetCharacterCount = (character: string) => character === 'すべて' ? catalogBestSets.length : catalogBestSets.filter((set) => set.character === character).length
  const groupBestSetsByWeaponType = (sets: CatalogBestSet[]) => sets.reduce<Array<{ weaponType: string; sets: CatalogBestSet[] }>>((groups, set) => {
    const weaponType = bestSetWeaponType(set)
    const group = groups.find((entry) => entry.weaponType === weaponType)
    if (group) { group.sets.push(set) } else { groups.push({ weaponType, sets: [set] }) }
    return groups
  }, [])
  const protagonistBestSetsByWeaponType = bestSetCharacter === '主人公' ? groupBestSetsByWeaponType(visibleBestSets) : []
  const displayedProtagonistBestSetsByWeaponType = bestSetCharacter === '主人公' ? groupBestSetsByWeaponType(displayedBestSets) : []
  // 主人公の武器種のタブ。1つの武器種だけ表示する（「すべて」なら全部）。
  const renderProtagonistWeaponTypeFilter = () => (
    <div className="filter-buttons" role="group" aria-label="武器種で絞り込む">
      <button type="button" className={bestSetWeaponTypeFilter === 'すべて' ? 'selected' : ''} onClick={() => { setBestSetWeaponTypeFilter('すべて'); setBestSetBuild('すべて') }}>すべて（{bestSetCharacterCount('主人公')}セット）</button>
      {protagonistWeaponTypes.map((weaponType) => (
        <button key={weaponType} type="button" className={bestSetWeaponTypeFilter === weaponType ? 'selected' : ''} onClick={() => { setBestSetWeaponTypeFilter(weaponType); setBestSetBuild('すべて') }}>{weaponType}（{catalogBestSets.filter((set) => set.character === '主人公' && bestSetWeaponType(set) === weaponType).length}セット）</button>
      ))}
    </div>
  )
  // グリッドに表示するキャラクターの一覧。主人公は武器種ごとに分ける。
  const characterGridEntries = Object.keys(characterImages).flatMap((character) => character === '主人公' ? protagonistWeaponTypes.map((weaponType) => ({ key: `主人公・${weaponType}`, character: '主人公', weaponType, label: `主人公・${weaponType}`, count: catalogBestSets.filter((set) => set.character === '主人公' && bestSetWeaponType(set) === weaponType).length, selected: bestSetCharacter === '主人公' && bestSetWeaponTypeFilter === weaponType })) : [{ key: character, character, weaponType: '', label: character, count: bestSetCharacterCount(character), selected: bestSetCharacter === character }])
  // キャラクターページに表示する情報。武器種は主人公だけ「全武器種」、
  // 他のキャラクターは最強装備セットの attribute から取る。属性・レア度・役割は
  // 確認できたキャラクター（フィーヤ・スティリア・ヘイズ）だけ表示する。
  const characterPageInfo = (() => {
    const info = characterInfo[characterPage] ?? {}
    const weaponTypes = characterPage === '主人公' ? ['全武器種'] : characterSetWeaponTypes(characterPage)
    const entries: { label: string; value: string }[] = []
    if (weaponTypes.length > 0) entries.push({ label: '武器種', value: weaponTypes.join('・') })
    if (info.element) entries.push({ label: '属性', value: info.element })
    if (info.rarity) entries.push({ label: 'レア度', value: info.rarity })
    if (info.role) entries.push({ label: '役割', value: partyTypeLabel[info.role] ?? info.role })
    return entries
  })()
  // セットスキルの発動条件。セットスキルは最強装備の setSkill 文字列だけにあり、スキル図鑑は装備スキルから自動生成されるため、表示時にここで注記する。
  function setSkillNote(setSkill: string): string {
    if (setSkill.includes('浮空竜の気迫')) return '（2部位以上：体力回復 Lv1）'
    if (setSkill.includes('浮空竜の気流')) return '（2部位以上：高圧ガード Lv1）'
    if (setSkill.includes('火竜の弱点撃破')) return '（3部位以上：弱点攻撃 +1）'
    if (setSkill.includes('火竜の烈心')) return '（3部位以上：会心撃【属性】 +1）'
    return ''
  }
  // パーティ編成の表示。メイン1人＋サブ3人。
  const partySlotLabels = ['メイン', 'サブ1', 'サブ2', 'サブ3']
  const partySlotMember = (index: number): PartyMember => partyMembers(party)[index] ?? emptyPartyMember()
  const updatePartyMember = (index: number, member: PartyMember) => {
    const members = partyMembers(party)
    members[index] = member
    setParty({ main: members[0], subs: [members[1], members[2], members[3]] })
  }
  const activePartyName = partyCollection.parties[activePartyIndex]?.name ?? `パーティ${activePartyIndex + 1}`
  const renameActiveParty = (name: string) => {
    setPartyCollection((prev) => renamePartyInCollection(prev, activePartyIndex, name))
  }
  const addParty = () => {
    setPartyCollection((prev) => addPartyToCollection(prev))
    setActionMessage('パーティを追加しました。')
  }
  const confirmPartyCopy = () => {
    if (!pendingPartyCopy) return
    setParty(partyStateFromCharacters(pendingPartyCopy.characters))
    setActionMessage(`「${pendingPartyCopy.name}」を自分のパーティにコピーしました。`)
    setPendingPartyCopy(null)
  }
  const confirmPartyDelete = () => {
    if (pendingPartyDeleteIndex === null) return
    const name = partyCollection.parties[pendingPartyDeleteIndex]?.name ?? ''
    setPartyCollection((prev) => removePartyFromCollection(prev, pendingPartyDeleteIndex))
    setActionMessage(`「${name}」を削除しました。`)
    setPendingPartyDeleteIndex(null)
  }
  const renderPartyTeamMember = (member: PartyTeamMember) => (
    <span className="party-team-member" key={member.character + member.role}>
      {(characterImages[member.character] ?? []).slice(0, 1).map((src) => (
        <img key={src} className="party-team-icon" src={src} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
      ))}
      <button type="button" className="link-button" onClick={() => goToCharacter(member.character)}>{member.character}{member.note ? `（${member.note}）` : ''}</button>
      <span className="party-team-role">（{member.role}）</span>
    </span>
  )
  const renderPartySlot = (index: number) => {
    const member = partySlotMember(index)
    const esouOptions = member.character === '' ? [] : (partyEsouChoices[member.character] ?? [])
    const esouOption = member.esouChoice === '' ? undefined : (esouOptions.find((option) => option.id === member.esouChoice) ?? esouOptions[0])
    const esouSelectValue = esouOption ? esouOption.id : ''
    const esouTips = member.character === '' ? [] : (characterEsou[member.character]?.tips ?? [])
    const sets = member.character === '' ? [] : catalogBestSets.filter((set) => set.character === member.character)
    const selectedSet = sets.find((set) => set.id === member.buildSetId)
    const selectedBuddy = partyBuddies.find((buddy) => buddy.name === member.buddy)
    const metaParts: string[] = []
    const type = member.character === '' ? '' : partyCharacterType(member.character)
    if (type !== '') metaParts.push(`タイプ：${type}`)
    const weaponTypes = member.character === '' ? [] : characterSetWeaponTypes(member.character)
    if (weaponTypes.length > 0) metaParts.push(`武器種：${weaponTypes.join('・')}`)
    return (
      <article className="party-slot" key={index}>
        <h4>{partySlotLabels[index]}</h4>
        <div className="party-character-select">
          <label className="party-select-label">キャラクター <select aria-label={`${partySlotLabels[index]}のキャラクター`} value={member.character} onChange={(event) => updatePartyMember(index, { ...member, character: event.target.value, buildSetId: '', esouChoice: '' })}><option value="">未選択</option>{Object.keys(characterImages).map((character) => (<option key={character} value={character} disabled={isPartyCharacterUsed(party, character, index)}>{character}</option>))}</select></label>
          {member.character !== '' && (
            <span className="party-character-icons">{(characterImages[member.character] ?? []).map((src, imageIndex) => (
              <img key={imageIndex} className="party-character-icon" src={src} alt={member.character === '主人公' ? (imageIndex === 0 ? '主人公（男性）' : '主人公（女性）') : member.character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
            ))}</span>
          )}
        </div>
        {member.character !== '' && (
          <>
            {metaParts.length > 0 && (<p className="party-character-meta">{metaParts.join(' ・ ')}</p>)}
            <label className="party-select-label">最強装備 <select aria-label={`${partySlotLabels[index]}の最強装備ビルド`} value={member.buildSetId} onChange={(event) => updatePartyMember(index, { ...member, buildSetId: event.target.value })}><option value="">未選択</option>{sets.map((set) => (<option key={set.id} value={set.id}>{set.name}</option>))}</select></label>
            {selectedSet && (<p className="party-build-note">{selectedSet.build ?? 'おすすめ'} ・ {bestSetTargetLabel[selectedSet.target]} ・ {selectedSet.setSkill}</p>)}
            {esouOptions.length > 0 && (
              <label className="party-select-label">絵装 <select aria-label={`${partySlotLabels[index]}の絵装`} value={esouSelectValue} onChange={(event) => updatePartyMember(index, { ...member, esouChoice: event.target.value })}><option value="">未選択</option>{esouOptions.map((option) => (<option key={option.id} value={option.id}>{option.label}</option>))}</select></label>
            )}
            {esouOption && (<p className="party-esou-note">{esouOption.label}：{esouOption.sets}（コア：{esouOption.core}）</p>)}
            {esouOption && esouTips.length > 0 && (<p className="party-esou-note">心得：{esouTips.join(' ')}</p>)}
            <label className="party-select-label">オトモ <select aria-label={`${partySlotLabels[index]}のオトモ`} value={member.buddy} onChange={(event) => updatePartyMember(index, { ...member, buddy: event.target.value })}><option value="">未選択</option>{partyBuddies.map((buddy) => (<option key={buddy.name} value={buddy.name}>{partyBuddyDisplayName(buddy)}{buddy.typeJa !== '' ? `（${buddy.typeJa}）` : ''}</option>))}</select></label>
            {selectedBuddy && (<p className="party-buddy-note">{selectedBuddy.effect}</p>)}
          </>
        )}
      </article>
    )
  }
  const renderBestSet = (set: CatalogBestSet) => {
    const pieces = bestSetPieces(set)
    const remaining = pieces.filter((piece) => !piece.added).length
    const allCrafted = isBestSetCrafted(set)
    const missing = bestSetMissingMaterials(set)
    const dropMonsters = bestSetMissingDropMonsters(missing)
    const missingTotal = missing.reduce((sum, entry) => sum + entry.missing, 0)
    return (
      <article className="catalog-row" key={set.id}>
        <div className="catalog-info">
          <div className="character-title">
            {(characterImages[set.character] ?? []).map((src, index) => (
              <button key={index} type="button" className="character-title-image-button" title={`${set.character}のページを見る`} aria-label={`${set.character}のページを見る`} onClick={() => goToCharacter(set.character)}>
                <img className="character-image" src={src} alt={set.character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : set.character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
              </button>
            ))}
            <strong>{set.name}</strong>
          </div>
          <small>{set.attribute} ・ ビルド：{set.build ?? 'おすすめ'} <span className={`best-set-target best-set-target-${set.target}`}>{bestSetTargetLabel[set.target]}</span> ・ セットスキル: {set.setSkill === '' ? '—' : set.setSkill + setSkillNote(set.setSkill)}</small>
          <small>{set.note}</small>
          {missing.length > 0 && <small>不足素材の合計 {missingTotal}個（{missing.length}種類）</small>}
          {missing.length > 0 ? (
            <>
              <details className="missing-materials">
                <summary>不足素材を見る（{missing.length}種類）</summary>
                <div className="requirements">
                  {missing.map((entry) => (
                    <span className="requirement missing" key={entry.name}>{entry.name} ×{entry.missing}</span>
                  ))}
                </div>
              </details>
              {dropMonsters.length > 0 && (
                <details className="missing-materials">
                  <summary>不足素材を落とすモンスター（上位5体）</summary>
                  <div className="hunt-list">
                    {dropMonsters.map(({ monster, drops, missingTotal, missingKinds }) => (
                      <article className="hunt-row" key={monster.id} onClick={() => jumpToMonster(monster.name)} role="button" tabIndex={0}>
                        <div><strong>{monster.name}</strong><small>{drops.map((drop) => `${drop.name} あと${drop.missing}個`).join('、')}</small></div>
                        <span className="hunt-total">不足 {missingTotal} 個（{missingKinds}種類）</span>
                      </article>
                    ))}
                  </div>
                </details>
              )}
            </>
          ) : (
            <small>不足素材: なし</small>
          )}
          <table className="best-set-table">
            <thead><tr><th>部位</th><th>装備</th><th>スキル</th><th>作成</th></tr></thead>
            <tbody>
              {pieces.map((piece) => (
                <tr key={piece.key}>
                  <td>{piece.part}</td>
                  <td><button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(piece.name)}>{piece.name}</button>{piece.added ? (piece.crafted >= piece.needed ? (<span className="piece-created">（作成済み ✓）</span>) : piece.needed > 1 ? (<span className="piece-created">（作成済み {piece.crafted}/{piece.needed}個）</span>) : '（追加済み）') : ''}</td>
                  <td>{piece.skill}</td>
                  <td><button type="button" className={bestSetChecks[bestSetCheckKey(set.character, piece.key)] ? 'best-set-check-button checked' : 'best-set-check-button'} aria-pressed={Boolean(bestSetChecks[bestSetCheckKey(set.character, piece.key)])} aria-label={bestSetChecks[bestSetCheckKey(set.character, piece.key)] ? `${piece.name}のチェックを外す` : `${piece.name}のチェックを付ける`} onClick={() => toggleBestSetCheck(set.character, piece.key)}>{bestSetChecks[bestSetCheckKey(set.character, piece.key)] ? '✓' : '☐'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="catalog-actions">
          <button
            type="button"
            className="catalog-add-button"
            onClick={() => addBestSetToWishlist(set.id)}
            disabled={remaining === 0}
          >
            {remaining === 0 ? (allCrafted ? 'セット作成済み' : 'セット追加済み') : `+ セットをウィッシュリストに追加（残り${remaining}件）`}
          </button>
          <button type="button" className="catalog-add-button" onClick={() => { void copyBestSetToClipboard(set) }}>コピーして共有</button>
          <button type="button" className={compareBestSetIds.includes(set.id) ? 'compare-button selected' : 'compare-button'} onClick={() => toggleBestSetCompare(set.id)}>
            {compareBestSetIds.includes(set.id) ? '✓ 比べる' : '比べる'}
          </button>
        </div>
      </article>
    )
  }

  const renderCharacterEsou = (character: string) => {
    const esou = characterEsou[character]
    if (!esou) {
      return (
        <>
          <section className="character-esou">
            <h4 className="best-set-weapon-heading">おすすめ絵装</h4>
            <p className="empty-state">このキャラクターのおすすめ絵装はまだありません。</p>
          </section>
          <section className="character-esou">
            <h4 className="best-set-weapon-heading">心得</h4>
            <p className="empty-state">このキャラクターの心得はまだありません。</p>
          </section>
        </>
      )
    }
    return (
      <>
        <section className="character-esou">
          <h4 className="best-set-weapon-heading">おすすめ絵装</h4>
          <div className="character-esou-lines">
            <p><strong>コア絵装：</strong>{esou.core}</p>
            <p><strong>セット絵装：</strong>{esou.sets}</p>
          </div>
          <p className="catalog-note">2セット目は百錬の証の特典が必要な場合があります。</p>
          <p className="catalog-note"><a href={esou.source} target="_blank" rel="noopener">出典：{esou.sourceLabel ?? 'gamebird'}</a></p>
        </section>
        <section className="character-esou">
          <h4 className="best-set-weapon-heading">心得</h4>
          <ul className="character-tips">
            {esou.tips.map((tip) => (<li key={tip}>{tip}</li>))}
          </ul>
        </section>
      </>
    )
  }

  function addEquipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('equipmentName') ?? '').trim()
    const type = String(form.get('equipmentType') ?? '').trim()
    const progress = Number(form.get('equipmentProgress'))
    if (!name || !type || Number.isNaN(progress)) return
    setEquipment((items) => [...items, { id: crypto.randomUUID(), name, type, progress: Math.min(Math.max(progress, 0), 100), icon: '⚔', requirements: [] }])
    event.currentTarget.reset()
    setShowEquipmentForm(false)
  }

  function addMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('materialName') ?? '').trim()
    const owned = Number(form.get('materialOwned'))
    const required = Number(form.get('materialRequired'))
    if (!name || Number.isNaN(owned) || !required || Number.isNaN(required)) return
    setMaterials((items) => [...items, { id: crypto.randomUUID(), name, owned: Math.max(owned, 0), required: Math.max(required, 1) }])
    event.currentTarget.reset()
    setShowMaterialForm(false)
  }

  function updateEquipmentProgress(id: string, progress: number) {
    setEquipment((items) => items.map((item) => item.id === id ? { ...item, progress: Math.min(Math.max(progress, 0), 100) } : item))
  }

  function updateMaterialOwned(id: string, owned: number) {
    setMaterials((items) => items.map((item) => item.id === id ? { ...item, owned: Math.max(owned, 0) } : item))
  }

  function incrementMaterialOwned(id: string) {
    setMaterials((items) => items.map((item) => item.id === id ? { ...item, owned: item.owned + 1 } : item))
  }

  function decrementMaterialOwned(id: string) {
    setMaterials((items) => items.map((item) => item.id === id ? { ...item, owned: Math.max(item.owned - 1, 0) } : item))
  }

  // 所持数の直接入力：空欄や数字でない入力は確定せず、フォーカスが外れたら元の値に戻る
  function handleOwnedInputChange(id: string, raw: string) {
    if (raw === '' || Number.isNaN(Number(raw))) {
      setOwnedDraft((prev) => ({ ...prev, [id]: raw }))
      return
    }
    setOwnedDraft((prev) => { const next = { ...prev }; delete next[id]; return next })
    updateMaterialOwned(id, Number(raw))
  }

  function handleOwnedInputBlur(id: string) {
    setOwnedDraft((prev) => { const next = { ...prev }; delete next[id]; return next })
  }

  function togglePin(id: string) {
    setPinnedEquipmentIds((ids) => ids.includes(id) ? ids.filter((pinnedId) => pinnedId !== id) : [...ids, id])
  }

  // 最強装備の構成表の手動チェックの付け外し。キーは「キャラ:装備カタログID」で、
  // 同じキャラの別のセットに同じ装備があっても同じキーになるため、片方に
  // チェックを入れると両方にチェックが入る。ほかのキャラの同じ装備は
  // キーが違うので連動しない。外すときは false を残さずキーを消す。
  function toggleBestSetCheck(character: string, catalogId: string) {
    const key = bestSetCheckKey(character, catalogId)
    setBestSetChecks((prev) => { const next = { ...prev }; if (next[key]) delete next[key]; else next[key] = true; return next })
  }

  // 装備を削除するとき、その装備の登録時に素材管理へ自動で足された分を必要数から引く。
  // 生産素材と強化素材の両方を、登録時と同じ図鑑エントリのデータから計算する
  // （registerCatalogMaterials と同じ考え方：生産素材は図鑑の materials、
  // 強化素材は全強化段階の合計を sumUpgradeMaterials で集計する。
  // 同じ素材が生産と強化の両方に出る場合は合算して引く）。
  // 図鑑にない装備（手入力・サンプル）は図鑑データがないため、その装備の requirements
  // （生産素材の必要数）だけを引く。requirements が空なら何も引かない。
  // 所持数（owned）は触らない。作成済み（進捗100%）の装備の削除でも素材の返却はしない
  // （返却は取り消しボタンの役割）。必要数が 0 になった素材は、所持数が 0 のものだけ
  // 素材管理から消し、所持数が 1 以上あるものは必要数 0 のまま残す。
  function materialsAfterRemovingEquipment(target: Equipment, currentMaterials: Material[]): Material[] {
    const subtractById = new Map<string, number>()
    const addSubtract = (materialId: string, amount: number) => {
      subtractById.set(materialId, (subtractById.get(materialId) ?? 0) + amount)
    }
    const catalog = catalogEquipment.find((item) => item.name === target.name)
      ?? catalogWeapons.find((item) => item.name === target.name)
    const copies = copiesRegisteredOf(target)
    if (catalog) {
      catalog.materials.forEach((catalogMaterial) => {
        const material = currentMaterials.find((item) => item.name === catalogMaterial.name)
        if (material) addSubtract(material.id, catalogMaterial.required * copies)
      })
      sumUpgradeMaterials(catalog.upgrades).forEach((catalogMaterial) => {
        const material = currentMaterials.find((item) => item.name === catalogMaterial.name)
        if (material) addSubtract(material.id, catalogMaterial.required * copies)
      })
    } else {
      target.requirements.forEach((requirement) => addSubtract(requirement.materialId, requirement.required * copies))
    }
    if (subtractById.size === 0) return currentMaterials
    return currentMaterials.flatMap((material) => {
      const subtract = subtractById.get(material.id)
      if (subtract === undefined) return [material]
      const nextRequired = Math.max(material.required - subtract, 0)
      if (nextRequired === 0 && material.owned === 0) return []
      return [{ ...material, required: nextRequired }]
    })
  }

  function removeEquipment(id: string) {
    const target = equipment.find((item) => item.id === id)
    if (target) setMaterials(materialsAfterRemovingEquipment(target, materials))
    setEquipment((items) => items.filter((item) => item.id !== id))
    setPinnedEquipmentIds((ids) => ids.filter((pinnedId) => pinnedId !== id))
    setEquipmentMemos((memos) => { const next = { ...memos }; delete next[id]; return next })
  }
  function removeMaterial(id: string) { setMaterials((items) => items.filter((item) => item.id !== id)) }

  function removeZeroRequiredMaterials() {
    const count = zeroRequiredMaterials.length
    setMaterials((items) => items.filter((item) => item.required !== 0))
    setShowZeroRequiredDialog(false)
    setActionMessage(`${count}件の素材を削除しました。`)
  }
  function getMaterial(id: string) { return materials.find((material) => material.id === id) }

  function createEquipmentSet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newSetName.trim()
    if (!name || newSetSelected.length === 0) return
    setEquipmentSets((items) => [...items, { id: crypto.randomUUID(), name, equipmentIds: newSetSelected }])
    setNewSetName('')
    setNewSetSelected([])
    setShowSetForm(false)
    setActionMessage(`装備セット「${name}」を作りました。`)
  }

  async function copySetToClipboard(set: EquipmentSet) {
    const members = setMembers(set)
    const missing = setMissingMaterials(set)
    const craftedCount = members.filter((item) => isEquipmentComplete(item)).length
    const missingTotal = missing.reduce((sum, entry) => sum + entry.missing, 0)
    const lines = [
      `【MHO Wishlist】${set.name}`,
      `作成済み ${craftedCount}/${members.length}件`,
      ...members.map((item) => `・${item.name}（${item.type}）${wishStatusLabel(item)}`),
      missing.length === 0 ? '不足素材: なし' : `不足素材: ${missing.map((entry) => `${entry.name} あと${entry.missing}個`).join('、')}`,
      ...(missing.length === 0 ? [] : [`不足素材の合計 ${missingTotal}個（${missing.length}種類）`]),
    ]
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setActionMessage('セットの内容をコピーしました。')
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setActionMessage('セットの内容をコピーしました。')
      } catch {
        setActionMessage('コピーできませんでした。')
      }
      document.body.removeChild(textarea)
    }
  }

  // 最強装備セットの不足素材（生産素材だけを数える。コピーと同じ考え方）。
  // ウィッシュリストにある部位はその装備の必要素材、まだない部位は図鑑の生産素材を使う。
  function bestSetMissingMaterials(set: CatalogBestSet) {
    const totals = new Map<string, number>()
    set.pieces.forEach((piece) => {
      const catalog = piece.kind === 'weapon'
        ? catalogWeapons.find((item) => item.id === piece.catalogId)
        : catalogEquipment.find((item) => item.id === piece.catalogId)
      const wish = catalog ? equipment.find((equip) => equip.name === catalog.name) : undefined
      if (wish) {
        const remaining = remainingCopiesOf(wish)
        wish.requirements.forEach((requirement) => {
          const material = materials.find((item) => item.id === requirement.materialId)
          if (!material) return
          totals.set(material.name, (totals.get(material.name) ?? 0) + requirement.required * remaining)
        })
        return
      }
      catalog?.materials.forEach((catalogMaterial) => {
        totals.set(catalogMaterial.name, (totals.get(catalogMaterial.name) ?? 0) + catalogMaterial.required)
      })
    })
    return [...totals.entries()].map(([name, required]) => {
      const owned = materials.find((material) => material.name === name)?.owned ?? 0
      return { name, missing: Math.max(required - owned, 0) }
    }).filter((entry) => entry.missing > 0)
  }

  // セットの不足素材を落とすモンスターを、不足個数の合計が多い順に並べる（上位5体）。
  // 落とす素材の名前は素材名の接頭辞（ティア違いを含む）で照合する（ホームの次に狩るべきモンスターと同じ）。
  function bestSetMissingDropMonsters(missing: { name: string; missing: number }[]) {
    return catalogMonsters.map((monster) => {
      const allDropNames = [...monster.materials, ...(monster.radiantMaterials ?? [])]
      const drops = missing.filter((entry) => allDropNames.some((dropName) => monsterDropMatchesMaterial(dropName, entry.name)))
      const missingTotal = drops.reduce((sum, entry) => sum + entry.missing, 0)
      return { monster, drops, missingTotal, missingKinds: drops.length }
    }).filter((entry) => entry.missingTotal > 0).sort((a, b) => b.missingTotal - a.missingTotal).slice(0, 5)
  }

  async function copyBestSetToClipboard(set: CatalogBestSet) {
    const pieces = set.pieces.map((piece) => {
      if (piece.kind === 'weapon') {
        const catalog = catalogWeapons.find((item) => item.id === piece.catalogId)
        const wish = catalog ? equipment.find((equip) => equip.name === catalog.name) : undefined
        return { name: catalog?.name ?? piece.catalogId, part: `武器・${catalog?.weaponType ?? ''}`, wish, catalog }
      }
      const catalog = catalogEquipment.find((item) => item.id === piece.catalogId)
      const wish = catalog ? equipment.find((equip) => equip.name === catalog.name) : undefined
      return { name: catalog?.name ?? piece.catalogId, part: catalog?.type ?? '', wish, catalog }
    })
    const craftedCount = pieces.filter((piece) => piece.wish !== undefined && isEquipmentComplete(piece.wish)).length
    // 不足素材は生産素材だけを数える（装備セットのコピーと同じ考え方）。
    // ウィッシュリストにある部位はその装備の必要素材、まだない部位は図鑑の生産素材を使う。
    const totals = new Map<string, number>()
    pieces.forEach((piece) => {
      if (piece.wish) {
        const remaining = remainingCopiesOf(piece.wish)
        piece.wish.requirements.forEach((requirement) => {
          const material = materials.find((item) => item.id === requirement.materialId)
          if (!material) return
          totals.set(material.name, (totals.get(material.name) ?? 0) + requirement.required * remaining)
        })
        return
      }
      piece.catalog?.materials.forEach((catalogMaterial) => {
        totals.set(catalogMaterial.name, (totals.get(catalogMaterial.name) ?? 0) + catalogMaterial.required)
      })
    })
    const missing = [...totals.entries()].map(([name, required]) => {
      const owned = materials.find((material) => material.name === name)?.owned ?? 0
      return { name, missing: Math.max(required - owned, 0) }
    }).filter((entry) => entry.missing > 0)
    const missingTotal = missing.reduce((sum, entry) => sum + entry.missing, 0)
    const lines = [
      `【MHO Wishlist】${set.name}`,
      `作成済み ${craftedCount}/${pieces.length}件`,
      ...pieces.map((piece) => `・${piece.name}（${piece.part}）${wishStatusLabel(piece.wish)}`),
      missing.length === 0 ? '不足素材: なし' : `不足素材: ${missing.map((entry) => `${entry.name} あと${entry.missing}個`).join('、')}`,
      ...(missing.length === 0 ? [] : [`不足素材の合計 ${missingTotal}個（${missing.length}種類）`]),
    ]
    const text = lines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setActionMessage(`「${set.name}」をコピーしました。`)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        setActionMessage(`「${set.name}」をコピーしました。`)
      } catch {
        setActionMessage('コピーできませんでした。')
      }
      document.body.removeChild(textarea)
    }
  }

  function deleteEquipmentSet(setId: string) {
    setEquipmentSets((items) => items.filter((item) => item.id !== setId))
  }

  function confirmDeleteSet() {
    if (!showDeleteSetDialog) return
    deleteEquipmentSet(showDeleteSetDialog.setId)
    setActionMessage(`${showDeleteSetDialog.setName}を削除しました。`)
    setShowDeleteSetDialog(null)
  }

  function removeEquipmentFromSet(setId: string, equipmentId: string) {
    setEquipmentSets((items) => items.map((item) => item.id === setId ? { ...item, equipmentIds: item.equipmentIds.filter((id) => id !== equipmentId) } : item))
  }

  function addEquipmentToSet(setId: string, equipmentId: string) {
    if (!equipmentId) return
    setEquipmentSets((items) => items.map((item) => item.id === setId && !item.equipmentIds.includes(equipmentId) ? { ...item, equipmentIds: [...item.equipmentIds, equipmentId] } : item))
  }

  function setMembers(set: EquipmentSet) {
    return libSetMembers(set, equipment)
  }

  function setProgress(set: EquipmentSet) {
    return libSetProgress(set, equipment)
  }

  // セット全体の必要素材を合計し、所持数と比べた不足分を返す
  function setMissingMaterials(set: EquipmentSet) {
    return libSetMissingMaterials(set, equipment, materials, (item) => remainingCopiesOf(item))
  }

  function saveEquipmentEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingEquipment) return
    const form = new FormData(event.currentTarget)
    const name = String(form.get('editEquipmentName') ?? '').trim()
    const type = String(form.get('editEquipmentType') ?? '').trim()
    if (!name || !type) return
    setEquipment((items) => items.map((item) => item.id === editingEquipment.id ? { ...item, name, type } : item))
    setEditingEquipment(null)
    setActionMessage('装備を更新しました。')
  }

  function saveMaterialEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingMaterial) return
    const form = new FormData(event.currentTarget)
    const name = String(form.get('editMaterialName') ?? '').trim()
    const required = Number(form.get('editMaterialRequired'))
    if (!name || !required || Number.isNaN(required)) return
    setMaterials((items) => items.map((item) => item.id === editingMaterial.id ? { ...item, name, required: Math.max(required, 1) } : item))
    setEditingMaterial(null)
    setActionMessage('素材を更新しました。')
  }

  // 図鑑の必要素材と強化素材を素材管理に登録し、装備の必要素材（requirements）を返す。
  // nextMaterials は呼び出し側が用意した配列で、登録結果がその場で反映される。
  // セット追加のように複数装備を一度に追加するときも、同じ配列を使い回すことで素材の合算が正しく行われる。
  // 図鑑の必要素材と強化素材を素材管理に登録し、装備の必要素材（requirements）を返す。
  // copies は今回登録する個数。素材管理の必要数は copies 個分を
  // 登録するが、requirements（1回の作成で消費する分）は1個分のままにする。
  function registerCatalogMaterials(nextMaterials: Material[], catalogMaterials: CatalogMaterial[], extraMaterials: CatalogMaterial[], copies = 1): Requirement[] {
    // 図鑑の必要素材を、素材管理になければ所持数 0 で追加する。
    // すでにある素材は、今回の装備に必要な分だけ必要数を増やす（同じ素材を使う装備を複数追加したときに合計が合うように）。
    const requirements: Requirement[] = catalogMaterials.map((catalogMaterial) => {
      const index = nextMaterials.findIndex((material) => material.name === catalogMaterial.name)
      if (index >= 0) {
        nextMaterials[index] = { ...nextMaterials[index], required: nextMaterials[index].required + catalogMaterial.required * copies }
        return { materialId: nextMaterials[index].id, required: catalogMaterial.required }
      }
      const newMaterial: Material = { id: crypto.randomUUID(), name: catalogMaterial.name, owned: 0, required: catalogMaterial.required * copies }
      nextMaterials.push(newMaterial)
      return { materialId: newMaterial.id, required: catalogMaterial.required }
    })
    // 強化素材は装備の必要素材（作成時に消費されるもの）には含めず、素材管理にだけ登録する。
    // 全強化段階の合計が必要数になる。すでにある素材は必要数を増やす。
    const extraTotals = new Map<string, number>()
    extraMaterials.forEach((catalogMaterial) => {
      extraTotals.set(catalogMaterial.name, (extraTotals.get(catalogMaterial.name) ?? 0) + catalogMaterial.required)
    })
    extraTotals.forEach((total, materialName) => {
      const index = nextMaterials.findIndex((material) => material.name === materialName)
      if (index >= 0) {
        nextMaterials[index] = { ...nextMaterials[index], required: nextMaterials[index].required + total * copies }
        return
      }
      nextMaterials.push({ id: crypto.randomUUID(), name: materialName, owned: 0, required: total * copies })
    })
    return requirements
  }

  function addToWishlist(name: string, type: string, icon: string, catalogMaterials: CatalogMaterial[], extraMaterials: CatalogMaterial[] = []) {
    if (equipment.some((item) => item.name === name)) {
      setActionMessage('すでにウィッシュリストにあります。')
      return
    }
    const copies = 1 // 図鑑から直接追加する装備は1個
    const nextMaterials = [...materials]
    const requirements = registerCatalogMaterials(nextMaterials, catalogMaterials, extraMaterials, copies)
    setMaterials(nextMaterials)
    setEquipment((items) => [...items, { id: crypto.randomUUID(), name, type, progress: 0, icon, requirements, craftedCount: 0, copiesRegistered: copies, upgradedTo: 0 }])
    setActionMessage(`「${name}」をウィッシュリストに追加しました。`)
  }

  function addCatalogToWishlist(catalogId: string) {
    const catalog = catalogEquipment.find((item) => item.id === catalogId)
    if (!catalog) return
    const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
    addToWishlist(catalog.name, catalog.type, '🛡', catalog.materials, upgradeMaterials)
  }

  // スキルシミュレーターで選んだ装備をまとめてウィッシュリストに追加する。
  // addBestSetToWishlist と同じく、素材は1つの配列にまとめてから一度だけ set する。
  function addSimulatorToWishlist() {
    const selected = (['頭', '胴', '腕', '腰', '脚'] as const).map((part) => catalogEquipment.find((entry) => entry.id === simulatorSelection[part])).filter((item): item is CatalogEquipment => Boolean(item))
    const targets = selected.filter((item) => !equipment.some((equip) => equip.name === item.name))
    if (targets.length === 0) { setActionMessage('選んだ装備はすべて追加済みです。'); return }
    const nextMaterials = [...materials]
    const newEntries: Equipment[] = []
    targets.forEach((catalog) => {
      const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
      const copies = 1 // 新しく追加する分は1個（あとから別キャラのセットを追加したときに増える）
      const requirements = registerCatalogMaterials(nextMaterials, catalog.materials, upgradeMaterials, copies)
      newEntries.push({ id: crypto.randomUUID(), name: catalog.name, type: catalog.type, progress: 0, icon: '🛡', requirements, craftedCount: 0, copiesRegistered: copies, upgradedTo: 0 })
    })
    setMaterials(nextMaterials)
    setEquipment((items) => [...items, ...newEntries])
    setActionMessage(`シミュレーターで選んだ${newEntries.length}点をウィッシュリストに追加しました。`)
  }

  function requestHunt(monsterId: string, isRadiant = false) {
    const monster = catalogMonsters.find((item) => item.id === monsterId)
    if (!monster) return
    const dropNames = monsterDropNames(monster, isRadiant)
    if (dropNames.length === 0) return
    setShowHuntDialog({ monsterId: monster.id, monsterName: isRadiant ? `融光種${monster.name}` : monster.name, materials: dropNames })
  }

  function cancelHunt() {
    setShowHuntDialog(null)
  }

  function resetHuntCount() {
    if (!showHuntDialog) return
    setHuntCounts((counts) => {
      const next = { ...counts }
      delete next[showHuntDialog.monsterId]
      return next
    })
    setShowHuntDialog(null)
    setActionMessage(`${showHuntDialog.monsterName}の討伐回数をリセットしました。`)
  }

  // 討伐ダイアログで手に入れた素材だけ所持数を1増やす（全部自動では増やさない）。
  function incrementHuntMaterial(materialName: string) {
    setMaterials((items) => {
      const index = items.findIndex((material) => material.name === materialName)
      if (index >= 0) return items.map((material, i) => i === index ? { ...material, owned: material.owned + 1 } : material)
      return [...items, { id: crypto.randomUUID(), name: materialName, owned: 1, required: 0 }]
    })
  }

  function addAllHuntMaterials() {
    if (!showHuntDialog) return
    const names = showHuntDialog.materials
    setMaterials((items) => {
      const next = [...items]
      names.forEach((materialName) => {
        const index = next.findIndex((material) => material.name === materialName)
        if (index >= 0) {
          next[index] = { ...next[index], owned: next[index].owned + 1 }
        } else {
          next.push({ id: crypto.randomUUID(), name: materialName, owned: 1, required: 0 })
        }
      })
      return next
    })
    setActionMessage(`${showHuntDialog.monsterName}の落とす素材の所持数を1個ずつ増やしました。`)
  }

  function confirmHuntCount() {
    if (!showHuntDialog) return
    setHuntCounts((counts) => ({ ...counts, [showHuntDialog.monsterId]: (counts[showHuntDialog.monsterId] ?? 0) + 1 }))
    setActivityLog((log) => addActivityLog(log, { type: 'hunt', name: showHuntDialog.monsterName, at: new Date().toISOString() }))
    setShowHuntDialog(null)
    setActionMessage(`${showHuntDialog.monsterName}を討伐しました。（討伐回数: ${(huntCounts[showHuntDialog.monsterId] ?? 0) + 1}回）`)
  }

  function toggleCompare(catalogId: string) {
    setCompareIds((ids) => {
      if (ids.includes(catalogId)) return ids.filter((id) => id !== catalogId)
      if (ids.length >= 2) return [ids[1], catalogId]
      return [...ids, catalogId]
    })
  }

  function toggleWeaponCompare(catalogId: string) {
    setCompareWeaponIds((ids) => {
      if (ids.includes(catalogId)) return ids.filter((id) => id !== catalogId)
      if (ids.length >= 2) return [ids[1], catalogId]
      return [...ids, catalogId]
    })
  }

  // ウィッシュリストの装備を比べる（2つまで。3つ目は一番古いものと入れ替える）。
  function toggleWishlistCompare(equipmentId: string) {
    setCompareWishlistIds((ids) => {
      if (ids.includes(equipmentId)) return ids.filter((id) => id !== equipmentId)
      if (ids.length >= 2) return [ids[1], equipmentId]
      return [...ids, equipmentId]
    })
  }

  // 装備のメモを保存する。空白だけならメモを消す。
  function saveEquipmentMemo(equipmentId: string) {
    const trimmed = memoDraft.trim()
    setEquipmentMemos((memos) => {
      const next = { ...memos }
      if (trimmed === '') delete next[equipmentId]
      else next[equipmentId] = trimmed
      return next
    })
    setEditingMemoId(null)
  }

  function deleteEquipmentMemo(equipmentId: string) {
    setEquipmentMemos((memos) => {
      const next = { ...memos }
      delete next[equipmentId]
      return next
    })
  }

  function toggleBestSetCompare(setId: string) {
    setCompareBestSetIds((ids) => {
      if (ids.includes(setId)) return ids.filter((id) => id !== setId)
      if (ids.length >= 2) return [ids[1], setId]
      return [...ids, setId]
    })
  }

  function recordRecentView(kind: 'equipment' | 'weapon', id: string) {
    setRecentlyViewed((items) => [{ kind, id }, ...items.filter((entry) => !(entry.kind === kind && entry.id === id))].slice(0, 10))
  }

  function addWeaponToWishlist(catalogId: string) {
    const catalog = catalogWeapons.find((item) => item.id === catalogId)
    if (!catalog) return
    const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
    addToWishlist(catalog.name, `武器・${catalog.weaponType}`, '⚔', catalog.materials, upgradeMaterials)
  }

  function addAllUsedByToWishlist(materialName: string) {
    const names = equipmentUsingMaterial(materialName)
    if (names.length === 0) return
    // 注意: addCatalogToWishlist / addWeaponToWishlist を繰り返し呼ぶ方法では、
    // クロージャの古い materials から計算されるため素材が残らない。
    // addBestSetToWishlist と同じく、1つの配列にまとめてから一度だけ set する。
    const nextMaterials = [...materials]
    const newEntries: Equipment[] = []
    names.forEach((name) => {
      const baseName = name.replace(/（強化）$/, '')
      if (equipment.some((item) => item.name === baseName) || newEntries.some((item) => item.name === baseName)) return
      const catalog = catalogEquipment.find((item) => item.name === baseName)
      if (catalog) {
        const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
        const copies = 1 // 新しく追加する分は1個（あとから別キャラのセットを追加したときに増える）
        const requirements = registerCatalogMaterials(nextMaterials, catalog.materials, upgradeMaterials, copies)
        newEntries.push({ id: crypto.randomUUID(), name: catalog.name, type: catalog.type, progress: 0, icon: '🛡', requirements, craftedCount: 0, copiesRegistered: copies, upgradedTo: 0 })
        return
      }
      const weapon = catalogWeapons.find((item) => item.name === baseName)
      if (weapon) {
        const upgradeMaterials = weapon.upgrades.flatMap((upgrade) => upgrade.materials)
        const copies = 1 // 新しく追加する分は1個（あとから別キャラのセットを追加したときに増える）
        const requirements = registerCatalogMaterials(nextMaterials, weapon.materials, upgradeMaterials, copies)
        newEntries.push({ id: crypto.randomUUID(), name: weapon.name, type: `武器・${weapon.weaponType}`, progress: 0, icon: '⚔', requirements, craftedCount: 0, copiesRegistered: copies, upgradedTo: 0 })
      }
    })
    if (newEntries.length === 0) return
    setMaterials(nextMaterials)
    setEquipment((items) => [...items, ...newEntries])
    setActionMessage(`${newEntries.length}件の装備を追加しました。`)
  }

  function addBestSetToWishlist(setId: string) {
    const set = catalogBestSets.find((item) => item.id === setId)
    if (!set) return
    // 注意: addWeaponToWishlist / addCatalogToWishlist を6回呼ぶ方法では、setMaterials が
    // クロージャの古い materials から計算されるため、最後の1点分の素材しか残らない。
    // そのため登録処理を共通化した registerCatalogMaterials を使い、6点分を1つの配列に
    // まとめてから一度だけ setMaterials / setEquipment する。
    const nextMaterials = [...materials]
    const newEntries: Equipment[] = []
    // すでにウィッシュリストにある部位は追加し直さないが、その装備がこのキャラクターの
    // 最強装備セットのものだと分かるよう、キャラクターだけ記録しておく（重複は除く）。
    // このセットのキャラが初めての場合、必要数が1個増えるので1個分の素材も追加で登録する
    // （図鑑から直接追加した装備に初めてキャラが付く場合は、すでにある1個がそのキャラの分になるため増えない）。
    // 同じ装備が複数のキャラクターのセットに入っている場合は複数記録される。
    const alreadyAddedNames: string[] = []
    const increasedNames: string[] = []
    set.pieces.forEach((piece) => {
      if (piece.kind === 'weapon') {
        const catalog = catalogWeapons.find((item) => item.id === piece.catalogId)
        if (!catalog) return
        if (equipment.some((item) => item.name === catalog.name)) {
          alreadyAddedNames.push(catalog.name)
          const existing = equipment.find((item) => item.name === catalog.name)
          // このセットのキャラが初めてなら、必要数が1個増えるので1個分の素材を追加で登録する。
          // 図鑑から直接追加した装備に初めてセットのキャラが付く場合は、すでにある1個が
          // そのキャラの分になるため増えない。
          if (existing) {
            const before = equipmentNeededCount(existing)
            const after = Math.max(bestSetCharactersOf(existing).length + (bestSetCharactersOf(existing).includes(set.character) ? 0 : 1), 1)
            if (after > before) {
              increasedNames.push(catalog.name)
              const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
              registerCatalogMaterials(nextMaterials, catalog.materials, upgradeMaterials, 1)
            }
          }
          return
        }
        if (newEntries.some((item) => item.name === catalog.name)) return
        const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
        const copies = 1 // 新しく追加する分は1個（あとから別キャラのセットを追加したときに増える）
        const requirements = registerCatalogMaterials(nextMaterials, catalog.materials, upgradeMaterials, copies)
        newEntries.push(withBestSetCharacter({ id: crypto.randomUUID(), name: catalog.name, type: `武器・${catalog.weaponType}`, progress: 0, icon: '⚔', requirements, craftedCount: 0, copiesRegistered: copies, upgradedTo: 0 }, set.character))
        return
      }
      const catalog = catalogEquipment.find((item) => item.id === piece.catalogId)
      if (!catalog) return
      if (equipment.some((item) => item.name === catalog.name)) {
        alreadyAddedNames.push(catalog.name)
        const existing = equipment.find((item) => item.name === catalog.name)
        // このセットのキャラが初めてなら、必要数が1個増えるので1個分の素材を追加で登録する。
        // 図鑑から直接追加した装備に初めてセットのキャラが付く場合は、すでにある1個が
        // そのキャラの分になるため増えない。
        if (existing) {
          const before = equipmentNeededCount(existing)
          const after = Math.max(bestSetCharactersOf(existing).length + (bestSetCharactersOf(existing).includes(set.character) ? 0 : 1), 1)
          if (after > before) {
            increasedNames.push(catalog.name)
            const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
            registerCatalogMaterials(nextMaterials, catalog.materials, upgradeMaterials, 1)
          }
        }
        return
      }
      if (newEntries.some((item) => item.name === catalog.name)) return
      const upgradeMaterials = catalog.upgrades.flatMap((upgrade) => upgrade.materials)
      const copies = 1 // 新しく追加する分は1個（あとから別キャラのセットを追加したときに増える）
      const requirements = registerCatalogMaterials(nextMaterials, catalog.materials, upgradeMaterials, copies)
      newEntries.push(withBestSetCharacter({ id: crypto.randomUUID(), name: catalog.name, type: catalog.type, progress: 0, icon: '🛡', requirements, craftedCount: 0, copiesRegistered: copies, upgradedTo: 0 }, set.character))
    })
    if (newEntries.length === 0 && alreadyAddedNames.length === 0) return
    if (newEntries.length > 0 || increasedNames.length > 0) setMaterials(nextMaterials)
    setEquipment((items) => {
      const updated = alreadyAddedNames.length > 0 ? items.map((item) => {
        if (!alreadyAddedNames.includes(item.name)) return item
        const merged = withBestSetCharacter(item, set.character)
        return increasedNames.includes(item.name) ? { ...merged, copiesRegistered: copiesRegisteredOf(item) + 1 } : merged
      }) : items
      return [...updated, ...newEntries]
    })
    setActionMessage(newEntries.length > 0 ? `「${set.name}」の${newEntries.length}点をウィッシュリストに追加しました。` : `「${set.name}」は追加済みです。${set.character}の最強装備として記録しました。`)
  }

  function addCatalogMaterialToMaterials(materialName: string) {
    if (materials.some((item) => item.name === materialName)) {
      setActionMessage('すでに素材管理にあります。')
      return
    }
    setMaterials((items) => [...items, { id: crypto.randomUUID(), name: materialName, owned: 0, required: 1 }])
    setActionMessage(`「${materialName}」を素材管理に追加しました。`)
  }

  function formatCrit(crit: string) { return crit === '0%' ? '—' : crit }

  function formatCritRange(item: CatalogWeapon) {
    const maxCrit = item.upgrades.length > 0 ? item.upgrades[item.upgrades.length - 1].crit : item.crit
    return item.crit === maxCrit ? formatCrit(item.crit) : formatCrit(item.crit) + ' → ' + formatCrit(maxCrit)
  }

  // 最高攻撃力: 最後の強化段階の攻撃力。数値がない段階（'—'）は手前の数値のある段階を見る。強化がなければ生産時の攻撃力。
  function maxWeaponAttack(item: CatalogWeapon) {
    for (let index = item.upgrades.length - 1; index >= 0; index--) {
      const value = Number(item.upgrades[index].attack)
      if (Number.isFinite(value)) return value
    }
    return item.attack
  }

  // 最高防御力: 最後の強化段階の防御力。強化段階がない装備はなし（null）。行の「最高防御力: —」と同じ扱い。
  function maxEquipmentDefense(item: CatalogEquipment) {
    if (item.upgrades.length === 0) return null
    const value = Number(item.upgrades[item.upgrades.length - 1].defense)
    return Number.isFinite(value) ? value : null
  }

  function jumpToMonster(monsterName: string) {
    setMonsterCatalogFilter('all')
    setMonsterWeaknessFilter('all')
    setMonsterCatalogQuery(monsterName)
    goToPage('monster-catalog')
  }

  function jumpToBestSet(set: CatalogBestSet) {
    setBestSetCharacter(set.character)
    setBestSetBuild(set.build ?? 'おすすめ')
    if (set.character === '主人公') { setBestSetWeaponTypeFilter(bestSetWeaponType(set)) }
    goToPage('best-equipment')
  }

  function jumpToMaterial(materialName: string) {
    setMaterialQuery(materialName)
    goToPage('material-catalog')
  }

  function dropStock(dropName: string) {
    const matched = materials.filter((material) => material.name.startsWith(dropName))
    return { owned: matched.reduce((sum, material) => sum + material.owned, 0), required: matched.reduce((sum, material) => sum + material.required, 0), found: matched.length > 0 }
  }

  function monsterHasEquipment(monsterName: string) {
    return catalogEquipment.some((entry) => entry.source.split('（')[0].replace(/^融光種/, '') === monsterName)
  }

  // モンスターが落とす素材を使う装備の一覧。素材名の接頭辞（ティア違いを含む）で照合する（落とす素材の表示と同じ）。
  // 生産素材だけに使う装備はそのままの名前、強化素材だけに使う装備は「（強化）」つきの名前を返す。
  // 黒ディアブロスの落とす素材の名前と、装備の生産・強化素材の名前が違うため、
  // 前方一致だけでは結びつかない。落とす素材の名前から、装備素材の名前への
  // 対応表（表示名やデータは変えない）。
  // （例：落とす素材「黒ディアブロスの甲殻」→ 装備素材「黒角竜の堅殻Ⅵ」）
  // ティア（Ⅵ）まで含めるのは、通常種ディアブロスのⅢ素材（角竜の牙Ⅲなど）に
  // 誤って結びつかないようにするため。「ねじれた角」は対応表がある場合だけ
  // 対応表で判定し、「ねじれた角Ⅲ」（通常種の素材）に結びつかないようにする。
  const monsterDropAliases: Record<string, string[]> = {
    '黒ディアブロスの甲殻': ['黒角竜の堅殻Ⅵ'],
    '黒ディアブロスの背甲': ['黒角竜の堅甲Ⅵ'],
    '黒ディアブロスの牙': ['角竜の牙Ⅵ'],
    '黒ディアブロスの尾甲': ['角竜の尾甲Ⅵ'],
    'ねじれた角': ['上質な黒巻き角Ⅵ'],
  }

  function monsterDropMatchesMaterial(dropName: string, materialName: string, useAliases = true): boolean {
    const aliases = monsterDropAliases[dropName]
    if (aliases !== undefined) {
      if (!useAliases) return false
      return aliases.some((alias) => materialName.startsWith(alias))
    }
    return materialName.startsWith(dropName)
  }

  function monsterCraftableEquipment(monster: CatalogMonster, dropNames: string[] = monster.materials): string[] {
    const names: string[] = []
    const addName = (name: string, inProduction: boolean) => {
      if (inProduction) {
        const upgradeIndex = names.indexOf(`${name}（強化）`)
        if (upgradeIndex >= 0) names[upgradeIndex] = name
        else if (!names.includes(name)) names.push(name)
      } else if (!names.includes(name) && !names.includes(`${name}（強化）`)) {
        names.push(`${name}（強化）`)
      }
    }
    const usesDrop = (materials: CatalogMaterial[]) => materials.some((material) => dropNames.some((dropName) => monsterDropMatchesMaterial(dropName, material.name)))
    // エイリアス経由の照合は生産素材だけに使い、強化素材には使わない
    // （強化素材の融光種角竜の牙Ⅵなどに当たってしまうため）。
    const usesDropInUpgrades = (materials: CatalogMaterial[]) => materials.some((material) => dropNames.some((dropName) => monsterDropMatchesMaterial(dropName, material.name, false)))
    for (const item of catalogEquipment) {
      if (usesDrop(item.materials)) addName(item.name, true)
      else if (item.upgrades.some((upgrade) => usesDropInUpgrades(upgrade.materials))) addName(item.name, false)
    }
    for (const item of catalogWeapons) {
      if (usesDrop(item.materials)) addName(item.name, true)
      else if (item.upgrades.some((upgrade) => usesDropInUpgrades(upgrade.materials))) addName(item.name, false)
    }
    return names
  }

  function sumUpgradeMaterials(upgrades: { materials: CatalogMaterial[] }[]): CatalogMaterial[] {
    const totals = new Map<string, number>()
    upgrades.forEach((upgrade) => { upgrade.materials.forEach((material) => { totals.set(material.name, (totals.get(material.name) ?? 0) + material.required) }) })
    return [...totals.entries()].map(([name, required]) => ({ name, required }))
  }

  function jumpToCatalogEquipment(displayName: string) {
    const name = displayName.replace(/（強化）$/, '')
    const armor = catalogEquipment.find((item) => item.name === name)
    if (armor) {
      setCatalogSkillQuery('')
      setCatalogQuery(name)
      setCatalogFilter(armor.type.endsWith('頭') ? '頭' : armor.type.endsWith('胴') ? '胴' : armor.type.endsWith('腕') ? '腕' : armor.type.endsWith('腰') ? '腰' : '脚')
      goToPage('catalog')
      return
    }
    const weapon = catalogWeapons.find((item) => item.name === name)
    if (weapon) {
      setWeaponCatalogFilter('all')
      setWeaponCatalogAttribute('all')
      setWeaponCatalogQuery(name)
      goToPage('weapon-catalog')
    }
  }

  function materialCategoryOf(materialName: string): string | null {
    const entry = catalogMaterials.find((item) => item.name === materialName)
    return entry ? entry.category : null
  }

  function equipmentUsingMaterial(materialName: string): string[] {
    const names: string[] = []
    for (const item of catalogEquipment) {
      const inProduction = item.materials.some((material) => material.name === materialName)
      const inUpgrades = item.upgrades.some((upgrade) => upgrade.materials.some((material) => material.name === materialName))
      if (inProduction) names.push(item.name)
      else if (inUpgrades) names.push(`${item.name}（強化）`)
    }
    for (const item of catalogWeapons) {
      const inProduction = item.materials.some((material) => material.name === materialName)
      const inUpgrades = item.upgrades.some((upgrade) => upgrade.materials.some((material) => material.name === materialName))
      if (inProduction) names.push(item.name)
      else if (inUpgrades) names.push(`${item.name}（強化）`)
    }
    return names
  }

  function addRequirement(event: FormEvent<HTMLFormElement>, equipmentId: string) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const materialId = String(form.get('materialId') ?? '')
    const required = Number(form.get('required'))
    if (!materialId || !required || Number.isNaN(required)) return
    setEquipment((items) => items.map((item) => item.id !== equipmentId ? item : { ...item, requirements: [...item.requirements.filter((requirement) => requirement.materialId !== materialId), { materialId, required: Math.max(required, 1) }] }))
    event.currentTarget.reset()
  }

  function removeRequirement(equipmentId: string, materialId: string) {
    setEquipment((items) => items.map((item) => item.id === equipmentId ? { ...item, requirements: item.requirements.filter((requirement) => requirement.materialId !== materialId) } : item))
  }

  function canCraftEquipment(equipmentId: string): boolean {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return false
    return canCraft(equip, materials, equipmentNeededCount(equip))
  }

  // 作成確認ダイアログ用：必要素材の合計個数と、所持数が足りている種類数・全種類数を返す。
  function craftDialogInfo(equipmentId: string): { total: number; done: number; kinds: number; crafted: number; needed: number } {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return { total: 0, done: 0, kinds: 0, crafted: 0, needed: 1 }
    return {
      total: equip.requirements.reduce((sum, requirement) => sum + requirement.required, 0),
      done: equip.requirements.filter((requirement) => (getMaterial(requirement.materialId)?.owned ?? 0) >= requirement.required).length,
      kinds: equip.requirements.length,
      crafted: craftedCountOf(equip),
      needed: equipmentNeededCount(equip),
    }
  }

  // 作成取り消し確認ダイアログ用：作成済み個数と必要数を返す。
  function cancelDialogInfo(equipmentId: string): { crafted: number; needed: number } {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return { crafted: 0, needed: 1 }
    return { crafted: craftedCountOf(equip), needed: equipmentNeededCount(equip) }
  }

  // 装備の図鑑エントリ（防具・武器のどちらか）。手入力の装備は図鑑にないため undefined。
  function catalogEntryOf(equip: Equipment): CatalogEquipment | CatalogWeapon | undefined {
    return catalogEquipment.find((item) => item.name === equip.name) ?? catalogWeapons.find((item) => item.name === equip.name)
  }

  // 強化段階の一覧（図鑑の upgrades）。図鑑にない装備や強化段階がない装備は空。
  function upgradeStagesOf(equip: Equipment): { label: string; materials: CatalogMaterial[] }[] {
    return catalogEntryOf(equip)?.upgrades ?? []
  }

  // 次の強化段階。最大まで強化済みなら undefined。
  function nextUpgradeStageOf(equip: Equipment): { label: string; materials: CatalogMaterial[] } | undefined {
    return upgradeStagesOf(equip)[upgradedCountOf(equip)]
  }

  // 今の強化段階（1つ前に強化した段階）。生産時は undefined。
  function currentUpgradeStageOf(equip: Equipment): { label: string; materials: CatalogMaterial[] } | undefined {
    const count = upgradedCountOf(equip)
    return count > 0 ? upgradeStagesOf(equip)[count - 1] : undefined
  }

  function canUpgradeEquipment(equipmentId: string): boolean {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return false
    const next = nextUpgradeStageOf(equip)
    if (!next) return false
    return canUpgrade(equip, materials, next.materials, equipmentNeededCount(equip))
  }

  function canCancelUpgradeEquipment(equipmentId: string): boolean {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return false
    const current = currentUpgradeStageOf(equip)
    if (!current) return false
    return canCancelUpgrade(equip, materials, current.materials)
  }

  // 強化確認ダイアログ用：次の段階の素材の合計個数と、そろっている種類数・全種類数を返す。
  // 合計個数は必要数個分（複数キャラで使う装備はその人数分）の素材を数える。
  function upgradeDialogInfo(equipmentId: string): { total: number; done: number; kinds: number; needed: number } {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return { total: 0, done: 0, kinds: 0, needed: 1 }
    const next = nextUpgradeStageOf(equip)
    const needed = equipmentNeededCount(equip)
    if (!next) return { total: 0, done: 0, kinds: 0, needed }
    return {
      total: next.materials.reduce((sum, material) => sum + material.required * needed, 0),
      done: next.materials.filter((material) => (materials.find((mat) => mat.name === material.name)?.owned ?? 0) >= material.required * needed).length,
      kinds: next.materials.length,
      needed,
    }
  }

  // 強化取り消し確認ダイアログ用：必要数を返す。
  function cancelUpgradeDialogInfo(equipmentId: string): { needed: number } {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return { needed: 1 }
    return { needed: equipmentNeededCount(equip) }
  }

  function canCancelCraft(equipmentId: string): boolean {
    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) return false
    return canCancel(equip, materials)
  }

  function handleCraftRequest(equipmentId: string, equipmentName: string, character?: string) {
    if (creatingEquipment) return
    if (!canCraftEquipment(equipmentId)) {
      setActionMessage('素材が不足しているため作成できません。')
      return
    }
    const equip = equipment.find((e) => e.id === equipmentId)
    const uncrafted = equip ? uncraftedCharactersOf(equip) : []
    const selected = character !== undefined && uncrafted.includes(character) ? character : uncrafted[0]
    setShowConfirmDialog({ equipmentId, equipmentName, character: selected })
  }

  function confirmCraft() {
    if (!showConfirmDialog || creatingEquipment) return
    const { equipmentId } = showConfirmDialog
    setCreatingEquipment(equipmentId)
    setShowConfirmDialog(null)

    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) {
      setCreatingEquipment(null)
      setActionMessage('装備が見つかりません。')
      return
    }

    const result = applyCraft(equipment, materials, equipmentId, equipmentNeededCount(equip), showConfirmDialog.character)
    if (!result) {
      setCreatingEquipment(null)
      setActionMessage('素材が不足しているため作成できません。')
      return
    }
    setMaterials(result.materials)
    setEquipment(result.equipment)
    setActivityLog((log) => addActivityLog(log, { type: 'craft', name: equip.name, at: new Date().toISOString() }))
    if (equipmentFilter === 'all') {
      setEquipmentFilter('in-progress')
    }

    setCreatingEquipment(null)
    setActionMessage(showConfirmDialog.character ? `${showConfirmDialog.character}の分を作成しました！素材を消費しました。` : '装備を作成しました！素材を消費しました。')
  }

  function cancelCraft() {
    setShowConfirmDialog(null)
  }

  function handleCancelCraftRequest(equipmentId: string, equipmentName: string, character?: string) {
    if (!canCancelCraft(equipmentId)) {
      setActionMessage('この装備は作成取り消しできません。')
      return
    }
    const equip = equipment.find((e) => e.id === equipmentId)
    const recorded = equip ? craftedCharactersOf(equip) : []
    const selected = character !== undefined && recorded.includes(character) ? character : recorded[recorded.length - 1]
    setShowCancelConfirmDialog({ equipmentId, equipmentName, character: selected })
  }

  function confirmCancelCraft() {
    if (!showCancelConfirmDialog || cancellingEquipment) return
    const { equipmentId } = showCancelConfirmDialog
    setCancellingEquipment(equipmentId)
    setShowCancelConfirmDialog(null)

    const equip = equipment.find((e) => e.id === equipmentId)
    if (!equip) {
      setCancellingEquipment(null)
      setActionMessage('装備が見つかりません。')
      return
    }

    const result = applyCancelCraft(equipment, materials, equipmentId, showCancelConfirmDialog.character)
    if (!result) {
      setCancellingEquipment(null)
      setActionMessage('この装備は作成取り消しできません。')
      return
    }
    setMaterials(result.materials)
    setEquipment(result.equipment)

    setCancellingEquipment(null)
    setActionMessage(showCancelConfirmDialog.character ? `${showCancelConfirmDialog.character}の分の作成を取り消しました。素材を返却しました。` : '装備の作成を取り消しました。素材を返却しました。')
  }

  function cancelCancelCraft() {
    setShowCancelConfirmDialog(null)
  }

  function handleUpgradeRequest(equipmentId: string, equipmentName: string) {
    if (upgradingEquipment) return
    if (!canUpgradeEquipment(equipmentId)) {
      setActionMessage('素材が不足しているため強化できません。')
      return
    }
    setShowUpgradeDialog({ equipmentId, equipmentName })
  }

  function confirmUpgrade() {
    if (!showUpgradeDialog || upgradingEquipment) return
    const { equipmentId } = showUpgradeDialog
    setUpgradingEquipment(equipmentId)
    setShowUpgradeDialog(null)

    const equip = equipment.find((e) => e.id === equipmentId)
    const next = equip ? nextUpgradeStageOf(equip) : undefined
    if (!equip || !next) {
      setUpgradingEquipment(null)
      setActionMessage('強化できません。')
      return
    }

    const result = applyUpgrade(equipment, materials, equipmentId, next.materials, equipmentNeededCount(equip))
    if (!result) {
      setUpgradingEquipment(null)
      setActionMessage('素材が不足しているため強化できません。')
      return
    }
    setMaterials(result.materials)
    setEquipment(result.equipment)

    setUpgradingEquipment(null)
    setActionMessage(`装備を強化しました！${next.label}になりました。素材を消費しました。`)
  }

  function cancelUpgrade() {
    setShowUpgradeDialog(null)
  }

  function handleCancelUpgradeRequest(equipmentId: string, equipmentName: string) {
    if (!canCancelUpgradeEquipment(equipmentId)) {
      setActionMessage('この装備は強化取り消しできません。')
      return
    }
    setShowCancelUpgradeDialog({ equipmentId, equipmentName })
  }

  function confirmCancelUpgrade() {
    if (!showCancelUpgradeDialog || cancellingUpgradeEquipment) return
    const { equipmentId } = showCancelUpgradeDialog
    setCancellingUpgradeEquipment(equipmentId)
    setShowCancelUpgradeDialog(null)

    const equip = equipment.find((e) => e.id === equipmentId)
    const current = equip ? currentUpgradeStageOf(equip) : undefined
    if (!equip || !current) {
      setCancellingUpgradeEquipment(null)
      setActionMessage('強化の取り消しができません。')
      return
    }

    const result = applyCancelUpgrade(equipment, materials, equipmentId, current.materials, equipmentNeededCount(equip))
    if (!result) {
      setCancellingUpgradeEquipment(null)
      setActionMessage('強化の取り消しができません。')
      return
    }
    setMaterials(result.materials)
    setEquipment(result.equipment)

    setCancellingUpgradeEquipment(null)
    setActionMessage('装備の強化を取り消しました。素材を返却しました。')
  }

  function cancelCancelUpgrade() {
    setShowCancelUpgradeDialog(null)
  }

  function isAuthRateLimitError(error: unknown): boolean {
    const message = error instanceof Error ? error.message : ''
    const lowerMessage = message.toLowerCase()
    return lowerMessage.includes('rate limit') || lowerMessage.includes('over_email_send_rate_limit') || lowerMessage.includes('too many requests')
  }

  function authErrorMessage(error: unknown, mode: 'login' | 'signup' | 'reset' = 'login'): string {
    const message = error instanceof Error ? error.message : ''
    if (isAuthRateLimitError(error)) return 'メールの送信回数が多すぎます。しばらく時間をおいてからもう一度試してください。'
    if (message.includes('Invalid login credentials')) return 'メールアドレスかパスワードが違います。'
    if (message.includes('User already registered')) return 'このメールアドレスは登録済みです。ログインしてください。'
    if (message.includes('Password should be at least')) return 'パスワードは6文字以上にしてください。'
    if (message.includes('Unable to validate email address')) return 'メールアドレスの形式が正しくありません。'
    if (message.includes('Email not confirmed')) return 'メールアドレスが未確認です。確認メールのリンクを開いてください。'
    if (message.includes('invalid or has expired')) return 'リンクの有効期限が切れています。もう一度「パスワードの再設定」からメールを送ってください。'
    if (mode === 'reset') return 'メールの送信に失敗しました。しばらくしてからもう一度試してください。'
    return 'ログインに失敗しました。しばらくしてからもう一度試してください。'
  }

  function formatAuthCooldown(ms: number): string {
    const totalSeconds = Math.ceil(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return minutes > 0 ? `あと${minutes}分${seconds}秒` : `あと${seconds}秒`
  }

  function closeAuthDialog() {
    setShowAuthDialog(false)
    setAuthNotice('')
    setAuthSignupSent(false)
    setAuthResetSent(false)
    setAuthCooldownUntil(0)
    setAuthCooldownNow(0)
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('authEmail') ?? '').trim()
    const password = String(form.get('authPassword') ?? '')
    if (!email) return
    if (authMode !== 'reset' && !password) return
    setAuthBusy(true)
    setAuthError('')
    try {
      if (authMode === 'reset') {
        await sendPasswordResetEmail(email)
        setAuthNotice('再設定メールを送信しました。メールのリンクを開いてください。')
        setAuthResetSent(true)
        const now = Date.now()
        setAuthCooldownNow(now)
        setAuthCooldownUntil(now + 5 * 60 * 1000)
      } else if (authMode === 'signup') {
        const { needsConfirmation } = await signUpWithEmail(email, password)
        if (needsConfirmation) {
          setSyncMessage('確認メールを送信しました。メールのリンクを開いてからログインしてください。')
          setAuthNotice('確認メールを送信しました。メールのリンクを開いてください。')
          setAuthSignupSent(true)
          const now = Date.now()
          setAuthCooldownNow(now)
          setAuthCooldownUntil(now + 5 * 60 * 1000)
        } else {
          setSyncMessage('登録してログインしました。')
          closeAuthDialog()
        }
      } else {
        await signInWithEmail(email, password)
        setSyncMessage('ログインしました。')
        closeAuthDialog()
      }
    } catch (error) {
      setAuthError(authErrorMessage(error, authMode))
      if (isAuthRateLimitError(error)) {
        const now = Date.now()
        setAuthCooldownNow(now)
        setAuthCooldownUntil(now + 60 * 1000)
      }
    } finally {
      setAuthBusy(false)
    }
  }

  async function submitNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('newPassword') ?? '')
    if (!password) return
    setAuthBusy(true)
    setAuthError('')
    try {
      await updatePassword(password)
      setShowPasswordResetDialog(false)
      setSyncMessage('パスワードを変更しました。')
    } catch (error) {
      setAuthError(authErrorMessage(error))
    } finally {
      setAuthBusy(false)
    }
  }

  async function logout() {
    await signOut()
    autoSaveReadyRef.current = false
    setCloudConnected(false)
    setSyncMessage('ログアウトしました。')
  }

  async function pushToCloud() {
    try {
      await pushToSupabase({ equipment, materials, sets: equipmentSets, huntCounts, pinnedEquipmentIds, bestSetChecks, party: partyCollection, equipmentMemos, activityLog })
      autoSaveReadyRef.current = true
      setCloudConnected(true)
      setSyncMessage('クラウドに保存しました。')
    } catch {
      setSyncMessage('クラウドへの保存に失敗しました。')
    }
  }

  async function pullFromCloud() {
    try {
      const data = await pullFromSupabase()
      autoSaveReadyRef.current = true
      setCloudConnected(true)
      if (!data) {
        setSyncMessage('クラウドに保存されたデータがありません。')
        return
      }
      const migrated = migrateCopyCounts(migrateEquipmentIds(data.equipment, duplicateEquipmentIdMigrations), data.materials)
      setEquipment(migrated.equipment)
      setMaterials(migrated.materials)
      setEquipmentSets(migrateEquipmentSetIds(data.sets, duplicateEquipmentIdMigrations))
      setHuntCounts(data.huntCounts)
      setPinnedEquipmentIds([...new Set(data.pinnedEquipmentIds.map((id) => migrateEquipmentId(id, duplicateEquipmentIdMigrations)))])
      if (data.bestSetChecks && typeof data.bestSetChecks === 'object' && !Array.isArray(data.bestSetChecks)) setBestSetChecks(migrateBestSetChecks(data.bestSetChecks, bestSetCharacterById))
      if (data.equipmentMemos && typeof data.equipmentMemos === 'object' && !Array.isArray(data.equipmentMemos)) setEquipmentMemos(normalizeEquipmentMemos(data.equipmentMemos))
      if (data.activityLog && Array.isArray(data.activityLog)) setActivityLog(normalizeActivityLog(data.activityLog))
      if (data.party) setPartyCollection(migratePartyCollection(data.party))
      setSyncMessage('クラウドから読み込みました。')
    } catch {
      setSyncMessage('クラウドからの読み込みに失敗しました。')
    }
  }

  function formatAutoBackupDate(iso: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  }

  // 履歴の日時を「12/7 09:40」のように短く表示する（端末の時刻で表示）。
  function formatActivityLogDate(iso: string): string {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  }

  function openAutoBackupDialog() {
    const snapshot = readStorage<AutoBackupSnapshot | null>('mho-auto-backup', null)
    if (!snapshot) {
      setBackupMessage('自動保存されたバックアップがありません。')
      return
    }
    setRestoreSnapshot(snapshot)
    setShowAutoBackupDialog(true)
  }

  function confirmAutoBackupRestore() {
    if (!restoreSnapshot) return
    const migratedAutoBackup = migrateCopyCounts(migrateEquipmentIds(restoreSnapshot.equipment.map((item) => ({ ...item, requirements: item.requirements ?? [] })), duplicateEquipmentIdMigrations), restoreSnapshot.materials)
    setEquipment(migratedAutoBackup.equipment)
    setMaterials(migratedAutoBackup.materials)
    if (Array.isArray(restoreSnapshot.sets)) setEquipmentSets(migrateEquipmentSetIds(restoreSnapshot.sets, duplicateEquipmentIdMigrations))
    if (restoreSnapshot.huntCounts && typeof restoreSnapshot.huntCounts === 'object' && !Array.isArray(restoreSnapshot.huntCounts)) setHuntCounts(restoreSnapshot.huntCounts)
    if (Array.isArray(restoreSnapshot.pinnedEquipmentIds)) setPinnedEquipmentIds([...new Set(restoreSnapshot.pinnedEquipmentIds.map((id) => migrateEquipmentId(id, duplicateEquipmentIdMigrations)))])
    if (restoreSnapshot.party) setPartyCollection(migratePartyCollection(restoreSnapshot.party))
    if (restoreSnapshot.bestSetChecks && typeof restoreSnapshot.bestSetChecks === 'object' && !Array.isArray(restoreSnapshot.bestSetChecks)) setBestSetChecks(migrateBestSetChecks(restoreSnapshot.bestSetChecks, bestSetCharacterById))
    if (restoreSnapshot.equipmentMemos && typeof restoreSnapshot.equipmentMemos === 'object' && !Array.isArray(restoreSnapshot.equipmentMemos)) setEquipmentMemos(normalizeEquipmentMemos(Object.fromEntries(Object.entries(restoreSnapshot.equipmentMemos).map(([id, memo]) => [migrateEquipmentId(id, duplicateEquipmentIdMigrations), memo]))))
    if (Array.isArray(restoreSnapshot.activityLog)) setActivityLog(normalizeActivityLog(restoreSnapshot.activityLog))
    setShowAutoBackupDialog(false)
    setBackupMessage('自動保存されたバックアップから復元しました。')
  }

  const renderRecentlyViewed = () => {
    if (recentlyViewed.length === 0) return null
    const entries = recentlyViewed.map((entry) => {
      const item = entry.kind === 'weapon' ? catalogWeapons.find((weapon) => weapon.id === entry.id) : catalogEquipment.find((armor) => armor.id === entry.id)
      return item ? { ...entry, name: item.name } : null
    }).filter((entry): entry is { kind: 'equipment' | 'weapon'; id: string; name: string } => entry !== null)
    if (entries.length === 0) return null
    return (
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">RECENTLY VIEWED</p><h3>最近見た装備</h3></div></div>
        <div className="hunt-list">
          {entries.map((entry) => (
            <article className="hunt-row" key={`${entry.kind}-${entry.id}`} onClick={() => jumpToCatalogEquipment(entry.name)} role="button" tabIndex={0}>
              <div><strong>{entry.name}</strong><small>{entry.kind === 'weapon' ? '武器' : '防具'}</small></div>
            </article>
          ))}
        </div>
      </section>
    )
  }

  function downloadBackup() {
    const backup = JSON.stringify({ version: 1, equipment, materials, sets: equipmentSets, huntCounts, pinnedEquipmentIds, bestSetChecks, party: partyCollection, equipmentMemos, activityLog }, null, 2)
    const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    const now = new Date()
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
    link.download = `mho-wishlist-backup-${stamp}.json`
    link.click()
    URL.revokeObjectURL(url)
    setBackupMessage('バックアップを保存しました。')
  }

  async function restoreBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const backup = JSON.parse(await file.text()) as { equipment?: Equipment[]; materials?: Material[]; sets?: EquipmentSet[]; huntCounts?: Record<string, number>; pinnedEquipmentIds?: string[]; bestSetChecks?: Record<string, boolean>; party?: PartyCollection; equipmentMemos?: Record<string, string>; activityLog?: ActivityLogEntry[] }
      if (!Array.isArray(backup.equipment) || !Array.isArray(backup.materials)) throw new Error('invalid backup')
      const migratedBackup = migrateCopyCounts(migrateEquipmentIds(backup.equipment.map((item) => ({ ...item, requirements: item.requirements ?? [] })), duplicateEquipmentIdMigrations), backup.materials)
      setEquipment(migratedBackup.equipment)
      setMaterials(migratedBackup.materials)
      if (Array.isArray(backup.sets)) setEquipmentSets(migrateEquipmentSetIds(backup.sets, duplicateEquipmentIdMigrations))
      if (backup.huntCounts && typeof backup.huntCounts === 'object' && !Array.isArray(backup.huntCounts)) setHuntCounts(backup.huntCounts)
      if (Array.isArray(backup.pinnedEquipmentIds)) setPinnedEquipmentIds([...new Set(backup.pinnedEquipmentIds.map((id) => migrateEquipmentId(id, duplicateEquipmentIdMigrations)))])
      if (backup.bestSetChecks && typeof backup.bestSetChecks === 'object' && !Array.isArray(backup.bestSetChecks)) setBestSetChecks(migrateBestSetChecks(backup.bestSetChecks, bestSetCharacterById))
      if (backup.party) setPartyCollection(migratePartyCollection(backup.party))
      if (backup.equipmentMemos && typeof backup.equipmentMemos === 'object' && !Array.isArray(backup.equipmentMemos)) setEquipmentMemos(normalizeEquipmentMemos(Object.fromEntries(Object.entries(backup.equipmentMemos).map(([id, memo]) => [migrateEquipmentId(id, duplicateEquipmentIdMigrations), memo]))))
      if (Array.isArray(backup.activityLog)) setActivityLog(normalizeActivityLog(backup.activityLog))
      setBackupMessage('バックアップを復元しました。')
    } catch {
      setBackupMessage('復元できませんでした。MHO Wishlistのバックアップファイルを選択してください。')
    } finally {
      event.target.value = ''
    }
  }

  const authCooldownRemainingMs = authCooldownUntil > 0 ? Math.max(0, authCooldownUntil - authCooldownNow) : 0
  const authCooldownActive = authCooldownRemainingMs > 0
  let authSubmitLabel = authMode === 'login' ? 'ログイン' : authMode === 'reset' ? '再設定メールを送信する' : '登録する'
  if (authBusy) {
    authSubmitLabel = '処理中...'
  } else if (authCooldownActive) {
    authSubmitLabel = authMode === 'login' ? `ログイン（${formatAuthCooldown(authCooldownRemainingMs)}）` : authMode === 'reset' ? authResetSent ? `再設定メールを送信しました（${formatAuthCooldown(authCooldownRemainingMs)}）` : `送信する（${formatAuthCooldown(authCooldownRemainingMs)}）` : authSignupSent ? `確認メールを送信しました（${formatAuthCooldown(authCooldownRemainingMs)}）` : `登録する（${formatAuthCooldown(authCooldownRemainingMs)}）`
  } else if (authMode === 'signup' && authSignupSent) {
    authSubmitLabel = '確認メールをもう一度送る'
  } else if (authMode === 'reset' && authResetSent) {
    authSubmitLabel = '再設定メールをもう一度送る'
  }

  // ウィッシュリストの装備1行。characterContext を渡すと、そのキャラの分の作成済みかどうかを表示し、
  // 作成・取り消しのときにそのキャラの分として扱う（キャラ別の欄で使う）。渡さない場合は今まで通り。
  const renderEquipmentRow = (item: Equipment, characterContext?: string) => (
    <article className="equipment-row" key={item.id}>
      <div className="equipment-icon">{item.icon}</div>
      <div className="equipment-info">
        {editingEquipment?.id === item.id ? (
          <form className="edit-form" onSubmit={saveEquipmentEdit}>
            <input name="editEquipmentName" defaultValue={editingEquipment.name} placeholder="装備名" required />
            <input name="editEquipmentType" defaultValue={editingEquipment.type} placeholder="武器種・防具種" required />
            <button type="submit">保存</button>
            <button type="button" onClick={() => setEditingEquipment(null)}>キャンセル</button>
          </form>
        ) : (
          <>
            <button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(item.name)}><strong>{item.name}</strong></button>
            <small>{item.type} ・ {item.progress === 100 ? '作成完了' : '素材収集中'}{canCraftEquipment(item.id) && ' ・ 作成可能'}{characterContext === undefined ? copiesLabelOf(item) : ''}</small>
            {characterContext !== undefined && (
              <small className={isCraftedFor(item, characterContext) ? 'piece-created' : ''}>{characterContext}の分：{isCraftedFor(item, characterContext) ? '作成済み ✓' : '未作成'}{!isCraftedFor(item, characterContext) && unrecordedCraftedCountOf(item) > 0 ? '（未記録の作成済み分があります）' : ''}</small>
            )}
            {equipmentViewMode === 'all' && bestSetCharactersOf(item).length > 0 && (
              <span className="wishlist-character-icons" title={`最強装備：${bestSetCharactersOf(item).join('・')}`}>
                {bestSetCharactersOf(item).slice(0, 3).flatMap((character) => (characterImages[character] ?? []).map((src, index) => (
                  <button key={`${character}-${index}`} type="button" className="wishlist-character-icon-button" title={`${character}の欄を見る`} aria-label={`${character}の欄を見る`} onClick={() => goToEquipmentCharacter(character)}>
                    <img className="wishlist-character-icon" src={src} alt={character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
                  </button>
                )))}
                {bestSetCharactersOf(item).length > 3 && (<span className="wishlist-character-more">他{bestSetCharactersOf(item).length - 3}人</span>)}
              </span>
            )}
            {bestSetTargetsOfEquipment(item).length > 0 && (
              <span className="wishlist-targets">
                {bestSetTargetsOfEquipment(item).map((target) => (
                  <span key={target} className={`best-set-target best-set-target-${target}`}>{bestSetTargetLabel[target]}</span>
                ))}
              </span>
            )}
          </>
        )}
        <div className="requirements">
          必要素材{item.requirements.length > 0 ? `（${item.requirements.length}種）` : '' }:
          {item.requirements.length === 0 ? (
            <span className="requirement-empty">未設定</span>
          ) : (
            item.requirements.map((requirement) => {
              const material = getMaterial(requirement.materialId)
              const isComplete = (material?.owned ?? 0) >= requirement.required
              return (
                <span className={isComplete ? 'requirement complete' : 'requirement missing'} key={requirement.materialId}>
                  {material ? (
                    <>
                      <button type="button" className="requirement-button" title="押すと所持数が1増えます" aria-label={`${material.name}の所持数を1増やす`} onClick={() => incrementMaterialOwned(material.id)}>
                        {material.name} {material.owned}/{requirement.required}
                      </button>
                      <button type="button" className="requirement-step-button" title="所持数を1減らす" aria-label={`${material.name}の所持数を1減らす`} disabled={material.owned === 0} onClick={() => decrementMaterialOwned(material.id)}>−</button>
                    </>
                  ) : (
                    <>削除済み素材 {requirement.required}</>
                  )}
                  <button type="button" aria-label="必要素材を削除" onClick={() => removeRequirement(item.id, requirement.materialId)}>×</button>
                </span>
              )
            })
          )}
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${item.progress}%` }} />
        </div>
        {item.requirements.length > 0 && <small>素材 {item.requirements.filter((requirement) => (getMaterial(requirement.materialId)?.owned ?? 0) >= requirement.required).length}/{item.requirements.length}種そろった</small>}
        <label className="inline-control">
          進捗
          <input aria-label={`${item.name}の進捗`} type="number" min="0" max="100" value={item.progress} onChange={(event) => updateEquipmentProgress(item.id, Number(event.target.value))} />
          %
        </label>
        <form className="requirement-form" onSubmit={(event) => addRequirement(event, item.id)}>
          <select name="materialId" defaultValue="" required>
            <option value="" disabled>必要素材を追加</option>
            {materials.map((material) => (
              <option key={material.id} value={material.id}>{material.name}</option>
            ))}
          </select>
          <input name="required" type="number" min="1" placeholder="必要数" required />
          <button type="submit">追加</button>
        </form>
        {isEquipmentComplete(item) && upgradeStagesOf(item).length > 0 && (
          <div className="upgrade-section">
            <small>強化：現在 {currentUpgradeStageOf(item)?.label ?? '生産時'}{nextUpgradeStageOf(item) ? ` → 次は ${nextUpgradeStageOf(item)?.label}` : '（最大まで強化済み）'}{equipmentNeededCount(item) > 1 ? `（必要数 ${equipmentNeededCount(item)}個分）` : ''}</small>
            {nextUpgradeStageOf(item) && (
              <div className="requirements">
                次の強化素材:
                {nextUpgradeStageOf(item)?.materials.map((stageMaterial) => {
                  const material = materials.find((mat) => mat.name === stageMaterial.name)
                  const needed = stageMaterial.required * equipmentNeededCount(item)
                  const owned = material?.owned ?? 0
                  return (
                    <span className={owned >= needed ? 'requirement complete' : 'requirement missing'} key={stageMaterial.name}>
                      {stageMaterial.name} {owned}/{needed}
                    </span>
                  )
                })}
              </div>
            )}
            {!nextUpgradeStageOf(item) && <small>最大まで強化済みです。</small>}
            {canUpgradeEquipment(item.id) && (
              <button type="button" className="upgrade-button" onClick={() => handleUpgradeRequest(item.id, item.name)} disabled={upgradingEquipment === item.id} aria-label={`${item.name}を強化`}>
                {upgradingEquipment === item.id ? '処理中...' : '⬆ 強化する'}
              </button>
            )}
            {canCancelUpgradeEquipment(item.id) && (
              <button type="button" className="unupgrade-button" onClick={() => handleCancelUpgradeRequest(item.id, item.name)} disabled={cancellingUpgradeEquipment === item.id} aria-label={`${item.name}の強化を取り消す`}>
                {cancellingUpgradeEquipment === item.id ? '処理中...' : '× 強化を取り消す'}
              </button>
            )}
          </div>
        )}
        <div className="equipment-memo">
          {editingMemoId === item.id ? (
            <form className="memo-form" onSubmit={(event) => { event.preventDefault(); saveEquipmentMemo(item.id) }}>
              <input aria-label={`${item.name}のメモ`} value={memoDraft} onChange={(event) => setMemoDraft(event.target.value)} placeholder="メモを書く（例：あとで作る）" maxLength={100} />
              <button type="submit">保存</button>
              <button type="button" onClick={() => setEditingMemoId(null)}>キャンセル</button>
            </form>
          ) : equipmentMemos[item.id] ? (
            <>
              <small className="memo-text">メモ：{equipmentMemos[item.id]}</small>
              <button type="button" className="link-button" onClick={() => { setEditingMemoId(item.id); setMemoDraft(equipmentMemos[item.id]) }}>編集</button>
              <button type="button" className="link-button" onClick={() => deleteEquipmentMemo(item.id)}>削除</button>
            </>
          ) : (
            <button type="button" className="link-button" onClick={() => { setEditingMemoId(item.id); setMemoDraft('') }}>メモを書く</button>
          )}
        </div>
      </div>
      <strong className="progress-value">{item.progress}%</strong>
      {canCraftEquipment(item.id) && (
        <button
          type="button"
          className="craft-button"
          onClick={() => handleCraftRequest(item.id, item.name, characterContext)}
          disabled={creatingEquipment === item.id}
          aria-label={`${item.name}を作成`}
        >
          {creatingEquipment === item.id ? '処理中...' : '✓ 作成する'}
        </button>
      )}
      {canCancelCraft(item.id) && (
        <button
          type="button"
          className="uncraft-button"
          onClick={() => handleCancelCraftRequest(item.id, item.name, characterContext)}
          disabled={cancellingEquipment === item.id}
          aria-label={`${item.name}の作成を取り消す`}
        >
          {cancellingEquipment === item.id ? '処理中...' : '× 取り消し'}
        </button>
      )}
      <button type="button" className="edit-button" aria-label={`${item.name}を編集`} onClick={() => setEditingEquipment({ id: item.id, name: item.name, type: item.type })}>✎ 編集</button>
      <button type="button" className={pinnedEquipmentIds.includes(item.id) ? 'pin-button pinned' : 'pin-button'} aria-label={pinnedEquipmentIds.includes(item.id) ? `${item.name}のピン留めを外す` : `${item.name}をピン留めする`} onClick={() => togglePin(item.id)}>{pinnedEquipmentIds.includes(item.id) ? '📌 ピン留め中' : '📌 ピン留め'}</button>
      <button type="button" className={compareWishlistIds.includes(item.id) ? 'compare-button selected' : 'compare-button'} aria-label={compareWishlistIds.includes(item.id) ? `${item.name}の比較を外す` : `${item.name}を比較に追加`} onClick={() => toggleWishlistCompare(item.id)}>{compareWishlistIds.includes(item.id) ? '✓ 比べる' : '比べる'}</button>
      <button type="button" className="remove-button" aria-label={`${item.name}を削除`} onClick={() => removeEquipment(item.id)}>×</button>
    </article>
  )

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon">⚔</span><div><h1>MHO <span>WISHLIST</span></h1><small>HUNTER'S WORKSPACE</small></div></div>
      <p className="nav-label">MENU</p>
      <nav>{navItems.map((item) => (<a key={item.label} className={page === item.page ? 'nav-item active' : 'nav-item'} href={`#${item.page}`} onClick={(event) => { event.preventDefault(); goToPage(item.page) }}>{item.icon} <span>{item.label}</span></a>))}</nav>
      <div className="sidebar-bottom"><a className={page === 'home' ? 'nav-item active' : 'nav-item'} href="#home" onClick={(event) => { event.preventDefault(); goToPage('home') }}>⚙ <span>設定</span></a><small>PERSONAL EDITION</small><small>VERSION 0.1.0</small></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><p className="eyebrow">HUNTER'S DASHBOARD</p><h2>{pageNames[page]}</h2></div><div className="top-actions"><span className="sync-status">{authUserEmail && cloudConnected ? '● クラウドに保存中' : '● この端末に保存中'}</span>{isSupabaseConfigured() && (authUserEmail ? <><span className="auth-email">{authUserEmail}</span><button className="backup-button" onClick={pushToCloud}>☁ 保存</button><button className="backup-button" onClick={pullFromCloud}>☁ 読込</button><button className="backup-button" onClick={logout}>ログアウト</button></> : <button className="backup-button" onClick={() => { setAuthMode('login'); setAuthError(''); setAuthNotice(''); setAuthSignupSent(false); setAuthResetSent(false); setAuthCooldownUntil(0); setAuthCooldownNow(0); setShowAuthDialog(true) }}>☁ ログイン</button>)}<button className="backup-button" onClick={downloadBackup}>↓ バックアップ</button><button className="backup-button" onClick={() => backupInputRef.current?.click()}>↑ 復元</button><button className="backup-button" onClick={openAutoBackupDialog}>↺ 自動バックアップから復元</button><input ref={backupInputRef} className="backup-input" type="file" accept="application/json,.json" onChange={restoreBackup} /><button className="icon-button" aria-label="設定">⚙</button></div></header>
      {(backupMessage || actionMessage || syncMessage) && (
        <div className="messages-container">
          {backupMessage && <p className="backup-message" role="status">{backupMessage}</p>}
          {actionMessage && <p className="action-message" role="status">{actionMessage}</p>}
          {syncMessage && <p className="backup-message" role="status">{syncMessage}</p>}
        </div>
      )}
      {showConfirmDialog && (
        <div className="dialog-overlay" onClick={cancelCraft}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>装備を作成しますか？</h3>
            <p>{(() => { const info = craftDialogInfo(showConfirmDialog.equipmentId); if (info.needed <= 1) return `${showConfirmDialog.equipmentName}を作成すると、必要素材（合計 ${info.total}個）を消費します。素材が ${info.done}/${info.kinds}種そろった状態 → 作成完了になります。`; return `${showConfirmDialog.equipmentName}を1個作成すると、必要素材（合計 ${info.total}個）を消費します。作成済みが ${info.crafted}個 → ${info.crafted + 1}個になります（必要数 ${info.needed}個）。${info.crafted + 1 >= info.needed ? 'これで全部そろいます。' : ''}${showConfirmDialog.character ? `${showConfirmDialog.character}の分として記録します。` : ''}` })()}</p>
            {(() => {
              const equip = equipment.find((e) => e.id === showConfirmDialog.equipmentId)
              const uncrafted = equip ? uncraftedCharactersOf(equip) : []
              if (uncrafted.length <= 1) return null
              return (
                <div className="dialog-select-label">誰の分を作成しますか
                  <div className="dialog-character-buttons" role="group" aria-label="誰の分を作成するか">
                    {uncrafted.map((character) => {
                      const selected = (showConfirmDialog.character ?? uncrafted[0]) === character
                      return (
                        <button key={character} type="button" className={`dialog-character-button${selected ? ' selected' : ''}`} aria-pressed={selected} onClick={() => setShowConfirmDialog({ ...showConfirmDialog, character })}>
                          {(characterImages[character] ?? []).map((src, index) => (<img key={index} className="dialog-character-icon" src={src} alt={character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />))}
                          <span>{character}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmCraft} disabled={!!creatingEquipment}>
                {creatingEquipment ? '処理中...' : 'はい'}
              </button>
              <button className="dialog-button cancel" onClick={cancelCraft} disabled={!!creatingEquipment}>
                いいえ
              </button>
            </div>
          </div>
        </div>
      )}
      {showCancelConfirmDialog && (
        <div className="dialog-overlay" onClick={cancelCancelCraft}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>装備の作成を取り消しますか？</h3>
            <p>{(() => { const info = cancelDialogInfo(showCancelConfirmDialog.equipmentId); if (info.needed <= 1) return `${showCancelConfirmDialog.equipmentName}の作成を取り消すと、消費した素材が返却されます。`; return `${showCancelConfirmDialog.equipmentName}の作成を1個分取り消すと、${showCancelConfirmDialog.character ? `${showCancelConfirmDialog.character}の分の記録を外して、` : ''}1個分の素材が返却されます。（作成済み ${info.crafted}個 → ${info.crafted - 1}個、必要数 ${info.needed}個）` })()}</p>
            {(() => {
              const equip = equipment.find((e) => e.id === showCancelConfirmDialog.equipmentId)
              const recorded = equip ? craftedCharactersOf(equip) : []
              if (recorded.length <= 1) return null
              return (
                <div className="dialog-select-label">誰の分を取り消しますか
                  <div className="dialog-character-buttons" role="group" aria-label="誰の分を取り消すか">
                    {recorded.map((character) => {
                      const selected = (showCancelConfirmDialog.character ?? recorded[recorded.length - 1]) === character
                      return (
                        <button key={character} type="button" className={`dialog-character-button${selected ? ' selected' : ''}`} aria-pressed={selected} onClick={() => setShowCancelConfirmDialog({ ...showCancelConfirmDialog, character })}>
                          {(characterImages[character] ?? []).map((src, index) => (<img key={index} className="dialog-character-icon" src={src} alt={character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />))}
                          <span>{character}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })()}
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmCancelCraft} disabled={!!cancellingEquipment}>
                {cancellingEquipment ? '処理中...' : 'はい'}
              </button>
              <button className="dialog-button cancel" onClick={cancelCancelCraft} disabled={!!cancellingEquipment}>
                いいえ
              </button>
            </div>
          </div>
        </div>
      )}
      {showUpgradeDialog && (
        <div className="dialog-overlay" onClick={cancelUpgrade}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>装備を強化しますか？</h3>
            <p>{(() => { const equip = equipment.find((e) => e.id === showUpgradeDialog.equipmentId); const next = equip ? nextUpgradeStageOf(equip) : undefined; const info = upgradeDialogInfo(showUpgradeDialog.equipmentId); if (!next) return '強化できません。'; if (info.needed <= 1) return `${showUpgradeDialog.equipmentName}を${next.label}に強化すると、必要素材（合計 ${info.total}個）を消費します。素材が ${info.done}/${info.kinds}種そろっています。`; return `${showUpgradeDialog.equipmentName}を${next.label}に強化すると、必要素材（合計 ${info.total}個、必要数 ${info.needed}個分）を消費します。素材が ${info.done}/${info.kinds}種そろっています。` })()}</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmUpgrade} disabled={!!upgradingEquipment}>
                {upgradingEquipment ? '処理中...' : 'はい'}
              </button>
              <button className="dialog-button cancel" onClick={cancelUpgrade} disabled={!!upgradingEquipment}>
                いいえ
              </button>
            </div>
          </div>
        </div>
      )}
      {showCancelUpgradeDialog && (
        <div className="dialog-overlay" onClick={cancelCancelUpgrade}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>装備の強化を取り消しますか？</h3>
            <p>{(() => { const equip = equipment.find((e) => e.id === showCancelUpgradeDialog.equipmentId); const current = equip ? currentUpgradeStageOf(equip) : undefined; const info = cancelUpgradeDialogInfo(showCancelUpgradeDialog.equipmentId); if (!current) return '強化の取り消しができません。'; if (info.needed <= 1) return `${showCancelUpgradeDialog.equipmentName}の${current.label}への強化を取り消すと、消費した素材が返却されます。`; return `${showCancelUpgradeDialog.equipmentName}の${current.label}への強化を1段階分取り消すと、1段階分の素材（必要数 ${info.needed}個分）が返却されます。` })()}</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmCancelUpgrade} disabled={!!cancellingUpgradeEquipment}>
                {cancellingUpgradeEquipment ? '処理中...' : 'はい'}
              </button>
              <button className="dialog-button cancel" onClick={cancelCancelUpgrade} disabled={!!cancellingUpgradeEquipment}>
                いいえ
              </button>
            </div>
          </div>
        </div>
      )}
      {showHuntDialog && (
        <div className="dialog-overlay" onClick={cancelHunt}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>{showHuntDialog.monsterName}を討伐しましたか？</h3>
            <p>手に入れた素材だけ「+1」を押してください。落とす素材（{showHuntDialog.materials.length}種）</p>
            <div className="requirements">
              {showHuntDialog.materials.map((materialName) => {
                const stock = materials.find((material) => material.name === materialName)
                return (
                  <span className="requirement" key={materialName}>
                    {materialName}（所持 {stock?.owned ?? 0}）
                    <button type="button" className="requirement-step-button" title="所持数を1増やす" aria-label={`${materialName}の所持数を1増やす`} onClick={() => incrementHuntMaterial(materialName)}>+1</button>
                  </span>
                )
              })}
            </div>
            <div className="dialog-actions">
              <button className="dialog-button cancel" onClick={addAllHuntMaterials}>全部まとめて+1</button>
              <button className="dialog-button confirm" onClick={confirmHuntCount}>討伐を記録する</button>
              <button className="dialog-button cancel" onClick={cancelHunt}>キャンセル</button>
            </div>
            <p><button type="button" className="link-button" onClick={resetHuntCount}>討伐回数をリセットする</button></p>
          </div>
        </div>
      )}
      {showZeroRequiredDialog && (
        <div className="dialog-overlay" onClick={() => setShowZeroRequiredDialog(false)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>必要数0の素材を削除しますか？</h3>
            <p>必要数が0の素材{zeroRequiredMaterials.length}件を削除します。{zeroRequiredMaterials.slice(0, 5).map((item) => item.name).join('、')}{zeroRequiredMaterials.length > 5 ? '…' : ''}</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={removeZeroRequiredMaterials}>はい</button>
              <button className="dialog-button cancel" onClick={() => setShowZeroRequiredDialog(false)}>いいえ</button>
            </div>
          </div>
        </div>
      )}
      {showDeleteSetDialog && (
        <div className="dialog-overlay" onClick={() => setShowDeleteSetDialog(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>{showDeleteSetDialog.setName}（{showDeleteSetDialog.memberCount}部位）を削除しますか？</h3>
            <p>セットを削除しても、セットに入っている装備はウィッシュリストに残ります。</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmDeleteSet}>はい</button>
              <button className="dialog-button cancel" onClick={() => setShowDeleteSetDialog(null)}>いいえ</button>
            </div>
          </div>
        </div>
      )}
      {pendingPartyCopy && (
        <div className="dialog-overlay" onClick={() => setPendingPartyCopy(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>「{pendingPartyCopy.name}」を自分のパーティにコピーしますか？</h3>
            <p>今のパーティ（{activePartyName}）の内容は上書きされます。最強装備・絵装・Buddy は未選択になります。</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmPartyCopy}>はい</button>
              <button className="dialog-button cancel" onClick={() => setPendingPartyCopy(null)}>いいえ</button>
            </div>
          </div>
        </div>
      )}
      {pendingPartyDeleteIndex !== null && (
        <div className="dialog-overlay" onClick={() => setPendingPartyDeleteIndex(null)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>「{partyCollection.parties[pendingPartyDeleteIndex]?.name ?? ''}」を削除しますか？</h3>
            <p>削除したパーティは元に戻せません。</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmPartyDelete}>はい</button>
              <button className="dialog-button cancel" onClick={() => setPendingPartyDeleteIndex(null)}>いいえ</button>
            </div>
          </div>
        </div>
      )}
      {showAutoBackupDialog && restoreSnapshot && (
        <div className="dialog-overlay" onClick={() => setShowAutoBackupDialog(false)}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>自動保存されたバックアップから復元しますか？</h3>
            <p>保存日時：{formatAutoBackupDate(restoreSnapshot.savedAt)}。今のデータは上書きされます。</p>
            <div className="dialog-actions">
              <button className="dialog-button confirm" onClick={confirmAutoBackupRestore}>はい</button>
              <button className="dialog-button cancel" onClick={() => setShowAutoBackupDialog(false)}>いいえ</button>
            </div>
          </div>
        </div>
      )}
      {showAuthDialog && (
        <div className="dialog-overlay" onClick={closeAuthDialog}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>{authMode === 'login' ? 'ログイン' : authMode === 'reset' ? 'パスワードの再設定' : '新規登録'}</h3>
            {authMode === 'reset' ? <p>登録したメールアドレスを入力してください。パスワードを再設定するためのメールを送ります。</p> : <p>メールアドレスとパスワードで{authMode === 'login' ? 'ログイン' : '登録'}します。クラウド保存はログイン中の自分のデータだけに使えます。</p>}
            <form onSubmit={submitAuth}>
              <input type="email" name="authEmail" placeholder="メールアドレス" required autoComplete="email" />
              {authMode !== 'reset' && (<div className="password-row">
                <input type={showPassword ? 'text' : 'password'} name="authPassword" placeholder="パスワード（6文字以上）" required minLength={6} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} />
                <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'パスワードを隠す' : 'パスワードを表示する'}>{showPassword ? '🙈' : '👁'}</button>
              </div>)}
              {authError && <p className="dialog-error">{authError}</p>}
              {(authMode === 'signup' || authMode === 'reset') && authNotice && <p className="dialog-notice">{authNotice}</p>}
              <div className="dialog-actions">
                <button type="submit" className="dialog-button confirm" disabled={authBusy || authCooldownActive}>{authSubmitLabel}</button>
                <button type="button" className="dialog-button cancel" onClick={closeAuthDialog} disabled={authBusy}>キャンセル</button>
              </div>
            </form>
            <p className="dialog-switch">{authMode === 'login' ? <>アカウントがない方は <button type="button" className="link-button" onClick={() => { setAuthMode('signup'); setAuthError('') }}>新規登録はこちら</button><br />パスワードを忘れた方は <button type="button" className="link-button" onClick={() => { setAuthMode('reset'); setAuthError('') }}>パスワードの再設定はこちら</button></> : authMode === 'reset' ? <>ログイン画面に戻る方は <button type="button" className="link-button" onClick={() => { setAuthMode('login'); setAuthError('') }}>ログインはこちら</button></> : <>アカウントがある方は <button type="button" className="link-button" onClick={() => { setAuthMode('login'); setAuthError('') }}>ログインはこちら</button></>}</p>
          </div>
        </div>
      )}
      {showPasswordResetDialog && (
        <div className="dialog-overlay" onClick={() => { setShowPasswordResetDialog(false); setAuthError('') }}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <h3>新しいパスワードの設定</h3>
            <p>メールのリンクから戻ってきました。新しいパスワードを入力してください。</p>
            <form onSubmit={submitNewPassword}>
              <div className="password-row">
                <input type={showPassword ? 'text' : 'password'} name="newPassword" placeholder="新しいパスワード（6文字以上）" required minLength={6} autoComplete="new-password" />
                <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'パスワードを隠す' : 'パスワードを表示する'}>{showPassword ? '🙈' : '👁'}</button>
              </div>
              {authError && <p className="dialog-error">{authError}</p>}
              <div className="dialog-actions">
                <button type="submit" className="dialog-button confirm" disabled={authBusy}>{authBusy ? '処理中...' : 'パスワードを変更する'}</button>
                <button type="button" className="dialog-button cancel" onClick={() => { setShowPasswordResetDialog(false); setAuthError('') }} disabled={authBusy}>キャンセル</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {page === 'home' && (<><section className="welcome"><div><p className="eyebrow gold">HUNTER'S RECORD</p><h2>狩猟の準備を、<br />ここから始めよう。</h2><p>装備の目標も、素材の収集状況も、すべてここで管理。</p></div><div className="welcome-emblem">⚔</div></section>
      {nergiganteStatus.state !== 'ended' && (
        <section className="nergigante-banner" role="status">
          <div>
            <p className="eyebrow gold">LIMITED EVENT</p>
            {nergiganteStatus.state === 'before' ? (<>
              <h3>{nergiganteStatus.daysLeft > 0 ? `ネルギガンテ襲来まであと${nergiganteStatus.daysLeft}日` : 'ネルギガンテ襲来まであと少し'}</h3>
              <p>{nergiganteStatus.daysLeft > 0 ? '2026年12月4日（金）正午から、イベント「ネルギガンテ襲来」が始まります。' : `本日正午に解禁！あと約${nergiganteStatus.hoursLeft}時間です。`}</p>
            </>) : (<>
              <h3>ネルギガンテ襲来 開催中！</h3>
              <p>イベントは2026年12月17日（木）まで。ネルギガンテを討伐して素材を集めよう。</p>
            </>)}
          </div>
          <div className="nergigante-emblem">✦</div>
        </section>
      )}
      <section className={hasUrgentEventDeadline ? 'panel event-deadline-panel event-deadline-urgent' : 'panel event-deadline-panel'}>
        <div className="panel-heading"><div><p className="eyebrow">LIMITED TIME</p><h3>イベント・シーズンの期限</h3></div>{hasUrgentEventDeadline && <span className="event-urgent-badge">まもなく終了</span>}</div>
        <ul className="event-deadline-list">
          {[{ name: 'イベント「ネルギガンテ襲来」', endLabel: '12月17日', end: nergiganteEventEnd }, { name: 'シーズン0', endLabel: '12月25日', end: season0End }].map((entry) => {
            const daysLeft = daysUntil(entry.end, new Date())
            return (
              <li key={entry.name} className={daysLeft >= 0 && daysLeft <= 3 ? 'event-deadline-urgent-item' : ''}>
                <span><strong>{entry.name}</strong><small>{entry.endLabel}まで</small></span>
                {daysLeft < 0 ? <span className="event-ended">終了しました</span> : daysLeft === 0 ? <span className="event-urgent">まもなく終了：本日まで</span> : daysLeft <= 3 ? <span className="event-urgent">まもなく終了：あと{daysLeft}日</span> : <span className="event-days-left">あと{daysLeft}日</span>}
              </li>
            )
          })}
        </ul>
        {notificationPermission !== 'unsupported' && (
          <div className="event-notification-row">
            {notificationPermission === 'granted' ? <span className="event-notification-on">通知オン：期限が近づいたらお知らせします</span> : notificationPermission === 'default' ? <button type="button" className="event-notification-button" onClick={() => { void Notification.requestPermission().then((permission) => setNotificationPermission(permission)) }}>通知をオンにする</button> : null}
          </div>
        )}
      </section>
      {activityLog.length > 0 && (
        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h3>最近の記録</h3></div></div>
          <ul className="event-deadline-list">
            {activityLog.slice(0, 5).map((entry) => (
              <li key={`${entry.type}-${entry.at}-${entry.name}`}>
                <span><strong>{entry.type === 'craft' ? `${entry.name}を作成` : `${entry.name}を討伐`}</strong></span>
                <span className="event-days-left">{formatActivityLogDate(entry.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="panel global-search-panel">
        <div className="panel-heading"><div><p className="eyebrow">GLOBAL SEARCH</p><h3>全体検索</h3></div></div>
        <div className="list-tools"><label>⌕ <input aria-label="全体検索" value={globalSearchQuery} onChange={(event) => setGlobalSearchQuery(event.target.value)} placeholder="装備・武器・素材・モンスター・スキルを検索" /></label></div>
        {globalSearchResults !== null && (
          <div className="global-search-results">
            {globalSearchTotal === 0 && <p className="empty-state">該当するものはありません。</p>}
            {globalSearchResults.equipment.length > 0 && (
              <div className="global-search-group">
                <h4>装備（{globalSearchResults.equipment.length}件）</h4>
                <div className="requirements">
                  {globalSearchResults.equipment.slice(0, 5).map((item) => (<span className="requirement" key={item.id}><button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(item.name)}>{item.name}</button></span>))}
                </div>
                {globalSearchResults.equipment.length > 5 && <button type="button" className="link-button" onClick={() => { setCatalogSkillQuery(''); setCatalogFilter('all'); setCatalogQuery(globalSearchTerm); goToPage('catalog') }}>もっと見る →</button>}
              </div>
            )}
            {globalSearchResults.weapons.length > 0 && (
              <div className="global-search-group">
                <h4>武器（{globalSearchResults.weapons.length}件）</h4>
                <div className="requirements">
                  {globalSearchResults.weapons.slice(0, 5).map((item) => (<span className="requirement" key={item.id}><button type="button" className="link-button" onClick={() => { setWeaponCatalogFilter('all'); setWeaponCatalogAttribute('all'); setWeaponCatalogQuery(item.name); goToPage('weapon-catalog') }}>{item.name}</button></span>))}
                </div>
                {globalSearchResults.weapons.length > 5 && <button type="button" className="link-button" onClick={() => { setWeaponCatalogFilter('all'); setWeaponCatalogAttribute('all'); setWeaponCatalogQuery(globalSearchTerm); goToPage('weapon-catalog') }}>もっと見る →</button>}
              </div>
            )}
            {globalSearchResults.materials.length > 0 && (
              <div className="global-search-group">
                <h4>素材（{globalSearchResults.materials.length}件）</h4>
                <div className="requirements">
                  {globalSearchResults.materials.slice(0, 5).map((item) => (<span className="requirement" key={item.id}><button type="button" className="link-button" onClick={() => { setMaterialCatalogQuery(item.name); goToPage('material-catalog') }}>{item.name}</button></span>))}
                </div>
                {globalSearchResults.materials.length > 5 && <button type="button" className="link-button" onClick={() => { setMaterialCatalogQuery(globalSearchTerm); goToPage('material-catalog') }}>もっと見る →</button>}
              </div>
            )}
            {globalSearchResults.monsters.length > 0 && (
              <div className="global-search-group">
                <h4>モンスター（{globalSearchResults.monsters.length}件）</h4>
                <div className="requirements">
                  {globalSearchResults.monsters.slice(0, 5).map((item) => (<span className="requirement" key={item.id}><button type="button" className="link-button" onClick={() => jumpToMonster(item.name)}>{item.name}</button></span>))}
                </div>
                {globalSearchResults.monsters.length > 5 && <button type="button" className="link-button" onClick={() => { setMonsterCatalogFilter('all'); setMonsterWeaknessFilter('all'); setMonsterCatalogQuery(globalSearchTerm); goToPage('monster-catalog') }}>もっと見る →</button>}
              </div>
            )}
            {globalSearchResults.skills.length > 0 && (
              <div className="global-search-group">
                <h4>スキル（{globalSearchResults.skills.length}件）</h4>
                <div className="requirements">
                  {globalSearchResults.skills.slice(0, 5).map((entry) => (<span className="requirement" key={entry.skillName}><button type="button" className="link-button" onClick={() => { setSkillCatalogQuery(entry.skillName); goToPage('skill-catalog') }}>{entry.skillName}</button></span>))}
                </div>
                {globalSearchResults.skills.length > 5 && <button type="button" className="link-button" onClick={() => { setSkillCatalogQuery(globalSearchTerm); goToPage('skill-catalog') }}>もっと見る →</button>}
              </div>
            )}
          </div>
        )}
      </section>
      <section className="stats-grid"><article className="stat-card" onClick={() => goToPage('equipment')} role="button" tabIndex={0}><span className="stat-icon">☆</span><p>ウィッシュリスト</p><strong>{equipment.length}<span> 件</span></strong><small>登録した目標装備</small></article><article className="stat-card" onClick={() => { setEquipmentFilter('complete'); goToPage('equipment') }} role="button" tabIndex={0}><span className="stat-icon">⚔</span><p>作成完了</p><strong>{completedCount}<span> 件</span></strong><small>進捗が100%の装備</small></article><article className="stat-card" onClick={() => goToPage('materials')} role="button" tabIndex={0}><span className="stat-icon">◈</span><p>素材収集率</p><strong>{collectionRate}<span>%</span></strong><small>所持 {totalOwnedMaterials} / 必要 {totalRequiredMaterials}・不足 あと{totalMissingMaterials}個</small></article><article className="stat-card" onClick={() => { setEquipmentFilter('craftable'); goToPage('equipment') }} role="button" tabIndex={0}><span className="stat-icon">◎</span><p>作成可能</p><strong>{craftableEquipment}<span>/{equipment.length}件</span></strong><small>必要素材を満たした装備</small></article><article className="stat-card" onClick={() => goToPage('monster-catalog')} role="button" tabIndex={0}><span className="stat-icon">✦</span><p>討伐回数</p><strong>{totalHuntCount}<span> 回</span></strong><small>モンスターを倒した回数</small></article></section>
      {todayGoal && (
        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">TODAY'S GOAL</p><h3>今日の目標</h3></div></div>
          <p className="catalog-note">{todayGoal.progress < 100 ? '一番進んでいる未完成の装備です。タップすると装備一覧のその装備に移動します。' : '未完成の装備はありません。今すぐ作れる装備です。タップすると装備一覧のその装備に移動します。'}</p>
          <div className="completion-list">
            <article className="completion-row" onClick={() => { setEquipmentQuery(todayGoal.name); goToPage('equipment') }} role="button" tabIndex={0}>
              <div className="completion-info"><strong>{todayGoal.name}</strong><small>進捗 {todayGoal.progress}%{todayGoal.progress === 100 ? ' ・ 作成可能' : ''}{copiesLabelOf(todayGoal)}</small></div>
              <div className="completion-bar"><div className="completion-fill" style={{ width: `${todayGoal.progress}%` }} /></div>
            </article>
          </div>
        </section>
      )}
      {nextHuntMonsters.length > 0 && (
        <section className="panel hunt-panel">
          <div className="panel-heading"><div><p className="eyebrow">NEXT HUNT</p><h3>次に狩るべきモンスター（不足が多い順・上位5体）</h3></div></div>
          <p className="catalog-note">不足している素材を多く落とすモンスターです。討伐して素材を集めましょう。回数は1回の討伐で各素材が1個ずつ取れると仮定した目安で、ドロップは毎回確定ではありません。</p>
          <div className="hunt-list">
            {nextHuntMonsters.map(({ monster, isRadiant, missingTotal, missingKinds, topMaterials, huntsNeeded }) => (
              <article className="hunt-row" key={`${monster.id}-${isRadiant ? 'radiant' : 'normal'}`} onClick={() => jumpToMonster(isRadiant ? `融光種${monster.name}` : monster.name)} role="button" tabIndex={0}>
                <div><strong>{isRadiant ? `融光種${monster.name}` : monster.name}</strong><small>{topMaterials.join('、')}</small><small>あと約{huntsNeeded}回が目安</small>{(huntCounts[monster.id] ?? 0) > 0 && <small>討伐 {huntCounts[monster.id]}回</small>}</div>
                <span className="hunt-total">不足 {missingTotal} 個（{missingKinds}種類）</span><button type="button" className="link-button" onClick={(event) => { event.stopPropagation(); requestHunt(monster.id, isRadiant) }}>討伐する</button>
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="panel completion-panel">
        <div className="panel-heading"><div><p className="eyebrow">COLLECTION RATE</p><h3>図鑑コンプリート率</h3></div></div>
        <p className="catalog-note">図鑑からウィッシュリスト・素材管理に入れた割合です。タップするとその図鑑に移動します。</p>
        <div className="completion-list">
          {catalogCompletion.map((entry) => (
            <article className="completion-row" key={entry.label} onClick={() => goToPage(entry.page)} role="button" tabIndex={0}>
              <div className="completion-info"><strong>{entry.label}</strong><small>{entry.done} / {entry.total} 件（{entry.total > 0 ? Math.round((entry.done / entry.total) * 100) : 0}%）</small></div>
              <div className="completion-bar"><div className="completion-fill" style={{ width: `${entry.total > 0 ? (entry.done / entry.total) * 100 : 0}%` }} /></div>
            </article>
          ))}
        </div>
      </section>
      {bestSetProgress.length > 0 && (
        <section className="panel best-progress-panel">
          <div className="panel-heading"><div><p className="eyebrow">BEST SETS</p><h3>最強装備の進捗</h3></div></div>
          <p className="catalog-note">ウィッシュリストに入っている最強装備の部位の割合です。上位5セットまで表示します。タップすると最強装備に移動します。進行中 {bestSetProgressAll.length}/{catalogBestSets.length}セット</p>
          <div className="completion-list">
            {bestSetProgress.map((entry) => (
              <article className="completion-row" key={entry.set.id} onClick={() => goToPage('best-equipment')} role="button" tabIndex={0}>
                <div className="completion-info"><strong>{entry.set.name}</strong><small>{entry.done} / {entry.total} 件（作成済み {entry.crafted}件・{Math.round((entry.done / entry.total) * 100)}%）</small></div>
                <div className="completion-bar"><div className="completion-fill" style={{ width: `${(entry.done / entry.total) * 100}%` }} /></div>
              </article>
            ))}
          </div>
          <button className="link-button" onClick={() => goToPage('best-equipment')}>最強装備を見る →</button>
        </section>
      )}
      <section className="panel character-panel">
        <div className="panel-heading"><div><p className="eyebrow">BEST EQUIPMENT BY CHARACTER</p><h3>キャラクターから最強装備を見る</h3></div></div>
        <p className="catalog-note">キャラクターをタップすると、そのキャラクターのページに移動します。</p>
        <div className="character-grid" role="group" aria-label="キャラクターから最強装備を見る">
          {characterGridEntries.map((entry) => (
            <button key={entry.key} type="button" className="character-grid-cell" onClick={() => goToCharacter(entry.character, entry.weaponType)} title={`${entry.label}のページを見る`}>
              <span className="character-grid-images">{(characterImages[entry.character] ?? []).map((src, index) => (
                <img key={index} className="character-grid-image" src={src} alt={entry.character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : entry.character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
              ))}</span>
              <span className="character-grid-name">{entry.label}（{entry.count}セット）</span>
            </button>
          ))}
        </div>
      </section>
      {pinnedEquipment.length > 0 && (
        <section className="panel pinned-panel">
          <div className="panel-heading"><div><p className="eyebrow">PINNED</p><h3>ピン留めした装備</h3></div></div>
          <div className="pinned-list">
            {pinnedEquipment.map((item) => (
              <article className="pinned-row" key={item.id} onClick={() => goToPage('equipment')} role="button" tabIndex={0}>
                <div><strong>{item.name}</strong><small>{item.type}</small></div>
                <span className="pinned-progress">{item.progress}%{equipmentNeededCount(item) > 1 ? `（作成済み ${craftedCountOf(item)}/${equipmentNeededCount(item)}個）` : ''}</span>
              </article>
            ))}
          </div>
        </section>
      )}</>)}
        {page === 'equipment' && (<section className="panel equipment-panel" id="equipment">
          <div className="panel-heading"><div><p className="eyebrow">YOUR GOALS</p><h3>ウィッシュリスト</h3></div><button className="panel-action" onClick={() => setShowEquipmentForm((value) => !value)}>+ 装備を追加</button></div>
          {showEquipmentForm && <form className="add-form" onSubmit={addEquipment}><input name="equipmentName" placeholder="装備名" required /><input name="equipmentType" placeholder="武器種・防具種" required /><input name="equipmentProgress" type="number" min="0" max="100" placeholder="進捗 (%)" required /><button type="submit">登録</button></form>}
          <div className="list-tools"><label>⌕ <input aria-label="装備を検索" value={equipmentQuery} onChange={(event) => setEquipmentQuery(event.target.value)} placeholder="装備名・武器種・スキル・キャラ名で検索" /></label><span>{visibleEquipment.length} 件表示</span></div>
          <div className="filter-buttons"><span className="filter-label">種類：</span><button className={equipmentKindFilter === 'all' ? 'selected' : ''} onClick={() => setEquipmentKindFilter('all')}>すべて（{equipment.length}件）</button><button className={equipmentKindFilter === 'weapon' ? 'selected' : ''} onClick={() => setEquipmentKindFilter('weapon')}>武器（{equipment.filter((item) => isWeaponEquipment(item)).length}件）</button><button className={equipmentKindFilter === 'armor' ? 'selected' : ''} onClick={() => setEquipmentKindFilter('armor')}>防具（{equipment.filter((item) => !isWeaponEquipment(item)).length}件）</button></div>
          <div className="filter-buttons"><span className="filter-label">状態：</span><button className={equipmentFilter === 'all' ? 'selected' : ''} onClick={() => setEquipmentFilter('all')}>すべて（{equipment.length}件）</button><button className={equipmentFilter === 'in-progress' ? 'selected' : ''} onClick={() => setEquipmentFilter('in-progress')}>未完成（{equipment.filter((item) => item.progress < 100).length}件）</button><button className={equipmentFilter === 'complete' ? 'selected' : ''} onClick={() => setEquipmentFilter('complete')}>完成（{equipment.filter((item) => item.progress === 100).length}件）</button><button className={equipmentFilter === 'craftable' ? 'selected' : ''} onClick={() => setEquipmentFilter('craftable')}>作成可能（{equipment.filter((item) => canCraftEquipment(item.id)).length}件）</button><button className={equipmentFilter === 'pinned' ? 'selected' : ''} onClick={() => setEquipmentFilter('pinned')}>ピン留め中（{equipment.filter((item) => pinnedEquipmentIds.includes(item.id)).length}件）</button><label>並び替え <select aria-label="装備一覧の並び替え" value={equipmentSort} onChange={(event) => setEquipmentSort(event.target.value as 'none' | 'progressAsc' | 'progressDesc' | 'easiest')}><option value="none">並び替えなし</option><option value="progressAsc">進捗が低い順</option><option value="progressDesc">進捗が高い順</option><option value="easiest">作りやすい順</option></select></label></div>
          <div className="filter-buttons"><button className={equipmentViewMode === 'all' ? 'selected' : ''} onClick={() => setEquipmentViewMode('all')}>すべて表示</button><button className={equipmentViewMode === 'by-character' ? 'selected' : ''} onClick={() => setEquipmentViewMode('by-character')}>キャラ別</button></div>
          {iconRowCharacters.length > 0 && (
            <div className="character-material-row">
              {iconRowCharacters.flatMap((character) => (characterImages[character] ?? []).map((src, index) => (
                <button key={`${character}-${index}`} type="button" className={`wishlist-character-icon-button${selectedCharacterForMaterials === character ? ' character-material-selected' : ''}`} title={`${character}の装備だけ表示`} aria-label={`${character}の装備だけ表示`} onClick={() => setSelectedCharacterForMaterials(selectedCharacterForMaterials === character ? null : character)}>
                  <img className="wishlist-character-icon" src={src} alt={character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
                </button>
              )))}
            </div>
          )}
          {selectedCharacterForMaterials !== null && (() => {
            const missing = characterMissingMaterials(visibleEquipment, materials, selectedCharacterForMaterials)
            return (
              <div className="character-material-panel">
                <h4>{selectedCharacterForMaterials}の足りない素材</h4>
                {missing.length === 0 ? (
                  <p>足りない素材はありません。</p>
                ) : (
                  <ul className="character-material-list">
                    {missing.map((entry) => (
                      <li key={entry.name}><span>{entry.name}</span><span>必要 {entry.required} ・ 所持 {entry.owned} ・ 不足 {entry.missing}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            )
          })()}
          {selectedCharacterForMaterials !== null && (
            <p className="character-filter-notice">{selectedCharacterForMaterials}の装備だけ表示中 <button type="button" className="link-button" onClick={() => setSelectedCharacterForMaterials(null)}>解除</button></p>
          )}
          <p className="equipment-hint">必要素材を押すと、その素材の所持数が1増えます。−を押すと1減ります。キャラ別では、キャラのアイコンを押すとそのキャラの欄に移動します。欄の見出しを押すと、その欄が開く・閉じます。上のキャラのアイコンを押すと、そのキャラの装備だけに絞り込んで、足りない素材の合計が見れます。</p>
          {compareWishlistIds.length > 0 && (
            <div className="compare-panel">
              <div className="compare-heading"><strong>装備を比べる（{compareWishlistIds.length}/2）</strong><button type="button" className="compare-button" onClick={() => setCompareWishlistIds([])}>クリア</button></div>
              {compareWishlistIds.length === 1 && <p className="compare-hint">もう1つ「比べる」を押すと並べて比べられます。</p>}
              <div className="compare-grid">
                {compareWishlistIds.map((id) => {
                  const item = equipment.find((entry) => entry.id === id)
                  if (!item) return null
                  const catalogArmor = catalogEquipment.find((entry) => entry.name === item.name)
                  const catalogWeapon = catalogWeapons.find((entry) => entry.name === item.name)
                  const maxDefense = catalogArmor && catalogArmor.upgrades.length > 0 ? catalogArmor.upgrades[catalogArmor.upgrades.length - 1].defense : '—'
                  return (
                    <div className="compare-card" key={item.id}>
                      <strong>{item.name}</strong>
                      <small>{item.type} ・ 進捗 {item.progress}%</small>
                      {catalogArmor && <small>スキル: {catalogArmor.skill}</small>}
                      {catalogArmor && <small>最高防御力: {maxDefense}{catalogArmor.upgrades.length > 0 ? `（強化 ${catalogArmor.upgrades.length}段階）` : ''}</small>}
                      {catalogWeapon && <small>攻撃 {catalogWeapon.attack}{catalogWeapon.element !== '—' ? ` ・ ${catalogWeapon.element}` : ''} ・ 会心 {catalogWeapon.crit}</small>}
                      <small>強化：{upgradedCountOf(item) > 0 ? `${upgradedCountOf(item)}段階まで強化済み` : 'まだ強化していません'}</small>
                      <div className="requirements">必要素材{item.requirements.length > 0 ? `（${item.requirements.length}種）` : ''}:{item.requirements.map((requirement) => {
                        const material = getMaterial(requirement.materialId)
                        return (<span className="requirement" key={requirement.materialId}>{material ? `${material.name} ${material.owned}/${requirement.required}` : `削除済み素材 ${requirement.required}`}</span>)
                      })}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          <div className="equipment-list">
            {equipmentViewMode === 'all' ? (
              <>{visibleEquipment.map((item) => renderEquipmentRow(item))}</>
            ) : (
              <>
                {equipmentCharacterSections.map((section) => {
                  const sectionKey = section.character === '' ? 'other' : section.character
                  // 上部のアイコンで絞り込んだキャラの欄は自動で開く。解除したら expanded の状態に戻る。
                  const isOpen = expandedEquipmentCharacters.includes(sectionKey) || selectedCharacterForMaterials === section.character
                  return (
                  <section key={section.character === '' ? 'others' : section.character} id={section.character === '' ? undefined : `equipment-character-${section.character}`} className="equipment-character-section">
                    <h4><button type="button" className="equipment-character-section-toggle" aria-expanded={isOpen} aria-label={`${section.character === '' ? 'その他（キャラなし）' : section.character}の欄を${isOpen ? '閉じる' : '開く'}`} onClick={() => setExpandedEquipmentCharacters((prev) => prev.includes(sectionKey) ? prev.filter((key) => key !== sectionKey) : [...prev, sectionKey])}>{isOpen ? '▾' : '▸'} {section.character !== '' && (characterImages[section.character] ?? []).map((src, index) => (<img key={index} className="equipment-character-section-icon" src={src} alt={section.character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : section.character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />))}{section.character === '' ? 'その他（キャラなし）' : section.character}<span>（{section.items.length}件）</span></button></h4>
                    {isOpen && section.items.map((item) => renderEquipmentRow(item, section.character === '' ? undefined : section.character))}
                  </section>
                  )
                })}
              </>
            )}
            {visibleEquipment.length === 0 && <p className="empty-state">該当する装備はありません。</p>}
          </div>
        </section>)}
        {page === 'materials' && (<section className="panel materials-panel" id="materials"><div className="panel-heading"><div><p className="eyebrow">MATERIAL STATUS</p><h3>不足素材</h3></div><button className="panel-action" onClick={() => setShowMaterialForm((value) => !value)}>+ 素材を追加</button></div>{showMaterialForm && <form className="add-form material-form" onSubmit={addMaterial}><input name="materialName" placeholder="素材名" required /><input name="materialOwned" type="number" min="0" placeholder="所持数" required /><input name="materialRequired" type="number" min="1" placeholder="必要数" required /><button type="submit">登録</button></form>}<div className="list-tools"><label>⌕ <input aria-label="素材を検索" value={materialQuery} onChange={(event) => setMaterialQuery(event.target.value)} placeholder="素材名で検索" /></label><span>{visibleMaterials.length} 件表示</span><button type="button" className="link-button" onClick={() => setMaterialFilter('missing')}>不足 あと{totalMissingMaterials}個（{totalMissingKinds}種類）</button></div><div className="filter-buttons"><button className={materialFilter === 'all' ? 'selected' : ''} onClick={() => setMaterialFilter('all')}>すべて（{materials.length}件）</button><button className={materialFilter === 'missing' ? 'selected' : ''} onClick={() => setMaterialFilter('missing')}>不足中（{materials.filter((item) => item.owned < item.required).length}件）</button><button className={materialFilter === 'complete' ? 'selected' : ''} onClick={() => setMaterialFilter('complete')}>収集完了（{materials.filter((item) => item.owned >= item.required).length}件）</button><label>並び替え <select aria-label="素材管理の並び替え" value={materialSort} onChange={(event) => setMaterialSort(event.target.value as 'none' | 'missing' | 'required')}><option value="none">並び替えなし</option><option value="missing">不足が多い順</option><option value="required">必要数が多い順</option></select></label></div>{zeroRequiredMaterials.length > 0 && (<div className="list-tools"><span>必要数0の素材が{zeroRequiredMaterials.length}件あります</span><button type="button" onClick={() => setShowZeroRequiredDialog(true)}>まとめて削除</button></div>)}<div className="material-list">{visibleMaterials.map((item) => <article className="material-row" key={item.id}>{editingMaterial?.id === item.id ? (
                  <form className="edit-form" onSubmit={saveMaterialEdit}>
                    <input name="editMaterialName" defaultValue={editingMaterial.name} placeholder="素材名" required />
                    <label>必要数 <input name="editMaterialRequired" type="number" min="1" defaultValue={editingMaterial.required} required /></label>
                    <button type="submit">保存</button>
                    <button type="button" onClick={() => setEditingMaterial(null)}>キャンセル</button>
                  </form>
                ) : (
                  <><div><button type="button" className="link-button" onClick={() => jumpToMaterial(item.name)}><strong>{item.name}</strong></button>{materialCategoryOf(item.name) && <small>{materialCategoryOf(item.name)}</small>}<small>所持 {item.owned > 0 && <button type="button" className="link-button" aria-label={`${item.name}の所持数を10減らす`} onClick={() => updateMaterialOwned(item.id, item.owned - 10)}>−10</button>}<button type="button" className="step-button" aria-label={`${item.name}の所持数を1減らす`} onClick={() => updateMaterialOwned(item.id, item.owned - 1)}>−</button><input className="owned-input" aria-label={`${item.name}の所持数`} type="number" min="0" value={ownedDraft[item.id] ?? String(item.owned)} onChange={(event) => handleOwnedInputChange(item.id, event.target.value)} onBlur={() => handleOwnedInputBlur(item.id)} /><button type="button" className="step-button" aria-label={`${item.name}の所持数を1増やす`} onClick={() => updateMaterialOwned(item.id, item.owned + 1)}>＋</button><button type="button" className="link-button" aria-label={`${item.name}の所持数を10増やす`} onClick={() => updateMaterialOwned(item.id, item.owned + 10)}>＋10</button><button type="button" className="link-button" aria-label={`${item.name}の所持数を100増やす`} onClick={() => updateMaterialOwned(item.id, item.owned + 100)}>＋100</button>{item.owned < item.required && <button type="button" className="link-button" onClick={() => updateMaterialOwned(item.id, item.required)}>最大</button>}{item.owned > 0 && <button type="button" className="link-button" onClick={() => updateMaterialOwned(item.id, 0)}>0</button>} / 必要 {item.required}</small>{equipmentUsingMaterial(item.name).length > 0 && <small>使われる装備 {equipmentUsingMaterial(item.name).length}件</small>}</div><span className={item.owned >= item.required ? 'complete' : 'missing'}>{item.owned >= item.required ? '収集完了' : `あと ${item.required - item.owned} 個`}</span><button type="button" className="edit-button" aria-label={`${item.name}を編集`} onClick={() => setEditingMaterial({ id: item.id, name: item.name, required: item.required })}>✎ 編集</button></>
                )}<button className="remove-button" aria-label={`${item.name}を削除`} onClick={() => removeMaterial(item.id)}>×</button></article>)}{visibleMaterials.length === 0 && <p className="empty-state">該当する素材はありません。</p>}</div></section>)}
      {page === 'equipment-sets' && (<section className="panel catalog-panel" id="equipment-sets">
        <div className="panel-heading"><div><p className="eyebrow">EQUIPMENT SETS</p><h3>装備セット</h3></div><button className="panel-action" onClick={() => setShowSetForm((value) => !value)}>+ セットを作る</button></div>
        <p className="catalog-note">武器と防具を1セットにまとめると、セット全体の進捗と、足りない素材の合計がわかります。防具の最高防御力の合計も表示します。各セットの「コピーして共有」を押すと、セットの内容と不足素材をテキストでコピーできます。</p>
        {showSetForm && (
          <form className="add-form" onSubmit={createEquipmentSet}>
            <input aria-label="セット名" value={newSetName} onChange={(event) => setNewSetName(event.target.value)} placeholder="セット名（例: プケプケ一式）" required />
            <div className="set-pick-list">
              {equipment.map((item) => (
                <label key={item.id} className="set-pick-item">
                  <input
                    type="checkbox"
                    checked={newSetSelected.includes(item.id)}
                    onChange={(event) => setNewSetSelected((ids) => event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))}
                  />
                  {item.name}（{item.type}・{item.progress}%）
                </label>
              ))}
            </div>
            {equipment.length === 0 && <p className="empty-state">先に装備一覧に装備を追加してください。</p>}
            <button type="submit" disabled={newSetSelected.length === 0}>セットを作る</button>
          </form>
        )}
        <div className="catalog-list">
          {equipmentSets.map((set) => {
            const members = setMembers(set)
            const missing = setMissingMaterials(set)
            const missingTotal = missing.reduce((sum, entry) => sum + entry.missing, 0)
            // セットの防具メンバーの最高防御力の合計。武器・図鑑にない装備・強化段階がない装備は含めない。
            const setDefenseValues = members.filter((item) => !isWeaponEquipment(item)).map((item) => {
              const catalogArmor = catalogEquipment.find((entry) => entry.name === item.name)
              if (!catalogArmor || catalogArmor.upgrades.length === 0) return null
              const value = parseInt(catalogArmor.upgrades[catalogArmor.upgrades.length - 1].defense, 10)
              return Number.isFinite(value) ? value : null
            }).filter((value): value is number => value !== null)
            const setTotalDefense = totalDefenseOf(setDefenseValues)
            const dropMonsters = bestSetMissingDropMonsters(missing)
            const availableToAdd = equipment.filter((item) => !set.equipmentIds.includes(item.id))
            return (
              <article className="catalog-row" key={set.id}>
                <div className="catalog-info">
                  <strong>{set.name}</strong>
                  <small>セット進捗: {setProgress(set)}%（作成済み {members.filter((item) => isEquipmentComplete(item)).length}/{members.length}件）{missingTotal > 0 ? `・不足 あと${missingTotal}個（${missing.length}種類）` : ''}{setDefenseValues.length > 0 ? ` ・ 防御力合計: ${setTotalDefense}${setDefenseValues.length < 5 ? `（${setDefenseValues.length}部位分の合計）` : ''}` : ''}</small>
                  <div className="requirements">
                    {members.length === 0 ? (
                      <span className="requirement-empty">装備がありません</span>
                    ) : (
                      members.map((item) => (
                        <span className="requirement" key={item.id}><button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(item.name)}>{item.name}</button> {item.progress}%{equipmentNeededCount(item) > 1 ? `（作成済み ${craftedCountOf(item)}/${equipmentNeededCount(item)}個）` : ''} <button type="button" className="remove-button" aria-label={`${item.name}をセットから外す`} onClick={() => removeEquipmentFromSet(set.id, item.id)}>×</button></span>
                      ))
                    )}
                  </div>
                  <div className="requirements">
                    不足素材:
                    {missing.length === 0 ? (
                      <span className="requirement-empty">なし</span>
                    ) : (
                      missing.map((entry) => (
                        <span className="requirement" key={entry.name}>{entry.name} あと {entry.missing} 個（所持 {entry.owned} / 必要 {entry.required}）</span>
                      ))
                    )}
                  </div>
                  {missing.length > 0 && dropMonsters.length > 0 && (
                    <details className="missing-materials">
                      <summary>不足素材を落とすモンスター（上位5体）</summary>
                      <div className="hunt-list">
                        {dropMonsters.map(({ monster, drops, missingTotal, missingKinds }) => (
                          <article className="hunt-row" key={monster.id} onClick={() => jumpToMonster(monster.name)} role="button" tabIndex={0}>
                            <div><strong>{monster.name}</strong><small>{drops.map((drop) => `${drop.name} あと${drop.missing}個`).join('、')}</small></div>
                            <span className="hunt-total">不足 {missingTotal} 個（{missingKinds}種類）</span>
                          </article>
                        ))}
                      </div>
                    </details>
                  )}
                  {availableToAdd.length > 0 && (
                    <form className="requirement-form" onSubmit={(event) => { event.preventDefault(); const form = event.currentTarget; const select = form.elements.namedItem('addEquipmentId') as HTMLSelectElement; addEquipmentToSet(set.id, select.value); form.reset() }}>
                      <select name="addEquipmentId" defaultValue="" required>
                        <option value="" disabled>装備をセットに追加</option>
                        {availableToAdd.map((item) => (
                          <option key={item.id} value={item.id}>{item.name}</option>
                        ))}
                      </select>
                      <button type="submit">追加</button>
                    </form>
                  )}
                </div>
                <div className="catalog-actions">
                  <button type="button" className="catalog-add-button" onClick={() => { void copySetToClipboard(set) }}>コピーして共有</button>
                  <button type="button" className="catalog-add-button" onClick={() => setShowDeleteSetDialog({ setId: set.id, setName: set.name, memberCount: members.length })}>セットを削除</button>
                </div>
              </article>
            )
          })}
          {equipmentSets.length === 0 && <p className="empty-state">装備セットはまだありません。「+ セットを作る」から作れます。</p>}
        </div>
      </section>)}
      {page === 'catalog' && (<section className="panel catalog-panel" id="catalog">
        <div className="panel-heading"><div><p className="eyebrow">EQUIPMENT DATABASE</p><h3>装備図鑑</h3></div><span className="catalog-count">{visibleCatalog.length} 件</span></div>
        <p className="catalog-note">ゲームの装備データから、欲しい装備をウィッシュリストに追加できます。追加すると生産素材と強化素材が素材管理に登録されます。強化素材の必要数は、全強化段階の合計です。同じ素材を使う装備を追加すると、必要数が合算されます。強化段階は確認できたものだけ表示しています。スキル名で検索すると、全部位からそのスキルを持つ装備を探せます。各装備の「比べる」を押すと、2つまで選んで並べて比べられます。</p>
        <p><button type="button" className="link-button" onClick={() => goToPage('skill-catalog')}>スキルから探す → スキル図鑑</button></p>
        {renderRecentlyViewed()}
        <div className="list-tools"><label>⌕ <input aria-label="図鑑を検索" value={catalogQuery} onChange={(event) => setCatalogQuery(event.target.value)} placeholder="装備名・入手先で検索" /></label><span>{visibleCatalog.length} 件表示</span></div>
        <div className="list-tools"><label>⌕ <input aria-label="スキルで検索" value={catalogSkillQuery} onChange={(event) => setCatalogSkillQuery(event.target.value)} placeholder="スキル名で検索（例：弱点攻撃）" /></label><span>スキルで探すと全部位から表示します</span></div>
        <div className="filter-buttons">{catalogPartCounts.map(({ part, count }) => (<button key={part} className={catalogFilter === part ? 'selected' : ''} onClick={() => setCatalogFilter(part)}>{part === 'all' ? 'すべて' : part}（{count}）</button>))}<button className={catalogOnlyNotAdded ? 'selected' : ''} onClick={() => setCatalogOnlyNotAdded((value) => !value)}>未追加だけ（{catalogNotAddedCount}件）</button><label>並び替え <select aria-label="装備図鑑の並び替え" value={catalogSort} onChange={(event) => setCatalogSort(event.target.value as 'none' | 'nameAsc' | 'defenseDesc' | 'defenseAsc')}><option value="none">並び替えなし</option><option value="nameAsc">名前順（あいうえお順）</option><option value="defenseDesc">最高防御力が高い順</option><option value="defenseAsc">最高防御力が低い順</option></select></label></div>
        {compareIds.length > 0 && (
          <div className="compare-panel">
            <div className="compare-heading"><strong>装備を比べる（{compareIds.length}/2）</strong><button type="button" className="compare-button" onClick={() => setCompareIds([])}>クリア</button></div>
            {compareIds.length === 1 && <p className="compare-hint">もう1つ「比べる」を押すと並べて比べられます。</p>}
            <div className="compare-grid">
              {compareIds.map((id) => {
                const item = catalogEquipment.find((entry) => entry.id === id)
                if (!item) return null
                const maxDefense = item.upgrades.length > 0 ? item.upgrades[item.upgrades.length - 1].defense : '—'
                const lastUpgradeLabel = item.upgrades.length > 0 ? item.upgrades[item.upgrades.length - 1].label : ''
                const maxRarityNumbers = lastUpgradeLabel.match(/R(\d+)/g) ?? []
                const maxRarity = maxRarityNumbers.length > 0 ? `R${Math.max(...maxRarityNumbers.map((part) => Number(part.slice(1))))}` : '—'
                const upgradeMaterials = sumUpgradeMaterials(item.upgrades)
                return (
                  <div className="compare-card" key={item.id}>
                    <strong>{item.name}</strong>
                    <small>{item.type} ・ スキル: {item.skill}</small>
                    <small>入手先: {item.source}</small>
                    <small>強化段階: {item.upgrades.length} / 最高防御力: {maxDefense}</small>
                    <small>レアリティ: {maxRarity}</small>
                    <div className="requirements">必要素材{item.materials.length > 0 ? `（${item.materials.length}種）` : '' }:{item.materials.map((material) => (<span className="requirement" key={material.name}>{material.name} {material.required}</span>))}</div>
                    {upgradeMaterials.length > 0 && (<div className="requirements">強化素材の合計 {upgradeMaterials.reduce((total, material) => total + material.required, 0)}個（{upgradeMaterials.length}種類）:{upgradeMaterials.map((material) => (<span className="requirement" key={material.name}>{material.name} {material.required}</span>))}</div>)}
                  </div>
                )
              })}
            </div>
          </div>
        )}
        <div className="catalog-list">
          {visibleCatalog.map((item) => {
            const alreadyAdded = equipment.some((equip) => equip.name === item.name)
            return (
              <article className="catalog-row" key={item.id} onClick={() => recordRecentView('equipment', item.id)}>
                <div className="catalog-info">
                  <strong>{item.name}</strong>
                  <small>{item.type} ・ スキル: {item.skill}{item.upgrades.length > 0 ? ' ・ 強化あり' : ''}</small>
                  <small>入手先: {item.source}</small>
                  <small>最高防御力: {item.upgrades.length > 0 ? item.upgrades[item.upgrades.length - 1].defense : '—'}</small>
                  <div className="requirements">
                    必要素材{item.materials.length > 0 ? `（${item.materials.length}種）` : ''}:
                    {item.materials.map((material) => (
                      <span className="requirement" key={material.name}>{material.name} {material.required}</span>
                    ))}
                  </div>
                  {item.upgrades.length > 0 && (
                    <div className="requirements">
                      強化:
                      {item.upgrades.map((upgrade) => (
                        <span className="requirement" key={upgrade.label}>{upgrade.label} 防御{upgrade.defense}：{upgrade.materials.map((material) => `${material.name} ${material.required}`).join('、')}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="catalog-actions">
                  <button
                    type="button"
                    className="catalog-add-button"
                    onClick={() => addCatalogToWishlist(item.id)}
                    disabled={alreadyAdded}
                  >
                    {alreadyAdded ? '追加済み' : '+ ウィッシュリストに追加'}
                  </button>
                  <button
                    type="button"
                    className={compareIds.includes(item.id) ? 'compare-button selected' : 'compare-button'}
                    onClick={() => toggleCompare(item.id)}
                  >
                    {compareIds.includes(item.id) ? '✓ 比べる' : '比べる'}
                  </button>
                </div>
              </article>
            )
          })}
          {visibleCatalog.length === 0 && <p className="empty-state">該当する装備はありません。</p>}
        </div>
      </section>)}
      {page === 'material-catalog' && (<section className="panel catalog-panel" id="material-catalog">
        <div className="panel-heading"><div><p className="eyebrow">MATERIAL DATABASE</p><h3>素材図鑑</h3></div><span className="catalog-count">{visibleMaterialCatalog.length} 件</span></div>
        <p className="catalog-note">素材の入手場所と、どの装備に使われるかがわかります。素材管理に追加すれば、自分の所持数と一緒に管理できます。「使われる装備」を押すと、その装備の図鑑に移動します。入手先のモンスター名を押すと、そのモンスターの図鑑に移動します。「（強化）」は強化だけで使う装備です。</p>
        <div className="list-tools"><label>⌕ <input aria-label="素材図鑑を検索" value={materialCatalogQuery} onChange={(event) => setMaterialCatalogQuery(event.target.value)} placeholder="素材名・入手先で検索" /></label><span>{visibleMaterialCatalog.length} 件表示</span></div>
        <div className="filter-buttons"><button className={materialCatalogFilter === 'all' ? 'selected' : ''} onClick={() => setMaterialCatalogFilter('all')}>すべて（{catalogMaterials.length}）</button>{materialCategoryCounts.map(({ category, count }) => (<button key={category} className={materialCatalogFilter === category ? 'selected' : ''} onClick={() => setMaterialCatalogFilter(category)}>{category}（{count}）</button>))}<button className={materialCatalogOnlyNotRegistered ? 'selected' : ''} onClick={() => setMaterialCatalogOnlyNotRegistered((value) => !value)}>未登録だけ（{materialCatalogNotRegisteredCount}件）</button><label>並び替え <select aria-label="素材図鑑の並び替え" value={materialCatalogSort} onChange={(event) => setMaterialCatalogSort(event.target.value as 'none' | 'nameAsc')}><option value="none">並び替えなし</option><option value="nameAsc">名前順（あいうえお順）</option></select></label></div>
        <div className="catalog-list">
          {visibleMaterialCatalog.map((item) => {
            const alreadyAdded = materials.some((material) => material.name === item.name)
            const registeredMaterial = materials.find((material) => material.name === item.name)
            const usedBy = equipmentUsingMaterial(item.name)
            const sourceMonster = catalogMonsters.find((monster) => monster.name === item.source.split('（')[0].replace(/^融光種/, ''))
            return (
              <article className="catalog-row" key={item.id}>
                <div className="catalog-info">
                  <strong>{item.name}</strong>
                  <small>{item.category}</small>
                  {registeredMaterial && <small>所持 {registeredMaterial.owned} / 必要 {registeredMaterial.required}</small>}
                  <small>入手先: {sourceMonster ? (<button type="button" className="link-button" onClick={() => jumpToMonster(sourceMonster.name)}>{item.source}</button>) : item.source}</small>
                  <small>使われる装備{usedBy.length > 0 ? `（${usedBy.length}件）` : ''}: {usedBy.length > 0 ? usedBy.map((name, index) => { const wishItem = equipment.find((equip) => equip.name === name.replace(/（強化）$/, '')); const craftable = wishItem ? canCraftEquipment(wishItem.id) : false; const catalogItem = catalogEquipment.find((item) => item.name === name.replace(/（強化）$/, '')); const weaponItem = catalogWeapons.find((item) => item.name === name.replace(/（強化）$/, '')); return (<span key={name}>{index > 0 && '、'}<button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(name)}>{name}</button>{craftable && '（作成可能）'}{wishItem ? '（追加済み）' : catalogItem ? <button type="button" className="link-button" onClick={() => addCatalogToWishlist(catalogItem.id)}>＋追加</button> : weaponItem ? <button type="button" className="link-button" onClick={() => addWeaponToWishlist(weaponItem.id)}>＋追加</button> : ''}</span>) }) : '図鑑の装備には未登録'}{usedBy.length > 0 && (<button type="button" className="link-button" onClick={() => addAllUsedByToWishlist(item.name)}>まとめて追加</button>)}</small>
                </div>
                <button
                  type="button"
                  className="catalog-add-button"
                  onClick={() => addCatalogMaterialToMaterials(item.name)}
                  disabled={alreadyAdded}
                >
                  {alreadyAdded ? '追加済み' : '+ 素材管理に追加'}
                </button>
              </article>
            )
          })}
          {visibleMaterialCatalog.length === 0 && <p className="empty-state">該当する素材はありません。</p>}
        </div>
      </section>)}
      {page === 'monster-catalog' && (<section className="panel catalog-panel" id="monster-catalog">
        <div className="panel-heading"><div><p className="eyebrow">MONSTER DATABASE</p><h3>モンスター図鑑</h3></div><span className="catalog-count">{visibleMonsterCatalogCount} 件</span></div>
        <p className="catalog-note">大型モンスターを「Large Monsters」（通常種）と「Radiant Large Monsters」（融光種）の2つの欄に分けています。融光種はアイソレシア島だけの特別な姿で、通常種とはアイコンが違います。融光種がないモンスターは通常種の欄だけに出ます。種族・弱点属性・主なフィールドと、落とす素材がわかります。落とす素材で作れる装備も表示されます。装備が出ないモンスターもいるので、装備の有無は装備図鑑で確認してください。画像はゲーム内のモンスターアイコン（Monster Hunter Wiki）を使っています。表示されない画像はリンク切れのため、そのまま文字だけで表示されます。「討伐して素材を入手」を押すと、落とす素材の一覧が出ます。手に入れた素材だけ「+1」を押してください（「全部まとめて+1」もできます）。まだ素材管理にない素材は所持数1で登録されます。弱点属性でも絞り込めます。落とす素材には素材管理の所持数と必要数も表示されます。</p>
        <div className="list-tools"><label>⌕ <input aria-label="モンスター図鑑を検索" value={monsterCatalogQuery} onChange={(event) => setMonsterCatalogQuery(event.target.value)} placeholder="モンスター名・フィールドで検索" /></label><span>{visibleMonsterCatalogCount} 件表示</span></div>
        <div className="filter-buttons"><button className={monsterOnlyHasEquipment ? 'selected' : ''} onClick={() => setMonsterOnlyHasEquipment((value) => !value)}>装備があるだけ（{monsterHasEquipmentCount}種）</button></div>
        <div className="filter-buttons"><button className={monsterCatalogFilter === 'all' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('all')}>すべて（{catalogMonsters.length}種）</button><button className={monsterCatalogFilter === '鳥竜種' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('鳥竜種')}>鳥竜種（{catalogMonsters.filter((item) => item.species === '鳥竜種').length}種）</button><button className={monsterCatalogFilter === '牙竜種' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('牙竜種')}>牙竜種（{catalogMonsters.filter((item) => item.species === '牙竜種').length}種）</button><button className={monsterCatalogFilter === '獣竜種' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('獣竜種')}>獣竜種（{catalogMonsters.filter((item) => item.species === '獣竜種').length}種）</button><button className={monsterCatalogFilter === '飛竜種' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('飛竜種')}>飛竜種（{catalogMonsters.filter((item) => item.species === '飛竜種').length}種）</button><button className={monsterCatalogFilter === '魚竜種' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('魚竜種')}>魚竜種（{catalogMonsters.filter((item) => item.species === '魚竜種').length}種）</button><button className={monsterCatalogFilter === '古龍種' ? 'selected' : ''} onClick={() => setMonsterCatalogFilter('古龍種')}>古龍種（{catalogMonsters.filter((item) => item.species === '古龍種').length}種）</button></div>
        <div className="filter-buttons"><button className={monsterWeaknessFilter === 'all' ? 'selected' : ''} onClick={() => setMonsterWeaknessFilter('all')}>すべて（{catalogMonsters.length}種）</button><button className={monsterWeaknessFilter === '火' ? 'selected' : ''} onClick={() => setMonsterWeaknessFilter('火')}>火（{catalogMonsters.filter((item) => item.weakness.includes('火')).length}種）</button><button className={monsterWeaknessFilter === '水' ? 'selected' : ''} onClick={() => setMonsterWeaknessFilter('水')}>水（{catalogMonsters.filter((item) => item.weakness.includes('水')).length}種）</button><button className={monsterWeaknessFilter === '雷' ? 'selected' : ''} onClick={() => setMonsterWeaknessFilter('雷')}>雷（{catalogMonsters.filter((item) => item.weakness.includes('雷')).length}種）</button><button className={monsterWeaknessFilter === '氷' ? 'selected' : ''} onClick={() => setMonsterWeaknessFilter('氷')}>氷（{catalogMonsters.filter((item) => item.weakness.includes('氷')).length}種）</button><button className={monsterWeaknessFilter === '龍' ? 'selected' : ''} onClick={() => setMonsterWeaknessFilter('龍')}>龍（{catalogMonsters.filter((item) => item.weakness.includes('龍')).length}種）</button><label>並び替え <select aria-label="モンスター図鑑の並び替え" value={monsterSort} onChange={(event) => setMonsterSort(event.target.value as 'none' | 'huntsDesc' | 'huntsAsc')}><option value="none">並び替えなし</option><option value="huntsDesc">討伐回数が多い順</option><option value="huntsAsc">討伐回数が少ない順</option></select></label></div>
        <h4 className="monster-section-heading">Large Monsters <span className="monster-section-count">（{visibleNormalMonsters.length}種）</span></h4>
        <div className="catalog-list">
          {visibleNormalMonsters.map((item) => renderMonsterCatalogRow(item, false))}
          {visibleNormalMonsters.length === 0 && <p className="empty-state">該当するモンスターはありません。</p>}
        </div>
        <h4 className="monster-section-heading monster-section-heading-radiant">Radiant Large Monsters <span className="monster-section-count">（{visibleRadiantMonsters.length}種）</span></h4>
        <div className="catalog-list">
          {visibleRadiantMonsters.map((item) => renderMonsterCatalogRow(item, true))}
          {visibleRadiantMonsters.length === 0 && <p className="empty-state">該当するモンスターはありません。</p>}
        </div>
      </section>)}
      {page === 'weapon-catalog' && (<section className="panel catalog-panel" id="weapon-catalog">
        <div className="panel-heading"><div><p className="eyebrow">WEAPON DATABASE</p><h3>武器図鑑</h3></div><span className="catalog-count">{visibleWeaponCatalog.length} 件</span></div>
        <p className="catalog-note">8つの武器種と、最初に作るのにおすすめの武器がわかります。強化に必要な素材とレアリティも載せています。追加するとウィッシュリストに入り、生産素材と強化素材が素材管理に登録されます。強化素材の必要数は、全強化段階の合計です。素材が「未確認」の武器は、ウィッシュリスト追加後に必要素材を自分で登録してください。各武器の「比べる」を押すと、2つまで選んで並べて比べられます。会心率は生産時 → 最高レアの値で表示します（0%は「—」）。</p>
        {renderRecentlyViewed()}
        <div className="list-tools"><label>⌕ <input aria-label="武器図鑑を検索" value={weaponCatalogQuery} onChange={(event) => setWeaponCatalogQuery(event.target.value)} placeholder="武器名・武器種で検索" /></label><span>{visibleWeaponCatalog.length} 件表示</span></div>
        <div className="filter-buttons"><button className={weaponCatalogFilter === 'all' ? 'selected' : ''} onClick={() => setWeaponCatalogFilter('all')}>すべて（{catalogWeapons.length}）</button>{weaponTypeCounts.map(({ type, count }) => (<button key={type} className={weaponCatalogFilter === type ? 'selected' : ''} onClick={() => setWeaponCatalogFilter(type)}>{type}（{count}）</button>))}<span className="filter-label">属性：</span><button className={weaponCatalogAttribute === 'all' ? 'selected' : ''} onClick={() => setWeaponCatalogAttribute('all')}>属性すべて</button>{weaponAttributeCounts.map(({ attribute, count }) => (<button key={attribute} className={weaponCatalogAttribute === attribute ? 'selected' : ''} onClick={() => setWeaponCatalogAttribute(attribute)}>{attribute}（{count}）</button>))}<button className={weaponCatalogOnlyNotAdded ? 'selected' : ''} onClick={() => setWeaponCatalogOnlyNotAdded((value) => !value)}>未追加だけ（{weaponCatalogNotAddedCount}件）</button><button className={weaponCatalogOnlyCraftable ? 'selected' : ''} onClick={() => setWeaponCatalogOnlyCraftable((value) => !value)}>作成可能だけ（{weaponCatalogCraftableCount}本）</button><button className={weaponCatalogOnlyCritChanges ? 'selected' : ''} onClick={() => setWeaponCatalogOnlyCritChanges((value) => !value)}>会心率が変わるだけ（{weaponCatalogCritChangesCount}本）</button><label>並び替え <select aria-label="武器図鑑の並び替え" value={weaponCatalogSort} onChange={(event) => setWeaponCatalogSort(event.target.value as 'none' | 'attack' | 'attackAsc' | 'maxAttack' | 'maxAttackAsc' | 'crit')}><option value="none">並び替えなし</option><option value="attack">攻撃力が高い順</option><option value="attackAsc">攻撃力が低い順</option><option value="maxAttack">最高攻撃力が高い順</option><option value="maxAttackAsc">最高攻撃力が低い順</option><option value="crit">会心率が高い順</option></select></label></div>
        {compareWeaponIds.length > 0 && (
          <div className="compare-panel">
            <div className="compare-heading"><strong>武器を比べる（{compareWeaponIds.length}/2）</strong><button type="button" className="compare-button" onClick={() => setCompareWeaponIds([])}>クリア</button></div>
            {compareWeaponIds.length === 1 && <p className="compare-hint">もう1つ「比べる」を押すと並べて比べられます。</p>}
            <div className="compare-grid">
              {compareWeaponIds.map((id) => {
                const item = catalogWeapons.find((entry) => entry.id === id)
                if (!item) return null
                const maxUpgrade = item.upgrades.length > 0 ? item.upgrades[item.upgrades.length - 1] : null
                const upgradeMaterials = sumUpgradeMaterials(item.upgrades)
                return (
                  <div className="compare-card" key={item.id}>
                    <strong>{item.name}</strong>
                    <small>{item.weaponType} ・ {item.feature}</small>
                    <small>生産: 攻撃{item.attack > 0 ? item.attack : '—'}・{item.element} ・ レアリティ: R{item.rarity}</small>
                    <small>会心率: {formatCritRange(item)}</small>
                    <small>強化段階: {item.upgrades.length}{maxUpgrade ? ` / 最高: 攻撃${maxUpgrade.attack}・${maxUpgrade.element}` : ''}</small>
                    <div className="requirements">必要素材{item.materials.length > 0 ? `（${item.materials.length}種）` : '' }:{item.materials.length === 0 ? <span className="requirement-empty">未確認</span> : item.materials.map((material) => (<span className="requirement" key={material.name}>{material.name} {material.required}</span>))}</div>
                    {upgradeMaterials.length > 0 && (<div className="requirements">強化素材の合計 {upgradeMaterials.reduce((total, material) => total + material.required, 0)}個（{upgradeMaterials.length}種類）:{upgradeMaterials.map((material) => (<span className="requirement" key={material.name}>{material.name} {material.required}</span>))}</div>)}
                  </div>
                )
              })}
            </div>
          </div>
        )}
        <div className="catalog-list">
          {visibleWeaponCatalog.map((item) => {
            const alreadyAdded = equipment.some((equip) => equip.name === item.name)
            const weaponBestSets = bestSetsOfWeapon(item)
            return (
              <article className="catalog-row" key={item.id} onClick={() => recordRecentView('weapon', item.id)}>
                <div className="catalog-info">
                  <strong>{item.name}</strong>
                  <small>{item.weaponType} ・ {item.feature}</small>
                  <small>攻撃力: {item.attack > 0 ? item.attack : '—'} ・ 属性: {item.element} ・ レアリティ: R{item.rarity}</small>
                  <small>会心率: {formatCritRange(item)}</small>
                  {item.upgrades.length > 0 && <small>強化段階: {item.upgrades.length}件</small>}
                  <small>最高攻撃力: {item.upgrades.length > 0 ? item.upgrades[item.upgrades.length - 1].attack : (item.attack > 0 ? item.attack : '—')}</small>
                  {weaponBestSets.length > 0 && (
                    <div className="weapon-best-sets">
                      <small>この武器を使う最強装備：</small>
                      {weaponBestSets.map((set) => (
                        <span key={set.id} className="weapon-best-set">
                          {(characterImages[set.character] ?? []).map((src, index) => (
                            <button key={`${set.id}-${index}`} type="button" className="wishlist-character-icon-button" title={`${set.character}のページを見る`} aria-label={`${set.character}のページを見る`} onClick={() => goToCharacter(set.character)}>
                              <img className="wishlist-character-icon" src={src} alt={set.character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : set.character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
                            </button>
                          ))}
                          <button type="button" className="link-button" onClick={() => jumpToBestSet(set)}><strong>{set.name}</strong></button>
                          <span className={`best-set-target best-set-target-${set.target}`}>{bestSetTargetLabel[set.target]}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="requirements">
                    必要素材{item.materials.length > 0 ? `（${item.materials.length}種）` : ''}:
                    {item.materials.length === 0 ? (
                      <span className="requirement-empty">未確認</span>
                    ) : (
                      item.materials.map((material) => (
                        <span className="requirement" key={material.name}>{material.name} {material.required}</span>
                      ))
                    )}
                  </div>
                  {item.upgrades.length > 0 && (
                    <div className="requirements">
                      強化:
                      {item.upgrades.map((upgrade) => (
                        <span className="requirement" key={upgrade.label}>{upgrade.label} 攻撃{upgrade.attack}・{upgrade.element}{upgrade.crit !== '0%' ? `・会心${upgrade.crit}` : ''}：{upgrade.materials.map((material) => `${material.name} ${material.required}`).join('、')}</span>
                      ))}
                      {item.upgradeNote !== '' && <span className="requirement-empty">{item.upgradeNote}</span>}
                    </div>
                  )}
                  <details className="weapon-stats">
                    <summary>性能表を見る</summary>
                    <div className="weapon-stats-table-wrap">
                      <table className="weapon-stats-table">
                        <thead><tr><th>レアリティ</th><th>攻撃力</th><th>属性</th><th>会心率</th></tr></thead>
                        <tbody>
                          <tr><td>R{item.rarity}（生産）</td><td>{item.attack > 0 ? item.attack : '—'}</td><td>{item.element}</td><td>{formatCrit(item.crit)}</td></tr>
                          {item.upgrades.map((upgrade) => (
                            <tr key={upgrade.label}><td>{upgrade.label.replace('（強化）', '')}</td><td>{upgrade.attack}</td><td>{upgrade.element}</td><td>{formatCrit(upgrade.crit)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </div>
                <div className="catalog-actions">
                  <button
                    type="button"
                    className="catalog-add-button"
                    onClick={() => addWeaponToWishlist(item.id)}
                    disabled={alreadyAdded}
                  >
                    {alreadyAdded ? '追加済み' : '+ ウィッシュリストに追加'}
                  </button>
                  <button
                    type="button"
                    className={compareWeaponIds.includes(item.id) ? 'compare-button selected' : 'compare-button'}
                    onClick={() => toggleWeaponCompare(item.id)}
                  >
                    {compareWeaponIds.includes(item.id) ? '✓ 比べる' : '比べる'}
                  </button>
                </div>
              </article>
            )
          })}
          {visibleWeaponCatalog.length === 0 && <p className="empty-state">該当する武器はありません。</p>}
        </div>
      </section>)}
      {page === 'skill-catalog' && (<section className="panel catalog-panel" id="skill-catalog">
        <div className="panel-heading"><div><p className="eyebrow">SKILL DATABASE</p><h3>スキル図鑑</h3></div><span className="catalog-count">{visibleSkillCatalog.length} / {skillCatalogEntries.length} スキル</span></div>
        <p className="catalog-note">装備のスキルから、持っている装備を探せます。スキルを開くと、そのスキルを持つ装備が部位とスキルのレベルつきで並びます。装備名を押すと装備図鑑のその装備に移動します。</p>
        <div className="list-tools"><label>⌕ <input aria-label="スキルを検索" value={skillCatalogQuery} onChange={(event) => setSkillCatalogQuery(event.target.value)} placeholder="スキル名で検索（例：弱点攻撃）" /></label><span>{visibleSkillCatalog.length} 件表示</span></div>
        <div className="catalog-list">
          {visibleSkillCatalog.map((entry) => (
            <details className="skill-entry" key={entry.skillName}>
              <summary>{entry.skillName}（{entry.items.length}件）</summary>
              <div className="requirements">
                {entry.items.map((item) => (
                  <span className="requirement" key={item.name}>{item.type}：<button type="button" className="link-button" onClick={() => jumpToCatalogEquipment(item.name)}>{item.name}</button> {item.skill}</span>
                ))}
              </div>
            </details>
          ))}
          {visibleSkillCatalog.length === 0 && <p className="empty-state">該当するスキルはありません。</p>}
        </div>
      </section>)}
      {page === 'skill-simulator' && (<section className="panel catalog-panel" id="skill-simulator">
        <div className="panel-heading"><div><p className="eyebrow">SKILL SIMULATOR</p><h3>スキルシミュレーター</h3></div></div>
        <p className="catalog-note">頭・胴・腕・腰・脚を1部位ずつ選ぶと、5部位のスキルを合計して表示します。選んだ装備はまとめてウィッシュリストに追加できます（生産素材と強化素材も素材管理に登録されます）。合計スキルに近い最強装備も下に表示されます。</p>
        <div className="simulator-selects">
          {simulatorParts.map(({ part, items }) => {
            const selected = catalogEquipment.find((entry) => entry.id === simulatorSelection[part])
            return (
              <div className="simulator-part" key={part}>
                <label>{part} <select aria-label={`${part}の装備を選ぶ`} value={simulatorSelection[part]} onChange={(event) => setSimulatorSelection((selection) => ({ ...selection, [part]: event.target.value }))}><option value="">— 選んでいません —</option>{items.map((item) => (<option key={item.id} value={item.id}>{item.name}</option>))}</select></label>
                {selected && <small>{selected.skill}</small>}
              </div>
            )
          })}
        </div>
        <div className="panel-heading"><div><h3>合計スキル</h3></div></div>
        {simulatorTotalSkills.length > 0 ? (
          <div className="requirements">
            {simulatorTotalSkills.map((entry) => (<span className="requirement" key={entry.skillName}>{entry.skillName} Lv{entry.level}</span>))}
          </div>
        ) : (
          <p className="empty-state">装備を選ぶと、ここに合計スキルが表示されます。</p>
        )}
        {simulatorDefenseValues.length > 0 && (
          <p className="catalog-note">防御力合計: {simulatorTotalDefense}{simulatorDefenseValues.length < 5 ? `（${simulatorDefenseValues.length}部位分の合計）` : ''}（各部位の最高防御力の合計です）</p>
        )}
        {simulatorTotalSkills.length > 0 && (
          <div className="panel-heading"><div><h3>このスキル構成に近い最強装備</h3></div></div>
        )}
        {simulatorTotalSkills.length > 0 && simulatorClosestBestSets.length > 0 ? (
          <div className="catalog-list">
            {simulatorClosestBestSets.map(({ set, matched }) => (
              <article className="catalog-row" key={set.id}>
                <div className="catalog-info">
                  <button type="button" className="link-button" onClick={() => jumpToBestSet(set)}><strong>{set.name}</strong></button>
                  <small>{set.character} ・ ビルド：{set.build ?? 'おすすめ'} <span className={`best-set-target best-set-target-${set.target}`}>{bestSetTargetLabel[set.target]}</span></small>
                  <small>共通スキル: {matched.map((entry) => `${entry.skillName} Lv${entry.level}`).join('、')}</small>
                </div>
              </article>
            ))}
          </div>
        ) : simulatorTotalSkills.length > 0 ? (
          <p className="empty-state">このスキル構成に近い最強装備はありません。</p>
        ) : null}
        <div className="filter-buttons">
          <button type="button" className="catalog-add-button" onClick={addSimulatorToWishlist} disabled={simulatorSelectedItems.filter((entry) => entry.item !== null).length === 0}>この5部位をウィッシュリストに追加</button>
          <button type="button" className="compare-button" onClick={() => setSimulatorSelection({ 頭: '', 胴: '', 腕: '', 腰: '', 脚: '' })}>クリア</button>
        </div>
        <p className="catalog-note">スキルレベルは生産時の表記で計算しています。強化でレベルが上がるスキルもあります。</p>
      </section>)}
      {page === 'character' && (<section className="panel catalog-panel" id="character">
        {(() => { const rightSrc = characterKeyArt[characterPage]; if (!rightSrc) return null; return (<div className="character-page-background" aria-hidden="true"><img className="character-page-background-image" src={rightSrc} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} /></div>) })()}
        <div className="panel-heading"><div><p className="eyebrow">CHARACTER</p><h3>{characterPage === '主人公' && bestSetWeaponTypeFilter !== 'すべて' ? `主人公・${bestSetWeaponTypeFilter}` : characterPage}</h3></div><span className="catalog-count">{bestSetCharacterCount(characterPage)} セット</span></div>
        <p><button type="button" className="link-button" onClick={() => goToPage('best-equipment')}>← 最強装備に戻る</button></p>
        {(characterFullBodyImages[characterPage] ?? []).length > 0 ? (
          <div className="character-fullbody-images">
            {(characterFullBodyImages[characterPage] ?? []).map((src, index) => (
              <img key={index} className="character-fullbody-image" src={src} alt={characterPage === '主人公' ? (index === 0 ? '主人公（男性）の全体画像' : '主人公（女性）の全体画像') : `${characterPage}の全体画像`} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
            ))}
          </div>
        ) : (
          <div className="character-fullbody-images">
            {(characterImages[characterPage] ?? []).map((src, index) => (
              <img key={index} className="character-image" src={src} alt={characterPage === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : characterPage} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
            ))}
          </div>
        )}
        {characterPageInfo.length > 0 && (
          <div className="character-info">
            {characterPageInfo.map((entry) => (
              <span className="character-info-item" key={entry.label}>{entry.label}：{entry.value}</span>
            ))}
          </div>
        )}
        <p className="catalog-note">全体画像は Monster Hunter Wiki の Render（Image Gallery の Renders）を使っています。背景のキーアートは同じく Image Gallery の Key Art を使っています（キーアートがないキャラは背景なし）。主人公は男女2枚の画像を表示します。表示されない画像はリンク切れのため、そのまま文字だけで表示されます。</p>
        {renderCharacterEsou(characterPage)}
        {characterPage === '主人公' && renderProtagonistWeaponTypeFilter()}
        {bestSetBuilds.length > 1 && (
          <div className="filter-buttons" role="group" aria-label="ビルドで絞り込む">
            <button type="button" className={bestSetBuild === 'すべて' ? 'selected' : ''} onClick={() => setBestSetBuild('すべて')}>すべて（{weaponFilteredSets.length}セット）</button>
            {bestSetBuilds.map((build) => (
              <button key={build} type="button" className={bestSetBuild === build ? 'selected' : ''} onClick={() => setBestSetBuild(build)}>{build}（{bestSetBuildCount(build)}セット）</button>
            ))}
          </div>
        )}
        <div className="catalog-list">
          {characterPage === '主人公' ? (
            protagonistBestSetsByWeaponType.map((group) => (
              <section className="best-set-weapon-group" key={group.weaponType}>
                <h4 className="best-set-weapon-heading">{group.weaponType}（{group.sets.length}セット）</h4>
                {group.sets.map((set) => renderBestSet(set))}
              </section>
            ))
          ) : (
            visibleBestSets.map((set) => renderBestSet(set))
          )}
          {visibleBestSets.length === 0 && <p className="empty-state">このキャラクターの最強装備はまだありません。</p>}
        </div>
      </section>)}
      {page === 'best-equipment' && (<section className="panel catalog-panel" id="best-equipment">
        <div className="panel-heading"><div><p className="eyebrow">BEST EQUIPMENT</p><h3>最強装備</h3></div><span className="catalog-count">{displayedBestSets.length} セット</span></div>
        <p className="catalog-note">gamewithの「最強装備」とgame8の「最強装備」（2026-11-29時点）をもとにしています。セットを追加すると、武器と防具5部位の生産素材と強化素材が素材管理に登録されます。キャラクターの画像は Monster Hunter Wiki の Profile Icon（Image Gallery の Characters）を使っています。主人公は男女2枚の画像を表示します。表示されない画像はリンク切れのため、そのまま文字だけで表示されます。キャラクターのアイコンを押すと、そのキャラクターのページに移動します。</p>
        <div className="character-grid" role="group" aria-label="キャラクターのページに移動">
          <button type="button" className={bestSetCharacter === 'すべて' ? 'character-grid-cell selected' : 'character-grid-cell'} onClick={() => { setBestSetCharacter('すべて'); setBestSetBuild('すべて') }} aria-pressed={bestSetCharacter === 'すべて'}><span className="character-grid-all">★</span><span className="character-grid-name">すべて（{bestSetCharacterCount('すべて')}セット）</span></button>
          {characterGridEntries.map((entry) => (
            <button key={entry.key} type="button" className={entry.selected ? 'character-grid-cell selected' : 'character-grid-cell'} onClick={() => goToCharacter(entry.character, entry.weaponType)} aria-pressed={entry.selected} title={`${entry.label}のページを見る`}>
              <span className="character-grid-images">{(characterImages[entry.character] ?? []).map((src, index) => (
                <img key={index} className="character-grid-image" src={src} alt={entry.character === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : entry.character} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
              ))}</span>
              <span className="character-grid-name">{entry.label}（{entry.count}セット）</span>
            </button>
          ))}
        </div>
        <div className="list-tools"><label>キャラクター <select aria-label="キャラクターで絞り込む" value={bestSetCharacter} onChange={(event) => { setBestSetCharacter(event.target.value); setBestSetBuild('すべて') }}><option value="すべて">すべて（{bestSetCharacterCount('すべて')}セット）</option><option value="主人公">主人公（{bestSetCharacterCount('主人公')}セット）</option><option value="エンショウ">エンショウ（{bestSetCharacterCount('エンショウ')}セット）</option><option value="ブリックス">ブリックス（{bestSetCharacterCount('ブリックス')}セット）</option><option value="ミドリ">ミドリ（{bestSetCharacterCount('ミドリ')}セット）</option><option value="リュウノスケ">リュウノスケ（{bestSetCharacterCount('リュウノスケ')}セット）</option><option value="クレス">クレス（{bestSetCharacterCount('クレス')}セット）</option><option value="ラヤ">ラヤ（{bestSetCharacterCount('ラヤ')}セット）</option><option value="アケニア">アケニア（{bestSetCharacterCount('アケニア')}セット）</option><option value="フォリオ">フォリオ（{bestSetCharacterCount('フォリオ')}セット）</option><option value="ロード">ロード（{bestSetCharacterCount('ロード')}セット）</option><option value="ペペ">ペペ（{bestSetCharacterCount('ペペ')}セット）</option><option value="ルカ">ルカ（{bestSetCharacterCount('ルカ')}セット）</option><option value="スティリア">スティリア（{bestSetCharacterCount('スティリア')}セット）</option><option value="マドレ">マドレ（{bestSetCharacterCount('マドレ')}セット）</option><option value="フィーヤ">フィーヤ（{bestSetCharacterCount('フィーヤ')}セット）</option><option value="ヘイズ">ヘイズ（{bestSetCharacterCount('ヘイズ')}セット）</option></select></label>{bestSetCharacter !== 'すべて' && (<span className="character-filter-images">{(characterImages[bestSetCharacter] ?? []).map((src, index) => (
                      <button key={index} type="button" className="character-filter-image-button" title={`${bestSetCharacter}のページを見る`} aria-label={`${bestSetCharacter}のページを見る`} onClick={() => goToCharacter(bestSetCharacter)}>
                        <img className="character-image" src={src} alt={bestSetCharacter === '主人公' ? (index === 0 ? '主人公（男性）' : '主人公（女性）') : bestSetCharacter} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none' }} />
                      </button>
                    ))}</span>)}<span>{displayedBestSets.length} 件表示</span><label>並び替え <select aria-label="最強装備の並び替え" value={bestSetSort} onChange={(event) => setBestSetSort(event.target.value as 'none' | 'easiest')}><option value="none">並び替えなし</option><option value="easiest">作りやすい順</option></select></label></div>
        <div className="filter-buttons" role="group" aria-label="作成済みで絞り込む">
          <button type="button" className={bestSetOnlyNotCrafted ? 'selected' : ''} onClick={() => setBestSetOnlyNotCrafted((value) => !value)}>未作成だけ（{bestSetNotCraftedCount}件）</button>
        </div>
        {bestSetCharacter === '主人公' && renderProtagonistWeaponTypeFilter()}
        {bestSetBuilds.length > 1 && (
          <div className="filter-buttons" role="group" aria-label="ビルドで絞り込む">
            <button type="button" className={bestSetBuild === 'すべて' ? 'selected' : ''} onClick={() => setBestSetBuild('すべて')}>すべて（{weaponFilteredSets.length}セット）</button>
            {bestSetBuilds.map((build) => (
              <button key={build} type="button" className={bestSetBuild === build ? 'selected' : ''} onClick={() => setBestSetBuild(build)}>{build}（{bestSetBuildCount(build)}セット）</button>
            ))}
          </div>
        )}
        {compareBestSetIds.length > 0 && (
          <div className="compare-panel">
            <div className="compare-heading"><strong>最強装備を比べる（{compareBestSetIds.length}/2）</strong><button type="button" className="compare-button" onClick={() => setCompareBestSetIds([])}>クリア</button></div>
            {compareBestSetIds.length === 1 && <p className="compare-hint">もう1つ「比べる」を押すと並べて比べられます。</p>}
            <div className="compare-grid">
              {compareBestSetIds.map((id) => {
                const set = catalogBestSets.find((entry) => entry.id === id)
                if (!set) return null
                const pieces = set.pieces.map((piece) => {
                  if (piece.kind === 'weapon') {
                    const catalog = catalogWeapons.find((item) => item.id === piece.catalogId)
                    return { key: piece.catalogId, part: `武器・${catalog?.weaponType ?? ''}`, name: catalog?.name ?? piece.catalogId }
                  }
                  const catalog = catalogEquipment.find((item) => item.id === piece.catalogId)
                  return { key: piece.catalogId, part: catalog?.type ?? '', name: catalog?.name ?? piece.catalogId }
                })
                const missing = bestSetMissingMaterials(set)
                const missingTotal = missing.reduce((sum, entry) => sum + entry.missing, 0)
                return (
                  <div className="compare-card" key={set.id}>
                    <strong>{set.name}</strong>
                    <small>{set.character} ・ {set.attribute} ・ ビルド：{set.build ?? 'おすすめ'} <span className={`best-set-target best-set-target-${set.target}`}>{bestSetTargetLabel[set.target]}</span></small>
                    <small>セットスキル: {set.setSkill === '' ? '—' : set.setSkill + setSkillNote(set.setSkill)}</small>
                    <small>不足素材の合計 {missingTotal}個（{missing.length}種類）</small>
                    <div className="requirements">部位:{pieces.map((piece) => (<span className="requirement" key={piece.key}>{piece.part}：{piece.name}</span>))}</div>
                    {missing.length > 0 && (<div className="requirements">不足素材:{missing.map((entry) => (<span className="requirement missing" key={entry.name}>{entry.name} ×{entry.missing}</span>))}</div>)}
                  </div>
                )
              })}
            </div>
          </div>
        )}
        <div className="catalog-list">
          {bestSetCharacter === '主人公' ? (
            displayedProtagonistBestSetsByWeaponType.map((group) => (
              <section className="best-set-weapon-group" key={group.weaponType}>
                <h4 className="best-set-weapon-heading">{group.weaponType}（{group.sets.length}セット）</h4>
                {group.sets.map((set) => renderBestSet(set))}
              </section>
            ))
          ) : (
            displayedBestSets.map((set) => renderBestSet(set))
          )}
          {displayedBestSets.length === 0 && <p className="empty-state">{bestSetOnlyNotCrafted ? '未作成の最強装備はありません。' : 'このキャラクターの最強装備はまだありません。'}</p>}
        </div>
      </section>)}
      {page === 'party' && (<section className="panel catalog-panel" id="party">
        <div className="panel-heading"><div><p className="eyebrow">PARTY</p><h3>パーティ編成</h3></div></div>
        <p className="catalog-note">メイン1人＋サブ3人のパーティを記録するページ。メインは自分で操作するキャラ、サブは奥義で援護するキャラ。上の「gamewithのおすすめ編成」は参照用、下の「自分のパーティ」に自分の編成を書く。パーティは10個まで作れて、名前を付けて切り替えられる。</p>
        <h4 className="best-set-weapon-heading">gamewithのおすすめ編成</h4>
        <div className="party-teams">
          {partyRecommendedTeams.map((team) => (
            <article className="party-team" key={team.name}>
              <h4>{team.name}</h4>
              <p>{team.note}</p>
              <div className="party-team-row"><span>メイン：</span>{renderPartyTeamMember(team.main)}</div>
              <div className="party-team-row"><span>サブ：</span>{team.subs.map((member) => renderPartyTeamMember(member))}</div>
              {team.swaps.length > 0 && (<details className="party-swaps"><summary>入れ替え候補</summary><ul>{team.swaps.map((swap, swapIndex) => (<li key={swapIndex}><button type="button" className="link-button" onClick={() => goToCharacter(swap.character)}>{swap.character}</button> → {swap.replaces}：{swap.note}</li>))}</ul></details>)}
              <button type="button" className="party-copy-button" onClick={() => setPendingPartyCopy({ name: team.name, characters: [team.main.character, ...team.subs.map((member) => member.character)] })}>自分のパーティにコピー</button>
            </article>
          ))}
        </div>
        <h4 className="best-set-weapon-heading">属性別チーム</h4>
        <div className="party-teams">
          {partyElementTeams.map((team) => (
            <article className="party-team" key={team.element}>
              <h4>{team.element}属性</h4>
              <div className="party-team-row"><span>リーダー：</span>{renderPartyTeamMember(team.lead)}</div>
              <div className="party-team-row"><span>メンバー：</span>{team.members.map((member) => renderPartyTeamMember(member))}</div>
              <p>{team.note}</p>
              <button type="button" className="party-copy-button" onClick={() => setPendingPartyCopy({ name: `${team.element}属性チーム`, characters: [team.lead.character, ...team.members.map((member) => member.character)] })}>自分のパーティにコピー</button>
            </article>
          ))}
        </div>
        <h4 className="best-set-weapon-heading">Buddy（オトモ）の選び方</h4>
        <p>メイン操作の冒険者のBuddyを優先し、サブは全体のダメージを上げる支援効果のBuddyを選ぶ。SSRのBuddyは、特定の攻撃や属性の冒険者にだけ効果が出るものがあるので、合う冒険者を確認すること。</p>
        <ul className="party-buddy-list">
          {partyBuddies.map((buddy) => (<li key={buddy.name}><strong>{buddy.name}</strong>{buddy.typeJa !== '' ? `（${buddy.typeJa}）` : ''}：{buddy.effect}</li>))}
        </ul>
        <p>タイプの説明：極撃は大ダメージ、巧作は制圧・デバフ、支援はバフ・回復が得意。メイン以外は巧作か支援で固め、属性共鳴も意識する。オトモの種類はオトモアイルー（極撃）・オトモメドリー（支援）・オトモルタコン（巧作）で、ルタコン系のBuddyは巧作タイプの冒険者と似たデバフ系の効果を持つ。</p>
        <p className="catalog-note">出典：gamewith（Best Teams and Team Comps、Buddy Tier List）。game8の「最強パーティと編成のコツ」「最強オトモランキング」でも照合した。チームやBuddyは記事に書いてあるものだけを載せている。</p>
        <h4 className="best-set-weapon-heading">自分のパーティ</h4>
        <div className="party-manager">
          <label className="party-select-label">パーティ <select aria-label="編集中のパーティ" value={activePartyIndex} onChange={(event) => setPartyCollection((prev) => ({ ...prev, activeIndex: Number(event.target.value) }))}>{partyCollection.parties.map((entry, index) => (<option key={index} value={index}>{entry.name !== '' ? entry.name : `パーティ${index + 1}`}</option>))}</select></label>
          <label className="party-select-label">名前 <input className="party-manager-name" type="text" aria-label="パーティの名前" value={activePartyName} onChange={(event) => renameActiveParty(event.target.value)} /></label>
          <button type="button" className="party-manager-button" disabled={partyCollection.parties.length >= 10} onClick={addParty}>＋ 追加</button>
          <button type="button" className="party-manager-button" disabled={partyCollection.parties.length <= 1} onClick={() => setPendingPartyDeleteIndex(activePartyIndex)}>削除</button>
        </div>
        {partyHasDuplicateCharacter(party) && (<p className="party-warning">同じキャラが2つの枠に入っています。1つのキャラは1つの枠だけにしてください。</p>)}
        <div className="party-slots">
          {[0, 1, 2, 3].map((index) => renderPartySlot(index))}
        </div>
      </section>)}
      <footer className="footer">MHO WISHLIST <span>・</span> PERSONAL HUNTER'S DATABASE</footer>
    </main>
    <nav className="mobile-nav">{navItems.map((item) => (<a key={item.label} className={page === item.page ? 'active' : ''} href={`#${item.page}`} onClick={(event) => { event.preventDefault(); goToPage(item.page) }}><span>{item.icon}</span>{item.label}</a>))}</nav>
  </div>
}

export default App
