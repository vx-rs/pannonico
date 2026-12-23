# WASI runtime

Pannonico Free and Pro can run as `wasip1/wasm` modules when a compatible
preview1 host preopens one project directory. The distribution's launcher owns
the host command, maps the selected real directory to the guest path
`/project`, preserves standard streams and exit status, and passes only
approved environment values. The current approved environment value is
`SOURCE_DATE_EPOCH`.

The WASI process cannot infer the host working directory or access paths
outside its preopen. Product arguments inside the guest use `/project`.
Relative and absolute paths supplied to a launcher must remain confined to the
selected project, and Pannonico's normal symlink and regular-file checks still
apply inside it.

Free WASI supports build, dry run, JSON reports, scaffold, local manual
ejection, MCP stdio, and capability metadata. Both WASI editions render pages
serially and exclude the native page scheduler. Bare/help manual forms require
no preopen. `manual --eject` receives one selected writable root, while
`scaffold --with-docs` reuses the scaffold root. Both WASI editions support HTML
beautification and minification. Pro WASI accepts `--jobs 1`; a larger value requests
unavailable parallel rendering and exits with capability status `4` before
project work.

## Builds and local preview

The bundled Node launcher runs the WASI module in a preview1 host. It passes
the command arguments and standard streams and can give project commands
access to one selected directory. Pannonico supplies its HTTP listener,
file watcher, live reload and Vite child processes through the native
runtime. On WASI, `pannonico serve` and `pannonico watch` return status 4
because their native providers are unavailable.

You can build a site with WASI and then serve the resulting directory with a
native Pannonico executable or another static HTTP server. For Vite projects,
build the frontend on the host first and keep its output and manifest inside
the project. Use `pannonico --version` to see which target your launcher chose.

Pro WASI supports `create-signing-keys` in the selected project. The npm
launcher uses an owner-only creation mask during setup on Unix. With a
custom WASI host, restrict access to the private key on the host filesystem.

Pro WASI can sign a site when its OpenSSH key files are visible inside the
existing preopen. Relative signing paths resolve from the selected config file;
paths outside the preopen cannot be read by the WASI process. No host key agent
or passphrase prompt is involved. The `signing-dns` command uses those same
readable files.

WASI can load `--data` only when the selected directory remains inside its one
preopen. Neither edition exposes `--data-url` on WASI. Configured `data.urls`
returns capability status `4` before rendering.

WASI consumes prebuilt Vite output because it cannot start Node.js. When a
production configuration contains `buildCommand`, a non-dry-run build emits
one `VITE_COMMAND_SKIPPED_TARGET` warning and uses a valid existing manifest.
Missing or stale manifests still fail. Dry run remains process-free and does
not emit that target warning.

An MCP session through WASI uses the same five tools and installed user-manual
resources as the native product. Its project operations remain confined to the
preopened root and the capabilities compiled into the WASI module.
