/** Turkish-aware search folding: "ayse" finds "Ayşe", "isik" finds "Işık", "SÜLEYMAN" finds "süleyman". */
export function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

/**
 * Capitals by Turkish rules ("Giriş" → "GİRİŞ", "Dinlenme" → "DİNLENME"). React Native's textTransform: 'uppercase'
 * ignores the language and writes "GIRIŞ", so labels are uppercased here instead.
 */
export function upper(text: string): string {
  return text.toLocaleUpperCase('tr-TR')
}
