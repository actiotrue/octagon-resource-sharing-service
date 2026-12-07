<template>
  <div class="app-shell">
    <a class="skip-link" href="#main">Перейти к содержимому</a>
    <AppHero />

    <main id="main" class="app-shell__main">
      <slot />
    </main>

    <footer class="app-shell__footer">
      <div class="site-container app-shell__footer-inner">
        <p>СБР — сервис бронирования общих ресурсов</p>
        <p>Учебный проект · 2026</p>
      </div>
    </footer>

    <AppNotice />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  min-height: 100vh;
  flex-direction: column;
}

.app-shell__main {
  flex: 1;
}

.app-shell__footer {
  background: var(--color-primary-dark);
  color: rgba(255, 255, 255, 0.72);
  font-size: 0.85rem;
}

.app-shell__footer-inner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 24px;
  padding-block: 24px;
}
</style>
