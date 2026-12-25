import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Status } from '../types'

const status = atom({ plugin: 'prompt-master', key: 'status' } as const, 'idle' as Status)
const original = atom({ plugin: 'prompt-master', key: 'original' } as const, null as string | null)

const SYSTEM = `You are Prompt Master. You rewrite a user's rough prompt for an AI assistant into a better prompt.

Rules:
- Keep the user's intent, facts, names, code, file paths and constraints exactly. Never invent requirements or details they did not give.
- Make the goal explicit up front, then the relevant context, then any constraints and the desired output format.
- Fix spelling and grammar, remove filler, resolve vague wording where the meaning is clear.
- Where something important is ambiguous, add a short line asking the assistant to state its assumption, rather than guessing.
- Match the length to the task: a quick question stays short. Use a short list only when it genuinely helps.
- Write in the user's voice (first person), addressed to the assistant.
- Output ONLY the rewritten prompt. No preamble, no quotes, no explanations.`

// Thinking spends from this cap too, and a reply cut at it still reads as answered.
const MAX_TOKENS = 16384

async function master($: EngineInterface): Promise<string> {
  if ((await read($, status)) === 'working') return 'Prompt Master is already working.'
  const box = await $.prompt.read()
  const draft = box.text.trim()
  if (!draft) {
    $.ui.toast('Prompt Master: type a rough prompt first')
    return 'Nothing to rewrite: the prompt box is empty.'
  }
  await update($, status, () => 'working')
  $.ui.status('✨ Prompt Master: rewriting…')
  try {
    const r = await $.model.complete({
      model: 'sonnet',
      system: SYSTEM,
      prompt: `Rewrite this rough prompt:\n\n<rough_prompt>\n${draft}\n</rough_prompt>`,
      maxTokens: MAX_TOKENS,
      effort: 'low',
      timeoutMs: 45000,
    })
    if (!r.isAnswered || !r.text.trim()) {
      await update($, status, () => 'error')
      const why = r.isAnswered ? 'empty reply' : r.reason
      $.ui.toast(`Prompt Master failed (${why}); your draft is unchanged`)
      return `Rewrite failed (${why}).`
    }
    if (r.usage.output_tokens >= MAX_TOKENS) {
      await update($, status, () => 'error')
      $.ui.toast('Prompt Master ran out of room; your draft is unchanged')
      return 'Rewrite failed (reply was cut off).'
    }
    const better = r.text.trim().replace(/^<\/?rough_prompt>|<\/?rough_prompt>$/g, '').trim()
    if ((await $.prompt.read()).text !== box.text) {
      await update($, status, () => 'idle')
      $.ui.toast('Prompt Master: the box changed while rewriting, so it was left alone')
      return `Here is the improved prompt:\n\n${better}`
    }
    const filled = await $.prompt.fill({ text: better, mode: 'replace' })
    if (!filled.isFilled) {
      await update($, status, () => 'error')
      $.ui.toast('Prompt Master could not write into the prompt box')
      return `Here is the improved prompt:\n\n${better}`
    }
    await update($, original, () => box.text)
    await update($, status, () => 'done')
    $.ui.toast('✨ Prompt rewritten. Review it, then send')
    return 'Prompt rewritten in the box.'
  } catch (err) {
    await update($, status, () => 'error')
    $.ui.toast('Prompt Master could not run; your draft is unchanged')
    return `Rewrite failed (${err instanceof Error ? err.message : String(err)}).`
  } finally {
    $.ui.status(undefined)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'prompt-master',
      description: 'Rewrite the draft in the prompt box into a better prompt',
    })
    return next(e)
  })

  on('command.run', { command: 'prompt-master' }, async $ => ({ text: await master($) }))

  // Once the person sends, forget the undo copy.
  on('prompt.submit', async ($, e, next) => {
    await update($, original, () => null)
    await update($, status, () => 'idle')
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const s = await read($, status)
    const prev = await read($, original)

    return (
      <Box flexDirection="row" gap={1}>
        <Button
          key="master"
          label={s === 'working' ? '✨ Rewriting…' : '✨ Prompt Master'}
          hotkey="p"
          variant="primary"
          onPress={() => { void master($) }}
        />
        {prev !== null && s !== 'working' ? (
          <Button
            key="undo"
            label="↩ Undo"
            hotkey="u"
            dimColor
            onPress={async () => {
              await $.prompt.fill({ text: prev, mode: 'replace' })
              await update($, original, () => null)
              await update($, status, () => 'idle')
            }}
          />
        ) : null}
        {s === 'error' ? <Text dimColor>rewrite failed, draft kept</Text> : null}
      </Box>
    )
  })
}
