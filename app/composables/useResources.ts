import type { ResourceType } from '~~/shared/constants'
import type { ResourceDto } from '~~/shared/types'

export async function useResources(type: ResourceType) {
  const { data, status, error, refresh } = await useAsyncData(
    `resources-${type}`,
    () => $fetch<ResourceDto[]>('/api/resources', { query: { type } }),
  )

  return {
    resources: computed(() => data.value ?? []),
    status,
    error,
    refresh,
  }
}
