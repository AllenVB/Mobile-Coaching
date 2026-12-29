import { describe, expect, it } from 'vitest'

import { pushAccount, pushPrompt, type PushPromptFacts } from '@/lib/pushPrompt'

const facts: PushPromptFacts = { askedAccount: null, account: pushAccount('member', '1'), registered: false, permission: { granted: false, canAskAgain: true } }

describe('pushPrompt', () => {
  it('asks someone who comes in for the first time', () => {
    expect(pushPrompt(facts)).toBe('ask')
  })

  it('asks each person on the phone once', () => {
    expect(pushPrompt({ ...facts, askedAccount: 'member:1' })).toBe('skip')
    expect(pushPrompt({ ...facts, askedAccount: 'coach:1' })).toBe('ask')
  })

  it('turns them on without a question when the phone allows them already', () => {
    expect(pushPrompt({ ...facts, permission: { granted: true, canAskAgain: true } })).toBe('turnOn')
    expect(pushPrompt({ ...facts, askedAccount: 'member:1', permission: { granted: true, canAskAgain: true } })).toBe('skip')
  })

  it('says nothing when they are on or the phone would not show the question', () => {
    expect(pushPrompt({ ...facts, registered: true })).toBe('skip')
    expect(pushPrompt({ ...facts, permission: { granted: false, canAskAgain: false } })).toBe('skip')
  })
})
