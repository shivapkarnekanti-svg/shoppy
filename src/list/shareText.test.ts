import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendText, shareText } from './shareText'

const e = (displayText: string, quantity = '', checked = false) => ({
  displayText,
  quantity,
  checked,
})

describe('shareText', () => {
  it('lists the unchecked entries with the open count', () => {
    expect(shareText('Costco', [e('milk', '2'), e('eggs', '', true), e('rice')])).toBe(
      'Costco (2)\n- 2 milk\n- rice',
    )
  })

  it('is empty when everything is checked', () => {
    expect(shareText('Costco', [e('milk', '', true)])).toBe('')
    expect(shareText('Costco', [])).toBe('')
  })

  it('keeps text as plain text', () => {
    expect(shareText('A', [e('<b>x</b>')])).toBe('A (1)\n- <b>x</b>')
  })
})

describe('sendText', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shares when the browser can', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { share })
    expect(await sendText('hi')).toBe('shared')
    expect(share).toHaveBeenCalledWith({ text: 'hi' })
  })

  it('copies when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    expect(await sendText('hi')).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('hi')
  })

  it('reports failure when neither works', async () => {
    vi.stubGlobal('navigator', {})
    expect(await sendText('hi')).toBe('failed')
  })
})
