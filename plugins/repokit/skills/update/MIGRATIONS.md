---
stamp: 1
system: repokit
source: https://github.com/chocs-cat/repokit
former_sources: [https://github.com/johnfoland/repokit]
---

# repokit migrations

Each entry is a change to what repokit puts in a repository, which repos set
up earlier may want too. A repo's stamp, `.agents/repokit.toml`, records the
highest entry it has been reviewed against (its `level`; the update skill's
§1), and an update run offers the entries after it. The file and the stamp
follow the [Stamp convention](https://github.com/chocs-cat/stamp-spec).
`templates/` paths below are in the setup skill's folder
(`<skill-dir>/../setup/templates/`), and "setup's §N" is a section of its
`SKILL.md`.

A change to repokit that existing repos should pick up (a template, a
default, a repository setting, the logo style) adds an entry here with the
next number, newest first. A change only to how the skills run (their
interviews, their wording) does not. Entries are named by plain number
("migration 3"), never with a `v`. Each entry names:

- **Area:** the piece it belongs to (`check`, `ci`, `dependabot`,
  `release-please`, `hand-cut`, `roadmap`, `protection`), or `base` for what every repo
  gets (setup's §2) and `logo` for the logo style. A repo without that piece
  skips it.
- **Requires:** (when there are any) the earlier entries, by number, that
  its **Apply** assumes are already in the repo.
- **Supersedes:** (when there are any) the earlier entries, by number, that
  it replaces outright, so a repo that lacks them takes only this one. Its
  **Apply** then covers repos with and without them.
- **Detect:** how to tell whether a repo already has it.
- **Apply:** how to bring an existing repo up to it.

## 10: the stamp names repokit's new repository

- **Area:** `base`
- **Detect:** the stamp's `source` is the front matter's `source`, or the repo
  has no stamp or only the older one (§1), so the stamp this update writes
  carries it.
- **Apply:** repokit moved, and the stamp still names an address from
  `former_sources`. A repokit from before the move (0.7.0 or older) takes the
  new address for another system's, and its update skill stops. So first ask
  the user to update repokit on every machine, and in every agent, that runs
  it in this repo; if they can't yet, put this entry off. Then change the
  stamp's `source` to the front matter's. A repo that puts this off or
  declines it keeps working: a former address is accepted for good.

## 9: docs-only changes run no checks, on pull requests and pushes

- **Area:** `ci`
- **Requires:** 2, 3
- **Detect:** in `.github/workflows/ci.yml`, the `changes` job's `filter` step
  lists a push's files too (it reads `github.event.before`), and `SKIP` covers
  the root's Markdown files and LICENSE, but for any a check can fail on.
- **Apply:** copy the `changes` job's `permissions`, the step's `BEFORE` env
  and its script from `templates/ci.yml`, keeping the repo's `SKIP`. Then
  widen `SKIP` with `[^/]+\.md$` and `LICENSE$`, and any other docs the repo
  has, as setup's §3.2 says: leave a file out only when a check can fail on
  what it says, not because it is packaged. When one must stay out, list the
  other root files by name instead of `[^/]+\.md$`. With a gate job, check
  that it accepts skipped jobs whenever `changes` reports `false`, on a push
  as well.

## 8: the *Workflow* section names how to keep the README true

- **Area:** `base`
- **Detect:** AGENTS.md names repokit's readme skill (`repokit:readme`), or
  the repo has no README.
- **Apply:** in AGENTS.md's *Workflow* section, find the line that says to
  keep README.md in step with behavior changes, and add after it the sentence
  from `templates/AGENTS.md` that names the readme skill. With no such line,
  add the template's whole line, naming the documents the repo has. Keep the
  repo's own README rules as they are. This changes only the instructions;
  checking the README itself is a separate run of the readme skill, which the
  hand-off can suggest.

## 7: the *Releases* section names how to cut a release

- **Area:** `release-please`
- **Detect:** AGENTS.md's *Releases* section names repokit's release skill
  (`repokit:release`).
- **Apply:** add the sentence after the section's first line from
  `templates/sections/releases-release-please.md`, which sends anyone
  cutting a release (any agent, or a workflow that reads AGENTS.md) to the
  release skill, keeping the rest of the section as it is.

## 6: the check matrix is decided in the stamp, and kept small

- **Area:** `ci`
- **Requires:** 2
- **Detect:** the stamp has a `[repokit.ci]` table, and the jobs in
  `.github/workflows/ci.yml` run what it lists on GitHub, no more.
- **Apply:** the update skill's §8: read the matrix CI runs and its recent
  runs, settle the supported version range, adopt it into `[repokit.ci]` with a reason for each job past the
  first, propose trimming it to setup's smallest matrix (§3.2, **The check
  matrix**), and write `ci.yml` and AGENTS.md's CI line from the registry. A
  matrix that keeps more than one job gets migration 4's gate. Declining this
  keeps the matrix as it is, unrecorded.

## 5: the stamp follows the Stamp convention, as `.agents/repokit.toml`

- **Area:** `base`
- **Detect:** `.agents/repokit.toml` exists and has `stamp = 1`.
- **Apply:** repokit was called repo-setup before, and its older stamps are
  `.agents/repo-setup.toml`, with no `stamp` or `source` key. Move the file
  with `git mv .agents/repo-setup.toml .agents/repokit.toml`, then rewrite it
  from `templates/repokit.toml`, carrying its contents over: `version`
  becomes `level`; `stamp = 1` and `source` are added; `pieces` moves under
  `[repokit]`; `deferred` entries become numbers (`"v2"` → `2`); in
  `[declined]`, keys for changes become numbers (`v2 = "…"` → `2 = "…"`) and
  keys for pieces move to `[repokit.declined]`. If CI's `SKIP` pattern lists
  `\.agents/repo-setup\.toml$`, change it to `\.agents/repokit\.toml$`. Every
  update that writes the stamp applies this, so it is never offered as a
  choice (the update skill's §3).

## 4: a templated gate job when CI has several jobs

- **Area:** `ci`
- **Requires:** 2
- **Detect:** CI has a single `check` job (nothing to apply), or its required
  check is a gate job whose step is the `jq -e` check from
  `templates/ci-gate.yml`.
- **Apply:** replace the gate job's script with `templates/ci-gate.yml`'s
  step, keeping the job's name, `if: always()` and `needs`; check that `needs`
  lists every job that must pass, and that each of those has migration 2's
  `needs: changes` and `if:`. Then prove the gate fails as setup's §3.2 says,
  before merging. Hand-written gates have passed with a failed check: a shell
  loop of `test … || …` under `bash -e` counts only its last iteration.

## 3: CI's skip filter lists every path the checks don't read

- **Area:** `ci`
- **Requires:** 2
- **Detect:** the `changes` job matches files against a `SKIP` pattern that
  lists the repo's unread paths, not a hard-coded `^docs/`.
- **Apply:** move the pattern into a
  `SKIP` env on the `filter` step, as `templates/ci.yml` has it, and match
  with `grep -qvE "$SKIP"`. Fill it from what the check command and the build
  actually read (grep the tests and the package config for file names): add
  the agent instructions, contributor docs, the stamp, and config for tools CI
  doesn't run; leave out anything packaged or tested, and the CI workflow.

## 2: CI skips `check` on docs-only pull requests

- **Area:** `ci`
- **Detect:** `.github/workflows/ci.yml` has a `changes` job, and `check` has
  `needs: changes` and an `if:` on its output.
- **Apply:** add the `changes` job from `templates/ci.yml` and the `needs:`
  and `if:` lines on `check`, keeping the repo's own steps. If the workflow
  that holds the required check filters with a workflow-level `paths` or
  `paths-ignore`, remove it: a pull request the filter skips never reports
  `check`, and protection blocks it forever. If the check command reads
  anything under `docs/` (link checks, doc tests, a docs build), widen the
  pattern in `changes` or don't apply this.

## 1: baseline

Everything the skill set up before migrations existed. Nothing to apply: a repo
with no stamp starts its review here.
