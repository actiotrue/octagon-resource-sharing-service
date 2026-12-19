<script setup lang="ts">
useHead({
  title: 'СБР — сервис бронирования ресурсов',
})
definePageMeta({
  layout: 'landing',
  middleware: 'guest',
})
</script>

<template>
  <header class="app-hero">
    <div class="app-hero__media" aria-hidden="true">
      <img src="/images/hero.jpg" alt="" width="1920" height="1320" fetchpriority="high" />
    </div>
    <div class="app-hero__shade" aria-hidden="true" />

    <div class="app-hero__content site-container">
      <div class="app-hero__brand">
        <AppLogo class="app-hero__logo" />
        <h1 class="app-hero__title">Сервис бронирования ресурсов</h1>
      </div>

      <p class="app-hero__lead">Бронируйте пространства, технику и специалистов в одном сервисе: выбирайте время, приглашайте коллег и избегайте пересечений.
      </p>

      <div class="app-hero__actions">
        <UiButton to="/login" variant="light" size="lg" pill>Вход</UiButton>
        <UiButton to="/register" variant="light" size="lg" pill>Регистрация</UiButton>
      </div>
    </div>

  </header>
</template>

<style scoped>
.app-hero {
  position: relative;
  display: flex;
  min-height: clamp(620px, 39.5vw, 760px);
  flex-direction: column;
  justify-content: center;
  isolation: isolate;
  overflow: hidden;
  background: #1c2b28;
}

.app-hero__media {
  position: absolute;
  inset: 0;
  z-index: -2;
}

.app-hero__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 42%;
}

.app-hero__shade {
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(ellipse at 50% 45%, rgba(10, 20, 18, 0.1), transparent 62%),
    linear-gradient(180deg, rgba(10, 20, 18, 0.3) 0%, rgba(10, 20, 18, 0.08) 42%, rgba(10, 20, 18, 0.56) 100%);
}

.app-hero__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 26px;
  padding-block: clamp(80px, 9vw, 130px) clamp(130px, 12vw, 170px);
  text-align: center;
}

.app-hero__brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: clamp(14px, 1.4vw, 24px);
  color: var(--color-white);
}

.app-hero__logo {
  width: clamp(52px, 4.6vw, 88px);
  height: clamp(50px, 4.5vw, 86px);
  flex: 0 0 auto;
}

.app-hero__monogram {
  font-size: clamp(2.8rem, 5.2vw, 5.2rem);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1;
}

.app-hero__title {
  max-width: 10.5em;
  font-size: clamp(1.95rem, 3.9vw, 4.05rem);
  font-weight: 400;
  line-height: 1.08;
  letter-spacing: -0.02em;
  text-align: left;
}

.app-hero__lead {
  max-width: 780px;
  color: rgba(255, 255, 255, 0.9);
  font-size: clamp(0.95rem, 1.08vw, 1.06rem);
  line-height: 1.55;
  text-shadow: 0 1px 16px rgba(0, 0, 0, 0.35);
}

.app-hero__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  margin-top: 6px;
}

.app-hero__actions :deep(.ui-button) {
  min-width: 154px;
}

.app-hero__nav {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
}

@media (max-width: 720px) {
  .app-hero {
    min-height: 600px;
  }

  .app-hero__content {
    gap: 20px;
    padding-block: 72px 118px;
  }

  .app-hero__brand {
    gap: 12px;
  }

  .app-hero__title {
    max-width: 100%;
    flex-basis: 100%;
    text-align: center;
  }

  .app-hero__lead {
    max-width: 92%;
    font-size: 0.92rem;
  }

  .app-hero__actions {
    width: 100%;
    gap: 10px;
  }

  .app-hero__actions :deep(.ui-button) {
    flex: 1 1 140px;
    min-height: 48px;
  }
}
</style>

