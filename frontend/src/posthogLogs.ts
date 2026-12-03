import posthog, { isPostHogEnabled } from './posthog'

type LogAttributes = Record<string, string | number | boolean>

export const posthogLog = {
  info(message: string, attributes: LogAttributes) {
    if (isPostHogEnabled) {
      posthog.logger.info(message, attributes)
    }
  },
  error(message: string, attributes: LogAttributes) {
    if (isPostHogEnabled) {
      posthog.logger.error(message, attributes)
    }
  },
}
