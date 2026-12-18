---
sidebar_position: 7
sidebar_label: <script/>

description: "Use the WebPlayer without any package manager"
---

# WebPlayer with `<script/>` tag

## Usage

1. Import script in `<head>` :

```html
<script src="https://cdn.car-cutter.com/libs/web-player/v3/bundle.js"></script>
```

2. Use the custom element : `cc-webplayer`

```html
<cc-webplayer composition-url="..." />
```

### Quick start

```html title="index.html"
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>WebPlayer Demo</title>

    // highlight-next-line
    <script src="https://cdn.car-cutter.com/libs/web-player/v3/bundle.js"></script>
  </head>

  <body>
    <main>
      <div style="max-width: 800px; marginInline: auto">
        // highlight-start
        <cc-webplayer
          composition-url="https://cdn.car-cutter.com/libs/web-player/v3/demos/composition.json"
        >
        </cc-webplayer>
        // highlight-end
      </div>
    </main>
  </body>
</html>
```

## Pin a version

`bundle.js` is always the latest version: it changes with every release. To stay on one version, load `bundle-<version>.js` instead. A published `bundle-<version>.js` never changes, so you can also check it with [Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity): the browser then runs the script only if it is exactly the published file.

The `integrity` hash of each version is in its [release notes](https://github.com/carcutter/cars-webplayer-js/releases):

```html
<script
  src="https://cdn.car-cutter.com/libs/web-player/v3/bundle-3.3.2.js"
  integrity="sha384-xmcjLviDlxpQ9/LIyj6+6fqrBs45Wh6zp3pH1eDDhyQzKyhEhhAq14e7aJrzAsu4"
  crossorigin="anonymous"
></script>
```

You can also compute it from the file:

```sh
curl -s https://cdn.car-cutter.com/libs/web-player/v3/bundle-3.3.2.js | openssl dgst -sha384 -binary | openssl base64 -A
```

:::note

A pinned page doesn't get the fixes and features of the next versions: update the version and its hash yourself.

:::

## Next steps

For more customization, take a look at available **props** in the **[Properties](../properties.mdx)** section
