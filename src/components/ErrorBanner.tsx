import { ERROR_GUIDANCE, type MicrophoneError } from '@/domain/errors';

import { ActionButton } from './ActionButton';
import { Banner } from './Banner';

type Props = { error: MicrophoneError; onRetry?: () => void; onDismiss?: () => void };

export function ErrorBanner({ error, onRetry, onDismiss }: Props) {
  const guidance = ERROR_GUIDANCE[error.code];
  const showRetry = onRetry && guidance.retryable;
  return (
    <Banner tone="danger" title={guidance.title} message={`${guidance.action}\n${error.message}`}>
      {showRetry ? <ActionButton label="Try again" variant="tonal" onPress={onRetry} /> : null}
      {onDismiss ? <ActionButton label="Dismiss" variant="text" onPress={onDismiss} /> : null}
    </Banner>
  );
}
