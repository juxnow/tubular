# Contributing to Tubular

Thanks for helping build Tubular. Start with the [README](README.md) and the
[engineering contract](AGENTS.md) to understand what the library does and how
its boundaries work.

## Branches and pull requests

Use a branch name that makes your work easy to find. `bplate/` is short for
boilerplate and is used for maintenance and project setup. Other prefixes can
take shape as the project needs them; there is no enforced naming scheme.

Give your pull request a clear title and enough context for someone else to
understand the change and its implications. The pull request template offers a
starting point, not a checklist. Mention compatibility changes, tradeoffs, or
unfinished work when they matter. GitHub already shows the branch and commits,
so there is no need to repeat them in the description.

If an issue tracker is connected later, its references should be derived from
the branch when possible rather than requested as duplicate information. There
is no tracker integration configured yet.

## Checks

Use Node.js 24 or newer. Install the locked dependencies in a fresh checkout
and run the full gate before opening or updating a pull request.

```sh
npm ci
npm run check
```

This runs formatting and source checks, documentation and generated-contract
checks, typechecking, the build, tests, examples, and a packed-package consumer
check. GitHub Actions runs the same command for pull requests and for updates to
`mainframe`. The workflow reports its result; repository branch rules determine
whether a passing result is required to merge.

### Optional commit hook

To use the repository hook, run the following once in your checkout. It sets
the local Git hooks path to `.githooks`. The hook formats staged files and can
re-stage changes. Installing or packing the package leaves Git settings alone.

```sh
npm run hooks:install
```

## Release rehearsal

Start in a clean checkout of the intended revision. Use the package name and
version in `package.json`. Check the registry for a version conflict and verify
that the publishing account can publish to the `@juxnow` scope. A registry 404
alone does not establish ownership or permissions.

```sh
npm ci
npm run check
npm audit
npm pack
npm publish --dry-run --access public
```

Packing builds the library. The build writes a local `dist/.npmignore` from
the current source modules so deleted modules left behind by TypeScript stay
out of the tarball. The consumer check inspects every archive path, checks
the MIT license and public registry settings, and compiles a strict consumer
with declaration checking enabled. The package includes source files for the
maps. Artwork, local build tools and example projects stay in the repository.

For a separate installation test, follow the README in an empty directory
using the absolute path of the tarball in place of the registry package.
Verify the installed CLI, generated bindings and example output. Compare the
reviewed tarball's integrity with the dry run. Direct directory publication
runs the full gate through `prepublishOnly`. When publishing a tarball, finish
these checks before handing it to the authorized publisher. See npm's
[scoped package guidance](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/)
for account and two-factor authentication requirements.
