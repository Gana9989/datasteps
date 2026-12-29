import type { Metadata } from 'next'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/jetbrains-mono'
import './globals.css'
import './responsive.css'
import './course.css'
import './study.css'
import './navigation.css'
import './tutor.css'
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
            "try{if(localStorage.getItem('datasteps:theme')==='dark') document.documentElement.dataset.theme='dark'}catch{}"
          }
        </script>
        {children}
      </body>
    </html>
  )
}
