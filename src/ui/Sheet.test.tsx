/**
 * The panel that slides up from the bottom (used to add a reading, pick a shift, confirm a delete).
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import '../i18n/index.ts'
import { Sheet } from './Sheet.tsx'

/** A sheet with one text box in it. Every key typed redraws the sheet, as it does in the app. */
function Example() {
  const [open, setOpen] = useState(true)
  const [text, setText] = useState('')
  return (
    <>
      <Sheet title="Add a reading" open={open} onClose={() => setOpen(false)}>
        <label>
          Reading
          <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      </Sheet>
      <output>{text}</output>
    </>
  )
}

describe('The slide-up sheet', () => {
  it('takes the focus when it opens, so a screen reader starts inside it', () => {
    render(<Example />)
    expect(screen.getByRole('dialog', { name: 'Add a reading' })).toHaveFocus()
  })

  it('leaves the cursor in the box while the driver types', async () => {
    const user = userEvent.setup()
    render(<Example />)
    const box = screen.getByLabelText('Reading')
    await user.click(box)
    await user.keyboard('138')
    // If the sheet grabbed the focus back after each key, only the "1" would arrive.
    expect(box).toHaveFocus()
    expect(screen.getByRole('status')).toHaveTextContent('138')
  })

  it('closes on the Escape key and on the close button', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Example />)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()

    render(<Example />)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
