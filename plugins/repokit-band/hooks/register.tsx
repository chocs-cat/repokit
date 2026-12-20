import type { EngineInterface, Register } from 'claude-code'

// The highest entry in repokit:update's MIGRATIONS.md. The band ships beside
// repokit, not inside it, so it cannot read that file: tools/check.py keeps
// this in step with it.
const REPOKIT_LEVEL = 7

// The repository's stamp, and the level it records it was reviewed against.
const STAMP = '.agents/repokit.toml'
const STAMP_LEVEL = /^level[ \t]*=[ \t]*(\d+)/m

// The stamp repokit wrote before it had its name. Migration 5 moves it to
// STAMP, so a repo that still has it is always behind.
const OLD_STAMP = '.agents/repo-setup.toml'

// The update button, black on white.
const PLAIN = { color: '#000000', backgroundColor: '#ffffff' }

const exists = async ($: EngineInterface, path: string) => {
  try {
    await $.fs.read(path)
    return true
  } catch {
    return false
  }
}

// Whether the repo has repokit changes it has not reviewed: its stamp's level
// is below the latest, or gives none, or the stamp is still the older one. A
// repo with no stamp is not repokit's, so it is offered nothing: setup, not
// update, is what brings one in. The stamp is read at each drawing, so the
// button goes once the update lands.
const isOutdated = async ($: EngineInterface) => {
  const root = (await $.session.repo())?.root ?? (await $.session.cwd())
  let stamp: string
  try {
    stamp = await $.fs.read(`${root}/${STAMP}`)
  } catch {
    return exists($, `${root}/${OLD_STAMP}`)
  }
  const level = STAMP_LEVEL.exec(stamp)?.[1]
  return level === undefined || Number(level) < REPOKIT_LEVEL
}

export const register: Register = on => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const isBusy = e.props.hasSurvey || e.props.isWorking || e.props.view.agentId !== undefined
    if (isBusy || !(await isOutdated($))) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const run = () =>
      $.command.run({ command: 'repokit:update', args: '' }).catch((error: unknown) => {
        $.ui.toast(`repokit-band: ${error instanceof Error ? error.message : String(error)}`)
      })

    // The terminal's Button chrome pads its label (`[ label ]`); a plain
    // Button holding one filled Text draws a chip instead. Other surfaces
    // draw a native button.
    const button =
      e.surface === 'terminal' ? (
        <Button key="repokit-update" label="/repokit:update" plain onPress={run}>
          <Text bold {...PLAIN}>
            {' ↑ repokit:update '}
          </Text>
        </Button>
      ) : (
        <Button key="repokit-update" label="/repokit:update" variant="secondary" hotkey="k" onPress={run} />
      )

    // A line saying why on the left, the button at the right edge. Its desktop
    // hotkey is k, clear of the u another band may already take for its own
    // update.
    return (
      <Box justifyContent="space-between">
        <Box flexShrink={1}>
          <Text dimColor wrap="truncate-end">
            repokit changes this repo has not reviewed
          </Text>
        </Box>
        <Box flexShrink={0}>{button}</Box>
      </Box>
    )
  })
}
