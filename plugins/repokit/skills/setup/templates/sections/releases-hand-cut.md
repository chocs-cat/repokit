## Releases

Releases are cut by hand from the changelog. To cut one, use repokit's
release skill (`repokit:release`); without it, follow these rules by hand.

- **Changelog:** `CHANGELOG.md` ([Keep a Changelog](https://keepachangelog.com/)).
  A change touching any of these paths adds a `- …` line under
  `## [Unreleased]` in the same pull request: <`src/`, `pyproject.toml`, …>.
  Write it for readers: the observable result, not the commit or the process
  behind it. Changes that touch only other paths (docs, CI, agent
  instructions) need none.
- **Tags:** annotated `vMAJOR.MINOR.PATCH`, on `<branch>`; the first release
  is `<v0.1.0>`.
- **Versioning:** <SemVer | `docs/versioning.md`>. The bump follows from what
  the unreleased entries describe, not from their subsection names: an
  incompatible change to a published interface is MAJOR (MINOR while below
  1.0), new compatible capability MINOR, a fix PATCH, and docs or tooling
  alone release nothing.
- **Cutting a release:** a pull request dates `[Unreleased]` as
  `## [X.Y.Z] - YYYY-MM-DD` under a fresh `[Unreleased]`, changing no entry;
  once it is squash-merged with CI green, the tag goes on its commit.
- **Publication:** <the tag push runs `.github/workflows/<release.yml>`,
  which publishes <the GitHub Release, to the registry> | the release skill
  creates the GitHub Release from the dated changelog section | the tag
  alone>.
- **Artifact checks:** <none | what to verify in the published assets>.
- Never move or delete a pushed release tag. A bad release is fixed forward.
