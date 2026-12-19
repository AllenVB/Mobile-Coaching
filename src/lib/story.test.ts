import { describe, expect, it } from 'vitest'

import { memberStoryStatus, storiesForMember, storyAction } from './story'

describe('story for the member', () => {
  it('words the status from the member side', () => {
    expect(memberStoryStatus({ status: 'AWAITING_CONSENT' })).toBe('Onayını bekliyor')
    expect(memberStoryStatus({ status: 'PUBLISHED' })).toBe('Onay verdin · sitede yayında')
  })

  it('offers an answer while asked and a revoke once agreed', () => {
    expect(storyAction({ status: 'AWAITING_CONSENT' })).toBe('answer')
    expect(storyAction({ status: 'CONSENTED' })).toBe('revoke')
    expect(storyAction({ status: 'PUBLISHED' })).toBe('revoke')
    expect(storyAction({ status: 'DECLINED' })).toBeNull()
    expect(storyAction({ status: 'REVOKED' })).toBeNull()
  })

  it('leaves out drafts', () => {
    expect(storiesForMember([{ status: 'DRAFT' }, { status: 'DECLINED' }])).toEqual([{ status: 'DECLINED' }])
  })
})
