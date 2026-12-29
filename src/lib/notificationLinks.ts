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
      if (tab === 'aylik' || tab === 'olculer') return '/uye/takip?sekme=aylik'
      if (tab === 'fotograflar') return '/uye/takip?sekme=fotograf'
      return '/uye/takip?sekme=haftalik'
    case '/uye/fotograflar':
      return '/uye/takip?sekme=fotograf'
    case '/uye/gunluk':
      return '/takip/ogunler'
    case '/uye/planlarim':
      // The website's entry and history views: "+" (gorunum=gir) and "Geçmiş verilerim" (gorunum=gecmis).
      if (tab === 'beslenme' && params.get('gorunum')) return '/takip/beslenme'
      if (tab === 'kardiyo' && params.get('gorunum')) return '/takip/aktivite'
      if (params.get('gorunum') === 'gecmis') return '/gecmis/antrenman'
      return tab === 'antrenman' || tab === 'beslenme' || tab === 'kardiyo' ? `/uye/planlar?sekme=${tab}` : '/uye/planlar'
    case '/uye/mesajlar':
      return tab === 'form' || tab === 'randevu' ? `/uye/mesajlar?sekme=${tab}` : '/uye/mesajlar'
    case '/uye/gecmis':
      return '/gecmis/antrenman'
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
  const clean = path.replace(/\/+$/, '')
  if (clean === '/yonetim/mesajlar') return member ? `/sohbet/${member}` : '/koc/mesajlar'
  if (clean === '/yonetim/randevular') return '/randevular'
  // "/yonetim/ogrenciler/<id>/haftalik": the student's file, on the matching tab where there is one.
  const student = clean.match(/^\/yonetim\/ogrenciler\/([^/]+)(?:\/([^/]+))?/)
  if (student) {
    const tabs: Record<string, string> = {
      haftalik: 'haftalik',
      'form-kontrol': 'form',
      antrenmanlar: 'antrenman',
      olcumler: 'olcum',
      'aylik-veriler': 'olcum',
      'beslenme-kayitlari': 'beslenme',
      fotograflar: 'foto',
      analiz: 'analiz',
      degisimlerim: 'degisim',
      planlar: 'planlar',
      bilgiler: 'bilgiler',
    }
    const tab = student[2] ? tabs[student[2]] : undefined
    return tab ? `/ogrenci/${student[1]}?sekme=${tab}` : `/ogrenci/${student[1]}`
  }
  return '/koc'
}
