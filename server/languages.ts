// Languages Bulbul can speak, with a voice for reading a page and one for telling a story.
export const LANGUAGES = {
  'en-IN': { name: 'English', own: 'English', read: 'simran_en_narration', story: 'aditi_en_stories' },
  'ml-IN': { name: 'Malayalam', own: 'മലയാളം', read: 'anagha_ml_companion', story: 'nimisha_ml_companion' },
  'hi-IN': { name: 'Hindi', own: 'हिन्दी', read: 'ratan_hi_documentary', story: 'ratan_hi_latenight_warm' },
  'ta-IN': { name: 'Tamil', own: 'தமிழ்', read: 'meenakshi_ta_narration', story: 'gokul_ta_narration' },
  'te-IN': { name: 'Telugu', own: 'తెలుగు', read: 'lavanya_te_narration', story: 'chiranjeevi_te_stories' },
  'kn-IN': { name: 'Kannada', own: 'ಕನ್ನಡ', read: 'chaitra_kn_narration', story: 'hamsa_kn_narration' },
  'bn-IN': { name: 'Bengali', own: 'বাংলা', read: 'roopa_bn_conversational', story: 'roopa_bn_conversational' },
  'mr-IN': { name: 'Marathi', own: 'मराठी', read: 'mrunal_mr_narration', story: 'rupali_mr_stories' },
  'gu-IN': { name: 'Gujarati', own: 'ગુજરાતી', read: 'pooja_gu_conversational', story: 'pooja_gu_conversational' },
  'pa-IN': { name: 'Punjabi', own: 'ਪੰਜਾਬੀ', read: 'harpreet_pa_narration', story: 'harpreet_pa_narration' },
  'od-IN': { name: 'Odia', own: 'ଓଡ଼ିଆ', read: 'debasish_or_narration', story: 'barsha_or_stories' },
} as const

export type Lang = keyof typeof LANGUAGES
export const isLang = (x: unknown): x is Lang => typeof x === 'string' && x in LANGUAGES
