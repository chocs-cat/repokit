import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

const ROOT = '/work/app'
const STAMP = `${ROOT}/.agents/repokit.toml`
const OLD_STAMP = `${ROOT}/.agents/repo-setup.toml`

// A level no migration has reached yet: current.
const CURRENT = 'stamp = 1\nlevel = 9999\n'

const props = (isWorking = false) => ({
  hasSurvey: false,
  isCollapsed: false,
  isWorking,
  maxRows: 10,
  bodyColumns: 80,
  scroll: { offset: 0, bodyRows: 9 },
  view: {},
})

// Stands in for the engine beneath the plugin: its own band, the session's
// repository, the files in it, and the commands a press runs, in `ran`.
const session = (on: On, files: Record<string, string>, ran: string[] = []) => {
  on('ui.render', { component: 'AbovePrompt' }, ($, e) => {
    const { Box } = $.ui.resolve(e)
    return <Box key="engine" />
  })
  on('session.repo', () => ({ value: { root: ROOT, remote: null, internal: false, name: null } }))
  on('fs.read', (_$, e) => {
    const text = files[e.path]
    if (text === undefined) {
      throw new Error(`ENOENT: ${e.path}`)
    }
    return { value: text }
  })
  on('command.run', (_$, e) => {
    ran.push(e.command)
    return {}
  })
}

for (const surface of ['terminal', 'desktop'] as const) {
  const mount = ($: Engine, isWorking = false) =>
    $.ui.mount({ plugin: 'repokit-band', surface, component: 'AbovePrompt', props: props(isWorking) })
  const button = async ($: Engine, isWorking = false) =>
    (await mount($, isWorking)).find({ type: 'Button', key: 'repokit-update' })

  test(`${surface}: a stamp behind the latest level offers repokit:update, and pressing it runs it`, async ($, on) => {
    const ran: string[] = []
    session(on, { [STAMP]: 'stamp = 1\nlevel = 1\n' }, ran)

    const ui = await mount($)
    expect(await ui.find({ type: 'Button', key: 'repokit-update' })).toBeDefined()
    await ui.press({ key: 'repokit-update' })
    expect(ran).toEqual(['repokit:update'])
  })

  test(`${surface}: the button alone, with no label beside it`, async ($, on) => {
    session(on, { [STAMP]: 'stamp = 1\nlevel = 1\n' })

    const ui = await mount($)
    const texts = (await ui.findAll({ type: 'Text' })).filter(t => t.text.trim() !== '')
    expect(texts.map(t => t.text.trim())).toEqual(surface === 'terminal' ? ['↑ repokit:update'] : [])
    if (surface === 'terminal') {
      expect(texts[0]?.props.backgroundColor).toBe('success')
    }
  })

  test(`${surface}: a stamp with no level offers repokit:update`, async ($, on) => {
    session(on, { [STAMP]: 'stamp = 1\n' })
    expect(await button($)).toBeDefined()
  })

  test(`${surface}: the older repo-setup stamp offers repokit:update`, async ($, on) => {
    session(on, { [OLD_STAMP]: 'version = 4\n' })
    expect(await button($)).toBeDefined()
  })

  test(`${surface}: nothing at the latest level`, async ($, on) => {
    session(on, { [STAMP]: CURRENT })
    expect(await button($)).toBeUndefined()
  })

  test(`${surface}: nothing in a repo without a stamp`, async ($, on) => {
    session(on, {})
    expect(await button($)).toBeUndefined()
  })

  test(`${surface}: hidden while a turn runs`, async ($, on) => {
    session(on, { [STAMP]: 'stamp = 1\nlevel = 1\n' })
    expect(await button($, true)).toBeUndefined()
  })
}
