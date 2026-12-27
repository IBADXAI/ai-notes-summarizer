import { useState, type FormEvent } from 'react'
import { Download, LogOut, ShieldOff, Trash2 } from 'lucide-react'
import Modal from './Modal'
import { request, errorMessage } from './api'

const actions = {
  export: {
    title: 'Export my data',
    detail:
      'Download an unencrypted ZIP containing your account details, study records, retained text, queued sources and saved audio. Store it privately. It cannot restore an account.',
    icon: Download,
    done: 'Your personal ZIP was sent to the browser.',
  },
  sessions: {
    title: 'Sign out other sessions',
    detail:
      'Keep this browser signed in and revoke all other sessions for this account. Other devices may still display previously opened material.',
    icon: LogOut,
    done: 'Other sessions signed out.',
  },
  revoke: {
    title: 'Withdraw my contributions',
    detail:
      'Withdraw all currently approved packs on this installation and block these exact files here. This cannot erase files people already copied. New sharing still requires approval.',
    icon: ShieldOff,
    done: 'All current contributions withdrawn here.',
  },
  delete: {
    title: 'Delete my account',
    detail:
      'Permanently erase your local account, notebooks, summaries, assessments, recordings, jobs and sessions. Contributions are withdrawn here. Backups, downloads and copies elsewhere remain. This cannot be undone.',
    icon: Trash2,
    done: '',
  },
}
type Action = keyof typeof actions
export default function Privacy({
  userId,
  onLogout,
  academic = false,
}: {
  userId: number
  onLogout: () => void
  academic?: boolean
}) {
  const [active, choose] = useState<Action>()
  const [busy, setBusy] = useState(false)
  const [message, notify] = useState('')
  const [error, fail] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!active || busy) return
    const password = new FormData(e.currentTarget).get('password')
    setBusy(true)
    fail('')
    try {
      const response = await request('/privacy', {
        method: 'POST',
        body: JSON.stringify({ action: active, password, confirm: true }),
      })
      if (active === 'export') {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(await response.blob())
        link.download = 'nukta-personal.zip'
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      }
      if (active === 'delete') {
        try {
          for (const key of ['speed', 'excerpt'])
            localStorage.removeItem('study-' + userId + '-' + key)
        } finally {
          onLogout()
        }
        return
      }
      notify(actions[active].done)
      choose(undefined)
    } catch (err) {
      fail(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section aria-labelledby="account-controls" className="mt-8">
      <h2 className="workspace-heading" id="account-controls">
        Account and privacy
      </h2>
      <p className="my-3">
        {academic
          ? 'Remove sources in My Documents, conversations in Ask Nukta and quiz history in Study Tools.'
          : 'Remove sources in My Notebooks, conversations in Ask Nukta and recordings in Audio Studio. Reset assessments in Exam Intelligence.'}
      </p>
      <div className="panel">
        {(Object.keys(actions) as Action[])
          .filter((id) => !academic || id !== 'revoke')
          .map((id) => {
            const { icon: Icon, title, detail } = actions[id]
            return (
              <div className="preference-row" key={id}>
                <Icon aria-hidden="true" />
                <div>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      choose(id)
                      fail('')
                      notify('')
                    }}
                  >
                    {title}
                  </button>
                  <p>{detail}</p>
                </div>
              </div>
            )
          })}
      </div>
      <p role="status">{message}</p>
      {active && (
        <Modal
          size="small"
          locked={busy}
          title={actions[active].title}
          close={() => choose(undefined)}
        >
          <form className="grid gap-4" onSubmit={submit}>
            <p>{actions[active].detail}</p>
            <label>
              Current password
              <input
                className="mt-2 block w-full rounded-md border border-check bg-surface p-3 text-base"
                type="password"
                name="password"
                autoComplete="current-password"
                required
                maxLength={72}
                data-start-focus
              />
            </label>
            <label className="flex items-start gap-2">
              <input className="mt-1" type="checkbox" required />I understand what this will do.
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={busy}
                className="text-link"
                onClick={() => choose(undefined)}
              >
                Cancel
              </button>
              <button
                className={'primary-button' + (active === 'delete' ? ' danger' : '')}
                disabled={busy}
              >
                {busy ? 'Working…' : active === 'delete' ? 'Delete permanently' : 'Confirm'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  )
}
