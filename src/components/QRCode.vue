<script setup>
import { ref, watch } from 'vue'
import QRCode from 'qrcode'

const props = defineProps({ value: { type: String, required: true } })
const dataUrl = ref('')

async function generate() {
  try {
    dataUrl.value = await QRCode.toDataURL(props.value, {
      width: 180,
      margin: 2,
      color: { dark: '#dc2626', light: '#0a0a0a' },
    })
  } catch (e) {
    console.error('QR generation failed', e)
  }
}

watch(() => props.value, generate, { immediate: true })
</script>

<template>
  <img v-if="dataUrl" :src="dataUrl" class="qr-image" alt="QR Code" />
</template>

<style scoped>
.qr-image {
  width: 160px;
  height: 160px;
  border-radius: 12px;
  border: 2px solid #dc2626;
  box-shadow: 0 0 20px rgba(220, 38, 38, 0.3);
}
</style>
