'use client'

import { useCallback, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { api } from '@/lib/api-client'
import { qk } from '@/lib/query-keys'
import type { UserPreferences } from '@go-watchtower/shared'

export function usePreferences() {
  const { status } = useSession()
  const queryClient = useQueryClient()

  const { data: preferences, isLoading, isFetched } = useQuery<UserPreferences>({
    queryKey: qk.preferences.user,
    queryFn: api.getMyPreferences,
    enabled: status === 'authenticated',
    staleTime: Infinity,
    retry: 1,
  })

  const { mutate } = useMutation({
    mutationFn: (data: Partial<UserPreferences>) => api.updateMyPreferences(data),
    onMutate: async (data) => {
      const previous = queryClient.getQueryData<UserPreferences>(qk.preferences.user)
      // First load still in flight: cancelling it here would leave only `data` in
      // the cache, hiding every other saved preference (staleTime is Infinity).
      if (!previous) return { previous }
      await queryClient.cancelQueries({ queryKey: qk.preferences.user })
      queryClient.setQueryData<UserPreferences>(qk.preferences.user, (old) => ({
        ...old,
        ...data,
      }))
      return { previous }
    },
    onSuccess: async (updated, _data, context) => {
      if (context.previous) return
      await queryClient.cancelQueries({ queryKey: qk.preferences.user })
      queryClient.setQueryData<UserPreferences>(qk.preferences.user, updated)
    },
    onError: (_err, _data, context) => {
      if (context?.previous) {
        queryClient.setQueryData(qk.preferences.user, context.previous)
      }
    },
  })

  const updatePreferences = useCallback(
    (data: Partial<UserPreferences>) => {
      if (status === 'authenticated') {
        mutate(data)
      }
    },
    [status, mutate]
  )

  const safePreferences = useMemo(() => preferences ?? {}, [preferences])

  return {
    preferences: safePreferences,
    isLoading,
    /** True once the saved preferences have been loaded (or the load has failed). */
    isReady: isFetched,
    updatePreferences,
  }
}
