import {  createRouter, createWebHistory } from 'vue-router'

import HomeView from '../views/HomeView.vue'
import SoloView from '../views/SoloView.vue'
import LobbyView from '../views/LobbyView.vue'

const routes = [
  { path: '/', component: HomeView },
  { path: '/play/', component: SoloView },
  { path: '/lobby/:code', component: LobbyView },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})