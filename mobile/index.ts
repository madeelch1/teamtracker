import { registerRootComponent } from 'expo'
import './src/tracking.ts' // Android may start the app only to deliver a location, so the task must load first.
import { App } from './src/App.tsx'

registerRootComponent(App)
