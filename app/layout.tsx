import type { Metadata } from 'next'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/jetbrains-mono'
import './globals.css'
import './responsive.css'
import './course.css'
import './study.css'
export const metadata: Metadata = {
  title: 'DataSteps — Learn data science visually',
  description:
    'Explore 29 interactive Python, NumPy, pandas, Matplotlib and Seaborn lessons with real Python and instant feedback.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('datasteps:theme')==='dark') document.documentElement.dataset.theme='dark'}catch{}",
          }}
        />
        {children}
      </body>
    </html>
  )
}
