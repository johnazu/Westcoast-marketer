import {initializeApp} from 'firebase/app'
import {getAuth} from 'firebase/auth'
import {getFirestore} from 'firebase/firestore'
import {getStorage} from 'firebase/storage'
const e=import.meta.env
const app=initializeApp({apiKey:'AIzaSyDwX_aucNAL4-1SClKFxwB03mLU5X3JY-g',authDomain:e.VITE_AUTH_DOMAIN,projectId:e.VITE_PROJECT_ID,storageBucket:e.VITE_STORAGE_BUCKET,appId:e.VITE_APP_ID})
export const auth=getAuth(app), db=getFirestore(app), storage=getStorage(app)
