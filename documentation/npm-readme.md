# Pannonico

Pannonico builds static websites from HTML and Markdown, with Go templates for
layouts and partials and YAML or JSON for page data. Use it for a site with no
client-side JavaScript, or use Vite to add TypeScript, Sass, and interactive
React or Vue components to individual pages.

In the Vite starter, `pannonico watch` serves the site and starts Vite's dev
server. Change a template or data file and Pannonico rebuilds the site and
reloads the browser. Change a frontend module and Vite handles hot updates.  In
a layout, look up an entry such as `app` in `.pannonico.vite.entries`. In
development it points to the source module on Vite's server. For production,
`pannonico build` runs Vite, reads its manifest, and gives that same layout the
hashed script URL, stylesheets, and module preloads for the entry. Pannonico
writes the rendered HTML and frontend assets together in `dist/`. [Vite
integration guide]

## Benchmark results

On December 3, 2026, a native development build of Pannonico Free and Hugo
0.171.0 built **10,000-page sites** on an AMD Ryzen 9 9950X running Linux under
WSL2. Each cell shows **wall time / peak resident memory** in seconds and MiB,
using the median of three runs after one warm-up. The Turbo column shows
the direct-write mode now available as `pannonico build --turbo`.

| Fixture       | Destination |        Pannonico |            Turbo |     Hugo 0.171.0 |
|---------------|-------------|-----------------:|-----------------:|-----------------:|
| HTML/partials | Clean       | 5.86 s / 265 MiB | 5.01 s / 250 MiB | 5.95 s / 276 MiB |
| HTML/partials | Rebuild     | 6.52 s / 263 MiB | 1.43 s / 252 MiB | 8.70 s / 294 MiB |
| HTML/data     | Clean       | 6.72 s / 276 MiB | 5.52 s / 283 MiB | 6.23 s / 345 MiB |
| HTML/data     | Rebuild     | 7.43 s / 291 MiB | 1.74 s / 282 MiB | 9.36 s / 345 MiB |
| Markdown/data | Clean       | 6.84 s / 316 MiB | 5.67 s / 316 MiB | 6.19 s / 366 MiB |
| Markdown/data | Rebuild     | 7.86 s / 316 MiB | 2.29 s / 319 MiB | 9.07 s / 361 MiB |

All three fixtures use a layout and partials. The data fixtures also read and
publish one JSON file per page. Clean builds start with an empty destination.
Rebuilds update a previously built site with a changed page, a new route, and a
removed route. Hugo ran with `--cleanDestinationDir` to remove stale output.

Standard Pannonico stages and verifies the site before replacing the previous
output. Use `pannonico build --turbo` for disposable
output, such as a CI artifact. Turbo reuses route directories and writes files
in place. An interrupted build can leave partial files. Deploy that directory
only after the build succeeds.

With a clean production **Vite** build included, standard Pannonico built 10,000
HTML pages in **6.71 s** and 10,000 Markdown pages in **6.99 s**. Both workloads
used a layout, partials, and per-page JSON.

## Install and build a site

With Node.js 24 or newer, install Pannonico Free and create a Vite site with
TypeScript and Sass. Run these commands on a native target.

```sh
npm install --global pannonico
pannonico scaffold --vite my-site
cd my-site
npm ci
pannonico build
```

Run `pannonico serve` to preview the finished `dist/` at
`http://127.0.0.1:3000/`. Run `pannonico watch` for rebuilds and browser reloads
while editing. For a site without a frontend toolchain, `pannonico
scaffold my-site` and `pannonico build my-site` are enough.  Standalone native
binaries are available from [GitHub Releases].

## Quick CLI commands

Run these from your site directory. With a project-local installation, prefix
each command with `npx`.

```sh
pannonico serve           # Serve the finished dist/ over HTTP (native)
pannonico watch           # Rebuild and reload the local preview (native)
pannonico build --dry-run # Validate the site without writing output
pannonico build --minify  # Write the site to dist/ with compact HTML
pannonico manual --eject  # Copy the installed manual to documentation/
pannonico capabilities    # List features available in the selected binary
pannonico capabilities --json  # Read feature revisions from a script
```

[CLI reference and user manual]

## Editor support

Pannonico's language server provides template completion, hover information,
go-to-definition, and diagnostics for references to layouts, partials, and data.

- **VS Code** 1.144 or newer in the 1.x series. Install [Pannonico from Visual
  Studio Marketplace].
- **Neovim** 0.12 or newer in the 0.x series. Add [vx-rs/pannonico-neovim] with
  your plugin manager.
- **JetBrains IDEs** on IntelliJ Platform 2026.2 (build 262) or newer, including
  the free tier of IntelliJ IDEA. Install [Pannonico from JetBrains
  Marketplace].
- **Other LSP clients** can run `pannonico-lsp.wasm` in a WASI host and
  communicate over stdio. [Language server integration guide]

## MCP for coding assistants

Configure your MCP client to start Pannonico over stdio for a project. This
server entry assumes the global CLI is on the client's PATH.

```json
{
  "command": "pannonico",
  "args": ["mcp", "/absolute/path/to/my-site"]
}
```

Use `inspect_project` to discover pages, `inspect_page` to look up a page's
layout and partials, and `render_page` to read its HTML. `validate_project`
checks the site without writing output. `build` writes the site and can run its
configured Vite build on native targets. The client can read the installed
manual at `pannonico://docs`. [MCP tools and resources]

## Node.js API

Install `pannonico` in your project with `npm install --save-dev pannonico`.
JavaScript and TypeScript use the same ES module API. Run this example from the
site directory.

```js
import { build } from 'pannonico'

const result = await build({ minify: true })
process.stdout.write(result.stdout)
```

The build runs the package's verified CLI and returns its exit status, stdout, and
stderr. Use `root` to select another site or `dryRun: true` to validate in CI.
If the command exits with an error, `PannonicoError.result.stderr` contains its
diagnostics. Use `await readCapabilities()` to check supported operations in the
selected native or WASI binary. The API also exposes `scaffold`, `watch`, and `mcp`.  [Node.js API
reference]

## Native compatibility and WASI fallback

The npm launcher selects a native binary for Linux, Windows, or macOS on x64 or
arm64. The native macOS minimum is 13 Ventura. Run `pannonico --version` to see
the edition and runtime target. The public npm package includes Pannonico Free.

When no native package matches your OS or CPU, the launcher runs the bundled
WebAssembly module under Node.js using WASI. It also falls back if the optional
native package is missing or the OS refuses to start it with an error such as
permission denied. An integrity failure stops the launcher.

WASI supports scaffolding, builds, dry runs, HTML minification, and MCP over
stdio. It renders pages sequentially and can access only the selected project
directory. The WASI host does not provide Pannonico’s native HTTP listener,
file watcher or Vite process support. For a site built with WASI, use a native
`pannonico serve` or another static HTTP server to preview the finished files.
Build Vite assets separately and keep the output and manifest inside the project. [WASI runtime reference]

## Licensing and support

New releases use Sustainable Commercial License 1.0. You may use Free features for commercial
work if your business or freelance practice had less than USD 10,000 in total
turnover in its last completed financial year. At USD 10,000 or more, or to use
any Pro feature, you need a paid Pro license. You can also buy Pro to support
the project. Previously published betas keep the terms supplied with them.
Each npm package includes its [license terms].

Published 0.x releases and their documentation are immutable. Later 0.x versions
may introduce breaking changes. Strict cross-version compatibility starts at
1.0.0. [Changelog and migration notes]

Report bugs through [Pannonico Issues].  Report vulnerabilities through [GitHub
private vulnerability reporting].

[Vite integration guide]: https://github.com/vx-rs/pannonico/blob/master/docs/vite/integration.md
[GitHub Releases]: https://github.com/vx-rs/pannonico/releases
[CLI reference and user manual]: https://github.com/vx-rs/pannonico/blob/master/docs/README.md
[Pannonico from Visual Studio Marketplace]: https://marketplace.visualstudio.com/items?itemName=vx-rs.pannonico
[vx-rs/pannonico-neovim]: https://github.com/vx-rs/pannonico-neovim
[Pannonico from JetBrains Marketplace]: https://plugins.jetbrains.com/plugin/34033-pannonico
[Language server integration guide]: https://github.com/vx-rs/pannonico-lsp
[MCP tools and resources]: https://github.com/vx-rs/pannonico/blob/master/docs/mcp/README.md
[Node.js API reference]: https://github.com/vx-rs/pannonico/blob/master/documentation/user-manual/programmatic-api.md
[WASI runtime reference]: https://github.com/vx-rs/pannonico/blob/master/docs/reference/wasi.md
[License terms]: https://github.com/vx-rs/pannonico/blob/master/LICENSE
[Changelog and migration notes]: https://github.com/vx-rs/pannonico/blob/master/CHANGELOG.md
[Pannonico Issues]: https://github.com/vx-rs/pannonico/issues
[GitHub private vulnerability reporting]: https://github.com/vx-rs/pannonico/security/advisories/new
