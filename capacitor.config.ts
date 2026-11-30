import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.rancorsoft.ezdmb',
  appName: 'ezdmb',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    backgroundColor: '#020617',
  },
  ios: {
    backgroundColor: '#020617',
  },
}

export default config
