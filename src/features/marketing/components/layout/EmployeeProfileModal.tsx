import { LogOut, ShieldCheck } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { ProgressBar, utilisationTone } from '../ui/ProgressBar'
import { Avatar } from '../ui/Avatar'
import { useAuth } from '../../context/AuthContext'
import { useDemoData } from '../../context/DemoDataContext'
import { useErpStore } from '../../../../store/useErpStore'
import { formatDate, formatINR } from '../../utils/format'
import { clamp } from '../../utils/format'

interface EmployeeProfileModalProps {
  open: boolean
  onClose: () => void
}

export function EmployeeProfileModal({ open, onClose }: EmployeeProfileModalProps) {
  const { session, signOut } = useAuth()
  const { data, lastSavedAt, storageAvailable } = useDemoData()
  const currentUser = useErpStore((s) => s.currentUser)

  const activeCampaigns = data.campaigns.filter((campaign) => campaign.status === 'Active').length
  const totalLeads = data.leads.length
  const totalRevenue = data.campaigns.reduce((sum, c) => sum + (c.kpis?.revenue || 0), 0)
  const completedVisits = data.fieldVisits.filter((v) => v.status === 'Completed').length

  const targets = [
    {
      label: 'Qualified & captured leads',
      achieved: totalLeads,
      target: Math.max(totalLeads, 100),
      format: (value: number) => String(Math.round(value)),
    },
    {
      label: 'Attributed revenue',
      achieved: totalRevenue,
      target: Math.max(totalRevenue, 1000000),
      format: (value: number) => formatINR(value),
    },
    {
      label: 'Active campaigns',
      achieved: activeCampaigns,
      target: Math.max(data.campaigns.length, 1),
      format: (value: number) => String(Math.round(value)),
    },
    {
      label: 'Field visits completed',
      achieved: completedVisits,
      target: Math.max(data.fieldVisits.length, 1),
      format: (value: number) => String(Math.round(value)),
    },
  ]

  const displayName = currentUser?.name || session?.name || 'Marketing Member'
  const displayRole = currentUser?.designation || session?.role || 'Marketing'
  const displayDepartment = currentUser?.department || session?.department || 'Marketing'
  const displayEmployeeId = currentUser?.employeeId || session?.employeeId || '—'
  const displayEmail = currentUser?.email || session?.email || '—'
  const displayPhone = currentUser?.phone || '—'
  const displayLocation = currentUser?.assignedRegionId || 'Organization HQ'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Employee profile"
      description="Organization member details and live marketing target progress."
      footer={
        <>
          <Button
            variant="ghost"
            className="modal-footer__start"
            icon={<LogOut size={15} />}
            onClick={signOut}
          >
            Sign out
          </Button>
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      <div className="row-12" style={{ alignItems: 'flex-start' }}>
        <Avatar name={displayName} size="xl" />
        <div className="grow">
          <div className="row-8 wrap">
            <h3 style={{ fontSize: '1.05rem' }}>{displayName}</h3>
            <span className="badge badge--success">Authenticated</span>
          </div>
          <p className="text-sm muted">
            {displayRole} · {displayDepartment}
          </p>
          <div className="row-10 wrap mt-8" style={{ gap: 6 }}>
            <span className="code-tag">{displayEmployeeId}</span>
            <span className="tag">{displayLocation}</span>
          </div>
        </div>
      </div>

      <div className="detail-grid mt-16">
        <div className="detail-item">
          <dt>Email</dt>
          <dd>{displayEmail}</dd>
        </div>
        <div className="detail-item">
          <dt>Phone</dt>
          <dd>{displayPhone}</dd>
        </div>
        <div className="detail-item">
          <dt>Joined</dt>
          <dd>{formatDate(new Date().toISOString())}</dd>
        </div>
        <div className="detail-item">
          <dt>Department</dt>
          <dd>{displayDepartment}</dd>
        </div>
      </div>

      <div className="divider" style={{ margin: '18px 0' }} />

      <div className="between" style={{ marginBottom: 12 }}>
        <h4 style={{ fontSize: '0.85rem' }}>Workspace targets</h4>
        <span className="text-xs faint">Live database metrics</span>
      </div>
      <div className="stack-12">
        {targets.map((item) => {
          const percent = item.target > 0 ? clamp((item.achieved / item.target) * 100, 0, 160) : 0
          return (
            <div key={item.label}>
              <div className="between" style={{ marginBottom: 4 }}>
                <span className="text-sm">{item.label}</span>
                <span className="text-xs muted mono">
                  {item.format(item.achieved)} / {item.format(item.target)}
                </span>
              </div>
              <ProgressBar value={percent} tone={utilisationTone(percent)} size="sm" />
            </div>
          )
        })}
      </div>

      <div className="callout callout--info mt-16">
        <ShieldCheck size={16} />
        <span>
          This is a frontend demonstration profile. The session is not authenticated against a real
          identity provider. Demo changes are saved in this browser
          {storageAvailable ? '' : ' (storage is currently unavailable, so changes last for this session)'}
          {lastSavedAt ? ` · last saved ${lastSavedAt.toLocaleTimeString('en-IN')}` : ''}.
        </span>
      </div>
    </Modal>
  )
}
