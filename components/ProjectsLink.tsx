import { BriefcaseBusiness } from 'lucide-react'
export default function ProjectsLink({ practice }: { practice: boolean }) {
  return (
    <a
      className="sql-entry projects-link"
      href={practice ? '/projects/?practice=1' : '/projects/'}
      aria-label="Projects"
      title="Guided projects and Data Explorer"
    >
      <BriefcaseBusiness size={17} />
      Projects
    </a>
  )
}
