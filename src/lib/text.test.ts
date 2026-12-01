import { describe, expect, it } from 'vitest'

import { fold, upper } from '@/lib/text'

describe('fold', () => {
  it('lets a search without Turkish letters or capitals find the name', () => {
    expect(fold('Ayşe Yılmaz')).toBe('ayse yilmaz')
    expect(fold('IŞIK')).toBe('isik')
    expect(fold('SÜLEYMAN Çağrı Öztürk')).toBe('suleyman cagri ozturk')
    expect(fold('İsmail')).toBe('ismail')
  })

  it('writes capitals by Turkish rules', () => {
    expect(upper('Giriş yap')).toBe('GİRİŞ YAP')
    expect(upper('Dinlenme')).toBe('DİNLENME')
    expect(upper('Planlarım')).toBe('PLANLARIM')
  })
})
