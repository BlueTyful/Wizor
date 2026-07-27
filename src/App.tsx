import { useState } from 'react';
import WeatherMap from './WeatherMap';
import './App.css';

interface ForecastItem {
  dt_txt: string;
  dt: number;
  main: { temp: number };
  weather: Array<{ description: string; icon: string }>;
}

const CITIES_BY_WEATHER = {
  sunny: ['Dubai', 'Cairo', 'Los Angeles', 'Miami', 'Phoenix', 'Athens', 'Sydney', 'Las Vegas', 'Casablanca'],
  night: ['Tokyo', 'Seoul', 'Auckland', 'Singapore', 'Bangkok', 'Honolulu', 'Anchorage'],
  rain: ['London', 'Seattle', 'Bergen', 'Mumbai', 'Manaus', 'Dublin', 'Brussels'],
  snow: ['Reykjavik', 'Oslo', 'Quebec', 'Helsinki', 'Anchorage', 'Innsbruck', 'Ottawa'],
  clouds: ['Paris', 'Amsterdam', 'Berlin', 'Edinburgh', 'Prague', 'Warsaw', 'Vienna']
};

function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'discover' | 'map'>('dashboard');
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false); // 👈 NOUVEAU : Gestion du menu mobile
  const [city, setCity] = useState<string>(''); 
  const [weatherData, setWeatherData] = useState<any>(null); 
  const [forecastData, setForecastData] = useState<ForecastItem[]>([]);
  const [hourlyForecast, setHourlyForecast] = useState<ForecastItem[]>([]);
  const [uvIndex, setUvIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unit, setUnit] = useState<'metric' | 'imperial'>('metric');

  const quickCities = ['Paris', 'Marseille', 'Lyon', 'Perpignan', 'Madrid', 'Tokyo'];

  const API_KEY = import.meta.env.VITE_WEATHER_API_KEY; 
  const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
  const FORECAST_URL = 'https://api.openweathermap.org/data/2.5/forecast';

  const fetchWeather = async (targetCity?: string, lat?: number, lon?: number) => {
    try {
      setError(null);
      let weatherQuery = '';

      if (lat !== undefined && lon !== undefined) {
        weatherQuery = `lat=${lat}&lon=${lon}`;
      } else {
        const searchCity = targetCity || city;
        if (!searchCity) return;
        weatherQuery = `q=${searchCity}`;
      }

      // 1. Météo actuelle
      const responseWeather = await fetch(
        `${WEATHER_URL}?${weatherQuery}&appid=${API_KEY}&units=${unit}&lang=fr`
      );
      const dataWeather = await responseWeather.json();

      if (!responseWeather.ok) {
        throw new Error(dataWeather.message || 'Ville non trouvée');
      }

      // 2. Indice UV
      try {
        const coordLat = dataWeather.coord.lat;
        const coordLon = dataWeather.coord.lon;
        const responseUv = await fetch(
          `https://api.openweathermap.org/data/2.5/uvi?appid=${API_KEY}&lat=${coordLat}&lon=${coordLon}`
        );
        if (responseUv.ok) {
          const dataUv = await responseUv.json();
          setUvIndex(Math.round(dataUv.value));
        } else {
          setUvIndex(null);
        }
      } catch {
        setUvIndex(null);
      }

      // 3. Prévisions
      const responseForecast = await fetch(
        `${FORECAST_URL}?${weatherQuery}&appid=${API_KEY}&units=${unit}&lang=fr`
      );
      const dataForecast = await responseForecast.json();

      const dailyForecasts = dataForecast.list.filter((item: ForecastItem) =>
        item.dt_txt.includes('12:00:00')
      );

      const next24hForecasts = dataForecast.list.slice(0, 8);

      setWeatherData(dataWeather);
      setForecastData(dailyForecasts);
      setHourlyForecast(next24hForecasts);
      if (targetCity) setCity(targetCity);
      setIsMenuOpen(false); // Ferme le menu après une recherche sur mobile
    } catch (err: any) {
      setError(err.message);
      setWeatherData(null);
      setForecastData([]);
      setHourlyForecast([]);
      setUvIndex(null);
    }
  };

  const handleMapClick = (lat: number, lon: number) => {
    fetchWeather(undefined, lat, lon);
  };

  const handleRandomCity = (category: keyof typeof CITIES_BY_WEATHER) => {
    const list = CITIES_BY_WEATHER[category];
    const randomCity = list[Math.floor(Math.random() * list.length)];
    fetchWeather(randomCity);
    setActiveTab('dashboard');
  };

  const handleGeolocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather(undefined, position.coords.latitude, position.coords.longitude);
        },
        () => setError("Impossible de récupérer votre position.")
      );
    } else {
      setError("La géolocalisation n'est pas supportée par votre navigateur.");
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
  };

  const formatHour = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getUvLevel = (uv: number) => {
    if (uv <= 2) return 'Faible';
    if (uv <= 5) return 'Modéré';
    if (uv <= 7) return 'Élevé';
    if (uv <= 10) return 'Très élevé';
    return 'Extrême';
  };

  const getOutfitAdvice = (temp: number, weatherMain: string, windSpeed: number) => {
    const tempInC = unit === 'imperial' ? (temp - 32) * (5 / 9) : temp;
    const weatherLower = weatherMain.toLowerCase();

    if (weatherLower.includes('rain') || weatherLower.includes('pluie') || weatherLower.includes('drizzle')) {
      return { icon: '☔', title: 'Temps pluvieux', tip: 'Prends un parapluie ou un imperméable léger.' };
    }
    if (weatherLower.includes('snow') || weatherLower.includes('neige')) {
      return { icon: '❄️', title: 'Conditions neigeuses', tip: 'Gants, bonnet et manteau chaud indispensables !' };
    }
    if (windSpeed > 25) {
      return { icon: '💨', title: 'Grand vent', tip: 'Un coupe-vent est vivement recommandé.' };
    }

    if (tempInC >= 25) {
      return { icon: '🕶️', title: 'Il fait chaud', tip: 'T-shirt, lunettes de soleil et penses à bien t\'hydrater !' };
    } else if (tempInC >= 18) {
      return { icon: '👕', title: 'Temps doux', tip: 'Une tenue légère ou une petite veste en soirée suffit.' };
    } else if (tempInC >= 10) {
      return { icon: '🧥', title: 'Frais', tip: 'Un pull ou une veste de mi-saison est idéale.' };
    } else {
      return { icon: '🧣', title: 'Il fait froid', tip: 'Manteau chaud et écharpe recommandés !' };
    }
  };

  const getThemeClass = () => {
    if (!weatherData) return 'theme-default';

    const now = weatherData.dt;
    const sunrise = weatherData.sys.sunrise;
    const sunset = weatherData.sys.sunset;
    const mainWeather = weatherData.weather[0].main.toLowerCase();

    if (now < sunrise || now > sunset) {
      return 'theme-night';
    }

    if (mainWeather.includes('rain') || mainWeather.includes('drizzle') || mainWeather.includes('thunderstorm')) {
      return 'theme-rain';
    }
    if (mainWeather.includes('snow')) {
      return 'theme-snow';
    }
    if (mainWeather.includes('clear')) {
      return 'theme-sunny';
    }
    if (mainWeather.includes('clouds')) {
      return 'theme-clouds';
    }

    return 'theme-default';
  };

  const unitSymbol = unit === 'metric' ? '°C' : '°F';
  const speedUnit = unit === 'metric' ? 'km/h' : 'mph';

  const outfitAdvice = weatherData 
    ? getOutfitAdvice(weatherData.main.temp, weatherData.weather[0].description, weatherData.wind.speed * 3.6)
    : null;

  return (
    <div className={`layout-container ${getThemeClass()}`}>
      
      {/* OVERLAY MOBILE (ferme le menu en cliquant à côté) */}
      {isMenuOpen && <div className="sidebar-overlay" onClick={() => setIsMenuOpen(false)}></div>}

      {/* SIDEBAR RESPONSIVE */}
      <aside className={`sidebar ${isMenuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-header">
            <span className="brand-logo">🌤️</span>
            <span className="brand-name">Wizor</span>
          </div>
          <button className="mobile-close-btn" onClick={() => setIsMenuOpen(false)}>✕</button>
        </div>

        <div className="api-status">
          <span className="status-dot"></span> API Connectée
        </div>

        {/* MENU */}
        <nav className="sidebar-nav">
          <div className="nav-title">Menu</div>
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setActiveTab('dashboard'); setIsMenuOpen(false); }}
          >
            <span>🏠</span> Météo
          </button>
          <button 
            className={`nav-item ${activeTab === 'map' ? 'active' : ''}`}
            onClick={() => { setActiveTab('map'); setIsMenuOpen(false); }}
          >
            <span>🗺️</span> Carte Interactive
          </button>
          <button 
            className={`nav-item ${activeTab === 'discover' ? 'active' : ''}`}
            onClick={() => { setActiveTab('discover'); setIsMenuOpen(false); }}
          >
            <span>🎲</span> Découverte Météo
          </button>
        </nav>

        <div className="quick-cities">
          <div className="nav-title">Villes Rapides</div>
          {quickCities.map((c) => (
            <button key={c} className="city-btn" onClick={() => { fetchWeather(c); setIsMenuOpen(false); }}>
              🏙️ {c}
            </button>
          ))}
        </div>

        <div className="sidebar-widget">
          <span className="widget-icon">💡</span>
          <p>Astuce : Cliquez n'importe où sur la carte pour charger la météo locale !</p>
        </div>

        <footer className="sidebar-footer">
          <p>© 2026 <strong>Blue</strong></p>
          <span>Tous droits réservés</span>
        </footer>
      </aside>

      {/* CONTENU PRINCIPAL */}
      <main className="main-content">
        <header className="top-bar">
          <div className="mobile-top-header">
            <button className="menu-toggle-btn" onClick={() => setIsMenuOpen(true)}>
              ☰
            </button>
            <h1>
              {activeTab === 'dashboard' && 'Tableau de bord'}
              {activeTab === 'map' && 'Carte Interactive'}
              {activeTab === 'discover' && 'Découverte'}
            </h1>
          </div>
          
          <div className="top-right-actions">
            <div className="unit-toggle">
              <button 
                className={unit === 'metric' ? 'active' : ''} 
                onClick={() => { setUnit('metric'); if (weatherData) fetchWeather(weatherData.name); }}
              >
                °C
              </button>
              <button 
                className={unit === 'imperial' ? 'active' : ''} 
                onClick={() => { setUnit('imperial'); if (weatherData) fetchWeather(weatherData.name); }}
              >
                °F
              </button>
            </div>

            <div className="search-container">
              <div className="input-wrapper">
                <span className="search-icon">🔍</span>
                <input 
                  type="text"
                  placeholder="Rechercher une ville..."
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && fetchWeather()}
                />
              </div>
              <button className="btn-search" onClick={() => fetchWeather()}>Chercher</button>
              <button className="btn-geo" title="Utiliser ma position" onClick={handleGeolocation}>🎯</button>
            </div>
          </div>
        </header>

        {error && <p className="error-message">❌ {error}</p>}

        {/* --- VUE 1 : TABLEAU DE BORD --- */}
        {activeTab === 'dashboard' && weatherData && (
          <div className="dashboard-grid">
            
            {/* BLOC 1: CARTE PRINCIPALE */}
            <div className="hero-column">
              <div className="weather-card main-hero">
                <div className="hero-header">
                  <h2>{weatherData.name}, {weatherData.sys.country}</h2>
                  <span className="date-badge">Aujourd'hui</span>
                </div>
                
                <div className="hero-body">
                  <img 
                    className="weather-icon-large"
                    src={`https://openweathermap.org/img/wn/${weatherData.weather[0].icon}@4x.png`} 
                    alt="Icône météo" 
                  />
                  <div className="hero-temp-group">
                    <div className="temp-main">{Math.round(weatherData.main.temp)}{unitSymbol}</div>
                    <p className="description">{weatherData.weather[0].description}</p>
                  </div>
                </div>

                <div className="hero-footer-minmax">
                  <div><span>Min:</span> {Math.round(weatherData.main.temp_min)}{unitSymbol}</div>
                  <div className="divider">|</div>
                  <div><span>Max:</span> {Math.round(weatherData.main.temp_max)}{unitSymbol}</div>
                </div>
              </div>

              {/* WIDGET CONSEIL TENUE */}
              {outfitAdvice && (
                <div className="outfit-card">
                  <span className="outfit-icon">{outfitAdvice.icon}</span>
                  <div className="outfit-content">
                    <span className="outfit-title">{outfitAdvice.title}</span>
                    <p className="outfit-tip">{outfitAdvice.tip}</p>
                  </div>
                </div>
              )}
            </div>

            {/* BLOC 2: INDICATEURS DU JOUR */}
            <div className="highlights-panel">
              <h3>Indicateurs du jour</h3>
              
              <div className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-header">🤒 Ressenti</div>
                  <div className="metric-value">{Math.round(weatherData.main.feels_like)}{unitSymbol}</div>
                </div>

                <div className="metric-card">
                  <div className="metric-header">💧 Humidité</div>
                  <div className="metric-value">{weatherData.main.humidity}%</div>
                </div>

                <div className="metric-card">
                  <div className="metric-header">💨 Vent</div>
                  <div className="metric-value">{Math.round(unit === 'metric' ? weatherData.wind.speed * 3.6 : weatherData.wind.speed)} <span className="unit">{speedUnit}</span></div>
                </div>

                <div className="metric-card">
                  <div className="metric-header">👁️ Visibilité</div>
                  <div className="metric-value">{(weatherData.visibility / 1000).toFixed(1)} <span className="unit">km</span></div>
                </div>

                <div className="metric-card">
                  <div className="metric-header">⏲️ Pression</div>
                  <div className="metric-value">{weatherData.main.pressure} <span className="unit">hPa</span></div>
                </div>

                <div className="metric-card uv-card">
                  <div className="metric-header">☀️ Indice UV</div>
                  <div className="metric-value">
                    {uvIndex !== null ? uvIndex : '--'}
                    {uvIndex !== null && <span className="uv-tag">{getUvLevel(uvIndex)}</span>}
                  </div>
                </div>

                <div className="metric-card sun-card">
                  <div className="sun-item">
                    <span className="sun-icon">🌅</span>
                    <div>
                      <div className="sun-label">Lever du soleil</div>
                      <strong>{formatTime(weatherData.sys.sunrise)}</strong>
                    </div>
                  </div>
                  <div className="sun-divider"></div>
                  <div className="sun-item">
                    <span className="sun-icon">🌇</span>
                    <div>
                      <div className="sun-label">Coucher du soleil</div>
                      <strong>{formatTime(weatherData.sys.sunset)}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* APERÇU DE LA CARTE DANS LE TABLEAU DE BORD */}
            <div className="forecast-section-full map-dashboard-card">
              <h3>Localisation sur la carte</h3>
              <WeatherMap 
                lat={weatherData.coord.lat}
                lon={weatherData.coord.lon}
                cityName={weatherData.name}
                temp={Math.round(weatherData.main.temp)}
                unitSymbol={unitSymbol}
                onLocationSelect={handleMapClick}
              />
            </div>

            {/* BLOC 3: PRÉVISIONS HEURE PAR HEURE (24h) */}
            {hourlyForecast.length > 0 && (
              <div className="forecast-section-full hourly-section">
                <h3>Prévisions prochaines 24 heures</h3>
                <div className="hourly-slider">
                  {hourlyForecast.map((item, index) => (
                    <div key={index} className="hourly-card">
                      <span className="hourly-time">{formatHour(item.dt)}</span>
                      <img 
                        src={`https://openweathermap.org/img/wn/${item.weather[0].icon}.png`} 
                        alt={item.weather[0].description} 
                      />
                      <span className="hourly-temp">{Math.round(item.main.temp)}{unitSymbol}</span>
                      <span className="hourly-desc">{item.weather[0].description}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* BLOC 4: PRÉVISIONS SUR 5 JOURS */}
            {forecastData.length > 0 && (
              <div className="forecast-section-full">
                <h3>Prévisions sur 5 jours</h3>
                <div className="forecast-grid">
                  {forecastData.map((item, index) => (
                    <div key={index} className="forecast-card">
                      <div className="forecast-date">{formatDate(item.dt_txt)}</div>
                      <img 
                        src={`https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png`} 
                        alt="Icône prévision" 
                      />
                      <div className="forecast-temp">{Math.round(item.main.temp)}{unitSymbol}</div>
                      <div className="forecast-desc">{item.weather[0].description}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}

        {/* --- VUE 2 : PAGE CARTE DÉDIÉE --- */}
        {activeTab === 'map' && (
          <div className="map-page-container">
            <p className="map-instruction">📍 Cliquez n'importe où sur la carte pour consulter la météo exacte de cet endroit.</p>
            <WeatherMap 
              lat={weatherData ? weatherData.coord.lat : 48.8566}
              lon={weatherData ? weatherData.coord.lon : 2.3522}
              cityName={weatherData ? weatherData.name : 'Paris'}
              temp={weatherData ? Math.round(weatherData.main.temp) : 20}
              unitSymbol={unitSymbol}
              onLocationSelect={handleMapClick}
            />
          </div>
        )}

        {/* --- VUE 3 : PAGE DÉCOUVERTE --- */}
        {activeTab === 'discover' && (
          <div className="discover-container">
            <div className="discover-hero">
              <h2>🎲 Envie de voyager ?</h2>
              <p>Choisissez une ambiance et découvrez instantanément une ville correspondant à ce climat !</p>
            </div>

            <div className="discover-grid">
              <div className="discover-card card-sunny" onClick={() => handleRandomCity('sunny')}>
                <div className="discover-icon">☀️</div>
                <h3>Ville sous le soleil</h3>
                <p>Trouver une ville baignée de lumière et de chaleur.</p>
                <button className="btn-discover">S'envoler au soleil 🚀</button>
              </div>

              <div className="discover-card card-night" onClick={() => handleRandomCity('night')}>
                <div className="discover-icon">🌙</div>
                <h3>Ville où il fait nuit</h3>
                <p>Voyager à l'autre bout du monde sous les étoiles.</p>
                <button className="btn-discover">Explorer la nuit 🌌</button>
              </div>

              <div className="discover-card card-rain" onClick={() => handleRandomCity('rain')}>
                <div className="discover-icon">🌧️</div>
                <h3>Ville sous la pluie</h3>
                <p>Pour les amoureux d'ambiances cocooning et de pluie.</p>
                <button className="btn-discover">Capter les gouttes ☔</button>
              </div>

              <div className="discover-card card-snow" onClick={() => handleRandomCity('snow')}>
                <div className="discover-icon">❄️</div>
                <h3>Ville où il neige</h3>
                <p>Destinations froides, paysages enneigés et frissons.</p>
                <button className="btn-discover">Rejoindre la neige 🏔️</button>
              </div>

              <div className="discover-card card-clouds" onClick={() => handleRandomCity('clouds')}>
                <div className="discover-icon">☁️</div>
                <h3>Ville sous les nuages</h3>
                <p>Un ciel couvert et une atmosphère paisible.</p>
                <button className="btn-discover">Découvrir 🌫️</button>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  )
}

export default App