import React, { useState, useEffect } from 'react';
import { 
  Cloud, Sun, CloudRain, CloudSnow, Wind, 
  Eye, Droplets, Thermometer, MapPin, Search, Loader, CloudDrizzle, Zap
} from 'lucide-react';

const WeatherApp = () => {
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [city, setCity] = useState('');
  const [currentLocation, setCurrentLocation] = useState('Bengaluru');

  // Geocoding function to get coordinates from city name
  const geocodeCity = async (cityName) => {
    try {
      const response = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`
      );
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        return {
          latitude: data.results[0].latitude,
          longitude: data.results[0].longitude,
          name: data.results[0].name,
          country: data.results[0].country
        };
      }
      throw new Error('City not found');
    } catch (error) {
      throw new Error('Failed to find city coordinates');
    }
  };

  // Fetch weather data from Open-Meteo API
  const fetchWeatherData = async (latitude, longitude, locationName) => {
    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,precipitation_sum,precipitation_probability_max&timezone=auto&forecast_days=6`
      );
      
      if (!response.ok) {
        throw new Error('Weather API request failed');
      }
      
      const data = await response.json();
      
      // Process current weather
      const current = {
        location: locationName,
        temperature: Math.round(data.current.temperature_2m),
        condition: getConditionFromCode(data.current.weather_code, data.current.is_day),
        description: getDescriptionFromCode(data.current.weather_code),
        humidity: data.current.relative_humidity_2m,
        windSpeed: Math.round(data.current.wind_speed_10m * 3.6), // Convert m/s to km/h
        visibility: 10, // Open-Meteo doesn't provide visibility, using default
        feelsLike: Math.round(data.current.apparent_temperature),
        pressure: Math.round(data.current.pressure_msl || data.current.surface_pressure),
        cloudCover: data.current.cloud_cover,
        windDirection: data.current.wind_direction_10m,
        precipitation: data.current.precipitation || 0
      };

      // Process forecast
      const forecastData = data.daily.time.slice(0, 6).map((date, index) => ({
        day: index === 0 ? 'Today' : new Date(date).toLocaleDateString('en-US', { weekday: 'long' }),
        date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        high: Math.round(data.daily.temperature_2m_max[index]),
        low: Math.round(data.daily.temperature_2m_min[index]),
        condition: getConditionFromCode(data.daily.weather_code[index], true),
        description: getDescriptionFromCode(data.daily.weather_code[index]),
        precipitation: data.daily.precipitation_probability_max[index] || 0,
        precipitationSum: data.daily.precipitation_sum[index] || 0
      }));

      return {
        current,
        forecast: forecastData
      };
    } catch (error) {
      throw new Error('Failed to fetch weather data');
    }
  };

  // Convert WMO weather codes to readable conditions
  const getConditionFromCode = (code, isDay = true) => {
    const codeMap = {
      0: 'Clear',
      1: 'Clear',
      2: 'Partly Cloudy',
      3: 'Cloudy',
      45: 'Foggy',
      48: 'Foggy',
      51: 'Drizzle',
      53: 'Drizzle',
      55: 'Drizzle',
      61: 'Rain',
      63: 'Rain',
      65: 'Rain',
      71: 'Snow',
      73: 'Snow',
      75: 'Snow',
      80: 'Rain Showers',
      81: 'Rain Showers',
      82: 'Rain Showers',
      95: 'Thunderstorm',
      96: 'Thunderstorm',
      99: 'Thunderstorm'
    };
    
    return codeMap[code] || 'Clear';
  };

  const getDescriptionFromCode = (code) => {
    const descriptions = {
      0: 'clear sky',
      1: 'mainly clear',
      2: 'partly cloudy',
      3: 'overcast',
      45: 'fog',
      48: 'depositing rime fog',
      51: 'light drizzle',
      53: 'moderate drizzle',
      55: 'dense drizzle',
      61: 'slight rain',
      63: 'moderate rain',
      65: 'heavy rain',
      71: 'slight snow fall',
      73: 'moderate snow fall',
      75: 'heavy snow fall',
      80: 'slight rain showers',
      81: 'moderate rain showers',
      82: 'violent rain showers',
      95: 'thunderstorm',
      96: 'thunderstorm with slight hail',
      99: 'thunderstorm with heavy hail'
    };
    
    return descriptions[code] || 'clear sky';
  };

  const getWeatherIcon = (condition, size = 24) => {
    const iconProps = { size };
    
    switch (condition?.toLowerCase()) {
      case 'clear':
      case 'sunny':
      case 'mainly clear': 
        return <Sun {...iconProps} className={size > 50 ? "text-yellow-400" : "text-yellow-500"} />;
      case 'rain':
      case 'rain showers':
      case 'moderate rain':
      case 'heavy rain': 
        return <CloudRain {...iconProps} className="text-blue-500" />;
      case 'drizzle':
      case 'light drizzle': 
        return <CloudDrizzle {...iconProps} className="text-blue-400" />;
      case 'partly cloudy':
      case 'cloudy':
      case 'overcast': 
        return <Cloud {...iconProps} className="text-gray-500" />;
      case 'snow':
      case 'snow fall': 
        return <CloudSnow {...iconProps} className="text-blue-300" />;
      case 'thunderstorm':
        return <Zap {...iconProps} className="text-purple-500" />;
      default: 
        return <Sun {...iconProps} className={size > 50 ? "text-yellow-400" : "text-yellow-500"} />;
    }
  };

  const fetchWeather = async (cityName = currentLocation) => {
    setLoading(true);
    setError('');
    
    try {
      let coordinates;
      let locationName = cityName;
      
      if (typeof cityName === 'object') {
        // If coordinates are passed directly
        coordinates = cityName;
        locationName = coordinates.name || 'Current Location';
      } else {
        // Geocode city name to get coordinates
        coordinates = await geocodeCity(cityName);
        locationName = `${coordinates.name}, ${coordinates.country}`;
      }
      
      const data = await fetchWeatherData(
        coordinates.latitude, 
        coordinates.longitude, 
        locationName
      );
      
      setWeather(data.current);
      setForecast(data.forecast);
      setCurrentLocation(locationName);
    } catch (err) {
      setError(err.message || 'Failed to fetch weather data. Please try again.');
      console.error('Weather fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (city.trim()) {
      fetchWeather(city.trim());
      setCity('');
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const getCurrentLocation = () => {
    setLoading(true);
    setError('');
    
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            await fetchWeather({
              latitude,
              longitude,
              name: 'Current Location'
            });
          } catch (error) {
            console.error('Geolocation weather error:', error);
            setError('Unable to get weather for your location.');
            setLoading(false);
          }
        },
        (error) => {
          console.error('Geolocation permission error:', error);
          setError('Location access denied. Please search for a city instead.');
          setLoading(false);
        },
        {
          timeout: 10000,
          enableHighAccuracy: true,
          maximumAge: 300000 // 5 minutes
        }
      );
    } else {
      setError('Geolocation is not supported by this browser.');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather();
  }, []);

  const getWindDirection = (degrees) => {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    return directions[Math.round(degrees / 22.5) % 16];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-400 via-blue-500 to-blue-700 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-4 drop-shadow-lg">
            Weather Forecast
          </h1>
          
          {/* Search Bar */}
          <div className="flex gap-2 max-w-md mx-auto mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Enter city name..."
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onKeyPress={handleKeyPress}
                className="w-full pl-10 pr-4 py-3 rounded-lg border-0 shadow-lg focus:ring-4 focus:ring-blue-300 focus:outline-none transition-all"
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={loading}
              className="px-6 py-3 bg-white text-blue-600 rounded-lg shadow-lg hover:bg-gray-50 focus:ring-4 focus:ring-blue-300 focus:outline-none disabled:opacity-50 font-semibold transition-all"
            >
              Search
            </button>
          </div>

          <button
            onClick={getCurrentLocation}
            disabled={loading}
            className="text-white hover:text-blue-200 flex items-center gap-2 mx-auto disabled:opacity-50 transition-colors"
          >
            <MapPin size={16} />
            Use Current Location
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-6 max-w-md mx-auto shadow-lg">
            {error}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-12">
            <Loader className="animate-spin text-white mr-3" size={32} />
            <span className="text-white text-xl">Loading weather data...</span>
          </div>
        )}

        {/* Current Weather */}
        {weather && !loading && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 mb-8 shadow-2xl border border-white/20">
            <div className="text-center mb-6">
              <div className="flex items-center justify-center gap-3 mb-4">
                <MapPin className="text-white" size={24} />
                <h2 className="text-3xl font-bold text-white">{weather.location}</h2>
              </div>
              
              <div className="flex items-center justify-center gap-6 mb-6">
                <div className="text-center">
                  {getWeatherIcon(weather.condition, 80)}
                </div>
                <div className="text-center">
                  <div className="text-6xl font-bold text-white mb-2">{weather.temperature}°C</div>
                  <div className="text-xl text-white/80 capitalize">{weather.description}</div>
                  <div className="text-lg text-white/60">Feels like {weather.feelsLike}°C</div>
                </div>
              </div>
            </div>

            {/* Weather Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white/10 rounded-xl p-4 text-center backdrop-blur-sm hover:bg-white/20 transition-all">
                <Droplets className="mx-auto mb-2 text-blue-200" size={24} />
                <div className="text-white/80 text-sm">Humidity</div>
                <div className="text-white font-bold text-lg">{weather.humidity}%</div>
              </div>
              
              <div className="bg-white/10 rounded-xl p-4 text-center backdrop-blur-sm hover:bg-white/20 transition-all">
                <Wind className="mx-auto mb-2 text-blue-200" size={24} />
                <div className="text-white/80 text-sm">Wind</div>
                <div className="text-white font-bold text-lg">{weather.windSpeed} km/h</div>
                {weather.windDirection && (
                  <div className="text-white/60 text-xs">{getWindDirection(weather.windDirection)}</div>
                )}
              </div>
              
              <div className="bg-white/10 rounded-xl p-4 text-center backdrop-blur-sm hover:bg-white/20 transition-all">
                <Cloud className="mx-auto mb-2 text-blue-200" size={24} />
                <div className="text-white/80 text-sm">Cloud Cover</div>
                <div className="text-white font-bold text-lg">{weather.cloudCover}%</div>
              </div>
              
              <div className="bg-white/10 rounded-xl p-4 text-center backdrop-blur-sm hover:bg-white/20 transition-all">
                <Thermometer className="mx-auto mb-2 text-blue-200" size={24} />
                <div className="text-white/80 text-sm">Pressure</div>
                <div className="text-white font-bold text-lg">{weather.pressure} hPa</div>
              </div>
            </div>
          </div>
        )}

        {/* 6-Day Forecast */}
        {forecast.length > 0 && !loading && (
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-8 shadow-2xl border border-white/20">
            <h3 className="text-2xl font-bold text-white mb-6 text-center">6-Day Forecast</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
              {forecast.map((day, index) => (
                <div key={index} className="bg-white/10 rounded-xl p-4 text-center backdrop-blur-sm hover:bg-white/20 transition-all duration-200 cursor-pointer">
                  <div className="text-white font-semibold mb-1">{day.day}</div>
                  <div className="text-white/80 text-sm mb-3">{day.date}</div>
                  
                  <div className="flex justify-center mb-3">
                    {getWeatherIcon(day.condition)}
                  </div>
                  
                  <div className="text-white text-xs mb-2 capitalize">{day.description}</div>
                  
                  <div className="flex justify-between text-white mb-2">
                    <span className="font-bold">{day.high}°</span>
                    <span className="text-white/60">{day.low}°</span>
                  </div>
                  
                  <div className="text-blue-200 text-xs">
                    {day.precipitation}% rain
                  </div>
                  
                  {day.precipitationSum > 0 && (
                    <div className="text-blue-200 text-xs mt-1">
                      {day.precipitationSum.toFixed(1)}mm
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-8 text-white/60">
          <p>Weather data from Open-Meteo API • Last updated: {new Date().toLocaleTimeString()}</p>
          <p className="mt-1 text-sm">Free weather data service - no API key required</p>
        </div>
      </div>
    </div>
  );
};

export default WeatherApp;