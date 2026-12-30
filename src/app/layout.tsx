import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@/styles/globals.css';
import { SettingsProvider } from '@/components/SettingsProvider';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { getDictionary, isLocale, isTheme } from '@/lib/i18n/dictionaries';
import { getAuthenticatedUser } from '@/lib/supabase/server';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6f7' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1923' },
  ],
};

export const metadata: Metadata = {
  title: 'M-ARK — ISIMM Results',
  description:
    'Independent, source-traceable discovery of published ISIMM grade-sheet PDFs. Not an official ISIMM service.',
  robots: { index: false, follow: false },
};

const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)mark_theme=([^;]+)/);var v=m?decodeURIComponent(m[1]):'';if(v!=='light'&&v!=='dark'){v=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=v;}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const rawLocale = store.get('mark_locale')?.value;
  const rawTheme = store.get('mark_theme')?.value;
  const locale = isLocale(rawLocale) ? rawLocale : 'en';
  const theme = isTheme(rawTheme) ? rawTheme : 'light';
  const d = getDictionary(locale);
  const user = await getAuthenticatedUser();

  return (
    <html lang={locale} data-theme={theme}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <SettingsProvider initialLocale={locale} initialTheme={theme}>
          <a className="mark-skip-link" href="#main-content">
            {d.nav.skipToContent}
          </a>
          <SiteHeader signedIn={Boolean(user)} />
          <main id="main-content" className="mark-main">
            {children}
          </main>
          <SiteFooter />
        </SettingsProvider>
      </body>
    </html>
  );
}
