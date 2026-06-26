<script setup>
import { computed, ref, watch } from 'vue'
import { questions } from '../data/questions'

const props = defineProps({ questionIndex: { type: Number } })
const emit = defineEmits(['responseTrue', 'responseFalse'])

const Timer = ref(15)
const answered = ref(false)
let interval = null

const TIMER_MAX = 15
const CIRCUMFERENCE = 2 * Math.PI * 38
const timerOffset = computed(() => CIRCUMFERENCE * (1 - Timer.value / TIMER_MAX))

function startTimer() {
  clearInterval(interval)
  Timer.value = 15
  answered.value = false
  interval = setInterval(() => {
    Timer.value--
    if (Timer.value <= 0) {
      clearInterval(interval)
      emitResponse()
    }
  }, 1000)
}

function emitResponse(response) {
  clearInterval(interval)
  answered.value = true
  const bonne = questions[props.questionIndex].bonne
  if (response === bonne) emit('responseTrue')
  else emit('responseFalse')
}

watch(() => props.questionIndex, startTimer, { immediate: true })
</script>

<template>
  <div class="qcard">
    <!-- En-tête : timer -->
    <div class="qcard-header">
      <div class="timer-wrap" :class="{ urgent: Timer <= 5 }">
        <svg class="timer-svg" viewBox="0 0 100 100">
          <circle class="timer-track" cx="50" cy="50" r="38" />
          <circle
            class="timer-progress"
            cx="50" cy="50" r="38"
            :style="{ strokeDashoffset: timerOffset }"
            :class="{ urgent: Timer <= 5 }"
          />
        </svg>
        <span class="timer-text" :class="{ urgent: Timer <= 5 }">{{ Timer }}</span>
      </div>
    </div>

    <!-- Question -->
    <Transition name="question" mode="out-in">
      <p class="question-text" :key="props.questionIndex">
        {{ questions[props.questionIndex].question }}
      </p>
    </Transition>

    <!-- Réponses -->
    <div class="answers-grid">
      <button
        v-for="i in 4"
        :key="i - 1"
        class="answer-btn"
        :disabled="answered"
        @click="emitResponse(i - 1)"
      >
        <span class="answer-letter">{{ ['A','B','C','D'][i - 1] }}</span>
        <span>{{ questions[props.questionIndex].reponses[i - 1] }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.qcard {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  width: 100%;
}

/* ── Timer ── */
.qcard-header {
  display: flex;
  justify-content: flex-end;
  width: 100%;
}

.timer-wrap {
  position: relative;
  width: 70px;
  height: 70px;
  transition: filter 0.3s;
}

.timer-wrap.urgent {
  filter: drop-shadow(0 0 10px rgba(220, 38, 38, 0.6));
  animation: timerShake 0.5s ease-in-out infinite;
}

.timer-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.timer-track {
  fill: none;
  stroke: #1a1a1a;
  stroke-width: 7;
}

.timer-progress {
  fill: none;
  stroke: #dc2626;
  stroke-width: 7;
  stroke-linecap: round;
  stroke-dasharray: 238.76;
  transition: stroke-dashoffset 1s linear, stroke 0.3s;
}

.timer-progress.urgent { stroke: #ef4444; }

.timer-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
  font-weight: 800;
  color: #ccc;
  font-variant-numeric: tabular-nums;
  transition: color 0.3s;
}

.timer-text.urgent { color: #ef4444; }

/* ── Question ── */
.question-text {
  width: 100%;
  background: #111;
  border: 1px solid #1f1f1f;
  border-left: 4px solid #dc2626;
  border-radius: 14px;
  padding: 26px 28px;
  font-size: 1.15rem;
  line-height: 1.6;
  color: #f0f0f0;
  margin: 0;
  text-align: center;
  box-shadow: 0 4px 28px rgba(0,0,0,0.4);
}

/* ── Transition question ── */
.question-enter-active { transition: opacity 0.3s, transform 0.3s; }
.question-leave-active { transition: opacity 0.2s, transform 0.2s; }
.question-enter-from   { opacity: 0; transform: translateX(30px); }
.question-leave-to     { opacity: 0; transform: translateX(-30px); }

/* ── Keyframes ── */
@keyframes timerShake {
  0%,100% { transform: rotate(0deg); }
  25%     { transform: rotate(-3deg); }
  75%     { transform: rotate(3deg); }
}
</style>
