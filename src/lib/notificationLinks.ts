/**
 * The server writes where a notification leads as a website path ("/uye/olcumlerim?sekme=haftalik"); the app opens
 * the matching screen. Anything unknown opens the member's home rather than nothing.
 */
export function appRouteFor(linkPath: string | null | undefined): string {
  if (!linkPath) return '/uye'
  const [path, query = ''] = linkPath.split('?')
  const params = new URLSearchParams(query)
  if (path.startsWith('/yonetim')) return coachRouteFor(path, params)
  const tab = params.get('sekme')
  switch (path.replace(/\/+$/, '')) {
    case '/uye/olcumlerim':
      if (tab === 'haftalik') return '/takip/haftalik'
      if (tab === 'aylik' || tab === 'olculer') return '/takip/olcumler'
      if (tab === 'fotograflar') return '/takip/fotograflar'
      return '/uye/takip'
    case '/uye/fotograflar':
      return '/takip/fotograflar'
    case '/uye/gunluk':
      return '/takip/ogunler'
    case '/uye/mesajlar':
      return tab === 'form' ? '/form-kontrol' : '/uye/mesajlar'
    case '/uye/gecmis':
      return '/uye/kayitlar'
    case '/uye/profil':
      return '/uye/profil'
    case '/uye/bildirimler':
      return '/bildirimler'
    default:
      return '/uye'
  }
}

/** The coach's notifications point at the website's panel ("/yonetim/mesajlar?uye=…"). */
function coachRouteFor(path: string, params: URLSearchParams): string {
  const member = params.get('uye')
  if (path.replace(/\/+$/, '') === '/yonetim/mesajlar') return member ? `/sohbet/${member}` : '/koc/mesajlar'
  return '/koc'
}
