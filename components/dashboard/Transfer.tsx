'use client'
import { useEffect, useState, useRef } from 'react'
import {
  Cloud,
  Copy,
  Download,
  Upload,
  X,
  Check,
  KeyRound,
  RefreshCw,
} from 'lucide-react'
import { schema } from '@/lib/dashboard/model.mjs'
import { backupKey } from '@/lib/dashboard/attempts'
import { read, restore, type Snapshot } from '@/lib/dashboard/local'
const endpoint = '/api/account'
function download(data: Snapshot) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: 'application/json' }),
  )
  link.href = url
  link.download = 'datasteps-' + new Date().toISOString().slice(0, 10) + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function Transfer({
  mode,
  close,
  update,
}: {
  mode: 'backup' | 'account'
  close: () => void
  update: (s: Snapshot) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [available, setAvailable] = useState<boolean>(),
    [busy, work] = useState(false),
    [message, note] = useState(''),
    [file, preview] = useState<Snapshot>(),
    [prior, remember] = useState(false),
    [account, id] = useState(''),
    [key, secret] = useState(''),
    [reveal, show] = useState(false),
    [confirm, change] = useState(false)
  const accountMode = mode === 'account'
  useEffect(() => {
    dialog.current?.showModal()
    const ac = new AbortController()
    if (accountMode) {
      fetch(endpoint, {
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([ac.signal, AbortSignal.timeout(8000)]),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => setAvailable(body?.available === true))
        .catch(() => setAvailable(false))
    }
    try {
      remember(!!localStorage.getItem(backupKey))
    } catch {}
    const reset = () => {
      secret('')
      id('')
      close()
    }
    window.addEventListener('pagehide', reset)
    return () => {
      ac.abort()
      window.removeEventListener('pagehide', reset)
    }
  }, [accountMode, close])
  function combine(data: unknown) {
    try {
      const combined = restore(localStorage, data)
      update(combined)
      preview(undefined)
      remember(true)
      note('Progress merged. Your previous copy is available under Backup.')
    } catch {
      note(
        'Could not merge. Check storage space and file size. Your existing progress is still here.',
      )
    }
  }
  function save(previous = false) {
    try {
      download(
        previous
          ? schema.parse(JSON.parse(localStorage.getItem(backupKey) ?? 'null'))
          : read(localStorage),
      )
      note('Backup prepared. Keep this file somewhere safe.')
    } catch {
      note('Could not read your saved progress.')
    }
  }
  async function browse(f?: File) {
    note('')
    preview(undefined)
    if (!f) return
    work(true)
    try {
      if (f.size > 1024 * 1024) throw Error()
      const payload = schema.parse(JSON.parse(await f.text()))
      preview(payload)
    } catch {
      note(
        'Choose a valid DataSteps JSON backup up to 1 MB. Nothing was changed.',
      )
    } finally {
      work(false)
    }
  }
  async function act(action: 'create' | 'login' | 'sync' | 'rotate') {
    note('')
    work(true)
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        redirect: 'error',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(20000),
        headers: {
          'Content-Type': 'application/json',
          ...(action === 'create'
            ? {}
            : { Authorization: 'Bearer ' + key.trim() }),
        },
        body: JSON.stringify({
          action,
          ...(action === 'sync' ? { data: read(localStorage) } : {}),
        }),
      })
      if (!r.ok) {
        note(
          r.status === 401
            ? 'That key was not recognized. Close this window and try signing in again.'
            : r.status === 429
              ? 'Too many requests. Try again later.'
              : r.status === 422
                ? 'The combined history exceeds the sync limit. Keep a local backup.'
                : 'The service is unavailable. Your local progress is safe.',
        )
        return
      }
      const reply = await r.json()
      if (action === 'sync') {
        combine(reply.data)
        return
      }
      id(reply.account)
      change(false)
      if (reply.key) {
        secret(reply.key)
        show(true)
      } else {
        show(false)
        note('Signed in. Choose Sync now to combine progress.')
      }
    } catch {
      note('Could not reach your account. Check your connection and try again.')
    } finally {
      work(false)
    }
  }
  return (
    <dialog
      aria-labelledby="ds-title"
      ref={dialog}
      className="ds-popup"
      onCancel={(e) => {
        if (busy) e.preventDefault()
      }}
      onClose={close}
    >
      <div className="ds-section">
        <h2 id="ds-title">
          {accountMode ? (
            <>
              <Cloud />
              Account and sync
            </>
          ) : (
            <>
              <Download />
              Progress backup
            </>
          )}
        </h2>
        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          className="icon-button"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <p>
        Progress includes your lesson steps, reviews, daily goal and challenge
        results. Sync excludes your code, files and tutor conversations.
        Signing in links this browser to the account’s AI allowance until
        midnight UTC, even after you close this dialog.
      </p>
      {!accountMode ? (
        <>
          <button type="button" className="ds-primary" onClick={() => save()}>
            <Download size={16} /> Export progress
          </button>
          {prior && (
            <button
              type="button"
              className="ds-text"
              onClick={() => save(true)}
            >
              Download copy from before the last merge
            </button>
          )}
          <hr />
          <h3>
            <Upload size={16} />
            Import a backup
          </h3>
          <p>
            Choose a DataSteps JSON file. We’ll keep completed lessons from both
            copies and count each attempt once.
          </p>
          <input
            type="file"
            accept=".json,application/json"
            aria-label="Choose DataSteps backup"
            disabled={busy}
            onChange={(e) => {
              void browse(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {file && (
            <div className="ds-box">
              <b>
                {Object.values(file.items).filter((v) => v.complete).length}{' '}
                completed · {file.attempts.length} attempts
              </b>
              <button
                type="button"
                className="ds-primary"
                onClick={() => combine(file)}
              >
                Merge progress
              </button>
            </div>
          )}
        </>
      ) : available === undefined ? (
        <p role="status">Checking sync availability…</p>
      ) : !available ? (
        <div className="ds-box">
          <h3>Use a backup on another device</h3>
          <p>
            Account sync is unavailable on this deployment. Export here, then
            choose Backup and import the file on your other device.
          </p>
          <button type="button" className="ds-text" onClick={() => save()}>
            Export progress <Download size={16} />
          </button>
        </div>
      ) : !account ? (
        <>
          <h3>New here?</h3>
          <p>
            Create a free account with a private sign-in key. No email needed.
            Store the key in your password manager. We cannot recover a lost
            key.
          </p>
          <button
            type="button"
            className="ds-primary"
            disabled={busy}
            onClick={() => act('create')}
          >
            <KeyRound size={16} /> Create account
          </button>
          <hr />
          <label>
            Already have a key?
            <input
              autoComplete="off"
              type="password"
              placeholder="Private account key"
              maxLength={70}
              value={key}
              onChange={(e) => secret(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="ds-text"
            disabled={busy || !key.trim()}
            onClick={() => act('login')}
          >
            Sign in
          </button>
        </>
      ) : (
        <>
          <h3>
            <Check size={16} />
            Account {account}
          </h3>
          {reveal && (
            <div className="ds-box">
              <b>Save your private key now.</b>
              <p>
                You’ll need it to sign in again. Closing this dialog signs you
                out.
              </p>
              <code>{key}</code>
              <button
                type="button"
                className="ds-text"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(key)
                    note('Key copied. Store it in your password manager.')
                  } catch {
                    note('Select the key and copy it manually.')
                  }
                }}
              >
                <Copy size={15} />
                Copy key
              </button>
            </div>
          )}
          <p>
            Sync sends this browser’s progress to your account and merges both
            copies on this device. Only sync on a personal device. Local
            progress stays after sign-out.
          </p>
          <button
            type="button"
            disabled={busy}
            className="ds-primary"
            onClick={() => act('sync')}
          >
            <RefreshCw size={16} />
            Sync now
          </button>
          <button
            type="button"
            disabled={busy}
            className="ds-text"
            onClick={close}
          >
            Sign out
          </button>
          {!reveal && (
            <button
              type="button"
              className="ds-text"
              disabled={busy}
              onClick={() => (confirm ? act('rotate') : change(true))}
            >
              {confirm
                ? 'Replace key and disable the old key on all devices'
                : 'Replace sign-in key'}
            </button>
          )}
        </>
      )}
      <div role="status">{busy ? 'Working…' : message}</div>
    </dialog>
  )
}
