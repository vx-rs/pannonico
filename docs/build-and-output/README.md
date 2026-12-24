# Builds and site output

These contracts follow the build pipeline from project discovery to published
files:

1. [Source discovery](source-discovery.md)
2. [File routing](file-routing.md)
3. [Minimal builds and external data](minimal-builds-and-data.md)
4. [Image optimization](image-optimization.md)
5. [HTML validation](html-validation.md)
6. [Dry runs](dry-run.md)
7. [Site output and promotion](site-output.md)
8. [Sitemap generation](sitemap.md)
9. [Sign finished site files and verify them in Firefox](../reference/signed-resources-v1.md)

The default build verifies staged output before promotion. For a disposable directory, `build --turbo` writes in place and can leave partial files if interrupted.

For commands and process behavior, use the [CLI reference](../reference/cli.md).
