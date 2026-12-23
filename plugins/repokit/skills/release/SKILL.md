---
name: release
description: Cut a release under whichever release system the repo uses. For hand-cut releases it derives the SemVer version from the changelog's Unreleased section, dates it, lands the preparation through a pull request, creates and pushes the annotated tag, and verifies what it publishes. For release-please it reviews the open release pull request's version and changelog against the commits behind it, corrects commit types at their source, merges it with the maintainer's go-ahead, and verifies the tag and publication. Its preflight checks only what the repo itself shows (a clean tree, gh logged in, the branch in step with origin, green CI on the tip). Last, it reinstalls the released tool on this machine when it is installed from the working copy. Use whenever the user wants to cut, make, ship or publish a release, says "release v1.2.3", "publish the next version", "merge the release PR", or when a repo's AGENTS.md Releases section says to cut releases with repokit's release skill.
---

# Cut a release

A release is a version decision, a reviewed release commit, an immutable tag,
and a verified publication. Do not treat any one of those as sufficient.

`<skill-dir>` below is the absolute path of the directory holding this
`SKILL.md`; the setup skill is `<skill-dir>/../setup/`. Ask the user as its
`SKILL.md`'s **Asking the user** section says, and only where this skill
says to.

## Settings

Read the repo's AGENTS.md first, its *Releases* section in full, and
CLAUDE.local.md if there is one. Below:

- **The system.** A `release-please-config.json`, or a workflow using
  `googleapis/release-please-action`, means **release-please** (§B).
  Otherwise a *Releases* section that cuts releases by hand from a changelog
  means **hand-cut** (§A). With neither, stop and say so: repokit's update
  skill adds either (`<skill-dir>/../update/SKILL.md`).
- `<branch>` is the default branch
  (`gh repo view --json defaultBranchRef -q .defaultBranchRef.name`).
  Releases are cut from it; repokit keeps no separate release branch.
- `<check>` is the check command AGENTS.md names, if any, and the CI
  workflow that runs it (`.github/workflows/ci.yml` in a repokit repo).
- The *Releases* section gives the changelog's path (`CHANGELOG.md` by
  default), the tag format (`vMAJOR.MINOR.PATCH`, written `<tag>` below), the
  versioning rules (a doc, or plain SemVer), what publishes a release, and,
  for hand-cut releases, the first version and any artifact checks.

The invocation may carry an expected version. It is an assertion to verify,
not the source of the version.

## Preflight (both systems)

Check only what the repo itself shows; this skill knows nothing of other
tools' work in flight, so whoever invoked it has already judged the moment.
Fetch `origin` and its tags, read the changelog and the versioning doc if
there is one, and stop before making changes unless all of these hold:

- `git status --porcelain=v1` is empty and `gh auth status` succeeds;
- local `<branch>` exactly matches `origin/<branch>`;
- a CI run on the tip's exact commit is complete and green. When that run
  skipped its checks because the tip changed only docs, the newest earlier
  run on `<branch>` that did run them must be green too. If pushes to
  `<branch>` run no CI, start one by hand where the workflow allows it
  (`gh workflow run <workflow> --ref <branch>`), find it
  (`gh run list --workflow <workflow> --branch <branch> --limit 1`), confirm
  its `headSha` is the tip, and `gh run watch --exit-status` it. If it cannot
  be started by hand, the pull request whose squash-merge made the tip must
  have run green on that same tree; and
- `<check>` passes locally, when the repo has one.

## The README check (both systems)

A release puts the README in front of new users, and a registry keeps the
copy it was published with, so check it before the release is made: under
hand-cut releases once A.1 has the version, under release-please while
reviewing the release pull request (B.1). A repo with no README skips this.

Read `<skill-dir>/../readme/SKILL.md` and run its **Check**, which edits
nothing, over this release only: the changes in `<last tag>..origin/<branch>`
that users see. Look for what they made false in the README and what they
added that it leaves out, and confirm the install steps will be right for the
version being released. For a first release, with no tag yet, check the whole
README. Leave out structure and style.

- **Nothing found:** say so in one line and go on.
- **Something wrong or missing:** show the findings and ask whether to fix
  them first (Recommended) or release as it is. A fix is the readme skill's
  update, landed through the repo's workflow in a pull request of its own
  (`docs:` with Conventional Commits), never in the release pull request or
  the preparation branch. It moves `<branch>`, so run the preflight again
  afterwards; under release-please, also re-read the release pull request.
  Released as it is, the findings go in the report (§E).

## A. Hand-cut releases

### A.1 Derive and announce the version

`[Unreleased]` must have at least one entry, not merely empty subsection
headings; with none, there is nothing to release: stop and say so. For the
first release (no release tag yet), the version is the one the *Releases*
section names, or the one the user gives; if neither does, ask. For later
releases, find the highest released SemVer tag reachable from
`origin/<branch>`, read every `[Unreleased]` entry and the change behind it,
and apply the repo's versioning rules. With plain SemVer:

- an incompatible change to a published interface requires MAJOR (while the
  version is `0.y.z`, SemVer allows it in a MINOR);
- otherwise, new compatible capability requires MINOR;
- otherwise, behavior fixes require PATCH; and
- documentation or tooling work alone does not justify a release.

Do not infer the bump from changelog subsection names: an entry under
`Changed` may be major, minor, or patch. Before editing, print the previous
version, the chosen version, and the entries that force that bump. If the
invocation named a version and it differs from the derived one, stop without
changing the tree. Prove that neither the local repository nor `origin`
already has the chosen tag. Then run the README check above.

### A.2 Prepare the release commit

Create the short-lived branch `release-prep/<tag>` from the exact
`<branch>` tip the preflight verified. Use the current UTC date
(`YYYY-MM-DD`). Keep the accumulated `[Unreleased]` body byte for byte while
making the mechanical change:

1. Rename its heading to `## [MAJOR.MINOR.PATCH] - YYYY-MM-DD`.
2. Insert a fresh `## [Unreleased]` section above it. If the repo keeps
   empty subsection headings there (for Keep a Changelog: `Added`, `Changed`,
   `Deprecated`, `Removed`, `Fixed`, `Security`, in that order), recreate
   exactly the ones the old section had, and drop the empty ones from the
   dated section.
3. If the file ends in link definitions, point `[Unreleased]` at
   `compare/<tag>...HEAD` and add the new version's link: a compare from the
   preceding tag to the new one, or `releases/tag/<tag>` for the first
   release. Keep every older definition.

Extract the old unreleased body (less its empty headings) and the new dated
body to temporary files and compare them. Any difference is a release-note
edit and must be undone before continuing.

Run `<check>` again. If a release workflow extracts notes from the
changelog, run or read that extraction and confirm it yields the dated body
with at least one entry.

Commit on the preparation branch, titled as the repo's convention requires
(`chore: release <tag>` with Conventional Commits, else `Release <tag>`),
push it, open a pull request into `<branch>`, wait for every required check,
review the exact diff, and squash-merge it. Fast-forward local `<branch>` and
verify the merged tree holds precisely the prepared changelog. The squash
commit, now the tip of `<branch>`, is the release commit; confirm a green CI
run on that exact commit, as in the preflight.

Immediately before tagging, require that `HEAD`, `origin/<branch>`, and the
release commit are identical; the changelog has the dated version; `<check>`
is green; and no tag or GitHub Release exists for the version yet.

### A.3 Tag, publish, and verify

Create an annotated `<tag>` on the release commit with the message
`Release <tag>` (`git tag -a <tag> -m "Release <tag>" <sha>`). Inspect the
tag object and its target (`git cat-file -p <tag>`), then push that tag and
only that tag (`git push origin refs/tags/<tag>`).

Then verify according to what the *Releases* section says publishes:

- **A workflow the tag runs:** find the run this push triggered and watch it
  to completion (`gh run watch --exit-status`). Once it is green, check the
  GitHub Release's title, tag target, and notes against the dated changelog
  section.
- **This skill publishes:** write the dated changelog body to a file and run
  `gh release create <tag> --verify-tag --title <tag> --notes-file <file>`.
  Check the result the same way.
- **The tag alone:** confirm `origin` has the tag at the release commit
  (`git ls-remote --tags origin <tag>`).

Then §C.

## B. release-please

release-please keeps a release pull request open on `<branch>`, bumping the
version and writing the changelog from the Conventional Commits merged since
the last release. Make sure it says the right thing, merge it when the
maintainer says so, and verify what that publishes. Never edit the version or
the changelog by hand.

### B.1 Find and review the release pull request

Find it: `gh pr list --state open --label "autorelease: pending"`. With none,
nothing releasable has merged since the last release (only commit types that
release nothing on their own); stop and say so.

Review it against the commits behind it:

- `git log <last tag>..origin/<branch> --oneline` lists the squash commits it
  covers. Each type should fit its change's user-visible effect: a new
  capability hidden under `chore:` or `refactor:` is missing from the
  release, and a breaking change without `!` or a `BREAKING CHANGE:` footer
  gets too small a bump. Read the diff behind any commit whose type you
  doubt.
- The version bump follows from the types under the repo's rules
  (`bump-minor-pre-major` makes a breaking change a MINOR while below 1.0).
  If the invocation named a version and it differs, stop and report why.
- The changelog section reads well for users, since its lines are the commit
  subjects.
- The README is true of what it releases: run the README check above.

Fix what is wrong at its source, never in the release pull request. Correct a
merged pull request's type or wording by adding a `BEGIN_COMMIT_OVERRIDE` …
`END_COMMIT_OVERRIDE` block with the corrected message to its body; force a
specific version with a `Release-As: X.Y.Z` footer on a commit that lands
through a normal pull request. release-please rewrites the release pull
request on its next run; re-read it afterwards.

The release pull request's CI must be green. If its checks never started, it
was opened with the built-in token: approve the waiting run
(`gh api -X POST repos/{owner}/{repo}/actions/runs/<id>/approve`) or tell the
maintainer the repo needs its `RELEASE_PLEASE_TOKEN` secret (setup's §3.4).

### B.2 Merge it

Merging the release pull request tags the release and publishes it, so it is
the maintainer's call. Show them the version, the bump's reason, the
changelog section, and what the merge publishes, then ask, leading with
merging and publishing (for example "Merge #<NN> and publish <version>") and
offering to hold off. Merge only on their go-ahead, unless they already gave
it for this release, with the method release-please expects (normally
squash): `gh pr merge <NN> --squash`.

### B.3 Verify

Find the release workflow's run on the merge commit and watch it to
completion (`gh run watch --exit-status`). Then confirm the tag `<tag>`
exists on `origin` at the merge commit, the GitHub Release exists with notes
matching the new changelog section, the pull request's label changed to
`autorelease: tagged`, and every publish job succeeded. Then §C.

## C. Publication checks and local install (both systems)

If the release carries assets, download all of them and their checksum files
into a fresh temporary directory and verify every checksum. If it publishes
to a registry, confirm the registry serves the new version
(`pip index versions`, `npm view <pkg> version`, `cargo search`, …). Run the
artifact checks the *Releases* section lists: inspect each archive's
contents, and run the native build's executables with a harmless help or
version flag when they have one. Never execute a binary built for another
architecture.

Once every publication step has succeeded, release it on this machine too.
Fast-forward local `<branch>` to the release commit and check it out in the
main working tree. Then, if the project is installed here as an editable uv
tool from this working copy (a receipt under `uv tool dir`,
`<tool>/uv-receipt.toml`, whose `editable` path is the repository root),
reinstall it: `uv tool install -e --reinstall <repository root>`. Confirm the
installed command reports the new version where it has a version flag. If
AGENTS.md or CLAUDE.local.md names another local install step, run that
instead. With no local install, skip this and say so in the report.

## D. Recovery after a tag exists

A pushed release tag never moves and is never deleted. Diagnose the failed
job before acting.

- If a job failed before anything was published, a transient runner,
  network, or service failure may be rerun at the same tag.
- If the publishing step failed, inspect `gh release view <tag>` and the
  registry. Nothing published means rerun after a transient failure. A draft
  release may be deleted **without its tag** after its assets and logs are
  inspected, then the failed job rerun. Never publish an incomplete draft by
  hand.
- If a published release exists, treat it and its assets as immutable.
  Verify it before deciding the run needs recovery; don't clobber assets or
  recreate the release. A registry version, once published, cannot be
  replaced either.
- A source defect, bad notes, or a packaging or workflow defect is not an
  infrastructure retry. Fix it through `<branch>` like any other change and
  release the next PATCH, saying in its notes (a changelog entry, or the
  release pull request's body under release-please) that the failed tag has
  no published release, so nobody later mistakes it for one.

Stop and report the tag, commit, failing job, whether a draft or published
release exists, and the exact recovery chosen. Never rerun blindly, and never
change a branch in the hope that a workflow tied to the old tag will see it.

## E. Report

End with a few plain lines for the maintainer, before any IDs: what users of
this version get that the last one lacked, in their terms; how to get it (the
install or upgrade command); and anything waiting on the maintainer. Then the
references: the version and why, the pull requests involved (the preparation
pull request for hand-cut, the release pull request and any commit overrides
for release-please), the release commit and tag, the workflow run URL if any,
published assets or registry versions and the check results, the local
reinstall if one ran, any README findings left unfixed, and any recovery
action.
