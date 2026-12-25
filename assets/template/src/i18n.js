// UI strings. Pick with CONFIG.lang; add a language by copying a block.
import { CONFIG } from './config.js';

const ALL = {
  en: {
    locale: 'en-GB',
    live: 'Live',
    back: 'Back to now',
    loadingWeather: 'Loading weather…',
    offline: 'offline',
    hint: 'Drag furniture to move it · double-click or R to rotate',
    rotL: 'Rotate left',
    rotR: 'Rotate right',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    home: 'Default view',
    reset: 'Put the furniture back',
    timeOfDay: 'Time of day',
    controls: 'Controls',
    phase: { night: 'Night', dawn: 'Sunrise', dusk: 'Sunset', morning: 'Morning', midday: 'Midday', afternoon: 'Afternoon' },
    status: {
      on: (names) => `${names.join(' · ')} on`,
      off: 'Lights off',
      natural: 'Natural light',
      asleep: 'Blinds down · lights off',
    },
    weather: {
      clear: 'Clear', mainlyClear: 'Mainly clear', partly: 'Partly cloudy', cloudy: 'Cloudy', fog: 'Fog',
      drizzle: 'Drizzle', rain: 'Rain', snow: 'Snow', showers: 'Showers', snowShowers: 'Snow showers', storm: 'Thunderstorm',
    },
  },
  es: {
    locale: 'es-ES',
    live: 'En directo',
    back: 'Volver',
    loadingWeather: 'Cargando el tiempo…',
    offline: 'sin conexión',
    hint: 'Arrastra los muebles para moverlos · doble clic o R para girarlos',
    rotL: 'Girar a la izquierda',
    rotR: 'Girar a la derecha',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    home: 'Vista inicial',
    reset: 'Devolver los muebles a su sitio',
    timeOfDay: 'Hora del día',
    controls: 'Controles',
    phase: { night: 'Noche', dawn: 'Amanecer', dusk: 'Atardecer', morning: 'Mañana', midday: 'Mediodía', afternoon: 'Tarde' },
    status: {
      on: (names) => `${names.join(' · ')} encendida${names.length > 1 ? 's' : ''}`,
      off: 'Luces apagadas',
      natural: 'Luz natural',
      asleep: 'Persianas bajadas · luces apagadas',
    },
    weather: {
      clear: 'Despejado', mainlyClear: 'Mayormente despejado', partly: 'Parcialmente nublado', cloudy: 'Nublado', fog: 'Niebla',
      drizzle: 'Llovizna', rain: 'Lluvia', snow: 'Nieve', showers: 'Chubascos', snowShowers: 'Chubascos de nieve', storm: 'Tormenta',
    },
  },
};

export const STR = ALL[CONFIG.lang] ?? ALL.en;
