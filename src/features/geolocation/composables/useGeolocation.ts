import { ref } from 'vue'
import { type LocationDetails, type Coordinates } from '../types/types'

export function useGeolocation() {
  const coords = ref<Coordinates | null>(null)
  const location = ref<LocationDetails | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  // Wrap the callback-based Geolocation API in a Promise
  const getCoordinates = (): Promise<Coordinates> => {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Geolocation is not supported by your browser.'))
        return
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          })
        },
        (err) => {
          reject(new Error(err.message || 'Failed to retrieve location.'))
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        },
      )
    })
  }

  // Reverse geocode using OpenStreetMap (Nominatim)
  const reverseGeocode = async (lat: number, lon: number): Promise<LocationDetails> => {
    const openStreetMapReverseGeoCode = new URL('https://nominatim.openstreetmap.org/reverse')
    openStreetMapReverseGeoCode.searchParams.set('lat', String(lat))
    openStreetMapReverseGeoCode.searchParams.set('lon', String(lon))
    openStreetMapReverseGeoCode.searchParams.set('format', 'jsonv2')
    openStreetMapReverseGeoCode.searchParams.set('addressdetails', '1')
    openStreetMapReverseGeoCode.searchParams.set('email', import.meta.env.VITE_CONTACT_EMAIL)

    const response = await fetch(openStreetMapReverseGeoCode)

    if (!response.ok) {
      throw new Error('Failed to fetch address details.')
    }

    const data = await response.json()
    const addr = data.address || {}

    return {
      city: addr.city || addr.town || addr.village || addr.municipality,
      state: addr.state || addr.region,
      country: addr.country,
      fullAddress: data.display_name || 'Address not found',
    }
  }

  // Main function to trigger both steps
  const fetchLocation = async () => {
    loading.value = true
    error.value = null

    try {
      const currentCoords: Coordinates = await getCoordinates()
      coords.value = currentCoords
      console.log('Current coordinates:', coords.value)

      const addressDetails: LocationDetails = await reverseGeocode(
        currentCoords.latitude,
        currentCoords.longitude,
      )
      console.log('Current details:', addressDetails)
      location.value = addressDetails
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'An unknown error occurred.'
    } finally {
      loading.value = false
    }
  }

  return {
    coords,
    location,
    loading,
    error,
    fetchLocation,
  }
}
