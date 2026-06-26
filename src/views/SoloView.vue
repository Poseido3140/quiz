<script setup>
import { useRouter } from 'vue-router'
import { computed, ref } from 'vue'
import QuestionCard from '../components/QuestionCard.vue'

const router = useRouter()

const score = ref(0)
const index = ref(0)
const playing = ref(false)

const resultMessage = computed(() => {
  if (score.value === 10) return 'Parfait ! 🎯'
  if (score.value >= 8) return 'Excellent !'
  if (score.value >= 6) return 'Bien joué !'
  if (score.value >= 4) return 'Pas mal...'
  return "Continue à t'entraîner !"
})

function nextQuestion(response) {
  if (index.value < 9) {
    if (response === 1) score.value++
    index.value++
  } else {
    if (response === 1) score.value++
    playing.value = false
  }
}

function rejouer() {
  score.value = 0
  index.value = 0
  playing.value = true
}
</script>

<template>
  <div class="solo-page">

    <nav class="page-nav">
      <RouterLink to="/" class="back-link">← Accueil</RouterLink>
      <span class="nav-title">Mode Solo</span>
      <span v-if="playing" class="nav-counter">Q{{ index + 1 }}&thinsp;/&thinsp;10</span>
    </nav>

    <!-- Jeu en cours -->
    <Transition name="screen" mode="out-in">
      <div v-if="playing" key="playing" class="solo-playing">
        <div class="score-bar">
          <span class="score-label">Score</span>
          <span class="score-value">{{ score }}</span>
        </div>
        <QuestionCard
          :questionIndex="index"
          @responseTrue="nextQuestion(1)"
          @responseFalse="nextQuestion(0)"
        />
      </div>

      <!-- Écran d'accueil / résultat -->
      <div v-else key="lobby" class="solo-lobby">
        <Transition name="result" mode="out-in">
          <!-- Résultat -->
          <div v-if="score > 0 || index > 0" key="result" class="result-display">
            <div class="result-score-wrap">
              <span class="result-score">{{ score }}</span>
              <span class="result-total">/10</span>
            </div>
            <p class="result-msg">{{ resultMessage }}</p>
            <div class="result-bar">
              <div class="result-bar-fill" :style="{ width: `${score * 10}%` }"></div>
            </div>
          </div>

          <!-- Bienvenue -->
          <div v-else key="welcome" class="solo-welcome">
            <div class="welcome-icon">🎯</div>
            <h2>Prêt à jouer ?</h2>
            <p>10 questions · 15 secondes chacune</p>
          </div>
        </Transition>

        <button class="btn-primary" @click="rejouer">
          {{ score > 0 || index > 0 ? 'Rejouer' : 'Jouer' }}
        </button>
      </div>
    </Transition>

  </div>
</template>

<style scoped>
.solo-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: #080808;
  position: relative;
}

/* ── En jeu ── */
.solo-playing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 24px 24px 48px;
  flex: 1;
  max-width: 620px;
  width: 100%;
  margin: 0 auto;
}

.score-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  background: #111;
  border: 1px solid #1f1f1f;
  border-radius: 10px;
  padding: 12px 20px;
}

.score-label {
  font-size: 0.8rem;
  color: #555;
  letter-spacing: 2px;
  text-transform: uppercase;
}

.score-value {
  font-size: 1.3rem;
  font-weight: 800;
  color: #dc2626;
  font-variant-numeric: tabular-nums;
}

/* ── Lobby ── */
.solo-lobby {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 32px;
  padding: 48px 24px;
  flex: 1;
  max-width: 420px;
  width: 100%;
  margin: 0 auto;
}

/* ── Résultat ── */
.result-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
}

.result-score-wrap {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.result-score {
  font-size: 6rem;
  font-weight: 900;
  color: #dc2626;
  line-height: 1;
  text-shadow: 0 0 40px rgba(220, 38, 38, 0.5);
  animation: scoreIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.result-total {
  font-size: 2rem;
  color: #333;
  font-weight: 700;
}

.result-msg {
  color: #888;
  font-size: 1rem;
  letter-spacing: 0.5px;
  margin: 0;
}

.result-bar {
  width: 100%;
  height: 6px;
  background: #1a1a1a;
  border-radius: 3px;
  overflow: hidden;
}

.result-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #dc2626, #ef4444);
  border-radius: 3px;
  transition: width 1s cubic-bezier(0.34, 1.56, 0.64, 1);
  box-shadow: 0 0 10px rgba(220, 38, 38, 0.5);
}

/* ── Bienvenue ── */
.solo-welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.welcome-icon {
  font-size: 4rem;
  animation: iconBounce 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.solo-welcome h2 {
  font-size: 1.8rem;
  font-weight: 800;
  margin: 0;
  color: #f0f0f0;
}

.solo-welcome p {
  color: #555;
  font-size: 0.9rem;
  margin: 0;
  letter-spacing: 0.3px;
}

.nav-counter {
  font-size: 0.85rem;
  color: #444;
  letter-spacing: 1px;
}

/* ── Transitions ── */
.screen-enter-active, .screen-leave-active { transition: opacity 0.3s, transform 0.3s; }
.screen-enter-from { opacity: 0; transform: translateY(16px); }
.screen-leave-to   { opacity: 0; transform: translateY(-16px); }

.result-enter-active { transition: opacity 0.4s, transform 0.4s cubic-bezier(0.34,1.56,0.64,1); }
.result-leave-active { transition: opacity 0.2s; }
.result-enter-from   { opacity: 0; transform: scale(0.9); }
.result-leave-to     { opacity: 0; }

@keyframes scoreIn {
  from { opacity: 0; transform: scale(0.5); }
  to   { opacity: 1; transform: scale(1); }
}

@keyframes iconBounce {
  from { opacity: 0; transform: translateY(-20px) scale(0.7); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

/* ── btn-primary override (full width dans solo-lobby) ── */
.solo-lobby .btn-primary { max-width: 280px; }
</style>
