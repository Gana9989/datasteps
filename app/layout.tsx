import type { Metadata } from 'next'
import SkipLink from '@/components/SkipLink'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/jetbrains-mono'
import './globals.css'
import './responsive.css'
import './course.css'
import './study.css'
import './navigation.css'
import './tutor.css'
import './workspace.css'
export const metadata: Metadata = {
  title: 'DataSteps — Learn data science visually',
  description:
    'Explore 29 data science lessons, 14 SQL lessons, 12 statistics experiments, 13 machine learning lessons, 5 guided projects and a local CSV explorer. Run Python and SQLite in your browser with instant feedback.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script>
          {
            "try{const root=document.documentElement;if(localStorage.getItem('datasteps:theme')==='dark')root.dataset.theme='dark';const p=JSON.parse(localStorage.getItem('datasteps:workspace:v1')||'{}');if(p.large===true)root.classList.add('ds-large');if(p.contrast===true)root.classList.add('ds-contrast')}catch{}"
          }
        </script>
        <SkipLink />
        {children}
      </body>
    </html>
  )
}
