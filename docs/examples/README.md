# Example workflows

Create examples locally from the installed product so they do not depend on a
private source checkout.

## Minimal site

```text
pannonico scaffold minimal-site
pannonico build minimal-site
```

The generated project demonstrates the standard `pages/`, `layouts/`,
`partials/`, and `data/` ownership. Continue with the
[authoring guide](../authoring/README.md) to add data, Markdown, localization,
or navigation.

## Vite-backed site

```text
pannonico scaffold --vite vite-site
cd vite-site
```

Read the generated `README.md` before installing its pinned npm dependencies.
The scaffold selects native Free, native Pro, or WASI behavior from the
capabilities compiled into the running product. The
[Vite getting-started guide](../vite/getting-started.md) explains the files and
the managed, external, and process-free build paths.

## Handlebars migration

Use the [Handlebars migration guide](../installation-and-updates/migration-from-handlebars.md)
as a source-by-source conversion checklist. It includes the required layout,
partial, helper, frontmatter, data, localization, and Markdown replacements.

## Signed Resources with Pro

Asset signing (Signed Resources) is experimental and requires further testing.

Start in the project root. If `pannonico.yaml` is missing, create it with
the line `version: 1`. For DNS verification, set `site.url` to the public
site URL before you generate keys.

1. Run `pannonico keys generate` with native Pro. **Back up the private
   `pannonico-key` file in a secure location off this computer.**
2. From the directory containing `pannonico.yaml`, run the import command
   printed by the generator. Approve automatic signing for this example.
3. For a subfolder deployment, add the `.pannonico.integrityManifestURL`
   hint to the shared layout before building.
4. Run `pannonico build`. Deploy `pannonico-key.pub` and
   `pannonico-integrity.json` with the site.
5. For DNS verification, publish the TXT record shown by
   `pannonico keys --help`. For a local check, choose **Local only** for
   the preview host in Firefox Settings.

The [Signed Resources reference](../reference/signed-resources-v1.md) covers the
full byte format, subfolder paths, and DNSSEC trust boundary. Do not publish
the private key with the site.
