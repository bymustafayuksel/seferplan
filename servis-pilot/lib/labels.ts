import type { SectorMode } from './domain';

export function sectorLabels(mode: SectorMode = 'factory') {
  if (mode === 'school') {
    return {
      mode: 'school' as const,
      modeTitle: 'Okul / Öğrenci Modu',
      passengerNoun: 'Öğrenci',
      passengerPlural: 'Öğrenciler',
      codeNoun: 'Okul No',
      deptNoun: 'Sınıf / Şube',
      shiftNoun: 'Seans / Dönem',
      riderRole: 'Veli / Öğrenci',
      adminRole: 'Okul / Koordinatör',
      optOutBtn: 'Bugün servise binmeyecek',
      optInBtn: 'Tekrar servise binecek',
      emptyMapTitle: 'Bugün için okul servisi bulunmuyor.',
    };
  }
  return {
    mode: 'factory' as const,
    modeTitle: 'Fabrika / Vardiya Modu',
    passengerNoun: 'Personel',
    passengerPlural: 'Personeller',
    codeNoun: 'Sicil',
    deptNoun: 'Bölüm',
    shiftNoun: 'Vardiya',
    riderRole: 'Çalışan',
    adminRole: 'İK / Yönetici',
    optOutBtn: 'Bugün servise binmeyeceğim',
    optInBtn: 'Tekrar bineceğim',
    emptyMapTitle: 'Bugün için görüntülenecek sefer yok.',
  };
}
