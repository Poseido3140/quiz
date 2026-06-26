<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useGame } from '../composables/useGame.js'
import QRCode from '../components/QRCode.vue'

const route = useRoute()
const code = route.params.code
const isHost = route.query.host === 'true'

const EMOJIS = ['🎮','👾','🕹️','🦊','🐺','🦁','🐯','🐻','🦄','🐉','🍄','⚡','⚔️','🔥','💀','👑','🌙','⭐','💎','🏆']
const REACTIONS = ['👏','😱','😂','🔥','💀']

const {
  pseudo, avatar, joueurs, avatars, aRepondu, maReponse, isInGame,
  partieTerminee, afficherResultat, bonneReponseTexte, bonneReponseIndex,
  questionNumero, question, reponsesList, scores, scoresAvant, tempsRestant,
  nombreManches, streakJoueurs, monStreak, reactions, nbReponsesRecues,
  bonneReponseSecrete, jumpscareActif, cheatAutoRepondre, cheatAddPoints, sendJumpscare,
  joinChannel, joinAsHost, sendReponse, sendReaction, startGame, resetGame,
  setNombreManches,
} = useGame(code, isHost)

const TIMER_MAX = 15
const CIRCUMFERENCE = 2 * Math.PI * 38

const showQR = ref(false)
const lobbyUrl = computed(() => `${window.location.origin}/lobby/${code}`)

const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowLeft','ArrowRight','ArrowRight']
let konamiProgress = 0
const showCheatMenu = ref(false)
const cheatRevealActive = ref(false)

function onKeyDown(e) {
  if (e.key === KONAMI[konamiProgress]) {
    konamiProgress++
    if (konamiProgress === KONAMI.length) {
      showCheatMenu.value = !showCheatMenu.value
      konamiProgress = 0
    }
  } else {
    konamiProgress = e.key === KONAMI[0] ? 1 : 0
  }
}

onMounted(() => {
  isMobile.value = window.matchMedia('(pointer: coarse)').matches
  window.addEventListener('keydown', onKeyDown)
  if (isHost) joinAsHost()
})
onUnmounted(() => window.removeEventListener('keydown', onKeyDown))

function doReveal() { cheatRevealActive.value = !cheatRevealActive.value }
function doAutoRepondre() { cheatAutoRepondre(); showCheatMenu.value = false }

// ── Effet "bug" (remplace le jumpscare) ──
const isMobile    = ref(false)
const bugDuration = ref(5)
function decDuration() { bugDuration.value = Math.max(1,  bugDuration.value - 1) }
function incDuration() { bugDuration.value = Math.min(30, bugDuration.value + 1) }
const bugActif    = ref(false)
const bugCursorX  = ref(50)
const bugCursorY  = ref(50)
const bugClicks   = ref([])
const bugZoom     = ref(1)
const bugOffsetX  = ref(0)
const bugOffsetY  = ref(0)
let bugTimers = []

function startBugEffect() {
  bugActif.value = true

  const cursorT = setInterval(() => {
    bugCursorX.value = 5 + Math.random() * 90
    bugCursorY.value = 5 + Math.random() * 90
  }, 140)

  const zoomT = setInterval(() => {
    bugZoom.value    = 0.72 + Math.random() * 0.65
    bugOffsetX.value = (Math.random() - 0.5) * 80
    bugOffsetY.value = (Math.random() - 0.5) * 80
  }, 420)

  const clickT = setInterval(() => {
    const id = Math.random()
    bugClicks.value.push({ id, x: 4 + Math.random() * 92, y: 4 + Math.random() * 92 })
    setTimeout(() => { bugClicks.value = bugClicks.value.filter(c => c.id !== id) }, 500)
  }, 220)

  bugTimers = [cursorT, zoomT, clickT]

  setTimeout(() => {
    bugTimers.forEach(clearInterval)
    bugTimers = []
    bugZoom.value    = 1
    bugOffsetX.value = 0
    bugOffsetY.value = 0
    bugActif.value   = false
    bugClicks.value  = []
    jumpscareActif.value = false
  }, bugDuration.value * 1000)
}

watch(jumpscareActif, val => { if (val) startBugEffect() })

const timerOffset = computed(() => CIRCUMFERENCE * (1 - tempsRestant.value / TIMER_MAX))
const timerUrgent = computed(() => tempsRestant.value <= 5)

const classement = computed(() =>
  [...joueurs.value].sort((a, b) => (scores.value[b] || 0) - (scores.value[a] || 0))
)
const classementAvant = computed(() =>
  [...joueurs.value].sort((a, b) => (scoresAvant.value[b] || 0) - (scoresAvant.value[a] || 0))
)
function rankChange(j) {
  return classementAvant.value.indexOf(j) - classement.value.indexOf(j)
}
function scoreDelta(j) {
  return (scores.value[j] || 0) - (scoresAvant.value[j] || 0)
}
function answerClass(i) {
  return { 'cheat-hint': !afficherResultat.value && cheatRevealActive.value && i === bonneReponseSecrete.value }
}

const monRang = computed(() => classement.value.indexOf(pseudo.value) + 1)
const multiplierLabel = computed(() => monStreak.value >= 4 ? '×1.5' : monStreak.value === 3 ? '×1.3' : '×1.15')

// ── Chargement JSON personnalisé ──
const fileInput = ref(null)
const dragOver = ref(false)
const questionsCustom = ref(null)
const customFileName = ref('')
const loadError = ref('')

function validateJSON(data) {
  if (!Array.isArray(data) || data.length === 0)
    return 'Le fichier doit contenir un tableau non vide.'
  for (let i = 0; i < data.length; i++) {
    const q = data[i]
    if (typeof q.question !== 'string' || !q.question.trim())
      return `Question ${i + 1} : champ "question" manquant.`
    if (!Array.isArray(q.reponses) || q.reponses.length !== 4)
      return `Question ${i + 1} : "reponses" doit contenir exactement 4 éléments.`
    if (typeof q.bonne !== 'number' || q.bonne < 0 || q.bonne > 3)
      return `Question ${i + 1} : "bonne" doit être 0, 1, 2 ou 3.`
  }
  return null
}

function processFile(file) {
  loadError.value = ''
  if (!file) return
  if (!file.name.endsWith('.json')) {
    loadError.value = 'Fichier invalide — utilisez un fichier .json'
    return
  }
  const reader = new FileReader()
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result)
      const err = validateJSON(data)
      if (err) { loadError.value = err; return }
      questionsCustom.value = data
      customFileName.value = file.name
    } catch {
      loadError.value = 'Impossible de lire le fichier JSON.'
    }
  }
  reader.readAsText(file)
}

function onDrop(e) {
  dragOver.value = false
  processFile(e.dataTransfer.files[0])
}

function onFileChange(e) {
  processFile(e.target.files[0])
  e.target.value = ''
}

function clearCustom() {
  questionsCustom.value = null
  customFileName.value = ''
  loadError.value = ''
}

// ── Appui long → menu triche (mobile) ──
let longPressTimer = null

function startLongPress() {
  clearTimeout(longPressTimer)
  longPressTimer = setTimeout(() => {
    showCheatMenu.value = !showCheatMenu.value
  }, 1000)
}

function cancelLongPress() {
  clearTimeout(longPressTimer)
}

const promptCopied = ref(false)
const AI_PROMPT = `Génère un fichier JSON de questions de quiz.

Format attendu (tableau JSON, répondre UNIQUEMENT avec le JSON brut, sans markdown ni texte autour) :

[
  {
    "question": "Texte de la question ?",
    "reponses": ["Réponse A", "Réponse B", "Réponse C", "Réponse D"],
    "bonne": 0
  }
]

Règles strictes :
- "reponses" doit contenir EXACTEMENT 4 chaînes de texte
- "bonne" est l'INDEX de la bonne réponse : 0, 1, 2 ou 3
- Chaque question doit avoir exactement un champ "question", un champ "reponses" et un champ "bonne"
- Ne pas ajouter de champs supplémentaires
- Répondre uniquement avec le JSON valide, rien d'autre

Génère [NOMBRE] questions sur le thème : [THÈME ICI]`

function copyPrompt() {
  navigator.clipboard.writeText(AI_PROMPT).then(() => {
    promptCopied.value = true
    setTimeout(() => { promptCopied.value = false }, 2000)
  })
}
</script>

<template>
  <div
    class="lobby"
    :style="bugActif
      ? { transform: `scale(${bugZoom}) translate(${bugOffsetX}px, ${bugOffsetY}px)` }
      : {}"
  >

    <!-- ── JOUEUR : inscription ── -->
    <Transition name="screen">
      <div v-if="!isHost && !isInGame" class="screen lobby-screen">
        <div class="logo-mark">●</div>
        <h1 class="title">QUIZZ<span class="title-accent">BATTLE</span></h1>
        <div class="code-badge">{{ code }}</div>
        <div class="avatar-picker">
          <p class="picker-label">Choisis ton avatar</p>
          <div class="picker-grid">
            <button v-for="e in EMOJIS" :key="e" class="avatar-option" :class="{ selected: avatar === e }" @click="avatar = e">{{ e }}</button>
          </div>
        </div>
        <div class="form">
          <input v-model="pseudo" placeholder="Votre pseudo" class="input" maxlength="20" @keyup.enter="joinChannel" />
          <button class="btn-primary" @click="joinChannel">Rejoindre</button>
        </div>
      </div>
    </Transition>

    <!-- ── FIN DE PARTIE ── -->
    <Transition name="screen">
      <div v-if="partieTerminee" class="screen end-screen">
        <h2 class="end-title">Partie terminée !</h2>
        <div class="podium-stage">
          <div v-if="classement[1]" class="podium-slot rank-2">
            <div class="podium-medal">🥈</div>
            <div class="podium-avatar">{{ avatars[classement[1]] || '🎮' }}</div>
            <div class="podium-name">{{ classement[1] }}</div>
            <div class="podium-pts">{{ scores[classement[1]] || 0 }} pts</div>
            <div class="podium-block">2</div>
          </div>
          <div v-if="classement[0]" class="podium-slot rank-1">
            <div class="podium-medal">🥇</div>
            <div class="podium-avatar">{{ avatars[classement[0]] || '🎮' }}</div>
            <div class="podium-name">{{ classement[0] }}</div>
            <div class="podium-pts">{{ scores[classement[0]] || 0 }} pts</div>
            <div class="podium-block">1</div>
          </div>
          <div v-if="classement[2]" class="podium-slot rank-3">
            <div class="podium-medal">🥉</div>
            <div class="podium-avatar">{{ avatars[classement[2]] || '🎮' }}</div>
            <div class="podium-name">{{ classement[2] }}</div>
            <div class="podium-pts">{{ scores[classement[2]] || 0 }} pts</div>
            <div class="podium-block">3</div>
          </div>
        </div>
        <div v-if="classement.length > 3" class="others-list">
          <div v-for="(j, i) in classement.slice(3)" :key="j" class="other-row">
            <span class="other-rank">{{ i + 4 }}</span>
            <span class="other-name">{{ j }}</span>
            <span class="other-score">{{ scores[j] || 0 }} pts</span>
          </div>
        </div>
        <div class="end-actions">
          <button v-if="isHost" class="btn-primary" @click="resetGame">Rejouer</button>
          <RouterLink to="/" class="end-home-link">← Accueil</RouterLink>
        </div>
      </div>
    </Transition>

    <!-- ══════════════════════════════════════════
         ÉCRAN HÔTE
    ══════════════════════════════════════════ -->
    <Transition name="screen">
      <div v-if="isHost && isInGame && !partieTerminee" class="host-view">

        <!-- Salle d'attente -->
        <div v-if="!question" class="host-waiting">
          <p class="waiting-label">Code de la partie</p>
          <div class="code-badge" @pointerdown="startLongPress" @pointerup="cancelLongPress" @pointerleave="cancelLongPress">{{ code }}</div>
          <div class="players-grid">
            <TransitionGroup name="player" tag="div" class="players-inner">
              <div v-for="j in joueurs" :key="j" class="player-chip">
                <span class="chip-emoji">{{ avatars[j] || '🎮' }}</span>
                <span class="player-dot"></span>{{ j }}
              </div>
            </TransitionGroup>
            <p v-if="joueurs.length === 0" class="no-players">En attente de joueurs…</p>
          </div>
          <!-- Zone de drop JSON -->
          <div
            class="drop-zone"
            :class="{ 'drop-over': dragOver, 'drop-loaded': questionsCustom }"
            @dragover.prevent="dragOver = true"
            @dragleave.prevent="dragOver = false"
            @drop.prevent="onDrop"
            @click="fileInput.click()"
          >
            <input ref="fileInput" type="file" accept=".json" style="display:none" @change="onFileChange" />
            <template v-if="!questionsCustom">
              <span class="drop-icon">📂</span>
              <p class="drop-main">Glissez votre fichier JSON</p>
              <p class="drop-sub">ou cliquez pour parcourir</p>
            </template>
            <template v-else>
              <span class="drop-icon drop-ok">✓</span>
              <p class="drop-main">{{ questionsCustom.length }} questions chargées</p>
              <p class="drop-sub">{{ customFileName }}</p>
            </template>
          </div>
          <p v-if="loadError" class="drop-error">{{ loadError }}</p>
          <div class="drop-actions">
            <button class="prompt-btn" @click.stop="copyPrompt">
              <span>{{ promptCopied ? '✓ Copié !' : '🤖 Copier le prompt IA' }}</span>
            </button>
            <button v-if="questionsCustom" class="drop-reset" @click.stop="clearCustom">
              Utiliser les questions par défaut
            </button>
          </div>

          <div class="manches-config">
            <p class="manches-label">Nombre de questions</p>
            <div class="manches-options">
              <button v-for="n in [5, 10, 15, 20]" :key="n" class="manche-btn" :class="{ active: nombreManches === n }" @click="setNombreManches(n)">{{ n }}</button>
            </div>
          </div>
          <div class="qr-section">
            <button class="qr-toggle-btn" @click="showQR = !showQR">{{ showQR ? '✕ Fermer' : '📱 QR Code' }}</button>
            <Transition name="qr-slide">
              <QRCode v-if="showQR" :value="lobbyUrl" />
            </Transition>
          </div>
          <button class="btn-primary" :disabled="joueurs.length === 0" @click="startGame(questionsCustom)">
            Démarrer la partie
          </button>
        </div>

        <!-- Jeu en cours (hôte) -->
        <div v-else class="host-playing">
          <div class="host-header">
            <span class="q-counter" @pointerdown="startLongPress" @pointerup="cancelLongPress" @pointerleave="cancelLongPress">Q{{ questionNumero }}&thinsp;/&thinsp;{{ nombreManches }}</span>
            <span class="host-count">{{ nbReponsesRecues }}&thinsp;/&thinsp;{{ joueurs.length }} ont répondu</span>
            <div class="timer-wrap" :class="{ urgent: timerUrgent }">
              <svg class="timer-svg" viewBox="0 0 100 100">
                <circle class="timer-track" cx="50" cy="50" r="38" />
                <circle class="timer-progress" cx="50" cy="50" r="38" :style="{ strokeDashoffset: timerOffset }" :class="{ urgent: timerUrgent }" />
              </svg>
              <span class="timer-text" :class="{ urgent: timerUrgent }">{{ tempsRestant }}</span>
            </div>
          </div>

          <Transition name="question" mode="out-in">
            <div class="host-question" :key="questionNumero">{{ question }}</div>
          </Transition>

          <Transition name="result-banner">
            <div v-if="afficherResultat" class="host-result-zone">
              <div class="host-result-banner">
                <p class="result-label">Bonne réponse :</p>
                <p class="result-answer">{{ bonneReponseTexte }}</p>
              </div>
              <div class="result-leaderboard">
                <div v-for="(j, i) in classement" :key="j" class="rl-row" :style="{ animationDelay: `${i * 60}ms` }">
                  <span class="rl-rank">#{{ i + 1 }}</span>
                  <span class="rl-change">
                    <span v-if="rankChange(j) > 0" class="rank-up">▲{{ rankChange(j) }}</span>
                    <span v-else-if="rankChange(j) < 0" class="rank-down">▼{{ Math.abs(rankChange(j)) }}</span>
                  </span>
                  <span class="rl-avatar">{{ avatars[j] || '🎮' }}</span>
                  <span class="rl-pseudo">{{ j }}</span>
                  <span v-if="streakJoueurs[j] >= 2" class="rl-streak">🔥{{ streakJoueurs[j] }}</span>
                  <span class="rl-score">{{ scores[j] || 0 }}</span>
                  <span v-if="scoreDelta(j) > 0" class="rl-delta">+{{ scoreDelta(j) }}</span>
                </div>
              </div>
            </div>
          </Transition>
        </div>

      </div>
    </Transition>

    <!-- ══════════════════════════════════════════
         ÉCRAN JOUEUR
    ══════════════════════════════════════════ -->
    <Transition name="screen">
      <div v-if="!isHost && isInGame && !partieTerminee" class="player-view">

        <!-- Salle d'attente joueur -->
        <div v-if="!question" class="player-waiting">
          <div class="player-self-card">
            <span class="self-avatar">{{ avatar }}</span>
            <span class="self-pseudo">{{ pseudo }}</span>
          </div>
          <div class="code-badge" @pointerdown="startLongPress" @pointerup="cancelLongPress" @pointerleave="cancelLongPress">{{ code }}</div>
          <TransitionGroup name="player" tag="div" class="players-inner">
            <div v-for="j in joueurs.filter(j => j !== pseudo)" :key="j" class="player-chip">
              <span class="chip-emoji">{{ avatars[j] || '🎮' }}</span>
              <span class="player-dot"></span>{{ j }}
            </div>
          </TransitionGroup>
          <p class="waiting-hint">En attente du lancement par l'hôte…</p>
        </div>

        <!-- Jeu en cours (joueur) -->
        <div v-else class="player-playing">

          <!-- En-tête -->
          <div class="player-header">
            <span class="q-counter" @pointerdown="startLongPress" @pointerup="cancelLongPress" @pointerleave="cancelLongPress">Q{{ questionNumero }}&thinsp;/&thinsp;{{ nombreManches }}</span>
            <Transition name="streak-pop">
              <div v-if="monStreak >= 2" class="streak-badge">🔥 {{ multiplierLabel }}</div>
            </Transition>
            <div class="timer-num" :class="{ urgent: timerUrgent }">{{ tempsRestant }}</div>
          </div>

          <!-- Question -->
          <Transition name="question" mode="out-in">
            <div class="player-question" :key="questionNumero">{{ question }}</div>
          </Transition>

          <!-- Résultat ou réponses Kahoot -->
          <Transition name="result-banner" mode="out-in">

            <!-- Écran de résultat -->
            <div v-if="afficherResultat" key="result" class="player-result">
              <div class="player-result-icon" :class="maReponse === bonneReponseIndex ? 'correct' : 'wrong'">
                {{ maReponse === bonneReponseIndex ? '✓' : maReponse !== null ? '✗' : '—' }}
              </div>
              <p class="player-result-label">Bonne réponse</p>
              <p class="player-result-answer">{{ bonneReponseTexte }}</p>
              <p v-if="scoreDelta(pseudo) > 0" class="player-result-delta">+{{ scoreDelta(pseudo) }} pts</p>
              <p class="player-result-rank">#{{ monRang }} au classement</p>
              <div class="player-mini-leaderboard">
                <div
                  v-for="(j, i) in classement"
                  :key="j"
                  class="pml-row"
                  :class="{ 'pml-me': j === pseudo }"
                  :style="{ animationDelay: `${i * 50}ms` }"
                >
                  <span class="pml-rank">#{{ i + 1 }}</span>
                  <span class="pml-change">
                    <span v-if="rankChange(j) > 0" class="rank-up">▲{{ rankChange(j) }}</span>
                    <span v-else-if="rankChange(j) < 0" class="rank-down">▼{{ Math.abs(rankChange(j)) }}</span>
                  </span>
                  <span class="pml-avatar">{{ avatars[j] || '🎮' }}</span>
                  <span class="pml-pseudo">{{ j }}</span>
                  <span v-if="streakJoueurs[j] >= 2" class="pml-streak">🔥{{ streakJoueurs[j] }}</span>
                  <span class="pml-score">{{ scores[j] || 0 }}</span>
                  <span v-if="scoreDelta(j) > 0" class="pml-delta">+{{ scoreDelta(j) }}</span>
                </div>
              </div>
            </div>

            <!-- Réponses Kahoot -->
            <div v-else key="answers" class="kahoot-grid">
              <button
                v-for="(reponse, i) in reponsesList"
                :key="i"
                class="kahoot-btn"
                :class="[answerClass(i), {
                  'btn-selected': aRepondu && maReponse === i,
                  'btn-dimmed': aRepondu && maReponse !== i,
                }]"
                :disabled="aRepondu"
                @click="sendReponse(i)"
              >
                <span class="kahoot-letter">{{ ['A','B','C','D'][i] }}</span>
                <span class="kahoot-text">{{ reponse }}</span>
              </button>
            </div>

          </Transition>

          <p v-if="aRepondu && !afficherResultat" class="waiting-hint">Réponse envoyée · en attente des autres…</p>

          <!-- Réactions -->
          <div class="reaction-bar">
            <button v-for="e in REACTIONS" :key="e" class="reaction-btn" @click="sendReaction(e)">{{ e }}</button>
          </div>
        </div>

      </div>
    </Transition>

    <!-- ── Menu triche Konami ── -->
    <Transition name="cheat-slide">
      <div v-if="showCheatMenu" class="cheat-menu">
        <p class="cheat-label">KONAMI CODE</p>
        <h2 class="cheat-title">💀 MODE TRICHE</h2>
        <div class="cheat-btns">
          <button class="cheat-btn" :class="{ active: cheatRevealActive }" @click="doReveal">
            {{ cheatRevealActive ? '🔴 Cacher' : '👁️ Révéler la réponse' }}
          </button>
          <button class="cheat-btn" @click="doAutoRepondre" :disabled="!question || aRepondu || afficherResultat || isHost">
            🎯 Auto-répondre
          </button>
          <button v-if="isHost" class="cheat-btn cheat-gold" @click="cheatAddPoints">⚡ +5 000 points</button>
          <div class="cheat-duration">
            <p class="cheat-victims-label">⏱ Durée du bug</p>
            <div class="duration-row">
              <button class="dur-btn" @click="decDuration">−</button>
              <span class="dur-val">{{ bugDuration }}s</span>
              <button class="dur-btn" @click="incDuration">+</button>
            </div>
          </div>

          <div class="cheat-victims">
            <p class="cheat-victims-label">😈 Envoyer un bug à :</p>
            <button v-for="j in joueurs" :key="j" class="cheat-btn cheat-troll" @click="sendJumpscare(j); showCheatMenu = false">
              {{ avatars[j] || '🎮' }} {{ j }}
            </button>
            <p v-if="joueurs.length === 0" class="cheat-empty">Aucun joueur connecté…</p>
          </div>
        </div>
        <button class="cheat-close" @click="showCheatMenu = false">✕</button>
      </div>
    </Transition>

    <!-- ── Effet bug ── -->
    <div v-if="bugActif" class="bug-overlay" :class="{ 'is-pc': !isMobile }">
      <div
        v-if="!isMobile"
        class="fake-cursor"
        :style="{ left: bugCursorX + '%', top: bugCursorY + '%' }"
      ></div>
      <div
        v-if="isMobile"
        v-for="c in bugClicks"
        :key="c.id"
        class="click-ripple touch-ripple"
        :style="{ left: c.x + '%', top: c.y + '%' }"
      ></div>
    </div>

    <!-- ── Réactions flottantes ── -->
    <div class="reactions-overlay" aria-hidden="true">
      <TransitionGroup name="reaction-fly" tag="div">
        <span v-for="r in reactions" :key="r.id" class="reaction-float" :style="{ left: r.left + '%' }">{{ r.emoji }}</span>
      </TransitionGroup>
    </div>

  </div>
</template>

<style scoped>
/* ── Base ── */
.lobby {
  min-height: 100vh;
  background: #080808;
  color: #f0f0f0;
  font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.lobby::before {
  content: '';
  position: fixed;
  inset: 0;
  background:
    radial-gradient(ellipse 60% 40% at 20% 80%, rgba(120, 0, 0, 0.15) 0%, transparent 70%),
    radial-gradient(ellipse 40% 30% at 80% 20%, rgba(80, 0, 0, 0.1) 0%, transparent 70%);
  pointer-events: none;
}

/* ── Shared screen wrapper ── */
.screen {
  width: 100%;
  max-width: 560px;
  padding: 48px 32px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
}

/* ── Shared ── */
.code-badge {
  background: #0f0000;
  border: 2px solid #dc2626;
  border-radius: 10px;
  padding: 14px 32px;
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: 10px;
  color: #dc2626;
  box-shadow: 0 0 30px rgba(220, 38, 38, 0.25), inset 0 0 20px rgba(220, 38, 38, 0.05);
  text-shadow: 0 0 20px rgba(220, 38, 38, 0.6);
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
}

.waiting-label {
  color: #555;
  font-size: 0.85rem;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin: 0;
}

.waiting-hint {
  color: #444;
  font-size: 0.85rem;
  letter-spacing: 0.5px;
  margin: 0;
}

.players-inner {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}

.player-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #111;
  border: 1px solid #222;
  border-radius: 999px;
  padding: 8px 18px;
  font-size: 0.95rem;
  animation: chipIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.player-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #dc2626;
  box-shadow: 0 0 8px rgba(220, 38, 38, 0.7);
  animation: dotPulse 2s ease-in-out infinite;
}

.chip-emoji { font-size: 1rem; line-height: 1; }

.no-players {
  color: #2a2a2a;
  font-size: 0.85rem;
  margin: 0;
}

/* ── Input ── */
.input {
  background: #111;
  border: 2px solid #222;
  color: #f0f0f0;
  padding: 14px 20px;
  border-radius: 10px;
  font-size: 1.05rem;
  font-family: inherit;
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.2s, box-shadow 0.2s;
  outline: none;
}
.input::placeholder { color: #444; }
.input:focus { border-color: #dc2626; box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.2); }

/* ── Bouton principal ── */
.btn-primary {
  background: linear-gradient(135deg, #dc2626, #991b1b);
  color: #fff;
  border: none;
  padding: 15px 32px;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  cursor: pointer;
  font-family: inherit;
  width: 100%;
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s, opacity 0.2s;
}
.btn-primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 8px 28px rgba(220, 38, 38, 0.5);
  background: linear-gradient(135deg, #ef4444, #dc2626);
}
.btn-primary:active:not(:disabled) { transform: translateY(0); }
.btn-primary:disabled { opacity: 0.4; cursor: default; }

/* ── Nombre de manches ── */
.manches-config {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.manches-label {
  font-size: 0.8rem;
  color: #444;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin: 0;
}

.manches-options { display: flex; gap: 8px; }

.manche-btn {
  width: 52px;
  height: 52px;
  background: #111;
  border: 2px solid #1f1f1f;
  color: #555;
  border-radius: 10px;
  font-size: 1rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.manche-btn:hover { border-color: #444; color: #aaa; }
.manche-btn.active { border-color: #dc2626; background: #1a0000; color: #ef4444; box-shadow: 0 0 14px rgba(220, 38, 38, 0.3); }

/* ── QR ── */
.qr-section { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.qr-toggle-btn {
  background: #111;
  border: 1px solid #222;
  color: #555;
  padding: 8px 20px;
  border-radius: 999px;
  font-size: 0.85rem;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}
.qr-toggle-btn:hover { border-color: #444; color: #aaa; }

/* ── Zone de drop JSON ── */
.drop-zone {
  width: 100%;
  border: 2px dashed #2a2a2a;
  border-radius: 14px;
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
  background: #0d0d0d;
  box-sizing: border-box;
  user-select: none;
}

.drop-zone:hover { border-color: #444; background: #111; }
.drop-zone.drop-over  { border-color: #dc2626; background: #1a0000; }
.drop-zone.drop-loaded { border-color: #22c55e; border-style: solid; background: #05150a; }

.drop-icon {
  font-size: 1.8rem;
  line-height: 1;
  transition: transform 0.2s;
}
.drop-zone:hover .drop-icon { transform: scale(1.1); }
.drop-ok { color: #22c55e; }

.drop-main {
  font-size: 0.9rem;
  font-weight: 600;
  color: #888;
  margin: 0;
  text-align: center;
}
.drop-loaded .drop-main { color: #4ade80; }

.drop-sub {
  font-size: 0.75rem;
  color: #444;
  margin: 0;
  text-align: center;
}
.drop-loaded .drop-sub { color: #1f6b3a; }

.drop-error {
  font-size: 0.8rem;
  color: #ef4444;
  margin: -8px 0 0;
  text-align: center;
}

.drop-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: -4px;
}

.prompt-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #111;
  border: 1px solid #2a2a2a;
  color: #666;
  font-size: 0.82rem;
  font-family: inherit;
  cursor: pointer;
  padding: 8px 18px;
  border-radius: 999px;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
  white-space: nowrap;
}
.prompt-btn:hover { border-color: #444; color: #aaa; background: #161616; }

.drop-reset {
  background: none;
  border: none;
  color: #333;
  font-size: 0.75rem;
  font-family: inherit;
  cursor: pointer;
  transition: color 0.15s;
  padding: 0;
}
.drop-reset:hover { color: #666; }

/* ── Timer SVG (hôte) ── */
.timer-wrap {
  position: relative;
  width: 72px;
  height: 72px;
  transition: filter 0.3s;
}
.timer-wrap.urgent { filter: drop-shadow(0 0 12px rgba(220, 38, 38, 0.6)); animation: timerShake 0.5s ease-in-out infinite; }
.timer-svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.timer-track { fill: none; stroke: #1a1a1a; stroke-width: 7; }
.timer-progress { fill: none; stroke: #dc2626; stroke-width: 7; stroke-linecap: round; stroke-dasharray: 238.76; transition: stroke-dashoffset 1s linear, stroke 0.3s; }
.timer-progress.urgent { stroke: #ef4444; }
.timer-text { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 1.3rem; font-weight: 800; color: #ccc; font-variant-numeric: tabular-nums; transition: color 0.3s; }
.timer-text.urgent { color: #ef4444; }

.q-counter {
  font-size: 0.85rem;
  letter-spacing: 2px;
  text-transform: uppercase;
  color: #444;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
}

/* ══════════════════════════════════════════
   HÔTE
══════════════════════════════════════════ */
.host-view {
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.host-waiting {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  width: 100%;
  max-width: 560px;
  padding: 48px 32px;
  box-sizing: border-box;
}

.players-grid { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 12px; }

.host-playing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
  width: 100%;
  max-width: 780px;
  padding: 32px 32px 48px;
  box-sizing: border-box;
}

.host-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.host-count {
  font-size: 0.85rem;
  color: #444;
  letter-spacing: 0.5px;
}

.host-question {
  width: 100%;
  background: #111;
  border: 1px solid #1f1f1f;
  border-left: 4px solid #dc2626;
  border-radius: 16px;
  padding: 40px 40px;
  box-sizing: border-box;
  font-size: clamp(1.6rem, 3.5vw, 3rem);
  font-weight: 800;
  line-height: 1.35;
  color: #f0f0f0;
  text-align: center;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5);
}

.host-result-zone {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.host-result-banner {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: #0d0d0d;
  border: 1px solid #1f3a1f;
  border-radius: 12px;
  padding: 20px 28px;
  text-align: center;
}

/* ══════════════════════════════════════════
   JOUEUR
══════════════════════════════════════════ */
.player-view {
  width: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.player-waiting {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  width: 100%;
  max-width: 480px;
  padding: 48px 28px;
  box-sizing: border-box;
}

.player-self-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: #111;
  border: 2px solid #dc2626;
  border-radius: 14px;
  padding: 16px 28px;
  box-shadow: 0 0 20px rgba(220, 38, 38, 0.15);
}
.self-avatar { font-size: 2rem; line-height: 1; }
.self-pseudo { font-size: 1.2rem; font-weight: 700; color: #f0f0f0; }

.player-playing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: 100%;
  max-width: 600px;
  padding: 16px 16px 32px;
  box-sizing: border-box;
  flex: 1;
}

.player-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

/* Timer simple (numéro) pour les joueurs */
.timer-num {
  font-size: 2rem;
  font-weight: 900;
  color: #ccc;
  font-variant-numeric: tabular-nums;
  min-width: 48px;
  text-align: center;
  transition: color 0.3s;
}
.timer-num.urgent { color: #ef4444; animation: timerShake 0.5s ease-in-out infinite; }

.player-question {
  width: 100%;
  background: #111;
  border: 1px solid #1f1f1f;
  border-radius: 12px;
  padding: 18px 22px;
  box-sizing: border-box;
  font-size: 1.05rem;
  font-weight: 600;
  line-height: 1.5;
  color: #f0f0f0;
  text-align: center;
}

/* Résultat joueur */
.player-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex: 1;
  width: 100%;
  text-align: center;
  padding: 24px 0;
  animation: fadeUp 0.4s ease;
}

.player-result-icon {
  font-size: 5rem;
  font-weight: 900;
  line-height: 1;
}
.player-result-icon.correct { color: #22c55e; text-shadow: 0 0 40px rgba(34, 197, 94, 0.5); animation: scoreIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1); }
.player-result-icon.wrong   { color: #ef4444; animation: wrongShake 0.5s ease-out; }

.player-result-label {
  font-size: 0.75rem;
  color: #444;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin: 0;
}

.player-result-answer {
  font-size: 1.3rem;
  font-weight: 700;
  color: #4ade80;
  margin: 0;
}

.player-result-delta {
  font-size: 2.2rem;
  font-weight: 900;
  color: #22c55e;
  margin: 0;
  animation: scoreIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.player-result-rank {
  font-size: 0.9rem;
  color: #555;
  margin: 0;
}

/* ── Réponses Kahoot ── */
.kahoot-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  width: 100%;
  flex: 1;
}

.kahoot-btn {
  display: flex;
  align-items: center;
  gap: 16px;
  background: #111;
  border: 2px solid #1f1f1f;
  color: #f0f0f0;
  border-radius: 14px;
  font-family: inherit;
  cursor: pointer;
  padding: 22px 20px;
  min-height: 100px;
  text-align: left;
  transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s, background 0.15s, opacity 0.3s;
  animation: answerIn 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

.kahoot-btn:nth-child(1) { animation-delay: 0.05s }
.kahoot-btn:nth-child(2) { animation-delay: 0.1s }
.kahoot-btn:nth-child(3) { animation-delay: 0.15s }
.kahoot-btn:nth-child(4) { animation-delay: 0.2s }

.kahoot-btn:not(:disabled):hover {
  border-color: #dc2626;
  background: #1a0000;
  transform: translateY(-3px);
  box-shadow: 0 8px 24px rgba(220, 38, 38, 0.25);
}
.kahoot-btn:not(:disabled):active { transform: translateY(0); }
.kahoot-btn:disabled { cursor: default; }

.kahoot-letter {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  min-width: 38px;
  background: #1a1a1a;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 800;
  color: #555;
  transition: background 0.2s, color 0.2s;
}

.kahoot-text {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.35;
}

.kahoot-btn.btn-dimmed { opacity: 0.25; }

.kahoot-btn.btn-selected {
  border-color: #dc2626;
  background: #1a0000;
  box-shadow: 0 0 20px rgba(220, 38, 38, 0.3);
}
.kahoot-btn.btn-selected .kahoot-letter {
  background: #dc2626;
  color: #fff;
}

.kahoot-btn.cheat-hint {
  border-color: rgba(251, 191, 36, 0.4);
  box-shadow: 0 0 16px rgba(251, 191, 36, 0.15);
}
.kahoot-btn.cheat-hint .kahoot-letter {
  background: rgba(251, 191, 36, 0.15);
  color: rgba(251, 191, 36, 0.7);
}

/* ── Streak badge ── */
.streak-badge {
  background: #1a0800;
  border: 2px solid #f97316;
  border-radius: 999px;
  padding: 5px 14px;
  font-size: 0.85rem;
  font-weight: 700;
  color: #f97316;
  letter-spacing: 0.5px;
}

/* ── Réaction bar ── */
.reaction-bar { display: flex; gap: 6px; justify-content: center; padding: 4px 0; }
.reaction-btn {
  font-size: 1.4rem;
  background: #111;
  border: 1px solid #1f1f1f;
  border-radius: 10px;
  width: 48px;
  height: 48px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.1s, border-color 0.15s;
}
.reaction-btn:hover  { transform: scale(1.2); border-color: #333; }
.reaction-btn:active { transform: scale(0.9); }

/* ── Leaderboard résultat ── */
.result-leaderboard {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  background: #0a0a0a;
  border: 1px solid #1a1a1a;
  border-radius: 10px;
  padding: 8px;
  box-sizing: border-box;
}

.rl-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 7px;
  background: #0d0d0d;
  animation: rlSlideIn 0.3s ease both;
}

.result-label  { font-size: 0.75rem; color: #555; letter-spacing: 2px; text-transform: uppercase; margin: 0; }
.result-answer { font-size: 1.2rem; font-weight: 700; color: #4ade80; margin: 0; }

.rl-rank   { color: #333; font-size: 0.75rem; font-weight: 700; min-width: 22px; }
.rl-change { min-width: 28px; font-size: 0.7rem; font-weight: 700; }
.rank-up   { color: #22c55e; }
.rank-down { color: #ef4444; }
.rl-avatar { font-size: 0.9rem; }
.rl-pseudo { flex: 1; font-size: 0.82rem; color: #aaa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rl-streak { font-size: 0.72rem; color: #f97316; }
.rl-score  { font-size: 0.82rem; font-weight: 700; color: #777; font-variant-numeric: tabular-nums; }
.rl-delta  { font-size: 0.8rem; font-weight: 700; color: #22c55e; min-width: 40px; text-align: right; }

/* ── Mini leaderboard joueur ── */
.player-mini-leaderboard {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  max-width: 360px;
  max-height: 220px;
  overflow-y: auto;
  background: #0a0a0a;
  border: 1px solid #1a1a1a;
  border-radius: 10px;
  padding: 6px;
  box-sizing: border-box;
  margin-top: 4px;
}

.pml-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 6px;
  background: #0d0d0d;
  animation: rlSlideIn 0.3s ease both;
  transition: background 0.2s;
}

.pml-row.pml-me {
  background: #1a0000;
  border: 1px solid #3a0000;
}

.pml-rank   { color: #333; font-size: 0.72rem; font-weight: 700; min-width: 20px; }
.pml-change { min-width: 26px; font-size: 0.65rem; font-weight: 700; }
.pml-avatar { font-size: 0.85rem; }
.pml-pseudo { flex: 1; font-size: 0.78rem; color: #aaa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pml-row.pml-me .pml-pseudo { color: #ef4444; font-weight: 700; }
.pml-streak { font-size: 0.68rem; color: #f97316; }
.pml-score  { font-size: 0.78rem; font-weight: 700; color: #666; font-variant-numeric: tabular-nums; }
.pml-delta  { font-size: 0.72rem; font-weight: 700; color: #22c55e; min-width: 36px; text-align: right; }

/* ── Écran de connexion ── */
.logo-mark { font-size: 48px; color: #dc2626; animation: logoBreath 3s ease-in-out infinite; filter: drop-shadow(0 0 20px rgba(220, 38, 38, 0.7)); }
.title { font-size: 3rem; font-weight: 900; letter-spacing: 4px; margin: 0; color: #f0f0f0; text-transform: uppercase; }
.title-accent { color: #dc2626; }

.avatar-picker { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; max-width: 360px; }
.picker-label  { font-size: 0.75rem; color: #444; letter-spacing: 2px; text-transform: uppercase; margin: 0; }
.picker-grid   { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.avatar-option {
  width: 42px; height: 42px; background: #111; border: 2px solid #1f1f1f; border-radius: 10px;
  font-size: 1.2rem; cursor: pointer; transition: border-color 0.15s, background 0.15s, transform 0.1s;
  display: flex; align-items: center; justify-content: center;
}
.avatar-option:hover   { border-color: #333; transform: scale(1.1); }
.avatar-option.selected { border-color: #dc2626; background: #1a0000; box-shadow: 0 0 10px rgba(220, 38, 38, 0.3); transform: scale(1.1); }

.form { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 320px; }

/* ── Écran de fin ── */
.end-screen { text-align: center; gap: 24px; }
.end-title  { font-size: 1.6rem; font-weight: 900; color: #f0f0f0; letter-spacing: 3px; text-transform: uppercase; margin: 0; }

.podium-stage { display: flex; align-items: flex-end; justify-content: center; gap: 6px; width: 100%; }
.podium-slot  { display: flex; flex-direction: column; align-items: center; gap: 5px; flex: 1; max-width: 145px; }
.podium-medal { font-size: 2rem; line-height: 1; }
.rank-1 .podium-medal { animation: medalDrop 0.6s 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.rank-2 .podium-medal { animation: medalDrop 0.6s 0.1s  cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.rank-3 .podium-medal { animation: medalDrop 0.6s 0.3s  cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.podium-avatar { font-size: 1.6rem; line-height: 1; }
.podium-name   { font-size: 0.88rem; font-weight: 700; color: #f0f0f0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 4px; }
.podium-pts    { font-size: 0.75rem; color: #444; margin-bottom: 4px; }
.podium-block  { width: 100%; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; font-weight: 900; border-radius: 6px 6px 0 0; transform-origin: bottom; }

.rank-1 .podium-block { height: 110px; background: linear-gradient(180deg, #78350f, #3b1503); border: 1px solid #a16207; border-bottom: none; color: #f59e0b; box-shadow: 0 0 24px rgba(245, 158, 11, 0.2); animation: blockRise 0.5s 0.6s ease-out both; }
.rank-2 .podium-block { height: 80px;  background: linear-gradient(180deg, #1e293b, #0f172a); border: 1px solid #334155; border-bottom: none; color: #94a3b8; animation: blockRise 0.5s 0.15s ease-out both; }
.rank-3 .podium-block { height: 55px;  background: linear-gradient(180deg, #431407, #1c0a03); border: 1px solid #7c3e1e; border-bottom: none; color: #cd6c35; animation: blockRise 0.5s 0.35s ease-out both; }

.others-list { display: flex; flex-direction: column; gap: 6px; width: 100%; }
.other-row   { display: flex; align-items: center; gap: 12px; background: #0d0d0d; border: 1px solid #1a1a1a; border-radius: 8px; padding: 10px 16px; animation: chipIn 0.4s ease both; }
.other-rank  { color: #2a2a2a; font-weight: 700; min-width: 20px; font-size: 0.9rem; }
.other-name  { flex: 1; color: #888; font-size: 0.9rem; }
.other-score { color: #dc2626; font-weight: 700; font-size: 0.85rem; }

.end-actions   { display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%; }
.end-home-link { color: #333; font-size: 0.88rem; letter-spacing: 0.5px; transition: color 0.2s; }
.end-home-link:hover { color: #888; }

/* ── Cheat menu ── */
.cheat-menu {
  position: fixed; bottom: 0; left: 50%; transform: translateX(-50%);
  width: min(400px, 92vw); background: #080808; border: 1px solid #2a0000;
  border-bottom: none; border-radius: 18px 18px 0 0; padding: 28px 28px 36px;
  box-sizing: border-box; box-shadow: 0 -8px 60px rgba(220, 38, 38, 0.2), 0 0 0 1px rgba(220, 38, 38, 0.08);
  z-index: 9000; display: flex; flex-direction: column; align-items: center; gap: 16px;
}
.cheat-label  { font-size: 0.65rem; letter-spacing: 4px; color: #dc2626; text-transform: uppercase; margin: 0; opacity: 0.7; }
.cheat-title  { font-size: 1.4rem; font-weight: 900; letter-spacing: 3px; color: #f0f0f0; margin: 0; text-transform: uppercase; }
.cheat-btns   { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.cheat-btn {
  width: 100%; background: #111; border: 1px solid #222; color: #bbb;
  padding: 14px 20px; border-radius: 10px; font-size: 0.95rem; font-family: inherit;
  cursor: pointer; transition: border-color 0.15s, background 0.15s, color 0.15s; text-align: left;
}
.cheat-btn:hover:not(:disabled) { border-color: #dc2626; background: #1a0000; color: #ef4444; }
.cheat-btn:disabled { opacity: 0.3; cursor: default; }
.cheat-btn.active { border-color: #dc2626; background: #1a0000; color: #ef4444; }
.cheat-btn.cheat-gold { border-color: #3d2c00; color: #f59e0b; }
.cheat-btn.cheat-gold:hover { border-color: #f59e0b; background: #1a1000; color: #fbbf24; }
.cheat-duration { display: flex; flex-direction: column; gap: 6px; width: 100%; }

.duration-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.dur-btn {
  width: 34px;
  height: 34px;
  background: #111;
  border: 1px solid #222;
  color: #888;
  border-radius: 8px;
  font-size: 1.1rem;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
}
.dur-btn:hover { border-color: #555; color: #ccc; }

.dur-val {
  font-size: 1rem;
  font-weight: 700;
  color: #f0f0f0;
  min-width: 36px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.cheat-victims { display: flex; flex-direction: column; gap: 6px; width: 100%; }
.cheat-victims-label { font-size: 0.72rem; letter-spacing: 1.5px; text-transform: uppercase; color: #333; margin: 0 0 2px; }
.cheat-empty { font-size: 0.82rem; color: #2a2a2a; text-align: center; margin: 0; }
.cheat-btn.cheat-troll { border-color: #1a1a1a; color: #666; font-size: 0.9rem; text-align: left; }
.cheat-btn.cheat-troll:hover { border-color: #dc2626; background: #1a0000; color: #ef4444; }
.cheat-close { position: absolute; top: 16px; right: 16px; background: none; border: none; color: #333; font-size: 1.1rem; cursor: pointer; padding: 4px 8px; border-radius: 6px; transition: color 0.15s; }
.cheat-close:hover { color: #888; }

/* ── Effet bug ── */
.bug-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  pointer-events: all;
  overflow: hidden;
}

.bug-overlay.is-pc {
  cursor: none;
}

.click-ripple.touch-ripple {
  width: 64px;
  height: 64px;
  border-width: 3px;
  border-color: rgba(255, 255, 255, 0.6);
}

.fake-cursor {
  position: absolute;
  width: 24px;
  height: 24px;
  background: white;
  clip-path: polygon(0% 0%, 0% 78%, 22% 58%, 36% 92%, 50% 87%, 36% 53%, 65% 53%);
  pointer-events: none;
  transform: translate(-2px, -2px);
  filter: drop-shadow(1px 1px 3px rgba(0,0,0,0.6));
}

.click-ripple {
  position: absolute;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.75);
  pointer-events: none;
  transform: translate(-50%, -50%);
  animation: rippleOut 0.5s ease-out forwards;
}


/* ── Réactions flottantes ── */
.reactions-overlay { position: fixed; bottom: 0; left: 0; right: 0; height: 100vh; pointer-events: none; z-index: 999; overflow: hidden; }
.reaction-float    { position: absolute; bottom: 80px; font-size: 2.5rem; line-height: 1; animation: floatUp 2.5s ease-out forwards; user-select: none; }

/* ── Transitions ── */
.screen-enter-active, .screen-leave-active { transition: opacity 0.4s ease, transform 0.4s ease; }
.screen-enter-from { opacity: 0; transform: translateY(20px); }
.screen-leave-to   { opacity: 0; transform: translateY(-20px); }

.question-enter-active { transition: opacity 0.35s ease, transform 0.35s ease; }
.question-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.question-enter-from   { opacity: 0; transform: translateX(40px); }
.question-leave-to     { opacity: 0; transform: translateX(-40px); }

.result-banner-enter-active { transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); }
.result-banner-leave-active { transition: opacity 0.2s ease; }
.result-banner-enter-from   { opacity: 0; transform: translateY(-10px) scale(0.97); }
.result-banner-leave-to     { opacity: 0; }

.player-enter-active { transition: opacity 0.3s ease, transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
.player-leave-active { transition: opacity 0.2s ease; }
.player-enter-from   { opacity: 0; transform: scale(0.7); }
.player-leave-to     { opacity: 0; }

.streak-pop-enter-active { animation: streakPop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
.streak-pop-leave-active { transition: opacity 0.2s; }
.streak-pop-leave-to     { opacity: 0; }

.cheat-slide-enter-active { transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.25s; }
.cheat-slide-leave-active { transition: transform 0.25s ease-in, opacity 0.2s; }
.cheat-slide-enter-from   { transform: translateX(-50%) translateY(100%); opacity: 0; }
.cheat-slide-leave-to     { transform: translateX(-50%) translateY(100%); opacity: 0; }

.qr-slide-enter-active { transition: opacity 0.3s, transform 0.3s; }
.qr-slide-leave-active { transition: opacity 0.2s; }
.qr-slide-enter-from   { opacity: 0; transform: scale(0.85); }
.qr-slide-leave-to     { opacity: 0; }

.reaction-fly-enter-active { animation: floatUp 2.5s ease-out forwards; }
.reaction-fly-leave-active { display: none; }


/* ── Keyframes ── */
@keyframes logoBreath { 0%,100% { opacity: 1; filter: drop-shadow(0 0 20px rgba(220,38,38,0.7)); } 50% { opacity: 0.7; filter: drop-shadow(0 0 8px rgba(220,38,38,0.4)); } }
@keyframes dotPulse   { 0%,100% { box-shadow: 0 0 8px rgba(220,38,38,0.7); } 50% { box-shadow: 0 0 2px rgba(220,38,38,0.3); } }
@keyframes timerShake { 0%,100% { transform: rotate(0deg); } 25% { transform: rotate(-3deg); } 75% { transform: rotate(3deg); } }
@keyframes chipIn     { from { opacity: 0; transform: scale(0.85) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
@keyframes answerIn   { from { opacity: 0; transform: translateY(16px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes fadeUp     { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
@keyframes scoreIn    { from { opacity: 0; transform: scale(0.5); } to { opacity: 1; transform: scale(1); } }
@keyframes wrongShake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-8px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(5px); } }
@keyframes streakPop  { from { transform: scale(0.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes rlSlideIn  { from { opacity: 0; transform: translateX(-12px); } to { opacity: 1; transform: translateX(0); } }
@keyframes medalDrop  { from { opacity: 0; transform: translateY(-24px) scale(0.5); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes blockRise  { from { opacity: 0; transform: scaleY(0); } to { opacity: 1; transform: scaleY(1); } }
@keyframes floatUp    { 0% { transform: translateY(0) scale(1); opacity: 1; } 80% { transform: translateY(-220px) scale(1.4); opacity: 0.8; } 100% { transform: translateY(-280px) scale(1.6); opacity: 0; } }
@keyframes rippleOut  { from { transform: translate(-50%, -50%) scale(0.4); opacity: 1; } to { transform: translate(-50%, -50%) scale(2.2); opacity: 0; } }
</style>
