# repokit

Instructions for coding agents. Codex reads this file; Claude Code reads it
through `CLAUDE.md`'s `@AGENTS.md` import.

repokit is a Claude Code and Codex plugin of six skills that create
repositories and keep them up to standard: `setup` (a new repo),
`update` (an existing one, through numbered migrations), `release`
(cutting a release, by hand or through release-please), `dependabot` (a
repo's open Dependabot pull requests), `readme` (writing a README and keeping
it true), and `config` (the user's settings). README.md describes it for
users. The skills live in `plugins/repokit/skills/`; `setup` holds the files
the others share (`templates/`, `scripts/make_logo.py`, `fonts/`,
`examples/`) and `update` holds `MIGRATIONS.md`. Beside the skills,
`plugins/repokit-band/` is a Claude Code mod that offers `repokit:update`
above the prompt while a repo's stamp is behind; it shares the skills'
version.

## Before you start

- Read `docs/decisions.md`. Those questions are settled: don't reopen one
  unless the user asks. When the user settles a new one, add an entry.

## Commands

- `make check`: everything CI checks. Run it on the finished change, before
  the pull request is marked ready. It needs `uv`.
- `python3 tools/check.py`: the structural check alone. `stamp-check`, from
  `chocs-cat/stamp-spec` at the tag pinned in the Makefile, checks
  `MIGRATIONS.md` and the stamps against the Stamp convention.
- `claude plugin test plugins/repokit-band`: the band's tests.
- `uv run --no-project --with fonttools==4.68.0 python -m unittest tests.test_make_logo`:
  the logo script's tests.

## Workflow

- One branch and pull request per change. Don't commit to `master` directly;
  it is protected.
- CI must pass before a merge; don't bypass a failing required check (no
  `gh pr merge --admin`).
- CI runs `make check` on one Linux job. Change the matrix in `[repokit.ci]`
  in `.agents/repokit.toml`, and keep it small: a job needs a reason there.
- Keep README.md in step with any change users see, in the same pull request.
  To write, check or update it, use repokit's readme skill
  (`repokit:readme`).
- Keep README.md's configuration table in step with setup's **Settings**
  table, config's example file, and `make_logo.py`'s `STYLE`, in the same
  pull request.
- Keep the check matrix's fields in step across `templates/repokit.toml`,
  setup's **The check matrix**, the update skill's §8, and `tools/check.py`.

## Conventions

- **Nothing personal in what ships.** The skills, templates and README name
  no person's accounts, organizations, folders or machine; those come from
  the user's config file, with built-in defaults that work for anyone.
  `tools/check.py` rejects personal paths and email addresses.
- **The skills stand alone.** They name no skill or tool from outside this
  plugin, and depend on none. A repo's own workflow is followed through what
  its AGENTS.md says, generically. `tools/check.py` rejects the names this
  has gone wrong with before.
- **Both agents.** Refer to "the harness's structured question tool", never
  one agent's tool name, and don't assume how many options it takes.
- **Paths between skills** go through `<skill-dir>/../<skill>/`: a plugin is
  always installed whole.
- **The band** carries the newest migration number as `REPOKIT_LEVEL` in
  `plugins/repokit-band/hooks/register.tsx`, since it cannot read
  `MIGRATIONS.md`; bump it in the pull request that adds a migration
  (`tools/check.py` fails until it matches). It is Claude Code only, the one
  exception to **Both agents**; the skills never depend on it.
- **Migrations** (`plugins/repokit/skills/update/MIGRATIONS.md`) follow the
  Stamp convention. Add one only for a change existing repos should pick up
  (a template, a default, a repository setting, the logo style), never for
  a change to how a skill runs. Never renumber or reuse an entry; amend one
  only while no repo can have applied it.
- **The example logo** in `setup/examples/` is a copy of `docs/logo-*.svg`;
  regenerate both together.

## Releases

Releases are automated with release-please, from Conventional Commits. To
cut one, use repokit's release skill (`repokit:release`): it reviews the
release pull request against its commits, merges it on the maintainer's
go-ahead, and verifies what that publishes.

- **Conventional Commits** for commit messages and pull request titles (CI
  checks titles): `feat:`, `fix:`, `perf:`, `docs:`, `refactor:`, `test:`,
  `ci:`, `build:`, `chore:`, with a scope where useful (`fix(setup): …`). The
  type decides the version bump and the changelog entry, so choose it for the
  user-visible effect: `feat` → minor, `fix` and `perf` → patch, `feat!` or a
  `BREAKING CHANGE:` footer → major (minor while below 1.0). The other types
  release nothing on their own. Pull requests are squash-merged, so the title
  is the commit release-please reads.
- Don't edit versions (`plugin.json`, `.release-please-manifest.json`) or
  `CHANGELOG.md`; release-please owns them. It keeps a release pull request
  open, and merging it tags `vX.Y.Z` and creates the GitHub release. That
  merge is the maintainer's call.
- To force a version, add a `Release-As: X.Y.Z` footer to a commit. To fix the
  type or wording of an already-merged pull request, add a
  `BEGIN_COMMIT_OVERRIDE` … `END_COMMIT_OVERRIDE` block with the corrected
  message to its body before the release pull request merges.
- Never move or delete a pushed release tag. A bad release is fixed forward.

## Roadmap: GitHub Issues

The roadmap is the issue list on `chocs-cat/repokit`. Keep it current:

- **File ideas as issues, don't just mention them.** When you or the user
  come up with a feature, a follow-up, a bug, or a loose end you won't handle
  now, create an issue without asking first. Unplanned thoughts get the
  `idea` label; add an area label (`setup`, `update`, `config`, `logo`,
  `templates`) and a type label (`bug`, `enhancement`, `question`) where one
  fits.
- **The repo is public, and so are its issues.** Write them for any reader:
  no private paths, hostnames, or personal details.
- Before starting work, look for an existing issue and reference it. Close
  issues from the pull request that resolves them (`Fixes #12` in its body).
- Comment on an issue when you learn something that matters to whoever picks
  it up next.

## Relay workflow

Work in this repository is built by fresh agent sessions that hand it to one
another through local process files and pull requests, using the relay
plugin's skills (`/relay:<skill>` in Claude Code, `$relay:<skill>` in Codex):

- `relay:go` runs whichever step comes next, as the status file's *Next*
  block records it. Start every fresh session with it.
- `relay:project` shapes an idea into settled design and an ordered delivery
  plan, makes design changes, and closes the project when its work is
  accepted.
- `relay:quick` makes a small change in one session: builds it, opens the pull
  request, and merges it once CI is green, or hands it to `relay:review` when
  it is risky (see *Risky changes*).
- `relay:plan` cuts the next chunk brief from the active project, or from an
  already-designed fix too big for one session.
- `relay:execute` builds the chunk in flight unit by unit on its own branch
  and draft pull request, then hands it back for review.
- `relay:review` reviews the chunk in flight, records the review, and either
  sends it back for rework or merges it.

Releases are not cut by the relay: the tool the *Releases* section names
cuts them. relay tells the release system from the repository: a
`release-please-config.json` at the root means release-please; otherwise a
*Releases* section means hand-cut releases from the changelog; otherwise
none. When something is releasable and no chunk is in flight, `relay:go`
offers a release and, on a yes, follows the *Releases* section.

When AGENTS.md has a *Roadmap: GitHub Issues* section, relay follows it, and
issues are on: ideas, bugs, and follow-ups are issues. Follow-ups are
collected at each hand-off and filed once the maintainer picks which, related
ones grouped into one. The design and delivery plan for anything bigger than
one chunk live in a project file, and each chunk in its brief, both linking
the issues they come from; a project, fix, or maintenance chunk may start from
an issue, and the pull request that finishes it closes it. Without that
section, follow-ups live in the status file.

When AGENTS.md has a *Workflow* section, its branch and pull request rules
apply to relay's work as written. Either way, a chunk, a `relay:quick` change,
and a planning change (doc fixes, decision-log entries) are each one change,
on its own branch (`chunk/<id>`, `quick/<slug>`, `plan/<slug>`) and pull
request into the integration branch.
Pull requests squash-merge, so the pull request title becomes the one commit
that reaches the integration branch, and it follows the repository's
commit-message rules (Conventional Commits, where the *Releases* section asks
for them). Unit commits on a chunk branch are exempt from those rules: they
keep relay titles (`P0002-C03-a: …`) and never reach the integration branch
on their own.

Code reaches the integration branch only through a chunk or quick pull
request, so every change gets tests and a CI run. The status file is the
handoff between sessions: run each step in a fresh session. Every step ends
with a few plain lines for the maintainer (what changed, what is worth
trying, what is next), and questions to the maintainer are about outcomes,
not internals.

The process files (status, chunk briefs, projects, and the two checklists)
live in `.relay/`, which git ignores: they are never committed, and there is
one copy whatever branch is checked out. A session in a linked worktree uses
the main working tree's `.relay/`. Never run `git clean -x` or `-X`: it
deletes them, and nothing else holds a copy. A chunk's remote record is its
pull request, whose body carries the executor's report and whose comments
carry the review. Tracked files (code, docs, the decision log, the changelog,
pull request titles) cite authority sections, decision IDs, issues, and pull
requests, never a chunk ID, a review finding, or a checklist entry.

Design docs hold contracts (what other code, stored data, and users rely on)
and the choices that had real trade-offs, not specs: wording, layout, and
internal structure are the executor's to decide and report in the pull
request, and the code and its tests are their record. Tests sit at the
boundaries (operations, output contracts, a few end-to-end flows), never
sleep for a fixed time, and keep the gate within its budget.

When code and an authority doc disagree, one of them is wrong: fix it and say
which. A decided entry in the decision log is not re-litigated. An entry is
only a choice with real alternatives that the maintainer ruled on; cite it at
the code site and in the doc that carries the rule.

### Settings

- **Integration branch:** `master`. Chunk and planning pull requests
  squash-merge here.
- **Release branch:** same as the integration branch.
- **Gate:** the command AGENTS.md's *Commands* section gives for running
  every check. It runs when this file says checks run. Where nothing here
  says, it passes once on the finished change, before the pull request is
  marked ready; each earlier unit commit needs the tests related to it and the
  linters; and a change to docs or instructions only needs neither, unless a
  check reads those files.
- **Gate budget:** 1 minute. A change that pushes the gate past it makes its
  tests cheaper first.
- **Risky changes:** stored data, job handling, anything that could interrupt
  or lose work in progress, security, and release machinery, plus
  `MIGRATIONS.md` and the stamp format, setup's `templates/` (they are copied
  into other repositories), and skill steps that change a repository's GitHub
  settings (merge settings, protection, visibility). A `relay:quick` that
  touches one goes to `relay:review` instead of merging itself.
- **Authority:** the skills' `SKILL.md` files and the update skill's
  `MIGRATIONS.md`, then *Conventions* above, then `README.md`, which describes
  the plugin for users.
- **Status:** `.relay/status.md` (local)
- **Chunks:** `.relay/chunks/<ID>.md` (local)
- **Decision log:** `docs/decisions.md`, entries cited as `(DEC-n)`
- **Review checklist:** `.relay/review-checklist.md` (local)
- **Brief checklist:** `.relay/brief-checklist.md` (local)
- **Projects:** `.relay/projects/` (local; `index.md`, `template.md`, one
  `P####-slug.md` per project)
- **Tools:** `tools/`, review aids run by hand, outside the gate and the
  build. `tools/check.py` is the exception: the gate runs it.
- **Review extras:** README.md, its configuration table included, matches the
  change; a change existing repositories should pick up has a migration, and
  the band's `REPOKIT_LEVEL` matches it; skill text works for both Claude Code
  and Codex.
- **Environment:** `uv` on `PATH`. With `claude` on `PATH` too, the gate also
  validates the plugins and runs the band's tests, as CI does.
- **Repository settings:** relay needs squash merges and force-push blocked on
  `chunk/**` (a ruleset enforces it). Keep them when changing the repository's
  settings. Never force-push a chunk branch, whether or not GitHub enforces
  it.
