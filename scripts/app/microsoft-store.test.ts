import { afterEach, describe, expect, it, vi } from 'vitest'
import { version } from '../../package.json'
import { updateStore } from './microsoft-store'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))

const credentials = { tenant: 'tenant', client: 'client', secret: 'test key' }
const archive = new Uint8Array([1, 2, 3])
const app = {
  packageIdentityName: 'OlivierDeschnes.PuuidEditor',
  lastPublishedApplicationSubmission: { id: '10' },
}
const previous = {
  fileName: 'Editor_2.9.0_x64.msix',
  fileStatus: 'Uploaded',
  version: '2.9.0.0',
  architecture: 'X64',
}
const other = { ...previous, fileName: 'arm.msix', architecture: 'ARM64' }
const published = { applicationPackages: [previous, other] }
const draft = {
  ...published,
  id: '11',
  status: 'PendingCommit',
  targetPublishMode: 'Manual',
  listings: { 'en-us': { baseListing: { title: 'Puuid/Editor' } } },
  pricing: { priceId: 'Free' },
  fileUploadUrl: 'https://store.blob.core.windows.net/upload?sig=private',
}

function partnerCenter(...responses: Array<object>) {
  const replies = [{ access_token: 'test token' }, ...responses]
  const send = vi.fn(async (_url: string, _options: RequestInit) => {
    const reply = replies.shift()
    if (!reply) throw new Error('Unexpected request')
    return reply instanceof Response ? reply : Response.json(reply)
  })
  vi.stubGlobal('fetch', send)
  return send.mock.calls
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Editor Microsoft Store updates', () => {
  it('checks the published version before downloading or creating anything', async () => {
    const calls = partnerCenter(app, published)
    expect(await updateStore(credentials)).toBe(true)
    expect(calls.map(([, options]) => options.method)).toEqual([
      'POST',
      'GET',
      'GET',
    ])
    expect(calls[1][0]).toBe(
      'https://manage.devcenter.microsoft.com/v1.0/my/applications/9PLV2Q1R9PHV',
    )
  })

  it.each([`${version}.0`, `${version}.1`, '9999.0.0.0'])(
    'skips a duplicate or older release when the Store has %s',
    async (installed) => {
      const calls = partnerCenter(app, {
        applicationPackages: [{ ...previous, version: installed }],
      })
      expect(await updateStore(credentials, archive)).toBe(false)
      expect(calls).toHaveLength(3)
    },
  )

  it('leaves a submission in certification alone', async () => {
    const calls = partnerCenter(
      { ...app, pendingApplicationSubmission: { id: '12' } },
      { status: 'Certification' },
    )
    expect(await updateStore(credentials, archive)).toBe(false)
    expect(calls.at(-1)?.[0]).toMatch(/\/12\/status$/)
    expect(calls).toHaveLength(3)
  })

  it('refuses to submit to an unexpected Store product', async () => {
    const calls = partnerCenter({ ...app, packageIdentityName: 'OtherApp' })
    await expect(updateStore(credentials, archive)).rejects.toThrow(
      'Unexpected Microsoft Store product',
    )
    expect(calls).toHaveLength(2)
  })

  it('does not create a draft when the x64 package is ambiguous', async () => {
    const calls = partnerCenter(app, {
      applicationPackages: [previous, { ...previous, fileName: 'second.msix' }],
    })
    await expect(updateStore(credentials, archive)).rejects.toThrow(
      'Expected one published x64 package',
    )
    expect(calls).toHaveLength(3)
  })

  it.each(['PendingCommit', 'CommitFailed', 'CertificationFailed'])(
    'reports %s without replacing or deleting a draft',
    async (status) => {
      const calls = partnerCenter(
        { ...app, pendingApplicationSubmission: { id: '12' } },
        { status },
      )
      await expect(updateStore(credentials, archive)).rejects.toThrow(status)
      expect(calls).toHaveLength(3)
    },
  )

  it('replaces only x64, uploads the ZIP without a bearer token and waits for acceptance', async () => {
    const calls = partnerCenter(
      app,
      published,
      draft,
      {},
      new Response(null, { status: 201 }),
      { status: 'CommitStarted' },
      { status: 'PreProcessing' },
    )
    await updateStore(credentials, archive)
    expect(
      calls
        .slice(3)
        .map(([url, options]) => [
          options.method,
          new URL(url).pathname.split('/submissions').at(-1),
        ]),
    ).toEqual([
      ['POST', ''],
      ['PUT', '/11'],
      ['PUT', '/upload'],
      ['POST', '/11/commit'],
      ['GET', '/11/status'],
    ])
    const edit = calls[4][1]
    expect(new Headers(edit.headers).get('Authorization')).toBe(
      'Bearer test token',
    )
    expect(JSON.parse(String(edit.body))).toMatchObject({
      listings: draft.listings,
      pricing: draft.pricing,
      targetPublishMode: 'Immediate',
      applicationPackages: [
        { ...previous, fileStatus: 'PendingDelete' },
        other,
        { fileName: `Editor_${version}_x64.msix`, fileStatus: 'PendingUpload' },
      ],
    })
    const [destination, upload] = calls[5]
    expect(destination).toBe(draft.fileUploadUrl)
    expect(new Headers(upload.headers).has('Authorization')).toBe(false)
    expect(upload.body).toBe(archive)
  })

  it('does not commit a failed upload or expose the signed URL', async () => {
    const calls = partnerCenter(
      app,
      published,
      draft,
      {},
      new Response('private', { status: 403 }),
    )
    await expect(updateStore(credentials, archive)).rejects.toThrow(
      /^MSIX upload failed \(HTTP 403\)$/,
    )
    expect(calls).toHaveLength(6)
  })

  it('reports a rejected commit even after Microsoft accepts the upload', async () => {
    partnerCenter(
      app,
      published,
      draft,
      {},
      {},
      { status: 'CommitStarted' },
      {
        status: 'CommitFailed',
        statusDetails: { errors: [{ code: 'InvalidPackage' }] },
      },
    )
    await expect(updateStore(credentials, archive)).rejects.toThrow(
      'InvalidPackage',
    )
  })
})
