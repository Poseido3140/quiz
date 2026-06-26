<script setup>
import { useRouter } from 'vue-router'
import { ref } from 'vue'

const router = useRouter()
const code = ref('')
const codeChars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

function genererCode() {
  const c = Array.from({ length: 5 }, () => codeChars[Math.floor(Math.random() * codeChars.length)]).join('')
  router.push({ path: `/lobby/${c}`, query: { host: 'true' } })
}

function searchCode() {
  const c = code.value.trim().toUpperCase()
  if (c) router.push(`/lobby/${c}`)
}
</script>

<template>
  <div class="home">
    <!-- Fond ambiant -->
    <div class="home-bg" aria-hidden="true"></div>

    <div class="home-content">

      <!-- Logo -->
      <header class="home-header">
        <div class="logo-dot">●</div>
        <h1 class="logo-title">SUPER<span class="logo-accent">QUIZ</span></h1>
        <p class="logo-sub">Testez vos connaissances, affrontez vos amis</p>
      </header>

      <!-- Cartes de mode -->
      <div class="modes">

        <!-- Solo -->
        <RouterLink to="/play" class="mode-card mode-solo">
          <div class="mode-icon">▶</div>
          <div class="mode-info">
            <h2>Solo</h2>
            <p>Jouez seul contre le chrono</p>
          </div>
          <span class="mode-arrow">→</span>
        </RouterLink>

        <!-- Multijoueur -->
        <div class="mode-card mode-multi">
          <div class="mode-icon">⚡</div>
          <div class="mode-info">
            <h2>Multijoueur</h2>
            <p>Affrontez vos amis en temps réel</p>
          </div>
        </div>

      </div>

      <!-- Actions multi -->
      <div class="multi-actions">
        <button class="btn-primary" @click="genererCode">Créer une partie</button>
        <div class="divider"><span>ou</span></div>
        <div class="join-row">
          <input
            v-model="code"
            placeholder="Code de la partie"
            class="input"
            maxlength="5"
            @keyup.enter="searchCode"
          />
          <button class="btn-secondary" @click="searchCode">Rejoindre</button>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
.home {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
  position: relative;
  overflow: hidden;
}

.home-bg {
  position: fixed;
  inset: 0;
  background:
    radial-gradient(ellipse 55% 45% at 15% 85%, rgba(120, 0, 0, 0.18) 0%, transparent 70%),
    radial-gradient(ellipse 35% 30% at 85% 15%, rgba(80, 0, 0, 0.12) 0%, transparent 70%);
  pointer-events: none;
}

.home-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 36px;
  width: 100%;
  max-width: 500px;
  position: relative;
}

/* ── Logo ── */
.home-header {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.logo-dot {
  font-size: 40px;
  color: #dc2626;
  animation: logoPulse 3s ease-in-out infinite;
  filter: drop-shadow(0 0 18px rgba(220, 38, 38, 0.7));
}

.logo-title {
  font-size: 3rem;
  font-weight: 900;
  letter-spacing: 5px;
  margin: 0;
  text-transform: uppercase;
  color: #f0f0f0;
}

.logo-accent { color: #dc2626; }

.logo-sub {
  color: #444;
  font-size: 0.9rem;
  letter-spacing: 0.5px;
  margin: 0;
}

/* ── Mode cards ── */
.modes {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.mode-card {
  display: flex;
  align-items: center;
  gap: 20px;
  background: #111;
  border: 1px solid #1f1f1f;
  border-radius: 14px;
  padding: 20px 24px;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s, transform 0.15s;
  position: relative;
  overflow: hidden;
  text-decoration: none;
  color: inherit;
}

.mode-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  border-radius: 3px 0 0 3px;
  background: #dc2626;
  opacity: 0;
  transition: opacity 0.2s;
}

.mode-solo:hover, .mode-solo:focus {
  border-color: #dc2626;
  box-shadow: 0 4px 24px rgba(220, 38, 38, 0.2);
  transform: translateX(4px);
}

.mode-solo:hover::before { opacity: 1; }

.mode-multi {
  cursor: default;
  opacity: 0.6;
}

.mode-icon {
  font-size: 1.6rem;
  min-width: 40px;
  text-align: center;
  color: #dc2626;
  filter: drop-shadow(0 0 6px rgba(220, 38, 38, 0.5));
}

.mode-info {
  flex: 1;
}

.mode-info h2 {
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0 0 4px;
  color: #f0f0f0;
}

.mode-info p {
  font-size: 0.85rem;
  color: #555;
  margin: 0;
}

.mode-arrow {
  color: #333;
  font-size: 1.2rem;
  transition: transform 0.2s, color 0.2s;
}

.mode-solo:hover .mode-arrow {
  transform: translateX(4px);
  color: #dc2626;
}

/* ── Multi actions ── */
.multi-actions {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
}

.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #2a2a2a;
  font-size: 0.8rem;
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #1a1a1a;
}

.divider span { color: #333; }

.join-row {
  display: flex;
  gap: 10px;
}

.join-row .input {
  flex: 1;
  text-transform: uppercase;
  letter-spacing: 3px;
  font-weight: 700;
}

/* ── Animations ── */
@keyframes logoPulse {
  0%, 100% { filter: drop-shadow(0 0 18px rgba(220, 38, 38, 0.7)); }
  50%       { filter: drop-shadow(0 0 6px rgba(220, 38, 38, 0.3)); }
}

.home-header  { animation: fadeUp 0.5s ease both; }
.modes        { animation: fadeUp 0.5s 0.1s ease both; }
.multi-actions{ animation: fadeUp 0.5s 0.2s ease both; }

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
</style>
