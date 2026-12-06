import type { InjectionKey, Ref } from 'vue';

// Only the separate development preview provides this key. The site has no
// URL parameter, storage flag or UI that can force a different rendering mode.
export const waterPreviewMode: InjectionKey<Readonly<Ref<'recorded' | 'live'>>> = Symbol('water-preview-mode');
