// Microsoft Store submission API for MSIX. Run without installing any
// dependencies in the job that has the Partner Center credentials.
// https://learn.microsoft.com/windows/uwp/monetize/manage-app-submissions
import { appendFileSync, readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { version } from '../../package.json'

const store = 'https://manage.devcenter.microsoft.com'
const product = '9PLV2Q1R9PHV'
const application = `${store}/v1.0/my/applications/${product}`

interface Credentials {
  tenant: string
  client: string
  secret: string
}

interface App {
  packageIdentityName: string
  pendingApplicationSubmission?: { id: string }
  lastPublishedApplicationSubmission?: { id: string }
}

interface Status {
  status: string
  statusDetails?: { errors?: Array<{ code: string }> }
}

interface Submission extends Status {
  id: string
  fileUploadUrl: string
  applicationPackages: Array<{
    architecture?: string
    fileName: string
    fileStatus: string
    version: string
  }>
}

// Never log response bodies, authorization headers or the signed upload URL.
async function request(url: string, options: RequestInit, action: string) {
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(120_000),
    ...options,
  }).catch(() => {
    throw new Error(`${action} failed to reach Microsoft`)
  })
  if (!response.ok)
    throw new Error(`${action} failed (HTTP ${response.status})`)
  return response
}

async function connect({ tenant, client, secret }: Credentials) {
  const login = await request(
    `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/token`,
    {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        resource: store,
        client_id: client,
        client_secret: secret,
      }),
    },
    'Partner Center sign-in',
  )
  const { access_token: token } = await login.json<{ access_token: string }>()
  if (!token) throw new Error('No Partner Center access token')
  return async function api<T>(path: string, method = 'GET', data?: object) {
    const response = await request(
      application + path,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: data && JSON.stringify(data),
      },
      `${method} ${product}${path}`,
    )
    return response.json<T>()
  }
}

const accepted = new Set([
  'PreProcessing',
  'Certification',
  'PendingPublication',
  'Publishing',
  'Release',
  'Published',
])

function checkStatus(id: string, result: Status) {
  if (accepted.has(result.status) || result.status === 'CommitStarted') return
  const errors = result.statusDetails?.errors
    ?.map((error) => error.code)
    .join(', ')
  throw new Error(
    `Check submission ${id} in Partner Center (${result.status})${errors ? `: ${errors}` : ''}`,
  )
}

/** Only replace Editor's x64 MSIX. Keep any other architectures intact. */
function currentPackage(submission: Submission) {
  const matches = submission.applicationPackages.filter(
    (pkg) =>
      pkg.architecture?.toLowerCase() === 'x64' &&
      pkg.fileStatus === 'Uploaded',
  )
  const [pkg] = matches
  if (matches.length !== 1 || !/^\d+\.\d+\.\d+\.\d+$/.test(pkg.version))
    throw new Error('Expected one published x64 package with a Windows version')
  return pkg
}

function report(message: string) {
  console.log(message)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + '\n')
}

/**
 * Without an archive, just check whether to fetch the package. Check again
 * right before creating a submission, including on retries after a timeout.
 */
export async function updateStore(
  credentials: Credentials,
  archive?: Uint8Array<ArrayBuffer>,
) {
  const api = await connect(credentials)
  const app = await api<App>('')
  if (app.packageIdentityName !== 'OlivierDeschnes.PuuidEditor')
    throw new Error('Unexpected Microsoft Store product identity')
  const pending = app.pendingApplicationSubmission
  if (pending) {
    const result = await api<Status>(`/submissions/${pending.id}/status`)
    checkStatus(pending.id, result)
    report(
      `Existing submission ${pending.id} is in ${result.status}. The next check will retry the latest release.`,
    )
    return false
  }

  const published = app.lastPublishedApplicationSubmission
  if (!published)
    throw new Error(
      'Publish the first version in Partner Center before automating updates',
    )
  const previous = await api<Submission>(`/submissions/${published.id}`)
  const current = currentPackage(previous)
  if (
    current.version.localeCompare(`${version}.0`, 'en', { numeric: true }) >= 0
  ) {
    report(
      `The Store already has ${current.version}. Nothing to submit for ${version}.`,
    )
    return false
  }
  if (!archive) return true
  if (!archive.length) throw new Error('Empty Microsoft Store archive')

  // POST clones the published listing, screenshots, pricing and availability.
  // Never edit or delete an existing draft, including one created by hand.
  const draft = await api<Submission>('/submissions', 'POST')
  const path = `/submissions/${draft.id}`
  report(
    `Created Microsoft Store submission ${draft.id} for Editor ${version}.`,
  )
  const old = currentPackage(draft)
  if (draft.status !== 'PendingCommit' || old.version !== current.version)
    throw new Error(
      'The published package changed while preparing the submission',
    )
  const upload = URL.parse(draft.fileUploadUrl)
  if (
    upload?.protocol !== 'https:' ||
    !upload.hostname.endsWith('.blob.core.windows.net')
  )
    throw new Error('Unexpected Azure upload destination')

  old.fileStatus = 'PendingDelete'
  await api(path, 'PUT', {
    ...draft,
    targetPublishMode: 'Immediate',
    applicationPackages: [
      ...draft.applicationPackages,
      {
        fileName: `Editor_${version}_x64.msix`,
        fileStatus: 'PendingUpload',
        minimumDirectXVersion: 'None',
        minimumSystemRam: 'None',
      },
    ],
  })
  await request(
    upload.href,
    {
      method: 'PUT',
      headers: {
        'x-ms-blob-type': 'BlockBlob',
        'Content-Type': 'application/zip',
      },
      body: archive,
    },
    'MSIX upload',
  )
  let result = await api<Status>(`${path}/commit`, 'POST')
  for (
    let attempt = 0;
    result.status === 'CommitStarted' && attempt < 40;
    attempt++
  ) {
    await wait(15_000)
    result = await api<Status>(`${path}/status`)
  }
  checkStatus(draft.id, result)
  if (result.status === 'CommitStarted')
    throw new Error(
      `Microsoft is still processing submission ${draft.id}. Check Partner Center.`,
    )
  report(
    `Microsoft accepted Editor ${version} for processing. Submission ${draft.id} is in ${result.status}.`,
  )
  return false
}

async function main() {
  const [command, file] = process.argv.slice(2)
  const tenant = process.env.PARTNER_CENTER_TENANT_ID
  const client = process.env.PARTNER_CENTER_CLIENT_ID
  const secret = process.env.PARTNER_CENTER_CLIENT_SECRET
  if (!tenant || !client || !secret) {
    const message =
      'Microsoft Store submission is disabled. Set the three PARTNER_CENTER secrets described in src-tauri/store/README.md.'
    if (tenant || client || secret || command !== 'check')
      throw new Error(message)
    report(`::warning::${message}`)
    return
  }
  const credentials = { tenant, client, secret }
  if (command === 'check') {
    if (await updateStore(credentials)) {
      report(`The Microsoft Store needs Editor ${version}.`)
      if (process.env.GITHUB_OUTPUT)
        appendFileSync(process.env.GITHUB_OUTPUT, 'submit=true\n')
    }
  } else if (command === 'submit' && file) {
    await updateStore(credentials, readFileSync(file))
  } else throw new Error('Expected check or submit <artifact.zip>')
}

if (import.meta.main) await main()
