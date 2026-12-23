# Pannonico

Pannonico is a static site generator for simple sites, data-driven websites,
and modern frontend workflows with Vite.

> **Pre-1.0 development notice:** Pannonico is under active development. Until version 1.0.0, public contracts and user-visible behavior may change between releases. Expect breaking changes while the program and distribution model are being stabilized.

## What Pannonico does

Pannonico builds HTML and Markdown pages with Go templates, layouts, partials,
frontmatter, YAML/JSON data, localization, navigation, deterministic sitemaps,
HTML validation, image optimization, and atomic site output. It supports
zero-configuration sites, explicit configuration, Vite production assets, a
WASI fallback, MCP tools, and editor integration through the public Pannonico
language server and plugins for VS Code, Neovim, and supported JetBrains
IDEs.

In Pannonico Free, native `pannonico watch` serves a local preview and reloads
the browser when output changes. It can also start the site's Vite dev server.
Run `pannonico serve` to preview an existing `dist` directory after a build.
Free builds support `--beautify` and `--minify` on native and WASI.

For elapsed time and peak memory on 10,000-page sites, see the
[benchmark results].

Use `pannonico build --turbo` for disposable output. An interrupted build can leave missing or malformed files. The default build stages and verifies the site before replacement. [Build modes and recovery]

## Install

Install the latest Pannonico Free CLI with Node.js 24 or newer:

```sh
npm install --global pannonico@latest
pannonico --version
```

Matching standalone native and WASI binaries are attached only to versioned
[GitHub Releases](https://github.com/vx-rs/pannonico/releases). Binaries are not
committed to this Git repository and do not use Git LFS.

## JavaScript and TypeScript API

Pannonico 0.8.0 adds a typed API that runs the npm package's verified CLI
binaries.

Install the package in your project and call it from an ESM script with Node.js
24 or newer. JavaScript and TypeScript use the same imports:

```sh
npm install --save-dev pannonico@^0.8.0
```

```ts
import { build } from 'pannonico'

const result = await build({ root: './site', out: './dist', minify: true })
console.log(result.stdout)
```

`build` runs the binary installed by this npm package. Read `stdout` and
`stderr` for its captured output. Set `dryRun: true` to preview and validate
the build while leaving the output directory alone. Use `beautify: true` for
readable HTML or `minify: true` for compact output. If the command fails,
`PannonicoError.result` gives you the exit status and diagnostics.
Other exports include `scaffold`, `manual`, `capabilities`, `version`, `help`,
`signingDns`, `watch`, and `mcp`.

See the [programmatic API manual](documentation/user-manual/programmatic-api.md)
for all commands, flag mappings, errors, reports, and watch/MCP process handles.

## Site signing with Pro (experimental)

Run `pannonico create-signing-keys` in Pro to configure site signing.
**Copy the unencrypted private key `.signing-keys/id_ed25519` to secure
storage outside the project.** Use `-n` to reuse existing keys without a
prompt or `-y` to replace them. Both flags create a pair if neither file exists.

## Documentation

Browse the complete [user manual](docs/README.md). To copy the manual matching
an installed binary into a directory where relative links work, run:

```sh
pannonico manual --eject [root]
pannonico scaffold --with-docs [root]
```

Both commands write the same manual below `<root>/documentation/`.

## Editor support

- Install [Pannonico for VS Code](https://marketplace.visualstudio.com/items?itemName=vx-rs.pannonico).
- Install [Pannonico for Neovim](https://github.com/vx-rs/pannonico-neovim)
  with your plugin manager. It requires Neovim 0.12 or newer within 0.x.
- Install [Pannonico for JetBrains IDEs](https://plugins.jetbrains.com/plugin/34033-pannonico).
  The plugin requires IntelliJ Platform 2026.2 (build 262) or newer and works
  with the free tier of IntelliJ IDEA. See the [plugin documentation](https://github.com/vx-rs/pannonico-jetbrains)
  for setup and manual installation.
- Read the public [language-server integration contract](https://github.com/vx-rs/pannonico-lsp).

## Compatibility

Go-built native binaries support macOS 13 Ventura or newer on x64 and arm64.
macOS 12 and older are unsupported.

Every published 0.x version and its documentation remain immutable, but a later
0.x release may introduce breaking changes. The changelog describes migration
steps. Strict cross-version compatibility begins with 1.0.0.

## Support, security, and licensing

Use [Pannonico Issues](https://github.com/vx-rs/pannonico/issues) for CLI
installation, invocation, scaffolding, builds, manual behavior, npm packages,
and standalone assets. Read [SUPPORT.md](SUPPORT.md) before filing a report.
Report suspected vulnerabilities through
[GitHub private vulnerability reporting](https://github.com/vx-rs/pannonico/security/advisories/new).
Read the security policy before reporting.

New releases use Sustainable Commercial License 1.0. You may use Free features for commercial
work if your business or freelance practice had less than USD 10,000 in total
turnover in its last completed financial year. At USD 10,000 or more, or to use
any Pro feature, you need a paid Pro license. You can also buy Pro to support
the project. Previously published betas keep the terms supplied with them.
See [the full license](LICENSE). Changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Develop the npm package

This public repository owns the TypeScript API, CLI launcher, npm packaging,
and tests directly. Go engine source remains private; npm tooling consumes
explicit producer manifests and binary bytes. No npm source projection is used.

```sh
npm ci --ignore-scripts
npm run check
```

See the [maintainer workflow](documentation/maintainers/workflow/README.md).

[benchmark results]: documentation/npm-readme.md#benchmark-results
[Build modes and recovery]: docs/build-and-output/site-output.md
