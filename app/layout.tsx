import type { Metadata } from "next";
import "./globals.css";
import ThemeModeSwitcher from "./ui/theme-mode-switcher";
import Toolbar from "./ui/toolbar";
import Providers from "./providers";

export const metadata: Metadata = {
  title: "Radical book club",
  description: "Read, record, and share.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeInitScript = `(function(){try{var d=document.documentElement;var s=sessionStorage.getItem("theme");var p=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;var t=s==="light"||s==="dark"?s:(p?"dark":"light");d.classList.remove("light","dark");d.classList.add(t);}catch(e){}})();`;

  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com/" />
        <link rel="preconnect" href="https://fonts.gstatic.com/" crossOrigin="" />
        <link rel="dns-prefetch" href="https://cdnjs.cloudflare.com/" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>
          <ThemeModeSwitcher />
          <Toolbar />
          {children}
        </Providers>
      </body>
    </html>
  );
}
