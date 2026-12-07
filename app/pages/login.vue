<script setup lang="ts">
useHead({
  title: 'Вход — СБР',
})

const { show } = useNotice()
const email = ref('')
const password = ref('')

function submit() {
  if (!email.value.trim() || !password.value) {
    show('Заполните email и пароль.')
    return
  }

  show('Авторизация будет подключена на следующем этапе. Демо-аккаунты уже есть в базе.')
}
</script>

<template>
  <AuthPanel
    eyebrow="Вход"
    title="С возвращением"
    lead="Войдите, чтобы бронировать ресурсы, приглашать коллег и управлять своими мероприятиями."
  >
    <form @submit.prevent="submit">
      <label class="form-field">
        <span class="form-label">Email</span>
        <input v-model="email" class="form-input" type="email" name="email" autocomplete="email" placeholder="you@example.com" required />
      </label>

      <label class="form-field">
        <span class="form-label">Пароль</span>
        <input
          v-model="password"
          class="form-input"
          type="password"
          name="password"
          autocomplete="current-password"
          placeholder="Введите пароль"
          required
        />
      </label>

      <div class="form-actions">
        <UiButton type="submit">Войти</UiButton>
        <NuxtLink to="/register" class="form-link">Нет аккаунта? Зарегистрироваться</NuxtLink>
      </div>

      <p class="form-note">
        <strong>Демо-доступ после подключения авторизации:</strong><br />
        администратор — admin@sbr.local / admin12345<br />
        пользователь — ivanov@sbr.local / user12345
      </p>
    </form>
  </AuthPanel>
</template>
