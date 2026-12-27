import ProjectPage from '@/components/projects/ProjectPage'
export const metadata = {
  title: 'Data Explorer · DataSteps',
  description:
    'Inspect a CSV locally. Identify missing data, filter records, calculate statistics and create charts.',
}
export default function Explorer() {
  return <ProjectPage explorer />
}
