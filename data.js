export const BONUS_URL = 'https://www.youtube.com/watch?v=oPqaWFoSBpU';

export const WHEEL_SECTORS = [
  {
    id: 'thyroid',
    label: 'Nadczynność tarczycy',
    shortLabel: 'Tarczyca',
    isTarget: true,
  },
  {
    id: 'cushing',
    label: 'Zespół Cushinga',
    shortLabel: 'Cushing',
    isTarget: false,
  },
  {
    id: 'addison',
    label: 'Choroba Addisona',
    shortLabel: 'Addison',
    isTarget: false,
  },
  {
    id: 'diabetes2',
    label: 'Cukrzyca typu 2',
    shortLabel: 'Cukrzyca 2',
    isTarget: true,
  },
  {
    id: 'pheo',
    label: 'Guz chromochłonny',
    shortLabel: 'Pheo',
    isTarget: false,
  },
  {
    id: 'acromegaly',
    label: 'Akromegalia',
    shortLabel: 'Akromegalia',
    isTarget: false,
  },
  {
    id: 'prolactinoma',
    label: 'Prolaktynoma',
    shortLabel: 'Prolaktynoma',
    isTarget: true,
  },
  {
    id: 'diabetes_insipidus',
    label: 'Moczówka prosta',
    shortLabel: 'Moczówka',
    isTarget: false,
  },
];

export const STAGES = [
  {
    shape: 'triangle',
    name: 'ТРИКУТНИК',
    stepLabel: 'ПЕЧАТКА 1 / 3 • ТРИКУТНИК',
    instruction: 'Проведи лінію 1 → 2 → 3 → 1, щоб завести колесо',
    targetSectorId: 'thyroid',
    luckGain: 2900,
    stamp: 'ЗАФІКСОВАНО ✓',
    topic: 'Nadczynność tarczycy',
    question:
      'Patogeneza, objawy kliniczne i powikłania nadczynności tarczycy (choroba Gravesa-Basedowa, wole guzkowe toksyczne) — mechanizm przełomu tarczycowego.',
    nodes: [
      { index: 0, label: '1', angle: -90 },
      { index: 1, label: '2', angle: 30 },
      { index: 2, label: '3', angle: 150 },
    ],
    expectedSequence: [0, 1, 2, 0],
  },
  {
    shape: 'pentagon',
    name: "П'ЯТИКУТНИК",
    stepLabel: "ПЕЧАТКА 2 / 3 • П'ЯТИКУТНИК",
    instruction: "З'єднай 1 → 2 → 3 → 4 → 5 → 1",
    targetSectorId: 'diabetes2',
    luckGain: 3300,
    stamp: 'ЗАФІКСОВАНО ✓',
    topic: 'Cukrzyca typu 2',
    question:
      'Patogeneza cukrzycy typu 2: insulinooporność obwodowa, dysfunkcja komórek β trzustki oraz przewlekłe powikłania mikro- i makroangiopatyczne.',
    nodes: [
      { index: 0, label: '1', angle: -90 },
      { index: 1, label: '2', angle: -18 },
      { index: 2, label: '3', angle: 54 },
      { index: 3, label: '4', angle: 126 },
      { index: 4, label: '5', angle: 198 },
    ],
    expectedSequence: [0, 1, 2, 3, 4, 0],
  },
  {
    shape: 'star',
    name: 'ЗІРКА',
    stepLabel: 'ПЕЧАТКА 3 / 3 • ЗІРКА',
    instruction: 'Накресли зірку 1 → 2 → 3 → 4 → 5 → 1',
    targetSectorId: 'prolactinoma',
    luckGain: 3699,
    stamp: 'БАЗА ✓',
    topic: 'Prolaktynoma (База)',
    question:
      'Prolaktynoma (gruczolak przysadki wydzielający prolaktynę) — patomechanizm hiperprolaktynemii, objawy u kobiet i mężczyzn oraz klasyczne pytanie z bazy.',
    nodes: [
      { index: 0, label: '1', angle: -90 },
      { index: 1, label: '2', angle: 54 },
      { index: 2, label: '3', angle: 198 },
      { index: 3, label: '4', angle: -18 },
      { index: 4, label: '5', angle: 126 },
    ],
    expectedSequence: [0, 1, 2, 3, 4, 0],
  },
];
