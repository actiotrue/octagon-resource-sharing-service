import type { AuthUserDto } from '~~/shared/types'

interface AuthResponse {
  user: AuthUserDto
}

interface LoginPayload {
  email: string
  password: string
}

interface RegisterPayload extends LoginPayload {
  name: string
}

export function useAuth() {
  const user = useState<AuthUserDto | null>('auth-user', () => null)
  const loaded = useState<boolean>('auth-loaded', () => false)
  const requestFetch = useRequestFetch()

  const isAuthenticated = computed(() => Boolean(user.value))
  const isAdmin = computed(() => user.value?.role === 'admin')

  async function fetchMe(force = false): Promise<AuthUserDto | null> {
    if (loaded.value && !force) {
      return user.value
    }

    try {
      const response = await requestFetch<{ user: AuthUserDto | null }>('/api/auth/me')
      user.value = response.user
    } catch (error) {
      console.error('Не удалось загрузить сессию', error)
      user.value = null
    } finally {
      loaded.value = true
    }

    return user.value
  }

  async function login(payload: LoginPayload): Promise<AuthUserDto> {
    const response = await requestFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: payload,
    })

    user.value = response.user
    loaded.value = true

    return response.user
  }

  async function register(payload: RegisterPayload): Promise<AuthUserDto> {
    const response = await requestFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: payload,
    })

    user.value = response.user
    loaded.value = true

    return response.user
  }

  async function logout(): Promise<void> {
    await requestFetch('/api/auth/logout', { method: 'POST' })
    user.value = null
    loaded.value = true
  }

  return {
    user,
    loaded,
    isAuthenticated,
    isAdmin,
    fetchMe,
    login,
    register,
    logout,
  }
}
