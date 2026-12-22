export default defineNuxtRouteMiddleware(async () => {
  const { user, loaded, fetchMe } = useAuth()

  if (!loaded.value) {
    await fetchMe()
  }

  if (!user.value) {
    return navigateTo('/login')
  }

  if (user.value.role !== 'admin') {
    return navigateTo('/spaces')
  }
})
