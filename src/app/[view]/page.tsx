import React from 'react';
import { notFound } from 'next/navigation';
import { VIEW_ROUTES, slugToTabId } from '@/lib/viewRoutes';
import { DashboardViewContent } from '@/components/DashboardViewContent';

export function generateStaticParams() {
  const params: Array<{ view: string }> = [];
  for (const route of VIEW_ROUTES) {
    params.push({ view: route.slug });
    if (route.aliases) {
      for (const alias of route.aliases) {
        params.push({ view: alias });
      }
    }
  }
  return params;
}

export default function DashboardSlugPage({
  params,
}: {
  params: { view: string };
}) {
  const tabId = slugToTabId(params.view);
  if (!tabId) {
    notFound();
  }
  return <DashboardViewContent routeTab={tabId} />;
}
