import type { RouteDescription } from '@/domain/routeStatus';

import { AppText } from './AppText';
import { Card } from './Card';
import { KeyValueRow } from './KeyValueRow';

const VALUE_COLOR = { neutral: 'secondary', success: 'success', warning: 'warning', danger: 'danger' } as const;

type Props = { preferredLabel: string; route: RouteDescription };

export function RouteSummary({ preferredLabel, route }: Props) {
  return (
    <Card>
      <KeyValueRow label="Selected input" value={preferredLabel} />
      <KeyValueRow label="Actual input" value={route.actualLabel} valueColor={VALUE_COLOR[route.tone]} />
      <AppText variant="caption" color="tertiary">
        {route.detail}
      </AppText>
    </Card>
  );
}
