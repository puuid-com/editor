// Sends the macOS app to the Mac App Store, once `git push` released its
// version: `bun scripts/app/appstore.ts <command>`.
//
//   build    package the app that release built, and upload it to Apple
//   state    show what App Store Connect has
//   prepare  fill in the version: build, texts, screenshots and review notes
//   submit   send it to App Review
//
// `build` signs with the account Xcode is signed in to. The rest uses the App
// Store Connect key in ~/.appstoreconnect, which stays out of git: key.json has
// its keyId and issuer, and private_keys/AuthKey_<keyId>.p8 is Apple's file.
import { createHash, sign } from 'node:crypto'
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { $ } from 'bun'
import { findRelease, root, tag, version } from './release'

const app = '6852560011'
const bundleId = 'com.puuid.editor'
const team = '39LSL4PDW7'
const store = join(root, 'src-tauri/appstore')

async function build() {
  const release = await findRelease(tag)
  if (!release || release.isDraft)
    throw new Error(`${tag} isn't released yet. Push it first.`)
  const target = process.env.CARGO_TARGET_DIR ?? join(root, 'src-tauri/target')
  await upload(
    join(target, 'universal-apple-darwin/release/bundle/macos/Editor.app'),
    join(target, 'appstore'),
  )
}

/** Puts the app in the sandbox, then in an archive like Xcode's to upload it. */
async function upload(built: string, folder: string) {
  const plist = join(built, 'Contents/Info.plist')
  const found = (
    await $`plutil -extract CFBundleShortVersionString raw ${plist}`.text()
  ).trim()
  if (found !== version)
    throw new Error(`${built} is ${found}, not ${version}. Build it again.`)

  const archive = join(folder, `Editor ${version}.xcarchive`)
  const applications = join(archive, 'Products/Applications')
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(applications, { recursive: true })
  await $`cp -R ${built} ${applications}`
  await $`codesign --force --sign ${'Apple Distribution'} --entitlements ${join(store, 'Entitlements.plist')} ${join(applications, 'Editor.app')}`
  const contents = {
    ApplicationProperties: {
      ApplicationPath: 'Applications/Editor.app',
      Architectures: ['arm64', 'x86_64'],
      CFBundleIdentifier: bundleId,
      CFBundleShortVersionString: version,
      CFBundleVersion: version,
      SigningIdentity: 'Apple Distribution',
      Team: team,
    },
    ArchiveVersion: 2,
    Name: 'Editor',
    SchemeName: 'Editor',
  }
  const info = join(archive, 'Info.plist')
  writeFileSync(info, JSON.stringify(contents))
  await $`plutil -convert xml1 ${info}`
  // Xcode doesn't list an archive without a date, which JSON can't hold.
  await $`plutil -insert CreationDate -date ${new Date().toISOString().replace(/\.\d+/, '')} ${info}`
  await $`xcodebuild -exportArchive -archivePath ${archive} -exportOptionsPlist ${join(store, 'export.plist')} -exportPath ${join(folder, 'export')} -allowProvisioningUpdates`
  console.log(`Uploaded ${version}. Apple takes a few minutes to process it.`)
}

interface Resource {
  type: string
  id: string
  attributes: Record<string, unknown>
}
interface Upload {
  uploadOperations: Array<{
    method: string
    url: string
    offset: number
    length: number
    requestHeaders: Array<{ name: string; value: string }>
  }>
}

const keys = join(homedir(), '.appstoreconnect')
const base64 = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')

function authorization() {
  const { keyId, issuer } = JSON.parse(
    readFileSync(join(keys, 'key.json'), 'utf8'),
  ) as { keyId: string; issuer: string }
  const key = readFileSync(
    join(keys, `private_keys/AuthKey_${keyId}.p8`),
    'utf8',
  )
  const now = Math.floor(Date.now() / 1000)
  const head = base64({ alg: 'ES256', kid: keyId, typ: 'JWT' })
  const claims = base64({
    iss: issuer,
    iat: now,
    exp: now + 600,
    aud: 'appstoreconnect-v1',
  })
  const signature = sign('sha256', Buffer.from(`${head}.${claims}`), {
    key,
    dsaEncoding: 'ieee-p1363',
  })
  return `Bearer ${head}.${claims}.${signature.toString('base64url')}`
}

async function api<T>(method: string, path: string, data?: object) {
  const response = await fetch(
    `https://api.appstoreconnect.apple.com/${path}`,
    {
      method,
      headers: {
        authorization: authorization(),
        'content-type': 'application/json',
      },
      body: data && JSON.stringify({ data }),
    },
  )
  const text = await response.text()
  if (!response.ok)
    throw new Error(`${method} ${path}: ${response.status} ${text}`)
  return (text ? (JSON.parse(text) as { data: T }).data : null) as T
}
const list = (path: string) => api<Array<Resource>>('GET', path)
const change = ({ type, id }: Resource, attributes: object) =>
  api('PATCH', `v1/${type}/${id}`, { type, id, attributes })
const link = ({ type, id }: Pick<Resource, 'type' | 'id'>) => ({
  data: { type, id },
})
const theApp = { type: 'apps', id: app }

/** The states in which Apple lets a version change. */
const editable = new Set([
  'PREPARE_FOR_SUBMISSION',
  'DEVELOPER_REJECTED',
  'REJECTED',
  'METADATA_REJECTED',
  'INVALID_BINARY',
])
const stateOf = (found?: Resource) => String(found?.attributes.appVersionState)
const versions = () => list(`v1/apps/${app}/appStoreVersions?limit=20`)
const findBuild = async () =>
  (
    await list(
      `v1/builds?filter[app]=${app}&filter[version]=${version}&filter[preReleaseVersion.version]=${version}`,
    )
  ).at(0)

async function state() {
  for (const found of await versions())
    console.log(String(found.attributes.versionString), stateOf(found))
  const uploaded = await findBuild()
  const processing = uploaded?.attributes.processingState ?? 'not uploaded'
  console.log(`Build ${version}: ${String(processing)}`)
}

async function prepare() {
  const uploaded = await findBuild()
  if (uploaded?.attributes.processingState !== 'VALID')
    throw new Error(`Apple isn't done with the build of ${version} yet.`)
  const readme = readFileSync(join(store, 'README.md'), 'utf8')
  const earlier = await versions()
  const attributes = {
    versionString: version,
    copyright: /\*\*Copyright:\*\* (.*)/.exec(readme)?.[1],
    releaseType: 'AFTER_APPROVAL',
  }
  let draft = earlier.find((found) => editable.has(stateOf(found)))
  if (draft) await change(draft, attributes)
  else
    draft = await api<Resource>('POST', 'v1/appStoreVersions', {
      type: 'appStoreVersions',
      attributes: { ...attributes, platform: 'MAC_OS' },
      relationships: { app: link(theApp) },
    })
  const path = `v1/appStoreVersions/${draft.id}`
  await api('PATCH', `${path}/relationships/build`, link(uploaded).data)

  const infos = await list(`v1/apps/${app}/appInfos`)
  const info = infos.find((found) =>
    editable.has(String(found.attributes.state)),
  )
  const names = info
    ? await list(`v1/appInfos/${info.id}/appInfoLocalizations`)
    : []
  for (const locale of ['en-CA', 'fr-CA']) {
    const folder = join(store, locale)
    const { name, subtitle, privacyPolicyUrl, ...listing } = JSON.parse(
      readFileSync(join(folder, 'listing.json'), 'utf8'),
    ) as Record<string, string>
    if (info)
      await fill(names, locale, { name, subtitle, privacyPolicyUrl }, { info })
    // A new name brings an empty page for its language, so look only now.
    const texts = await list(`${path}/appStoreVersionLocalizations`)
    const text = await fill(texts, locale, listing, { draft })
    await screenshots(text, folder)
  }

  const notes = readme
    .split('## App Review notes\n')[1]
    ?.split('\n## ')[0]
    ?.replaceAll(/^> ?/gm, '')
    .trim()
  const review = await api<Resource>('GET', `${path}/appStoreReviewDetail`)
  await change(review, { notes })
  console.log(`${version} is filled in. Check it, then submit it.`)
}

/** Saves the texts of a language, which App Store Connect may not have yet. */
async function fill(
  found: Array<Resource>,
  locale: string,
  attributes: object,
  parent: { info: Resource } | { draft: Resource },
) {
  const known = found.find((text) => text.attributes.locale === locale)
  if (known) {
    await change(known, attributes)
    return known
  }
  const [type, relationships] =
    'info' in parent
      ? ['appInfoLocalizations', { appInfo: link(parent.info) }]
      : [
          'appStoreVersionLocalizations',
          { appStoreVersion: link(parent.draft) },
        ]
  return api<Resource>('POST', `v1/${type}`, {
    type,
    attributes: { ...attributes, locale },
    relationships,
  })
}

/** Uploads a picture into a set, and says which one it became. */
async function uploadScreenshot(set: Resource, folder: string, name: string) {
  const bytes = readFileSync(join(folder, name))
  const shot = await api<Resource>('POST', 'v1/appScreenshots', {
    type: 'appScreenshots',
    attributes: { fileName: name, fileSize: bytes.length },
    relationships: { appScreenshotSet: link(set) },
  })
  const { uploadOperations } = shot.attributes as unknown as Upload
  await Promise.all(
    uploadOperations.map(async (part) => {
      const response = await fetch(part.url, {
        method: part.method,
        headers: part.requestHeaders.map((header): [string, string] => [
          header.name,
          header.value,
        ]),
        body: bytes.subarray(part.offset, part.offset + part.length),
      })
      if (!response.ok) throw new Error(`Uploading ${name}: ${response.status}`)
    }),
  )
  await change(shot, {
    uploaded: true,
    sourceFileChecksum: createHash('md5').update(bytes).digest('hex'),
  })
  return link(shot).data
}

/** Replaces the screenshots of a language with those in its folder. */
async function screenshots(text: Resource, folder: string) {
  const sets = `v1/appStoreVersionLocalizations/${text.id}/appScreenshotSets`
  await Promise.all(
    (await list(sets)).map((old) =>
      api('DELETE', `v1/appScreenshotSets/${old.id}`),
    ),
  )
  const set = await api<Resource>('POST', 'v1/appScreenshotSets', {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: 'APP_DESKTOP' },
    relationships: { appStoreVersionLocalization: link(text) },
  })
  const names = readdirSync(folder)
    .filter((name) => name.endsWith('.png'))
    .sort()
  const shots = await Promise.all(
    names.map((name) => uploadScreenshot(set, folder, name)),
  )
  const order = `v1/appScreenshotSets/${set.id}/relationships/appScreenshots`
  await api('PATCH', order, shots)
  for (let attempt = 0; attempt < 40; attempt++) {
    const found = await list(`v1/appScreenshotSets/${set.id}/appScreenshots`)
    const states = found.map(
      ({ attributes }) =>
        (attributes.assetDeliveryState as { state: string }).state,
    )
    if (states.includes('FAILED'))
      throw new Error(`Apple refused a screenshot in ${folder}`)
    if (
      states.length === names.length &&
      states.every((status) => status === 'COMPLETE')
    )
      return
    await Bun.sleep(3000)
  }
  throw new Error(`Apple is still processing the screenshots in ${folder}`)
}

async function submit() {
  const draft = (await versions()).find(
    (found) => found.attributes.versionString === version,
  )
  if (!draft || !editable.has(stateOf(draft)))
    throw new Error(`${version} can't be submitted: ${stateOf(draft)}`)
  const open = await list(
    `v1/reviewSubmissions?filter[app]=${app}&filter[platform]=MAC_OS&filter[state]=READY_FOR_REVIEW`,
  )
  const submission =
    open.at(0) ??
    (await api<Resource>('POST', 'v1/reviewSubmissions', {
      type: 'reviewSubmissions',
      attributes: { platform: 'MAC_OS' },
      relationships: { app: link(theApp) },
    }))
  const items = await list(`v1/reviewSubmissions/${submission.id}/items`)
  if (!items.length)
    await api('POST', 'v1/reviewSubmissionItems', {
      type: 'reviewSubmissionItems',
      relationships: {
        reviewSubmission: link(submission),
        appStoreVersion: link(draft),
      },
    })
  await change(submission, { submitted: true })
  await state()
}

const commands: Partial<Record<string, () => Promise<void>>> = {
  build,
  state,
  prepare,
  submit,
}
const command = commands[process.argv[2] ?? '']
if (!command) throw new Error('Use build, state, prepare or submit')
await command()
