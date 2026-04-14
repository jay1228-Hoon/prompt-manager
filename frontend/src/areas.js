/**
 * 유아스토리 영역 구조 상수
 * 놀이공방 / 스파크 / 프롬프트관리 앱 공통 사용
 *
 * 문서 기반 확정값 (고정, 동적 설계 불필요)
 */

// ══════════════════════════════════════════════
// 연령 정의
// ══════════════════════════════════════════════
export const AGE_GROUPS = {
  INFANT: {
    label: '영아',
    ages: [
      { id: 'infant_0',   label: '0세',        level: true  },
      { id: 'infant_1',   label: '1세',        level: true  },
      { id: 'infant_2',   label: '2세',        level: true  },
      { id: 'infant_01',  label: '0-1세 혼합반', level: true  },
      { id: 'infant_12',  label: '1-2세 혼합반', level: true  },
      { id: 'infant_012', label: '0-1-2세 연장반', level: true },
    ],
    // 영아 계획안 수준 구분 (각 연령 내부)
    levels: [
      { id: 'level_1',      label: '1수준' },
      { id: 'level_2',      label: '2수준' },
      { id: 'level_12c',    label: '1-2수준 공통' },
      { id: 'level_12s',    label: '1-2수준 단계별' },
    ],
  },
  TODDLER: {
    label: '유아',
    ages: [
      { id: 'toddler_3', label: '만3세', level: false },
      { id: 'toddler_4', label: '만4세', level: false },
      { id: 'toddler_5', label: '만5세', level: false },
    ],
    levels: [], // 유아는 수준 구분 없음
  },
};

// ══════════════════════════════════════════════
// 영역 정의
// ══════════════════════════════════════════════

/**
 * 영아 영역 (8개 독립)
 * 구분: [실내자유놀이] / [실외놀이(대체놀이)]
 * 각 영역이 계획안 생성 단위 1:1 대응
 */
export const INFANT_AREAS = [
  // ─ 실내자유놀이 ─────────────────────────────
  { id: 'inf_language',  label: '언어',     group: '실내자유놀이' },
  { id: 'inf_sensory',   label: '감각/탐색', group: '실내자유놀이' },
  { id: 'inf_music',     label: '음률',     group: '실내자유놀이' },
  { id: 'inf_art',       label: '미술',     group: '실내자유놀이' },
  { id: 'inf_physical',  label: '신체',     group: '실내자유놀이' },
  { id: 'inf_role',      label: '역할',     group: '실내자유놀이' },
  { id: 'inf_block',     label: '쌓기',     group: '실내자유놀이' },
  // ─ 실외놀이(대체놀이) ──────────────────────
  { id: 'inf_outdoor',   label: '실외/대체', group: '실외놀이(대체놀이)', noSub: true },
];

/**
 * 유아 영역 (주제망 카드 8개)
 * 하나의 카드가 계획안 생성 단위
 * 카드 내부에 세부 영역이 포함됨 (sub)
 *
 * [놀이]: 쌓기, 역할, 언어, 수조작, 과학, 미술, 음률, 바깥놀이(대체)
 * [활동]: 이야기나누기, 동화·동시·동극, 음악, 신체·게임, 요리, 미술
 */
export const TODDLER_AREAS = [
  {
    id: 'tod_talk',
    label: '이야기나누기',
    group: '활동',          // 단독 (활동만)
    sub: [
      { id: 'tod_talk_main', label: '이야기나누기', type: '활동' },
    ],
  },
  {
    id: 'tod_language',
    label: '언어/동화·동시·동극',
    group: '놀이+활동',
    sub: [
      { id: 'tod_lang_play',  label: '언어',          type: '놀이' },
      { id: 'tod_lang_story', label: '동화·동시·동극', type: '활동' },
    ],
  },
  {
    id: 'tod_science',
    label: '과학',
    group: '놀이+활동',
    sub: [
      { id: 'tod_sci_play',    label: '과학', type: '놀이' },
      { id: 'tod_sci_cooking', label: '요리', type: '활동' },
    ],
  },
  {
    id: 'tod_art',
    label: '미술',
    group: '놀이+활동',
    sub: [
      { id: 'tod_art_play',     label: '미술(놀이)', type: '놀이' },
      { id: 'tod_art_activity', label: '미술(활동)', type: '활동' },
    ],
  },
  {
    id: 'tod_music',
    label: '음률/음악',
    group: '놀이+활동',
    sub: [
      { id: 'tod_music_rhythm', label: '음률', type: '놀이' },
      { id: 'tod_music_music',  label: '음악', type: '활동' },
    ],
  },
  {
    id: 'tod_block_role',
    label: '쌓기/역할',
    group: '놀이',
    sub: [
      { id: 'tod_block', label: '쌓기', type: '놀이' },
      { id: 'tod_role',  label: '역할', type: '놀이' },
    ],
  },
  {
    id: 'tod_math',
    label: '수조작',
    group: '놀이',           // 단독 (놀이만)
    sub: [
      { id: 'tod_math_main', label: '수조작', type: '놀이' },
    ],
  },
  {
    id: 'tod_outdoor',
    label: '바깥놀이/신체·게임',
    group: '놀이+활동',
    sub: [
      { id: 'tod_outdoor_out', label: '바깥놀이(대체)', type: '놀이' },
      { id: 'tod_outdoor_gym', label: '신체·게임',      type: '활동' },
    ],
  },
];

// ══════════════════════════════════════════════
// 헬퍼 함수
// ══════════════════════════════════════════════

/** 연령 ID로 영아/유아 구분 */
export function getAgeType(ageId) {
  if (!ageId) return null;
  if (ageId.startsWith('infant_')) return 'INFANT';
  if (ageId.startsWith('toddler_')) return 'TODDLER';
  return null;
}

/** 연령 ID로 해당 영역 목록 반환 */
export function getAreasByAge(ageId) {
  const type = getAgeType(ageId);
  if (type === 'INFANT')  return INFANT_AREAS;
  if (type === 'TODDLER') return TODDLER_AREAS;
  return [];
}

/** 영역 ID로 영역 정보 반환 (영아/유아 통합 검색) */
export function findArea(areaId) {
  return [...INFANT_AREAS, ...TODDLER_AREAS].find(a => a.id === areaId) || null;
}

/** 프롬프트 관리 앱에서 사용할 전체 연령×영역 키 목록 */
export function getAllPromptKeys() {
  const keys = [];
  // 영아
  for (const age of AGE_GROUPS.INFANT.ages) {
    for (const area of INFANT_AREAS) {
      keys.push({ ageId: age.id, ageLabel: age.label, areaId: area.id, areaLabel: area.label, type: 'INFANT' });
    }
  }
  // 유아
  for (const age of AGE_GROUPS.TODDLER.ages) {
    for (const area of TODDLER_AREAS) {
      keys.push({ ageId: age.id, ageLabel: age.label, areaId: area.id, areaLabel: area.label, type: 'TODDLER' });
    }
  }
  return keys;
}
