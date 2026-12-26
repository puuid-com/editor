import { createFileRoute } from '@tanstack/react-router'

import { seo } from '#/lib/seo'
import { m } from '#/paraglide/messages'
import { site } from '#/site'

export const Route = createFileRoute('/_site/privacy')({
  head: () =>
    seo({
      title: m.privacy_title(),
      description: m.seo_privacy_description(),
      path: '/privacy',
    }),
  component: Privacy,
})

function Privacy() {
  const issues = `${site.repository}/issues`
  const sections = [
    { title: m.privacy_files_title(), body: m.privacy_files_body() },
    { title: m.privacy_labels_title(), body: m.privacy_labels_body() },
    { title: m.privacy_share_title(), body: m.privacy_share_body() },
    { title: m.privacy_site_title(), body: m.privacy_site_body() },
    { title: m.privacy_report_title(), body: m.privacy_report_body() },
    { title: m.privacy_delete_title(), body: m.privacy_delete_body() },
    {
      title: m.privacy_contact_title(),
      body: (
        <>
          {m.privacy_contact_body()}{' '}
          <a
            href={issues}
            className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {issues.replace(/^https:\/\//, '')}
          </a>
        </>
      ),
    },
  ]

  return (
    <article className="mx-auto max-w-5xl px-4 py-14 md:py-24">
      <h1 className="text-4xl font-semibold tracking-tighter text-balance md:text-6xl">
        {m.privacy_title()}
      </h1>
      <p className="mt-5 max-w-2xl text-base leading-7 text-pretty text-muted-foreground md:text-lg md:leading-8">
        {m.privacy_intro()}
      </p>
      <div className="mt-14 max-w-3xl border-t">
        {sections.map(({ title, body }) => (
          <section
            key={title}
            className="grid gap-2 border-b py-6 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-8"
          >
            <h2 className="text-sm leading-6 font-medium text-balance">
              {title}
            </h2>
            <p className="text-sm leading-6 text-pretty text-muted-foreground">
              {body}
            </p>
          </section>
        ))}
      </div>
    </article>
  )
}
