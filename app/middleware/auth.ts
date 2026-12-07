export default defineNuxtRouteMiddleware(async () => {
  const { user, loaded, fetchMe } = useAuth()

  if (!loaded.value) {
    await fetchMe()
  }

  if (!user.value) {
    return navigateTo('/login')
  }
})
