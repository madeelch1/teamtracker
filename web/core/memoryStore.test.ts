import { storeContract } from '../db/store.contract.ts'
import { memoryStore } from './memoryStore.ts'

storeContract('memory', memoryStore({ name: 'Karachi Riders', code: 'K7MPQ4' }))
