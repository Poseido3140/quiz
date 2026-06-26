import { computed, ref } from 'vue'
import { supabase } from '../lib/supabase.js'
import { questions as allQuestions } from '../data/questions.js'
import { useSounds } from './useSounds.js'

export function useGame(code, isHost) {
  const pseudo = ref('')
  const avatar = ref('🎮')
  const joueurs = ref([])
  const avatars = ref({})
  const aRepondu = ref(false)
  const maReponse = ref(null)
  const isInGame = ref(false)
  const partieTerminee = ref(false)
  const afficherResultat = ref(false)
  const bonneReponseTexte = ref('')
  const bonneReponseIndex = ref(null)
  const questionNumero = ref(0)
  const question = ref('')
  const reponsesList = ref([])
  const scores = ref({})
  const scoresAvant = ref({})
  const tempsRestant = ref(15)
  const nombreManches = ref(10)
  const streakJoueurs = ref({})
  const reactions = ref([])
  const bonneReponseSecrete = ref(null)
  const jumpscareActif = ref(false)
  const nbReponsesRecues = ref(0)

  let channel = null
  let timer = null
  let currentIndex = 0
  let bonneReponse = null
  let questionsGame = []
  let reponsesRecues = 0
  let streaks = {}
  let tempsMs = 0

  const sounds = useSounds()

  const monStreak = computed(() => streakJoueurs.value[pseudo.value] || 0)

  // --- channel ---

  function joinChannel() {
    if (channel) supabase.removeChannel(channel)

    channel = supabase.channel(`partie-${code}`, {
      config: {
        broadcast: { self: true },
        presence: { key: pseudo.value },
      },
    })

    channel.on('presence', { event: 'sync' }, () => {
      const etat = channel.presenceState()
      const users = Object.values(etat).flat().filter(u => !u.isHost)
      joueurs.value = users.map(u => u.pseudo)
      const newAvatars = {}
      users.forEach(u => { newAvatars[u.pseudo] = u.avatar || '🎮' })
      avatars.value = newAvatars
    })

    channel.on('broadcast', { event: 'jeu' }, ({ payload }) => {
      handlePayload(payload)
    })

    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') channel.track({ pseudo: pseudo.value, avatar: avatar.value })
    })

    isInGame.value = true
  }

  function joinAsHost() {
    if (channel) supabase.removeChannel(channel)

    channel = supabase.channel(`partie-${code}`, {
      config: {
        broadcast: { self: true },
        presence: { key: '__host__' },
      },
    })

    channel.on('presence', { event: 'sync' }, () => {
      const etat = channel.presenceState()
      const users = Object.values(etat).flat().filter(u => !u.isHost)
      joueurs.value = users.map(u => u.pseudo)
      const newAvatars = {}
      users.forEach(u => { newAvatars[u.pseudo] = u.avatar || '🎮' })
      avatars.value = newAvatars
    })

    channel.on('broadcast', { event: 'jeu' }, ({ payload }) => {
      handlePayload(payload)
    })

    channel.subscribe(status => {
      if (status === 'SUBSCRIBED') channel.track({ pseudo: '__host__', isHost: true })
    })

    isInGame.value = true
  }

  // --- payload handlers ---

  function handlePayload(payload) {
    if (payload.type === 'question') onQuestion(payload)
    if (payload.type === 'reponse' && isHost) onReponse(payload)
    if (payload.type === 'scores') onScores(payload)
    if (payload.type === 'resultat') onResultat(payload)
    if (payload.type === 'fin') onFin()
    if (payload.type === 'reset') onReset()
    if (payload.type === 'config') nombreManches.value = payload.nombreManches
    if (payload.type === 'reaction') onReaction(payload)
    if (payload.type === 'jumpscare' && payload.target === pseudo.value) jumpscareActif.value = true
  }

  function onQuestion(payload) {
    scoresAvant.value = { ...scores.value }
    question.value = payload.question
    reponsesList.value = payload.reponses
    bonneReponse = payload.bonne
    bonneReponseSecrete.value = payload.bonne
    questionNumero.value = payload.index + 1
    aRepondu.value = false
    maReponse.value = null
    afficherResultat.value = false
    bonneReponseIndex.value = null
    reponsesRecues = 0
    nbReponsesRecues.value = 0
    sounds.playReveal()
    startTimer()
  }

  function onReponse(payload) {
    reponsesRecues++
    nbReponsesRecues.value = reponsesRecues

    if (payload.reponse === bonneReponse) {
      streaks[payload.pseudo] = (streaks[payload.pseudo] || 0) + 1
      const streak = streaks[payload.pseudo]
      const multiplier = streak >= 4 ? 1.5 : streak === 3 ? 1.3 : streak === 2 ? 1.15 : 1
      const points = Math.round((500 + tempsMs * 5) * multiplier)
      scores.value = {
        ...scores.value,
        [payload.pseudo]: (scores.value[payload.pseudo] || 0) + points,
      }
    } else {
      streaks[payload.pseudo] = 0
    }
    broadcastScores()

    if (reponsesRecues >= joueurs.value.length) {
      clearInterval(timer)
      broadcastResultat()
    }
  }

  function onScores(payload) {
    scores.value = payload.scores
    if (payload.streaks) streakJoueurs.value = { ...payload.streaks }
  }

  function onResultat(payload) {
    clearInterval(timer)
    bonneReponseTexte.value = payload.bonneReponseTexte
    bonneReponseIndex.value = payload.bonneIndex
    afficherResultat.value = true

    if (maReponse.value === payload.bonneIndex) {
      sounds.playCorrect()
    } else if (maReponse.value !== null) {
      sounds.playWrong()
    }

    if (!isHost) return

    setTimeout(() => {
      currentIndex++
      if (currentIndex < questionsGame.length) {
        sendQuestion(currentIndex)
      } else {
        channel.send({ type: 'broadcast', event: 'jeu', payload: { type: 'fin' } })
      }
    }, 3500)
  }

  function onFin() {
    clearInterval(timer)
    partieTerminee.value = true
    sounds.playEnd()
  }

  function onReset() {
    clearInterval(timer)
    partieTerminee.value = false
    question.value = ''
    afficherResultat.value = false
    bonneReponseTexte.value = ''
    bonneReponseIndex.value = null
    questionNumero.value = 0
    maReponse.value = null
    aRepondu.value = false
    scores.value = {}
    scoresAvant.value = {}
    tempsRestant.value = 15
    currentIndex = 0
    questionsGame = []
    reponsesRecues = 0
    nbReponsesRecues.value = 0
    bonneReponse = null
    streaks = {}
    streakJoueurs.value = {}
    reactions.value = []
    jumpscareActif.value = false
  }

  function sendJumpscare(target) {
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: { type: 'jumpscare', target },
    })
  }

  function cheatAutoRepondre() {
    if (bonneReponseSecrete.value === null || aRepondu.value || afficherResultat.value) return
    sendReponse(bonneReponseSecrete.value)
  }

  function cheatAddPoints() {
    if (!isHost) return
    scores.value = {
      ...scores.value,
      [pseudo.value]: (scores.value[pseudo.value] || 0) + 5000,
    }
    broadcastScores()
  }

  function onReaction(payload) {
    const id = Math.random()
    reactions.value.push({ id, emoji: payload.emoji, left: 10 + Math.random() * 75 })
    setTimeout(() => {
      reactions.value = reactions.value.filter(r => r.id !== id)
    }, 2500)
  }

  // --- broadcast helpers ---

  function broadcastScores() {
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: { type: 'scores', scores: scores.value, streaks },
    })
  }

  function broadcastResultat() {
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: {
        type: 'resultat',
        bonneReponseTexte: reponsesList.value[bonneReponse],
        bonneIndex: bonneReponse,
      },
    })
  }

  function sendQuestion(index) {
    const q = questionsGame[index]
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: {
        type: 'question',
        index,
        question: q.question,
        reponses: q.reponses,
        bonne: q.bonne,
      },
    })
  }

  function sendReponse(indexReponse) {
    if (aRepondu.value || afficherResultat.value) return
    maReponse.value = indexReponse
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: { type: 'reponse', pseudo: pseudo.value, reponse: indexReponse },
    })
    aRepondu.value = true
  }

  function sendReaction(emoji) {
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: { type: 'reaction', emoji, pseudo: pseudo.value },
    })
  }

  // --- config ---

  function setNombreManches(n) {
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: { type: 'config', nombreManches: n },
    })
  }

  // --- game flow ---

  function startGame(questionsOverride = null) {
    const pool = questionsOverride ?? allQuestions
    questionsGame = shuffle([...pool]).slice(0, Math.min(nombreManches.value, pool.length))
    currentIndex = 0
    sounds.playStart()
    sendQuestion(0)
  }

  function resetGame() {
    channel.send({
      type: 'broadcast',
      event: 'jeu',
      payload: { type: 'reset' },
    })
  }

  function startTimer() {
    tempsRestant.value = 15
    tempsMs = 150
    clearInterval(timer)
    timer = setInterval(() => {
      tempsMs--

      if (tempsMs % 10 === 0) {
        tempsRestant.value = tempsMs / 10
        if (tempsRestant.value <= 5 && tempsRestant.value > 0) {
          sounds.playUrgentTick()
        } else if (tempsRestant.value > 5) {
          sounds.playTick()
        }
      }

      if (tempsMs > 0) return

      clearInterval(timer)
      if (!isHost) return

      broadcastResultat()
    }, 100)
  }

  function shuffle(array) {
    return array
      .map(value => ({ value, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map(({ value }) => value)
  }

  return {
    pseudo,
    avatar,
    joueurs,
    avatars,
    aRepondu,
    maReponse,
    isInGame,
    partieTerminee,
    afficherResultat,
    bonneReponseTexte,
    bonneReponseIndex,
    questionNumero,
    question,
    reponsesList,
    scores,
    scoresAvant,
    tempsRestant,
    nombreManches,
    streakJoueurs,
    monStreak,
    reactions,
    bonneReponseSecrete,
    jumpscareActif,
    cheatAutoRepondre,
    cheatAddPoints,
    sendJumpscare,
    nbReponsesRecues,
    joinChannel,
    joinAsHost,
    sendReponse,
    sendReaction,
    startGame,
    resetGame,
    setNombreManches,
  }
}
