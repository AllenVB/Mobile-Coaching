import { describe, expect, it } from 'vitest'

import { hasTemplate, legalTemplate } from '@/lib/legalTemplates'

const details = { name: 'Ad Soyad', email: 'kvkk@ornek.com', address: 'Örnek Mah. 1, İstanbul', site: 's2000coaching.me' }

describe('ready-made legal texts', () => {
  it('fills the privacy notice with the coach as data controller and keeps what KVKK m. 10 requires', () => {
    const text = legalTemplate('kvkk', details)!
    expect(text).toContain('Veri sorumlusu: Ad Soyad')
    expect(text).toContain('Adres: Örnek Mah. 1, İstanbul')
    expect(text).toContain('kvkk@ornek.com')
    for (const part of ['İŞLENEN KİŞİSEL VERİLER', 'HUKUKİ SEBEPLER', 'TOPLAMA YÖNTEMİ', 'AKTARIM', 'HAKLARINIZ (KVKK m. 11)', 'BAŞVURU']) {
      expect(text).toContain(part)
    }
    // The rights list runs a) to ğ) and the abroad transfer is disclosed.
    expect(text).toContain('ğ) Kanuna aykırı işleme')
    expect(text).toContain('yurt dışına aktarılmaktadır')
  })

  it('keeps the health-data consent a text of its own, pointing to the notice rather than containing it', () => {
    const consent = legalTemplate('acik-riza', details)!
    expect(consent).toContain('AÇIK RIZA METNİ')
    expect(consent).not.toContain('AYDINLATMA METNİ VE GİZLİLİK POLİTİKASI')
    expect(consent).toContain('https://s2000coaching.me/yasal/kvkk')
    expect(consent).toContain('geri alabilirsiniz')
  })

  it('offers templates only for the pages it has one for', () => {
    expect(['kvkk', 'acik-riza', 'kullanim-kosullari', 'mesafeli-satis', 'iade'].every(hasTemplate)).toBe(true)
    expect(hasTemplate('cerez')).toBe(false)
    expect(legalTemplate('cerez', details)).toBeNull()
  })

  it('gives the distance-sales text the pre-contract information, the 14 days and the exception for a started service', () => {
    const text = legalTemplate('mesafeli-satis', { ...details, phone: '+90 555 111 22 33', taxInfo: '' })!
    expect(text).toContain('ÖN BİLGİLENDİRME')
    expect(text).toContain('MESAFELİ SATIŞ SÖZLEŞMESİ')
    expect(text).toContain('Adı soyadı: Ad Soyad')
    expect(text).toContain('Telefon: +90 555 111 22 33')
    expect(text).not.toContain('Vergi bilgisi')
    expect(text).toContain('14 (on dört) gün')
    expect(text).toContain('(h) bendi')
    expect(text).toContain('en geç 14 gün içinde')
    expect(text).toContain('Tüketici Hakem Heyetine')
    expect(text).toContain('https://s2000coaching.me/yasal/iade')
  })

  it('tells how to ask for a refund and where it goes', () => {
    const text = legalTemplate('iade', details)!
    expect(text).toContain('kvkk@ornek.com')
    expect(text).toContain('sipariş numaranızı')
    expect(text).toContain('IBAN')
    expect(text).not.toContain('Telefon:')
  })
})
