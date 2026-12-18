---
name: dependabot
description: Clear a repository's open Dependabot pull requests as far as it can on its own. Lists them, then for each one merges it once its required checks pass, has Dependabot rebase or recreate it when it is behind or conflicts, re-runs a check that failed for a reason outside the change, and, when the update breaks the build, reads the failure and fixes the code on the pull request's branch with the repo's check command, so it can merge too. What it can't finish, it leaves open with a comment that says why; it asks before ignoring a version or changing dependabot.yml. Ends with a report of what merged, what was fixed, and what still needs the user, plus any open Dependabot alerts with no pull request. Use whenever the user wants to merge, clear, triage, go through, or deal with Dependabot pull requests or dependency updates, asks why a Dependabot pull request is failing or stuck, or says "merge the dependency bumps" or "clean up the Dependabot PRs".
---

# Clear Dependabot pull requests

Take every open Dependabot pull request in the repo to merged, or to a state
that only the user can decide, with as little asking as the repo allows.
Merging an update whose required checks pass needs no go-ahead; that is what
the checks are for.

`<skill-dir>` below is the absolute path of the directory holding this
`SKILL.md`; the setup skill is `<skill-dir>/../setup/`. Ask the user as its
`SKILL.md`'s **Asking the user** section says, and only where this skill
says to.

## Rules

- **Never bypass a check.** No `gh pr merge --admin`, no disabling a
  required check, no lowering branch protection, no skipping hooks. A pull
  request whose checks fail is fixed or left open.
- **Merge only what Dependabot wrote, or what you fixed.** Before merging,
  confirm the author is `app/dependabot` and that the commits on the branch
  are Dependabot's and yours. A branch someone else pushed to is theirs:
  report it and leave it.
- **One at a time.** Merging one update can put the next one behind or in
  conflict (a shared lockfile). Merge, then re-read the rest.
- **Ask before** ignoring a dependency or a version, changing
  `.github/dependabot.yml`, closing a pull request, or a fix that changes
  behavior users see or drops a supported version. Everything else in this
  file proceeds without asking.

## 0. Orient

- **The repo.** The current directory's GitHub repo
  (`gh repo view --json nameWithOwner,defaultBranchRef,viewerPermission`),
  or the one the user names. Merging needs write access; without it, triage
  only (§2) and report.
- **Its workflow.** Read AGENTS.md (and CONTRIBUTING.md). Take from it the
  check command, the merge method, the commit convention, and any rule about
  merging. If it defines its own workflow for code changes, a fix to the code
  (§3.5) goes through that workflow: name it to the user as work for that
  workflow instead of making it here. Merging a pull request that only
  changes dependency files is not a code change.
- **Merge method.** Use what the repository allows
  (`gh repo view --json squashMergeAllowed,mergeCommitAllowed,rebaseMergeAllowed`),
  preferring squash. Keep Dependabot's title: with Conventional Commits its
  `build(deps)` or `ci(deps)` prefix is what keeps an update from cutting a
  release on its own.
- **What counts as green.** The required checks of the base branch's
  protection
  (`gh api repos/<owner>/<name>/branches/<branch>/protection -q '.required_status_checks.contexts'`).
  With no protection, every check that runs on the pull request. With no
  checks at all, nothing on GitHub vouches for an update: run the repo's
  check command on the branch locally (§3.5's way) and count its result, and
  with no check command either, ask before merging anything.

## 1. List them

```bash
gh pr list --author app/dependabot --state open --limit 100 \
  --json number,title,headRefName,baseRefName,isDraft,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,labels,createdAt,url
```

With none open, say so, and check whether Dependabot is set up at all: no
`.github/dependabot.yml` means none will come, which the update skill can
add (`<skill-dir>/../update/SKILL.md`, "add Dependabot"). Still run §4's
alert check.

Work oldest first, with GitHub Actions updates before package updates: they
touch workflow files only, and a broken action can fail every other pull
request's checks.

## 2. Sort each one

Read each pull request's state, its checks
(`gh pr checks <n> --required`, or without `--required` when there is no
protection), and its diff's file list (`gh pr diff <n> --name-only`):

| State | What it means | Go to |
|---|---|---|
| Checks pass, mergeable, up to date | Ready | §3.1 |
| Checks still running or queued | Not ready yet | §3.2 |
| Behind the base (`mergeStateStatus` `BEHIND`) or in conflict (`mergeable` `CONFLICTING`) | Needs a new base | §3.3 |
| A check failed | Find out why | §3.4 |
| Draft, a branch someone else pushed to, or a diff outside dependency files and workflows | Not Dependabot's alone | Report, leave |

A diff that changes source code, tests, or anything other than manifests,
lockfiles, vendored dependencies and workflow files is not a plain update:
read it before treating it as one.

## 3. Act

### 3.1 Merge

```bash
gh pr merge <n> --squash --delete-branch   # or the method §0 found
```

If the base needs an approving review, approve it
(`gh pr review <n> --approve`) unless AGENTS.md or CONTRIBUTING.md says a
person reviews dependency updates; then report it as waiting for a review. After
the merge, re-read the remaining pull requests (§1): some will now be behind
or conflict.

### 3.2 Wait

`gh pr checks <n> --watch --fail-fast`, for one pull request at a time, then
sort it again. Don't wait on all of them at once: work the ready ones while
others run. A check queued for more than half an hour is stuck; report it
rather than wait longer.

### 3.3 Rebase or recreate

Ask Dependabot, not git: a commit pushed by anyone else stops Dependabot
from updating that branch again.

```bash
gh pr comment <n> --body "@dependabot rebase"
```

Use `@dependabot recreate` instead when the branch has commits that aren't
Dependabot's (yours from §3.5, before a conflict) or a rebase failed. Then
wait for Dependabot's push and the checks (§3.2). A pull request Dependabot
says it can no longer update, or one it closes as superseded by a newer
version, is done: move on.

### 3.4 Find out why it failed

Read the failed jobs' logs (`gh run view <run-id> --log-failed`) and decide
which of these it is:

- **Not the update's fault:** a runner or network failure, a rate limit, a
  timeout in a step the update doesn't touch, or a test that also fails on the
  base branch's latest run. Re-run the failed jobs once
  (`gh run rerun <run-id> --failed`). If the base branch fails the same way,
  the fix belongs on the base branch, not here: report it, and fix it first
  through the repo's usual workflow if the user agrees, since every update
  waits on it.
- **A secret the run can't see.** Dependabot's runs read Dependabot secrets,
  not Actions secrets; a step that fails for a missing token fails on every
  Dependabot pull request. Report which secret, and that it needs adding
  under the repo's Dependabot secrets; don't work around the step.
- **The update broke something:** a changed API, a removed option, a new
  deprecation the build treats as an error, a stricter linter or type
  checker, a new minimum language version. Fix it (§3.5).

### 3.5 Fix the code

1. Check out the branch (`gh pr checkout <n>`) and run the repo's check
   command to see the failure locally. Read the dependency's changelog or
   release notes for the versions crossed, and its migration guide for a
   major version.
2. Make the smallest change that adapts the code to the new version, and
   keep the update. A fix that changes behavior users see, or that needs a
   newer language version than the repo supports, is the user's call: ask
   (§3.6).
3. Run the check command until it passes, commit with the repo's
   convention, and push to the branch. Leave the pull request's title alone:
   a squash merge takes it as the commit, and the fix ships with the update.
4. Wait for the checks (§3.2) and merge (§3.1).

From here on Dependabot won't rebase this branch, so finish it before
merging others that would put it behind; if it falls behind anyway, update
it yourself (`gh pr update-branch <n>`), since it is now partly yours.

For a grouped pull request, fix every package in the group that broke. When
one package needs work too large for this run, ask (§3.6) whether to leave
the group open, or to ignore that package's new version so Dependabot
recreates the group without it.

### 3.6 What only the user decides

Ask, in one round for all the pull requests that need it, with the diagnosis
and the recommended option first:

- **Fix it now:** the larger change, made as §3.5 says, after the go-ahead.
- **Ignore this version** (`@dependabot ignore this major version`, or
  `… this minor version`, `… this dependency`): Dependabot closes the pull
  request and won't propose it again. For a group, add an `ignore` entry to
  `.github/dependabot.yml` instead, through a pull request of its own.
- **Leave it open:** comment on the pull request with what fails and why
  (the log line, the breaking change, the fix it needs). If the repo tracks
  its roadmap in GitHub Issues (its stamp's `pieces` lists `roadmap`, or
  AGENTS.md says so), file an issue for the migration with the same
  diagnosis, labelled as the repo labels its issues, and link it from the
  comment.

## 4. Alerts with no pull request

With Dependabot security updates on, a vulnerable dependency usually gets a
pull request; when it can't (no fixed version yet, a version range the
manifest pins), only an alert remains. List the open ones:

```bash
gh api 'repos/<owner>/<name>/dependabot/alerts?state=open' \
  -q '.[] | [.number, .security_advisory.severity, .dependency.package.name, .security_vulnerability.first_patched_version.identifier // "none"] | @tsv'
```

A 403 or 404 means alerts are off or the account can't read them; say so in
one line. For an alert whose fix exists but has no pull request, the update
is usually a manifest's pin: offer to bump it in a pull request of its own,
through the repo's workflow. Report the ones with no fixed version; nothing
here can resolve them.

## 5. Report

One list, by outcome, each line with the pull request's number and package:

- **Merged**, and which needed a rebase or a re-run first.
- **Fixed and merged**, with what the fix changed.
- **Waiting**: on checks still running, a review, or Dependabot's rebase.
- **Left open**, with why, and the issue filed for it.
- **Ignored or closed**, on the user's say.
- **Alerts** with no pull request, by severity.

Name anything that blocks every update (a failing base branch, a missing
Dependabot secret) first.
