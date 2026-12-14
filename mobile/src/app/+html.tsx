import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

// Hanya dipakai saat render web (static/single). Tidak berpengaruh ke native.
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="id">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <title>Flow</title>
        <ScrollViewStyleReset />

        {/* Android / Chrome / desktop */}
        <link rel="manifest" href="/manifest.json" />
        <meta
          name="theme-color"
          content="#FFFFFF"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#121212"
          media="(prefers-color-scheme: dark)"
        />
        <meta name="mobile-web-app-capable" content="yes" />

        {/* iOS Safari: Safari tidak membaca manifest untuk Add to Home Screen */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Flow" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="icon" href="/icon-192.png" />

        {/* Hindari warna latar putih berkedip di mode gelap saat load awal */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body { background-color: #FFFFFF; }
              @media (prefers-color-scheme: dark) {
                body { background-color: #121212; }
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
