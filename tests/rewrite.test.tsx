import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'prompt-master',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false },
} as any

type Session = { box: string; maxTokens: number }

// Stands in for the engine: a prompt box, and a model that answers with `model`.
function setup(on: On, model: (s: Session) => any): Session {
  const s: Session = { box: 'rough draft', maxTokens: 0 }
  on('prompt.read', () => ({ value: { text: s.box, cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    s.box = e.text
    return { isFilled: true }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('model.complete', (_, e: any) => {
    s.maxTokens = e.maxTokens
    return model(s)
  })
  return s
}

const reply = (text: string, output_tokens = 50) => ({
  value: {
    isAnswered: true,
    text,
    usage: { input_tokens: 1, output_tokens, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  },
})

const rewrite = ($: any) => $.command.run({ command: 'prompt-master', args: '' })

test('a rewrite fills the box and offers Undo', async ($, on) => {
  const s = setup(on, () => reply('better prompt'))
  await rewrite($)
  expect(s.box).toBe('better prompt')
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'undo' })).toBeDefined()
  await ui.unmount()
})

test('a reply cut off at the token cap keeps the draft', async ($, on) => {
  const s = setup(on, s => reply('better pro', s.maxTokens))
  await rewrite($)
  expect(s.box).toBe('rough draft')
})

test('text typed during a rewrite is kept', async ($, on) => {
  const s = setup(on, s => {
    s.box = 'rough draft plus more'
    return reply('better prompt')
  })
  await rewrite($)
  expect(s.box).toBe('rough draft plus more')
})

test('a rejected model call does not leave the button stuck', async ($, on) => {
  let calls = 0
  const s = setup(on, () => {
    if (calls++ === 0) throw new Error('model blocked')
    return reply('better prompt')
  })
  await rewrite($)
  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ key: 'master' }))?.text).not.toMatch(/Rewriting/)
  await ui.unmount()
  await rewrite($)
  expect(s.box).toBe('better prompt')
})
