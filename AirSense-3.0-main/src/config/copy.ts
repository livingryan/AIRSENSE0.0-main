export const COPY = {
  hero: {
    kicker: 'Environmental intelligence · India',
    title: 'Air over the plume.',
    sub: 'Methane plumes, CPCB air quality and Open-Meteo wind vectors, resolved into one field console for Indian cities, corridors and source zones.',
    primary: 'Open console',
    secondary: 'Live map',
  },

  dashboard: {
    title: 'National field console',
    sub: 'AQI, methane, wind and source signals folded into one operational view.',
    liveLabel: 'Live field state',
    corridorLabel: 'Emission corridors',
  },

  source: {
    title: 'Where the air comes from',
    sub: 'Pollutant ratios, wind direction, methane anomaly and seasonal context are scored against source signatures.',
    confidenceLabel: 'Apportionment confidence',
    dominantLabel: 'Most likely source',
    methodNote: 'Ratio fingerprinting weighted by wind sector, hour and season.',
  },

  forecast: {
    title: 'Seven days out',
    sub: 'Recent trend, daily rhythm and ventilation strength projected forward with a widening confidence band.',
    todayLabel: 'Now',
    driverLabel: 'Leading driver',
    ventLabel: 'Ventilation index',
  },

  alerts: {
    title: 'What needs attention',
    sub: 'Threshold breaches, rapid rises and forecast pre-warnings, de-duplicated so the console stays quiet until it matters.',
    emptyState: 'All clear. No station is above threshold and no adverse trend is forming in the next 72 hours.',
    ackLabel: 'Acknowledge',
  },

  sourceLabels: {
    agriculture: 'Crop & residue burning',
    livestock: 'Livestock & enteric',
    landfill: 'Landfill & solid waste',
    wastewater: 'Wastewater & sludge',
    'oil-gas': 'Oil, gas & flaring',
    'coal-mining': 'Coal mining & thermal',
    wetlands: 'Wetlands & paddy',
    industrial: 'Industrial process',
    transport: 'Road transport',
  },
} as const;
