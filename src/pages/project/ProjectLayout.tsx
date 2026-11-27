import { useState, type CSSProperties } from 'react'
import { Link, Outlet, useNavigate, useOutletContext, useParams } from 'react-router'
import { Button } from '@ui-sdk/react/button'
import { ProjectStatusBadge } from '../../components/Badges'
import { ErrorBox } from '../../components/Feedback'
import * as api from '../../lib/api'
import { formatRange } from '../../lib/format'
import type { Project } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ProjectFormModal } from '../ProjectFormModal'
import { ProjectSkeleton } from '../skeletons'
import { ProjectTabs } from './ProjectTabs'

interface ProjectContext {
  project: Project
}

export const useProject = () => useOutletContext<ProjectContext>()

export function ProjectLayout() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const { data: project, error, loading, mutate } = useAsync(() => api.getProject(projectId), [projectId])
  const [editing, setEditing] = useState(false)

  if (loading && !project) return <ProjectSkeleton />
  if (error || !project) {
    return (
      <div className="stack">
        <Link to="/" className="back-link">
          ← All projects
        </Link>
        <ErrorBox>{error ?? 'Project not found.'}</ErrorBox>
      </div>
    )
  }

  return (
    <div style={{ '--project-color': project.color } as CSSProperties}>
      <ProjectTabs
        projectId={project.id}
        className="stack-lg"
        header={
          <>
            <Link to="/" className="back-link">
              ← All projects
            </Link>
            <div className="page-header">
              <div className="min-w-0">
                <div className="title-row">
                  <span className="color-dot color-dot-lg" />
                  <h1 className="truncate">{project.name}</h1>
                  <ProjectStatusBadge status={project.status} />
                </div>
                <p className="muted">
                  {[project.client, project.start_date && project.end_date ? formatRange(project.start_date, project.end_date) : null]
                    .filter(Boolean)
                    .join(' · ') || 'No client'}
                </p>
              </div>
              <Button className="btn" onClick={() => setEditing(true)}>
                Edit project
              </Button>
            </div>
          </>
        }
      >
        <Outlet context={{ project } satisfies ProjectContext} />
      </ProjectTabs>

      {editing && (
        <ProjectFormModal
          project={project}
          onClose={() => setEditing(false)}
          onSaved={(p) => {
            mutate(p)
            setEditing(false)
          }}
          onDeleted={() => navigate('/', { replace: true })}
        />
      )}
    </div>
  )
}
