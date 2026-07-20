import { computed, ref } from 'vue'

export function usePlayer() {
  const currentTime = ref(0)
  const duration = ref(0)
  const playing = ref(false)
  const progress = computed(() => duration.value ? currentTime.value / duration.value : 0)
  return { currentTime, duration, playing, progress }
}
