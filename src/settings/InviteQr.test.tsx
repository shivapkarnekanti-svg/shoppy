import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import InviteQr from './InviteQr'

afterEach(cleanup)

it('draws the link as a black-on-white SVG with a text label', () => {
  render(<InviteQr text="https://shoppy.example/?join=ACDEFGHJKLMN" />)
  const svg = screen.getByRole('img', { name: 'QR code for the invite link' })
  expect(svg.querySelector('path')?.getAttribute('d')).toMatch(/^M\d+ \d+h1v1h-1z/)
  expect(svg.querySelector('rect')?.getAttribute('fill')).toBe('#fff')
})
