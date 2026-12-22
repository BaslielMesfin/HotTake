import type { Metadata } from 'next';
import '@/styles/style.css';
import '@/styles/refinements.css';
import '@/styles/glass-nav.css';
import '@/styles/liquid-glass.css';
import '@/styles/social.css';
import '@/styles/phase-two.css';
import '@/styles/phase-three.css';
import '@/styles/feed.css';
import '@/styles/community.css';
import '@/styles/polish.css';
import '@/styles/reading.css';
import '@/styles/preferences.css';
import '@/styles/arena.css';
import '@/styles/communities.css';
export const metadata: Metadata = { title:'HotTakes — Pick your side.',description:'A little disagreement. A lot of perspective. Pick your side on HotTakes.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><head><link rel="preload" href="/fonts/IBMPlexSans-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/></head><body>{children}</body></html> }
