# Signed Resources v1

Asset signing (Signed Resources) is experimental and requires further testing.

Pannonico Pro can sign the files produced by one completed build. A verifier can compare the bytes it observes for the current page with this
manifest.
The signature authenticates the hash list relative to a trusted Ed25519 key. It
does not secure the server, prove that an older signed build is current, or
attest to changes made to the live DOM after loading.

## Set up signing keys

If your site has no `pannonico.yaml`, create it in the project root with
the single line `version: 1` before importing keys.

In a project with `pannonico.yaml`, run native Pannonico Pro. At the site
identifier prompt, accept the hostname from `site.url` or type a name such
as `example.com`. You can also generate keys outside a project. Choose another
identifier if the files already exist.

```text
$ pannonico keys generate
Site identifier [example.com]:
Pannonico signing keys generated in ~/.pannonico/keys/example.com

Use pannonico keys import ~/.pannonico/keys/example.com to include them in your project
```

**Back up `pannonico-key` in secure storage independent of your computer.**
The generated OpenSSH Ed25519 private key is unencrypted. Keep both the home
original and the project copy private. To create a passphrase-protected pair
instead, use an unused directory and enter a passphrase when prompted.

```sh
mkdir -p -m 700 ~/.pannonico/keys/example.com
ssh-keygen -t ed25519 -f ~/.pannonico/keys/example.com/pannonico-key
```

From the directory containing `pannonico.yaml`, run the following commands.
Approve the configuration change for automatic signing.

```sh
pannonico keys import ~/.pannonico/keys/example.com
pannonico build
pannonico keys --help
```

Import checks the matching `pannonico-key.pub`, copies the pair into `.keys/`
and adds `/.keys/` to `.gitignore`. Git still tracks any previously committed
files. Pannonico previews hide this directory. On Unix the key directory,
private key and public key use modes `0700`, `0600` and `0644` respectively.
On Windows, Pannonico limits the key directory to the current user with an access control list.
You can restore a fresh checkout by importing the saved pair again.

Declining replacement cancels import. Declining only the YAML edit leaves
the imported pair available for manual signing. If automatic signing already
uses another pair, the next build will still use those configured keys.
`-y` approves changes and overwrites. It still requires any passphrase.
`-n` fails without changes whenever a question or passphrase is necessary.
Native Pro asks for passphrases without echoing them. Watch can prompt again
on rebuild. WASI can sign with project-accessible unencrypted keys only.

Import publishes the normalized public file in `paths.output` (default
`dist/`). A public key alone cannot verify a site. With automatic signing
off, run `pannonico keys sign [project-root]` after building to sign the
current bytes of the planned output files using `.keys/`. Only sign trusted
output. Keep the matching sources and any production Vite manifest and
artifacts available. This step does not render pages or fetch data. For a subpath such
as `/docs/`, include `<meta name="pannonico-integrity" content="/docs/pannonico-integrity.json">`
in the HTML before manual signing. A later unsigned build may remove both
metadata files. For additive output (`paths.output: .`), import defers
publication to an automatically signed build because targets must be absent.

**Rotate without rebuilding.** To replace key A with B, generate B under
another identifier such as `example.com-next`. Run
`pannonico keys import ~/.pannonico/keys/example.com-next` and approve
replacement. Import verifies the existing v1 manifest against the published
key and checks the previous project public key when available. Without a
project key, this establishes only internal consistency. Import replaces
the public-key hash and re-signs the manifest, preserving every other hash.
Any changed page or asset will still fail verification. Rebuild from trusted
sources if the old metadata is invalid. Deploy both metadata files together
and update the DNS TXT record with the printed line. Cached old records can
cause temporary failures until they expire.

## Output files

A signed site contains two files at its output root:

- `pannonico-integrity.json`: the manifest. It is written last and is not in its
  own `files` object.
- `pannonico-key.pub`: the normalized OpenSSH Ed25519 public key, written as
  `ssh-ed25519 <SSH-wire-base64>` followed by LF, without a comment. It is
  included in `files` like other resources.

Every generated or copied build resource is hashed after its final
transformation. The hash is the lowercase hexadecimal SHA-256 of its exact
published bytes. This includes HTML, scripts, styles, images, fonts, copied
files, Vite output, sitemap, and the published public key. Files outside the
current build plan and a requested JSON build report are not site resources.

The manifest has exactly these fields:

```json
{
  "version": 1,
  "hash": "sha256",
  "algorithm": "ed25519",
  "files": {
    "/index.html": "<64 lowercase hex digits>",
    "/pannonico-key.pub": "<64 lowercase hex digits>"
  },
  "signature": "<padded standard Base64 of 64 raw bytes>"
}
```

The signing payload is UTF-8 compact JSON with `version`, `hash`, `algorithm`,
and `files` in that order. It has no signature field, whitespace, BOM, or
trailing newline. The `files` keys are sorted in ascending ASCII order.
Pannonico signs those payload bytes once with Ed25519. The surrounding manifest
may have ordinary JSON whitespace; a verifier validates its values and
reconstructs the payload before checking the signature. Other versions,
algorithms, unknown or duplicate fields, malformed hashes or Base64, and
ambiguous paths are invalid.

Each file key is `/` plus its slash-separated output-relative path. Encode the
UTF-8 bytes of each filename segment with URI percent encoding: leave only
ASCII letters, digits, `-._~` unescaped, use uppercase hex digits, and keep
`/` as the segment separator. Case and Unicode code points are unchanged.
Empty, `.` and `..` segments, invalid UTF-8, encoded separators that alter
boundaries, and duplicate canonical identities are invalid. Query strings,
fragments, hosts, and the deployment mount are not part of a file key.

For a site served at `https://example.com/docs`, the manifest lives at
`/docs/pannonico-integrity.json`. Its `/assets/app.js` entry names
`/docs/assets/app.js`. The same manifest keys work when the site is served at
the origin root.

## Signed watch previews

The Pro preview server serves signed HTML unchanged. It does not inject the live
reload script into a tree containing `pannonico-integrity.json`, because that
would invalidate the observed HTML hash. Watch automatically rebuilds and
re-signs on every source change. Refresh signed preview pages manually after
a successful build. Unsigned previews
retain automatic reload.

## DNS key and Firefox verification

Run `pannonico keys --help` from the project to see the proposed TXT record.

```text
_pannonico.example.com. IN TXT "v=PAN1; alg=ed25519; key=<padded Base64 of 32 raw Ed25519 public-key bytes>"
```

The owner uses the hostname of `site.url`, preserving subdomains and ignoring
the port and path. Publish that record and enable DNSSEC for independently
authenticated verification. The helper prints text; it does not change DNS.
The value fits one DNS TXT character string. When parsing DNS, concatenate
chunks within one TXT record, never across records. Parse semicolon-separated
fields with surrounding ASCII spaces removed. Require each of `v=PAN1`,
`alg=ed25519`, and `key` exactly once. Unrelated TXT records are not keys;
malformed or conflicting Pannonico records are failures.

Open the Firefox toolbar popup and select **Settings**, or open the add-on's
preferences. Save and reload the page. The extension checks the loaded HTML
and resources. **Failed files** shows observed paths and causes. Unloaded
pages are outside the check.

- **Both** (default) requires the DNSSEC-authenticated key and the site's
  `pannonico-key.pub` to match. It also checks the public file's signed hash.
- **DNS only** authenticates the manifest with DNSSEC and skips the public file.
- **Local only** skips the extension's DNS lookup, even on a public site.
  It uses the public file beside the manifest. Success is yellow
  (**Locally consistent**). Anyone able to replace the site can replace both
  files. As the global choice it may request metadata on every accessible site.

Both DNS modes use Google Public DNS for named hosts. A missing record leaves
the site unverified. Resolver failures and mismatched keys fail verification.
Neither mode falls back to Local only. For localhost or IP addresses use
Local only. Its list initially contains `localhost` and can be cleared.

**One domain or expression per line.** For example, enter these rules under
**Local only**.

```text
example.com
/[A-Z]\.rs/
/.*\.internal\.example/
```

Complex regular expressions may slow down the extension. Use simple patterns when possible.

Literal entries and slash-delimited JavaScript expressions match the whole
hostname case-insensitively across ports. Omit flags. Use the browser's
ASCII form for internationalized names in patterns. The second rule matches
`a.rs` and `B.rs`, but excludes `ab.rs`. Exact hosts win over expressions,
then the global choice applies if no rule matches. Listing
`public.internal.example` under **DNS only** overrides the last pattern
and exposes that hostname to the resolver. Patterns matching different modes
for the same host stop verification before any lookup.

The manifest never selects the trusted DNS key. Both file requests stay on
the visited origin, including its port, and in the selected manifest
directory.

## Browser discovery

Templates may render the location hint in a shared layout:

```html
{{with .pannonico.integrityManifestURL}}
  <meta name="pannonico-integrity" content="{{.}}">
{{end}}
```

The field is an origin-relative URL that includes the `site.url` path when
signing is enabled, and null otherwise. For copied HTML that Pannonico does
not render, author the literal URL in that document. A verifier treats the
hint as an untrusted same-origin location and binds the manifest's directory
to the site root. When verification is eligible and no hint exists, Firefox
tries `/pannonico-integrity.json` at the origin root.

## Known-answer vector

The disposable 32-byte seed is `07` repeated 32 times. Its raw public key is
`6kpsY+KcUgq+9VB7Ey7F+ZVHdq6+vnuSQh7qaRRG0iw=` in padded Base64. The
`/index.html` resource is the UTF-8 text `<p>Hello</p>`. The normalized
`pannonico-key.pub` resource is:

```text
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOpKbGPinFIKvvVQexMuxfmVR3auvr57kkIe6mkURtIs
```

That line ends with one LF. The exact signed payload is:

```json
{"version":1,"hash":"sha256","algorithm":"ed25519","files":{"/index.html":"d0a26d23e9d8e0538fd47e7bc502d26cf6c320e8daaec7c8521d4769530f5900","/pannonico-key.pub":"f8e90d7caf699a07b8aab56ff8604cad8e5b7506fb3eff6ca4b8184b29195e92"}}
```

Its padded Base64 Ed25519 signature is
`AraPCd0DeDvl9puh1KyZ7Hm6BVP8jtnibxdd9+1+AdQNvY64cZ34yCQ+XUMXxdEBB3ZC3ke56H59FtsU69OwAA==`.
The producer checks this fixture in its Go tests; Node's standard crypto
implementation independently verifies the public key, payload, and signature.
