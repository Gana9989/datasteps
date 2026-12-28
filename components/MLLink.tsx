import { Network } from 'lucide-react'
export default function MLLink({ practice }: { practice: boolean }) {
  return (
    <a
      className="sql-entry ml-link"
      href={practice ? '/ml/?practice=1' : '/ml/'}
      aria-label="Machine Learning Lab"
      title="Machine Learning Lab"
    >
      <Network size={17} />
      ML<span className="sql-long">Lab</span>
    </a>
  )
}
