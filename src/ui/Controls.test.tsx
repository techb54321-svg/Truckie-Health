/**
 * The number box with the big plus and minus buttons (used for blood pressure, waist, weight,
 * sleep, height and a typed-in diabetes score).
 *
 * These tests type one key at a time, the way a thumb does on a phone keyboard.
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Stepper } from './Controls.tsx'

/** A tiny screen holding one number box, which shows the number it has been given underneath. */
function Box({ start, min = 60, max = 250, step = 1 }: { start: number; min?: number; max?: number; step?: number }) {
  const [value, setValue] = useState(start)
  return (
    <>
      <Stepper label="Top number" value={value} min={min} max={max} step={step} onChange={setValue} minusLabel="Less" plusLabel="More" />
      <output>{Number.isNaN(value) ? 'nothing' : String(value)}</output>
    </>
  )
}

const box = () => screen.getByLabelText<HTMLInputElement>('Top number')
const held = () => screen.getByRole('status').textContent

describe('Typing a number', () => {
  it('lets the driver wipe the box and type a different number, one key at a time', async () => {
    const user = userEvent.setup()
    render(<Box start={134} />)
    await user.click(box())
    await user.keyboard('{Backspace}{Backspace}{Backspace}')
    expect(box().value).toBe('')
    await user.keyboard('95')
    expect(box().value).toBe('95')
    expect(box()).toHaveFocus()
    expect(held()).toBe('95')
  })

  it('counts an emptied box as "nothing entered", not as the last number typed', async () => {
    const user = userEvent.setup()
    render(<Box start={134} />)
    await user.click(box())
    await user.keyboard('{Backspace}{Backspace}{Backspace}')
    expect(held()).toBe('nothing')
    await user.tab()
    expect(box().value).toBe('')
    expect(held()).toBe('nothing')
  })

  it('does not quietly change a typing slip into the biggest allowed number', async () => {
    const user = userEvent.setup()
    render(<Box start={134} />)
    await user.clear(box())
    await user.type(box(), '1200')
    await user.tab()
    // Still 1200, so the screen can say "that number does not look right" instead of saving 250.
    expect(box().value).toBe('1200')
    expect(held()).toBe('1200')
  })

  it('keeps one decimal place where the box takes them, and whole numbers where it does not', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Box start={95} min={30} max={350} step={0.5} />)
    await user.clear(box())
    await user.type(box(), '98.44')
    await user.tab()
    expect(held()).toBe('98.4')
    unmount()

    render(<Box start={134} />)
    await user.clear(box())
    await user.type(box(), '127.6')
    await user.tab()
    expect(held()).toBe('128')
  })
})

describe('The plus and minus buttons', () => {
  it('go up and down by one step and stop at the limits', async () => {
    const user = userEvent.setup()
    render(<Box start={249} />)
    await user.click(screen.getByRole('button', { name: 'More' }))
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(held()).toBe('250')
    await user.click(screen.getByRole('button', { name: 'Less' }))
    expect(held()).toBe('249')
  })

  it('start from the lowest number when the box is empty', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Box start={Number.NaN} min={0} max={40} />)
    expect(box().value).toBe('')
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(held()).toBe('0')
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(held()).toBe('1')
    unmount()

    render(<Box start={Number.NaN} min={0} max={40} />)
    await user.click(screen.getByRole('button', { name: 'Less' }))
    expect(held()).toBe('0')
  })

  it('replace whatever was half-typed in the box', async () => {
    const user = userEvent.setup()
    render(<Box start={134} />)
    await user.clear(box())
    await user.type(box(), '12')
    await user.click(screen.getByRole('button', { name: 'More' }))
    expect(box().value).toBe('60')
    expect(held()).toBe('60')
  })
})
