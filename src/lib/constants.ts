export const SPECIALTIES = [
  'Anaesthesia',
  'Cardiology',
  'Dermatology',
  'Emergency Medicine',
  'Endocrinology',
  'Family Medicine',
  'Gastroenterology',
  'General Practice',
  'General Surgery',
  'Gynaecology',
  'Haematology',
  'Internal Medicine',
  'Nephrology',
  'Neurology',
  'Neurosurgery',
  'Obstetrics',
  'Oncology',
  'Ophthalmology',
  'Orthopaedics',
  'Otolaryngology (ENT)',
  'Paediatrics',
  'Pathology',
  'Plastic Surgery',
  'Psychiatry',
  'Public Health',
  'Pulmonology',
  'Radiology',
  'Rheumatology',
  'Urology',
] as const;

export const NIGERIAN_CITIES = [
  'Abeokuta', 'Abuja', 'Ado-Ekiti', 'Akure', 'Asaba',
  'Abakaliki', 'Awka', 'Bauchi', 'Benin City', 'Calabar',
  'Damaturu', 'Dutse', 'Enugu', 'Gombe', 'Gusau',
  'Ibadan', 'Ilorin', 'Jalingo', 'Jos', 'Kaduna',
  'Kano', 'Katsina', 'Kebbi', 'Lafia', 'Lagos',
  'Lokoja', 'Maiduguri', 'Makurdi', 'Minna', 'Oshogbo',
  'Owerri', 'Port Harcourt', 'Sokoto', 'Umuahia', 'Uyo',
  'Warri', 'Yenagoa', 'Yola',
] as const;

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi',
  'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi',
  'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun',
  'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
] as const;

export const EVENT_TYPES = ['Conference', 'Workshop', 'Webinar', 'Training'] as const;

export const DUES_CONFIG = {
  nma_annual: { amount: 25000, label: 'NMA Annual Dues' },
  mdcn_fee: { amount: 15000, label: 'MDCN Annual Practising Fee' },
  state_chapter: { amount: 5000, label: 'State Chapter Dues' },
} as const;

export const QUERY_STALE_TIMES = {
  notifications: 30_000,
  homeFeaturedEvent: 600_000,
  homeJournals: 300_000,
  homeNearbyEvents: 300_000,
  journalList: 120_000,
  eventList: 60_000,
  transactionHistory: 30_000,
  profileData: 600_000,
  platformStats: 1_800_000,
} as const;

export const QUERY_RETRY_CONFIG = {
  retry: 2,
  retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 10000),
} as const;
